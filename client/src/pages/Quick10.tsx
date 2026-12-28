import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Link, Redirect, useLocation, useSearch } from "wouter";
import AITutor from "@/components/AITutor";
import NextStepCard from "@/components/NextStepCard";
import QuizGate from "@/components/QuizGate";
import { ReviewButton } from "@/components/FeedbackModal";
import { SuggestionInvitation } from "@/components/FeatureSuggestion";
import ProductPulse from "@/components/ProductPulse";
import SiteNav from "@/components/SiteNav";
import StepSolution from "@/components/StepSolution";
import { TutorPanelPlacement } from "@/components/TutorPanelPlacement";
import "@/components/StudyWorkspace.css";
import "@/components/PracticeWorkspace.css";
import "@/components/QuizPage.css";
import { PracticeActions, PracticeFeedback, PracticeHeader, PracticeQuestion } from "@/components/PracticeQuiz";
import "./Quick10.css";
import { useVerifiedPracticeSaveScope } from "@/components/PracticeSaveStatus";
import { useAssessmentActivity } from "@/hooks/useAssessmentActivity";
import type { AssessmentActivityCapability } from "@shared/assessmentActivity";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { isQuick10Eligible, quick10Href } from "@/lib/nextStepHref";
import { readAccessToken } from "@/lib/readAccessToken";
import { trpc } from "@/lib/trpc";
import type { Question } from "@/lib/questionTypes";
import { practiceHref } from "@shared/funnelNavigation";
import { usPracticeScope } from "@/lib/usPracticeScope";
import { wastewaterStreamForProduct, wastewaterStudyHref } from "@shared/wastewaterPaths";
import { getCourseByKey } from "@shared/courseRegistry";

type Phase = "loading" | "asking" | "checking" | "revealed" | "done" | "empty" | "error";
type SessionQuestion = { id: number; module: string; topic?: string; difficulty?: string | null; isCalc: boolean; question: string; options: string[] };
type Session = { courseKey: string; courseName: string; locked: boolean; attemptToken: string; questions: SessionQuestion[]; activityTracking?: AssessmentActivityCapability | { tracking: false } };
type Reveal = { correct: boolean; correctIndex: number; picked: number; explanation: string; steps?: { l: string; c: string }[]; tip?: string };
export type PendingQuick10Answer = {
  courseKey: string; questionId: number; selectedIndex: number; sessionId: string;
  operationId: string; attemptToken: string; accessToken?: string;
};
/** A transport retry cannot rewrite an ambiguous original answer, receipt or operation. */
export function retainQuick10Answer(pending: PendingQuick10Answer | null, original: PendingQuick10Answer): PendingQuick10Answer {
  return pending ?? Object.freeze({ ...original });
}

const LETTERS = ["A", "B", "C", "D"];
function errorText(code: string | undefined): string {
  if (code === "UNAUTHORIZED") return "Sign in to practise questions you haven’t answered yet.";
  if (code === "FORBIDDEN") return "Quick 10 isn't available for this course.";
  if (code === "BAD_REQUEST") return "Choose a course first, then start your Quick 10.";
  return "We couldn't start your Quick 10. Please try again.";
}

export default function Quick10() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const pass = wastewaterStreamForProduct(params.get("course"));
  if (pass) {
    const state = params.getAll("state").length === 1 ? params.get("state") : undefined;
    return <Redirect to={wastewaterStudyHref(pass, state)} replace />;
  }
  return <Quick10Session search={search} />;
}

