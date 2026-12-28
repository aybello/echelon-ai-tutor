import { useT } from "@/lib/siteLanguage";
import { guideUnit, labLink } from "@/lib/processLabLinks";
import { useState, useMemo, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { BookOpen, Box, Clock3, X } from "lucide-react";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import CommandLibrary from "@/components/command/CommandLibrary";
import CommandExercise from "@/components/command/CommandExercise";
import CommandReview, { type DecisionRecord, type Debrief } from "@/components/command/CommandReview";
import { useSearch } from "wouter";
import { trialLink } from "@/components/pumping/practice";
import { pumpSnapshot } from "@shared/commandPump";
import { guideNavigation } from "@/lib/guideNavigation";
import { GUIDE_BY_ID, GUIDE_STEPS, type GuideId } from "@/lib/guideRegistry";
import { shuffle } from "@/lib/utils";
import "@/components/command/CommandWorkspace.css";
import { PersonalBillingSession, type BillingLifetime } from "@/components/PersonalBillingSession";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { usePageMeta } from "@/hooks/usePageMeta";
import {
  ALL_SCENARIOS,
  getScenarioStepAtIndex,
  type ScenarioMeta,
  type Choice,
} from "@shared/commandScenarios";

// Open a matching process lesson with the same public study context as Guides.
const reviewLessons: Record<string, [GuideId, string]> = {
  "summit-pump-cavitation": ["pumping-systems", "cutaway"],
  "cedar-ridge-storm": ["drinking-water", "filtration"],
  "millbrook-chemical-dosing": ["drinking-water", "coagulation"],
  "riverside-main-break": ["water-distribution", "distribution_mains"],
  "lakeview-boil-water": ["drinking-water", "disinfection"],
};

function ProcessLabLink({scenario}: {scenario?: ScenarioMeta}) {
  const t = useT();
  const search = useSearch();
  const { isUS, originCourse } = guideNavigation(search, typeof window === "undefined" ? undefined : window.location.hostname);
  const lesson = scenario && reviewLessons[scenario.id];
  const href = labLink(search, { plant: "water", unit: lesson?.[0] === "pumping-systems" ? "highlift" : lesson && guideUnit(...lesson), fromCommand: true, us: isUS, course: originCourse?.courseKey });
  return <div className="ec-perf">
    <a lang={t("en","fr")} className="ec-button" href={href} target="_blank" rel="noopener noreferrer">
      <Box size={17} aria-hidden />{t("Explore the 3D process lab", "Explorer le laboratoire 3D (en anglais)")}
      <span className="sr-only">{t(" (opens in a new tab)", " (nouvel onglet)")}</span>
    </a>
  </div>;
}

function StudyLink({scenario}: {scenario?: ScenarioMeta}) {
  const search = useSearch();
  const {link} = guideNavigation(search, window.location.hostname);
  const lesson = scenario && reviewLessons[scenario.id];
  const href = lesson?.[0] === "pumping-systems"
    ? trialLink(search, { s: pumpSnapshot(0), step: "cutaway", view: "impeller", part: 0 }, false, window.location.hostname)
    : lesson ? link(GUIDE_BY_ID[lesson[0]].route, true, lesson[1]) : link("/guides");
  const label = lesson ? GUIDE_STEPS[lesson[0]][lesson[1]].label + " guide" : "Study guides";
  return <a className="ec-button ec-study" href={href} target={scenario ? "_blank" : undefined} rel="noopener noreferrer">
    <BookOpen size={17} aria-hidden />{label}{scenario && <span className="sr-only"> (opens in a new tab)</span>}
  </a>;
}

export default function IncidentCommand() {
  // Keep the public scenario, decisions and clock outside the account lifetime.
  // Only private reads/actions remount when another tab changes the session.
  const simulation = useCommandSimulation();
  usePageMeta({
    title: "Echelon Command | Operator practice | Echelon Institute",
    description: "Practise drinking water incident response. Read the simulated plant readings, make decisions and review their consequences.",
    noindex: simulation.mode !== "intro",
  });

  return <PersonalBillingSession guardTransport>{session =>
    <CommandContent {...session} simulation={simulation} />
  }</PersonalBillingSession>;
}

function useCommandSimulation() {
  const [mode, setMode] = useState<"intro" | "live" | "debrief">("intro");
  const [selectedScenario, setSelectedScenario] = useState<ScenarioMeta>(ALL_SCENARIOS[0]);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<Choice | null>(null);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [debrief, setDebrief] = useState<Debrief | null>(null);
  // Randomize once at the start of each run, including alternative endings.
  // Display position is never used for scoring or for choosing the next step.
  const [choiceOrder, setChoiceOrder] = useState<Map<string, Choice[]>>(new Map());
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [judgmentResponse, setJudgmentResponse] = useState("");
  const [judgmentDegraded, setJudgmentDegraded] = useState(false);
  const finishedAt = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const [stepStartedAt, setStepStartedAt] = useState(0);
  const guestId = useMemo(() => getAnonymousAnalyticsId(), []);

  const step = getScenarioStepAtIndex(selectedScenario, stepIndex, decisions.map(decision => decision.choiceId))!;
  const commandScore = useMemo(() => {
    const score = decisions.reduce((sum, d) => sum + d.points, 0);
    return Math.round((score / (selectedScenario.steps.length * 20)) * 100);
  }, [decisions, selectedScenario.steps.length]);

  const plantState = useMemo(() => {
    const missedControl = decisions.reduce((sum, d) => sum + (20 - d.points), 0);
    const filtrationPenalty = decisions[1] ? (20 - decisions[1].points) * 1.8 : 0;
    const recoveryPenalty = decisions[decisions.length - 1] ? (20 - decisions[decisions.length - 1].points) * 0.7 : 0;
    const recordPenalty = decisions[decisions.length - 2] ? (20 - decisions[decisions.length - 2].points) * 3.4 : 0;
    return [
      { label: "Barrier integrity", value: Math.max(12, Math.round(100 - missedControl * 0.9)) },
      { label: "Operating reserve", value: Math.max(15, Math.round(88 - filtrationPenalty - recoveryPenalty)) },
      { label: "Record integrity", value: Math.max(8, Math.round(100 - recordPenalty)) },
    ];
  }, [decisions]);

  return {
    mode, setMode, selectedScenario, setSelectedScenario, stepIndex, setStepIndex,
    selectedChoice, setSelectedChoice, decisions, setDecisions, debrief, setDebrief,
    choiceOrder, setChoiceOrder, finishedAt, totalElapsed, setTotalElapsed, judgmentResponse, setJudgmentResponse,
    judgmentDegraded, setJudgmentDegraded, startTimeRef, stepStartedAt, setStepStartedAt, guestId, step, commandScore,
    plantState,
  };
}

function CommandContent({ isCurrent, simulation }: BillingLifetime & {
  simulation: ReturnType<typeof useCommandSimulation>;
}) {
  const {
    mode, setMode, selectedScenario, setSelectedScenario, stepIndex, setStepIndex,
    selectedChoice, setSelectedChoice, decisions, setDecisions, debrief, setDebrief,
    choiceOrder, setChoiceOrder, finishedAt, totalElapsed, setTotalElapsed, judgmentResponse, setJudgmentResponse,
    judgmentDegraded, setJudgmentDegraded, startTimeRef, stepStartedAt, setStepStartedAt, guestId, step, commandScore,
    plantState,
  } = simulation;
  const workspace = useRef<HTMLDivElement>(null);
  const leaveDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const body = workspace.current;
    if (!body) return;
    const content = body.closest("main");
    if (mode === "live" && selectedChoice) {
      const feedback = body.querySelector<HTMLElement>("[data-consequence]");
      feedback?.focus({ preventScroll: true });
      feedback?.scrollIntoView({ block: "nearest", behavior: "instant" });
      return;
    }
    content?.scrollTo(0, 0);
    window.scrollTo(0, 0);
    const target = mode === "live" ? body.querySelector<HTMLElement>("[data-decision-heading]")
      : document.getElementById("course-page-heading");
    target?.focus({ preventScroll: true });
  }, [mode, stepIndex, selectedChoice]);
  // This server-verified resolver covers both OTP and OAuth. Shared auth hints
  // cannot authorize personal reads, and the enclosing cache is fresh per visit.
  const identity = trpc.access.auditMyEntitlements.useQuery(undefined, {
    retry: false, refetchOnWindowFocus: false,
  });
  const checkingIdentity = identity.isPending || identity.isFetching;
  const isAuthenticated = identity.isSuccess && !checkingIdentity &&
    identity.data.identityType !== "anonymous";
  const utils = trpc.useUtils();
  // A disconnected user must be able to retry, switch to choices or exit.
  const debriefMutation = trpc.incidentCommand.debrief.useMutation({networkMode: "always", retry: false});
  const judgmentMutation = trpc.incidentCommand.evaluateJudgment.useMutation({networkMode: "always", retry: false});
  const journeyMutation = trpc.incidentCommand.trackJourney.useMutation();
  const queueDrillMutation = useMutation({
    // Do not retain a paused account write for automatic reconnect dispatch.
    // Use the same tRPC client/links, checking permission at the actual call.
    networkMode: "always",
    retry: false,
    mutationFn: (input: { drillName: string }) => {
      if (!isCurrent() || !isAuthenticated || !navigator.onLine) {
        throw new Error("Verify your account and reconnect before queuing a drill.");
      }
      return utils.client.incidentCommand.queueDrill.mutate(input);
    },
    onSuccess: () => {
      if (!isCurrent()) return;
      void utils.incidentCommand.getQueuedDrill.invalidate();
    },
  });
  const drillQueued = queueDrillMutation.isSuccess;
  const queuedDrill = trpc.incidentCommand.getQueuedDrill.useQuery(undefined, {
    enabled: isAuthenticated, retry: false,
  });
  const queuedDrillData = isAuthenticated ? queuedDrill.data : undefined;

  const begin = (scenario?: ScenarioMeta) => {
    const s = scenario ?? selectedScenario;
    setSelectedScenario(s);
    setMode("live");
    setStepIndex(0);
    setSelectedChoice(null);
    setDecisions([]);
    setDebrief(null);
    const steps = s.steps.flatMap(item => [item, ...Object.values(item.branchSteps ?? {})]);
    setChoiceOrder(new Map(steps.map(item => [item.id, shuffle(item.choices)])));
    finishedAt.current = null;
    queueDrillMutation.reset();
    judgmentMutation.reset();
    debriefMutation.reset();
    setTotalElapsed(0);
    setJudgmentResponse("");
    setJudgmentDegraded(false);
    startTimeRef.current = Date.now();
    setStepStartedAt(startTimeRef.current);
    journeyMutation.mutate({
      event: "command_started",
      scenarioId: s.id,
      guestId,
    });
  };

  const choose = (choice: Choice) => {
    if (selectedChoice || (step.judgment && !judgmentDegraded)) return;
    setSelectedChoice(choice);
    setDecisions(current => [...current, {
      stepId: step.id,
      choiceId: choice.id,
      stepTitle: step.title,
      choiceLabel: choice.label,
      consequence: choice.consequence,
      points: choice.points,
    }]);
  };

  const submitJudgment = async () => {
    if (!isCurrent() || !step.judgment || selectedChoice || judgmentMutation.isPending) return;
    const response = judgmentResponse.trim();
    if (response.length < step.judgment.minCharacters) return;
    const result = await judgmentMutation.mutateAsync({
      scenarioId: selectedScenario.id,
      stepId: step.id,
      response,
    }).catch(() => null);
    if (!isCurrent() || !result) return;
    if (result.mode === "degraded") {
      setJudgmentDegraded(true);
      return;
    }
    const choice = step.choices.find(candidate => candidate.id === result.choiceId);
    if (!choice) {
      setJudgmentDegraded(true);
      return;
    }
    setSelectedChoice(choice);
    setDecisions(current => [...current, {
      stepId: step.id,
      choiceId: choice.id,
      stepTitle: step.title,
      choiceLabel: choice.label,
      consequence: choice.consequence,
      points: choice.points,
      operatorResponse: response,
      judgmentRubric: result.rubric,
      evaluationRationale: result.rationale,
    }]);
  };

  const continueScenario = async () => {
    if (!isCurrent() || !selectedChoice || debriefMutation.isPending) return;
    // Retrying a review must not add time or record the last decision twice.
    if (finishedAt.current === null) journeyMutation.mutate({
      event: "command_step_completed",
      scenarioId: selectedScenario.id,
      guestId,
      stepIndex,
    });
    if (stepIndex < selectedScenario.steps.length - 1) {
      judgmentMutation.reset();
      setStepStartedAt(Date.now());
      setStepIndex(index => index + 1);
      setSelectedChoice(null);
      setJudgmentResponse("");
      setJudgmentDegraded(false);
      return;
    }

    finishedAt.current ??= Date.now();
    const elapsed = Math.max(0, Math.round((finishedAt.current - startTimeRef.current) / 1000));
    setTotalElapsed(elapsed);

    const finalDecisions = [...decisions];
    const result = await debriefMutation.mutateAsync({
      decisions: finalDecisions.map(d => ({
        stepId: d.stepId,
        choiceId: d.choiceId,
      })),
      scenarioId: selectedScenario.id,
      elapsedSeconds: elapsed,
      guestId,
    }).catch(() => null);
    if (!isCurrent() || !result) return;
    setDebrief(result);
    setMode("debrief");
    if (result.runSaved) {
      utils.incidentCommand.getMyHistory.invalidate();
      utils.incidentCommand.getLeaderboard.invalidate();
    }
  };

  const busy = judgmentMutation.isPending || debriefMutation.isPending;
  const inExercise = mode === "live";
  const title = mode === "intro" ? "Echelon Command"
    : inExercise ? selectedScenario.title : "After-action review";
  const subtitle = mode === "intro" ? "Operator practice · Incident simulator" : "Echelon Command";
  return (
    <QuizWorkspacePage
      currentPath="/command"
      className={'command-page ec-' + mode}
      title={title}
      subtitle={subtitle}
      navigation={
        inExercise ? <>
          <button type="button" className="ec-button ec-exit" disabled={busy} onClick={() => leaveDialog.current?.showModal()}>
            <X size={16} aria-hidden /> Exit scenario
          </button>
          <div className="ec-session">
            <span className="ec-active">Incident active</span>
            <span>Decision <b>{stepIndex + 1} of {selectedScenario.steps.length}</b></span>
            <SimulationClock key={step.id} time={step.time} startedAt={stepStartedAt} />
            <span className="ec-score">Score <b>{commandScore}/100</b></span>
            <div className="practice-progress" role="progressbar" aria-label="Decisions made"
              aria-valuemin={0} aria-valuemax={selectedScenario.steps.length} aria-valuenow={decisions.length}>
              <span style={{width: (100 * decisions.length / selectedScenario.steps.length) + "%"}} />
            </div>
          </div>
        </> : <StudyLink scenario={mode === "debrief" ? selectedScenario : undefined} />
      }
    >
      <div className="ec-workspace" ref={workspace} lang="en">
        {mode === "intro" && <CommandLibrary
          onBegin={begin}
          checkingIdentity={checkingIdentity}
          identityError={identity.isError}
          onRetry={() => void identity.refetch()}
          authenticated={isAuthenticated}
          queuedDrill={queuedDrillData?.drillName}
        />}
        {inExercise && <>
          <CommandExercise
            scenario={selectedScenario}
            step={step}
            choices={choiceOrder.get(step.id) ?? step.choices}
            choice={selectedChoice}
            decisions={decisions}
            plantState={plantState}
            response={judgmentResponse}
            onResponse={setJudgmentResponse}
            judgmentPending={judgmentMutation.isPending}
            judgmentError={judgmentMutation.isError}
            judgmentDegraded={judgmentDegraded}
            onUseChoices={() => setJudgmentDegraded(true)}
            onSubmitJudgment={submitJudgment}
            onChoose={choose}
            onContinue={continueScenario}
            reviewPending={debriefMutation.isPending}
            reviewError={debriefMutation.isError}
          />
          <dialog ref={leaveDialog} className="ec-leave" aria-labelledby="leave-title" aria-describedby="leave-copy">
            <h2 id="leave-title">Leave this scenario?</h2>
            <p id="leave-copy">You’ll lose your decisions from this run. You can start the scenario again at any time.</p>
            <form method="dialog">
              <button className="ec-button ec-button--primary">Keep practising</button>
              <button className="ec-button" type="button" onClick={() => {
                leaveDialog.current?.close();
                setMode("intro");
                setDecisions([]);
                setSelectedChoice(null);
                setJudgmentResponse("");
                setStepIndex(0);
              }}>Leave scenario</button>
            </form>
          </dialog>
        </>}
        {mode === "debrief" && debrief && <CommandReview
          scenario={selectedScenario}
          decisions={decisions}
          debrief={debrief}
          totalElapsed={totalElapsed}
          guestId={guestId}
          isAuthenticated={isAuthenticated}
          checkingIdentity={checkingIdentity}
          isCurrent={isCurrent}
          drillQueued={drillQueued}
          queuePending={queueDrillMutation.isPending}
          queueError={queueDrillMutation.isError}
          onQueue={() => {
            if (isCurrent() && isAuthenticated && !drillQueued && !queueDrillMutation.isPending) {
              queueDrillMutation.mutate({drillName: debrief.nextDrill});
            }
          }}
          onReplay={() => begin()}
          onScenarios={() => setMode("intro")}
        />}
        {!inExercise && <ProcessLabLink scenario={mode === "debrief" ? selectedScenario : undefined} />}
        <p className="ec-training">Training simulation only. During real incidents, follow your facility’s approved procedures, emergency plan and governing requirements.</p>
      </div>
    </QuizWorkspacePage>
  );
}

// The scenario advances to a new incident timestamp on each decision.
// Time spent by the learner is measured separately for the final report.
function SimulationClock({time, startedAt}: {time: string; startedAt: number}) {
  const [hours, minutes] = time.split(":").map(Number);
  const [now, setNow] = useState(Date.now);
  const seconds = hours * 3600 + minutes * 60 + Math.max(0, Math.floor((now - startedAt) / 1000));
  useEffect(() => {
    const handle = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(handle);
  }, []);
  const display = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
  return <span role="timer" aria-label={"Simulation time " + display}>
    <Clock3 size={15} aria-hidden /> Simulated <b>{display}</b>
  </span>;
}