function Quick10Session({ search }: { search: string }) {
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  const requestedCourse = params.get("course") ?? undefined;
  const usPractice = usPracticeScope(requestedCourse, search);
  const firstAttemptsOnly = params.get("questions") === "new";
  const tr = useT();
  const sessionLength = params.get("questions") === "1" ? 1 : 10;
  const courses = trpc.quick10.courses.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const actorScope = useVerifiedPracticeSaveScope(requestedCourse ?? courses.data?.currentCourseKey ?? "");
  const actorKey = actorScope ? JSON.stringify(actorScope) : "unverified";
  const activeActor = useRef(actorKey);
  activeActor.current = actorKey;
  const start = trpc.quick10.start.useMutation({ retry: false });
  const answer = trpc.quick10.answer.useMutation({ retry: false });
  const [phase, setPhase] = useState<Phase>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [message, setMessage] = useState("");
  const [round, setRound] = useState(0);
  const [pendingAnswer, setPendingAnswer] = useState<PendingQuick10Answer | null>(null);
  const [tutorContext, setTutorContext] = useState<string | null>(null);
  const tutorDeepLink = useRef(params.get("panel") === "tutor");
  const pendingRef = useRef<PendingQuick10Answer | null>(null);
  const sessionId = useRef<string>(crypto.randomUUID());
  const generation = useRef(0);
  const busy = useRef(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const startedKey = useRef("");
  const { observe, retry, saveError } = useAssessmentActivity(session?.activityTracking?.tracking ? session.activityTracking : null, actorKey);
  const course = session ? getCourseByKey(session.courseKey) : undefined;
  usePageMeta({ title: "Quick 10", description: "Ten practice questions for your course, started with one tap.", noindex: true });

  const begin = useCallback(async () => {
    const requestGeneration = ++generation.current;
    const requestActor = actorKey;
    setSession(null); setPhase("loading"); setMessage(""); setReveal(null); setIndex(0); setResults([]);
    setTutorContext(null);
    setPendingAnswer(null); pendingRef.current = null; busy.current = false;
    sessionId.current = crypto.randomUUID();
    try {
      const result = await start.mutateAsync({ courseKey: requestedCourse, questionCount: sessionLength, ...(usPractice && { usPractice }), ...(firstAttemptsOnly && { firstAttemptsOnly }), accessToken: readAccessToken() });
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      if (!result.questions.length) { setPhase("empty"); return; }
      setSession(result);
      setPhase("asking");
    } catch (error) {
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      setMessage(errorText((error as { data?: { code?: string } })?.data?.code));
      setPhase("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedCourse, usPractice, firstAttemptsOnly, sessionLength, actorKey]);

  useEffect(() => {
    const key = `${requestedCourse ?? ""}|${usPractice ?? ""}|${firstAttemptsOnly}|${sessionLength}|${round}|${actorKey}`;
    if (startedKey.current === key) return;
    startedKey.current = key;
    void begin();
    return () => { generation.current++; startedKey.current = ""; };
  }, [begin, requestedCourse, usPractice, firstAttemptsOnly, sessionLength, round, actorKey]);
  useEffect(() => { if (phase === "revealed") nextButton.current?.focus(); }, [phase]);
  useEffect(() => {
    // A keyboard user should land back on the prompt when the Next button disappears.
    if (index > 0) questionRef.current?.focus();
  }, [index]);

  const current = session?.questions[index];
  // Include the request scope so a course/actor transition hides the old panel
  // immediately, even before the replacement session effect starts.
  const tutorContextKey = session && current && ["asking", "checking", "revealed"].includes(phase)
    ? JSON.stringify([requestedCourse, usPractice, firstAttemptsOnly, sessionLength, round, actorKey, sessionId.current, session.courseKey, current.id])
    : null;
  const tutorOpen = tutorContextKey !== null && tutorContext === tutorContextKey;
  const dismissTutor = useCallback(() => {
    setTutorContext(null);
    tutorDeepLink.current = false;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("panel") === "tutor") {
        url.searchParams.delete("panel");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Local dismissal still works if browser history is unavailable.
    }
  }, []);
  useEffect(() => {
    if (!tutorDeepLink.current || !tutorContextKey || phase !== "asking") return;
    // Consume the entry deep link once; subsequent questions/sessions stay closed.
    tutorDeepLink.current = false;
    setTutorContext(tutorContextKey);
  }, [tutorContextKey, phase]);
  const tutorQuestion: Partial<Question> | null = current ? {
    id: current.id, module: current.module, q: current.question,
    options: current.options, isCalc: current.isCalc,
    // Quick10 deliberately receives no answer key until the save is confirmed.
    ...(reveal ? { correct: reveal.correctIndex, explanation: reveal.explanation, steps: reveal.steps, tip: reveal.tip } : {}),
  } : null;
  const presentation = useRef("");
  const activityStarted = useRef("");
  useEffect(() => {
    if (!session || !current || !["asking", "checking", "revealed"].includes(phase)) return;
    if (activityStarted.current !== sessionId.current) {
      activityStarted.current = sessionId.current;
      observe({ action: "started" });
    }
    const key = `${sessionId.current}:${current.id}`;
    if (presentation.current === key) return;
    presentation.current = key;
    observe({ action: "item_presented", itemId: String(current.id) });
  }, [session, current, phase, observe]);
  const explanation = useRef("");
  useEffect(() => {
    if (!current || !reveal || phase !== "revealed") return;
    const key = `${sessionId.current}:${current.id}`;
    if (explanation.current === key) return;
    explanation.current = key;
    // Automatically displayed explanation/solution/tip: shown, not a hint request or step attempt.
    observe({ action: "explanation_opened", itemId: String(current.id) });
  }, [current, reveal, phase, observe]);

  async function choose(picked: number) {
    if (!session || !current || phase !== "asking" || busy.current) return;
    const requestGeneration = generation.current;
    const requestActor = actorKey;
    const isRetry = pendingRef.current !== null;
    const pending = retainQuick10Answer(pendingRef.current, {
      courseKey: session.courseKey, questionId: current.id, selectedIndex: picked, sessionId: sessionId.current,
      operationId: crypto.randomUUID(), attemptToken: session.attemptToken, accessToken: readAccessToken(),
    });
    pendingRef.current = pending; setPendingAnswer(pending);
    if (!isRetry) observe({ action: "answer_submitted", itemId: String(current.id), chosenAnswer: String(pending.selectedIndex) });
    busy.current = true; setPhase("checking"); setMessage("");
    try {
      const result = await answer.mutateAsync(pending);
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      if (!result.saved) {
        setMessage("Save not confirmed. Your original answer is retained. Retry that answer below.");
        setPhase("asking"); return;
      }
      setReveal({ correct: result.correct, correctIndex: result.correctIndex, picked: pending.selectedIndex, explanation: result.explanation, steps: result.steps, tip: result.tip });
      setResults(previous => [...previous, result.correct]);
      pendingRef.current = null; setPendingAnswer(null);
      setPhase("revealed");
    } catch {
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      setMessage("We couldn't reach the server. Your original answer is retained; keep this page open and retry below.");
      setPhase("asking");
    } finally {
      if (generation.current === requestGeneration) busy.current = false;
    }
  }

  function next() {
    if (!session || phase !== "revealed" || !reveal || pendingRef.current) return;
    dismissTutor();
    setReveal(null);
    if (index + 1 >= session.questions.length) {
      // Explicit finish after every canonical answer acknowledgement, never cleanup.
      if (results.length === session.questions.length) observe({ action: "completed" });
      setPhase("done"); return;
    }
    setIndex(index + 1); setPhase("asking");
  }

  const total = session?.questions.length ?? sessionLength;
  const score = results.filter(Boolean).length;
  const courseList = (courses.data?.courses ?? []).filter(c => isQuick10Eligible(c.courseKey));
  const repeatRound = () => setRound(r => r + 1);
  // SiteNav resolves course tabs from registered study paths, not /quick-10.
  const navigationCourse = course ?? getCourseByKey(requestedCourse ?? courses.data?.currentCourseKey ?? "");
  const dashboardHref = navigationCourse
    ? practiceHref(`/dashboard?course=${encodeURIComponent(navigationCourse.courseKey)}${firstAttemptsOnly ? "&view=progress" : ""}`, navigationCourse.courseKey, search)
    : "/dashboard";
  const courseControls = (
    <div className="quick10-header-actions">
      <Link href={dashboardHref}>← Dashboard</Link>
      {courseList.length > 1 && (
        <label className="quick10-course-select">
          <span className="sr-only">Course</span>
          <select className="quick10-course-input"
            value={session?.courseKey ?? requestedCourse ?? courses.data?.currentCourseKey ?? ""}
            onChange={event => navigate(quick10Href(event.target.value, search, firstAttemptsOnly ? "new" : sessionLength === 1 ? 1 : undefined))}>
            {courseList.map(c => <option key={c.courseKey} value={c.courseKey}>{c.shortName}</option>)}
          </select>
        </label>
      )}
    </div>
  );
  return (
    <div className={`practice-page practice-screen focused-practice learning-redesign quick10-page${tutorOpen ? " has-tutor" : ""}`}>
      <SiteNav currentPath={navigationCourse?.quizPath ?? "/quick-10"} variant="learning" />
      <main className="practice-screen-main">
        {session && phase !== "done" ? (
          <PracticeHeader position={index + 1} total={total} answered={results.length} correctCount={score}
            options={courseControls}
            subtitle={firstAttemptsOnly ? tr(`First attempts · ${session.courseName} · Up to 10 unanswered questions`, `Premiers essais · ${session.courseName} · Jusqu’à 10 questions sans réponse`) : `Quick 10 · ${session.courseName} · Answers are checked immediately.`}>
            {session.locked && <div className="practice-preview-banner"><p>You're trying the free preview questions.</p></div>}
          </PracticeHeader>
        ) : (
          <header className="practice-header">
            <div className="practice-header-inner">
              <h1 className="practice-position">Quick 10</h1>
              {courseControls}
              {session && <p className="practice-exam-context">{session.courseName}</p>}
            </div>
          </header>
        )}
        <div className="practice-content" tabIndex={0} role="region" aria-label="Practice question and explanation">
        {saveError && <p role="status" className="mt-2 text-sm">Activity observations not saved; your answer score is separate. <button type="button" onClick={() => void retry()} className="underline">Retry activity save</button></p>}
        {phase === "loading" && <p role="status" className="mt-8 text-muted-foreground">Getting your questions…</p>}
        {(phase === "error" || phase === "empty") && (
          <div role="alert" className="quick10-state-card">
            <p className="font-semibold">{phase === "empty" ? (firstAttemptsOnly ? tr("No unanswered questions remain in this set. Try a mixed review.", "Aucune question sans réponse dans cet ensemble. Essayez une révision mixte.") : "There are no questions to practise yet.") : message}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {firstAttemptsOnly && navigationCourse && <Link href={quick10Href(navigationCourse.courseKey, search)} className="quick10-primary inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{tr("Mixed practice", "Révision mixte")}</Link>}
              {phase === "error" && <button type="button" onClick={() => setRound(r => r + 1)} className="quick10-primary min-h-11 rounded-lg px-4 text-sm font-semibold">Try again</button>}
              <Link href="/account" className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold">My courses</Link>
            </div>
          </div>
        )}
        {session && current && (phase === "asking" || phase === "checking" || phase === "revealed") && (
          <section aria-label={`Question ${index + 1} of ${total}`} className="quick10-question">
            <div className="qs-question-card">
              <PracticeQuestion
                questionRef={questionRef}
                id={current.id}
                module={current.module}
                difficulty={current.difficulty ?? undefined}
                isCalculation={current.isCalc}
                question={current.question}
                options={current.options}
                selected={reveal?.picked ?? pendingAnswer?.selectedIndex ?? null}
                answerKey={reveal?.correctIndex}
                disabled={phase !== "asking" || pendingAnswer !== null}
                onSelect={i => void choose(i)}
              />
              {phase === "checking" && <p role="status" className="mt-4 text-sm text-muted-foreground">Checking your answer…</p>}
              {message && phase === "asking" && <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>}
              {pendingAnswer && phase === "asking" && <button type="button" onClick={() => void choose(pendingAnswer.selectedIndex)} className="mt-3 min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">Retry original answer {LETTERS[pendingAnswer.selectedIndex]}</button>}
              <div aria-live="polite">
                {phase === "revealed" && reveal && (
                  <PracticeFeedback selected={reveal.picked} answerKey={reveal.correctIndex}
                    answer={current.options[reveal.correctIndex]!} explanation={reveal.explanation}>
                    {reveal.steps && reveal.steps.length > 0 && <StepSolution steps={reveal.steps} tip={reveal.tip} />}
                    {reveal.tip && !reveal.steps?.length && <p className="mt-3 text-sm text-muted-foreground">Tip: {reveal.tip}</p>}
                  </PracticeFeedback>
                )}
              </div>
              <div className="practice-study-tools">
                <button type="button" aria-expanded={tutorOpen}
                  aria-controls={tutorOpen ? "quick10-tutor" : undefined}
                  onClick={() => setTutorContext(tutorContextKey)}>
                  <Sparkles size={16} aria-hidden="true" /> Ask AI Tutor
                </button>
              </div>
              {phase === "revealed" && reveal && (
                <PracticeActions selected={reveal.picked} confirmed nextButtonRef={nextButton}
                  onNext={next} nextLabel={index + 1 >= total ? "See my result" : "Next question"}
                  accent="var(--blue)" />
              )}
            </div>
          </section>
        )}
        {phase === "done" && session && <section aria-label="Your result" className="quick10-state-card">
          <p className="text-sm text-muted-foreground">{firstAttemptsOnly ? tr("First attempts", "Premiers essais") : "Your result"}</p><p className="mt-1 text-4xl font-extrabold">{score} of {total}</p>
          <p className="mt-2 text-base">{score === total ? "Every answer correct." : score >= Math.ceil(total * 0.7) ? "A solid session." : "Each miss is a chance to learn. Your missed questions will come back."}</p>
          {session.locked ? course && <QuizGate questionsAnswered={results.length} onUnlocked={() => window.location.reload()} productKey={course.productKey} examType={course.courseKey} diagnosticAvailable={false} previewName="Quick 10 questions" backPath={dashboardHref} />
            : <><NextStepCard courseKey={session.courseKey} className="mt-6"
                repeat={firstAttemptsOnly ? undefined : {
                  type: sessionLength === 1 ? "question-of-the-day" : "quick-10", start: repeatRound,
                }} /><div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={repeatRound} className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">{firstAttemptsOnly ? tr("Try more unanswered questions", "Essayer d’autres questions sans réponse") : "Another Quick 10"}</button>
              <Link href={dashboardHref} className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold">Back to dashboard</Link>
            </div></>}
          <div className="mt-5"><ReviewButton examType={session.courseKey} feedbackType="quick10" /></div>
          <SuggestionInvitation courseKey={session.courseKey} source="quick10" />
          <ProductPulse courseKey={session.courseKey} source="quick10" />
        </section>}
        </div>
      </main>
      {tutorOpen && session && tutorQuestion && (
        <TutorPanelPlacement.Provider value="workspace">
          <div id="quick10-tutor" className="practice-tutor-slot">
            <AITutor key={tutorContextKey}
              // AITutor's legacy bank type requires answer fields. Do not invent
              // them for an unanswered Quick10 question; the runtime supports omissions.
              question={tutorQuestion as Question}
              userAnswer={reveal?.picked ?? pendingAnswer?.selectedIndex ?? null}
              history={[]} patternMode={false} onClose={dismissTutor} examType={session.courseKey} />
          </div>
        </TutorPanelPlacement.Provider>
      )}
    </div>
  );
}
