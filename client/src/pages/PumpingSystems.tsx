import { useGuideReturn } from "@/lib/guideReturn";
import { lazy, Suspense, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Box,
  Calculator,
  ChartSpline,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  GitFork,
  Sparkles,
  X,
} from "lucide-react";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import GuideStudyRecording from "@/components/GuideStudyRecording";
import { useGuideCourse } from "@/components/GuideNav";
import {
  getGuideResumeStep,
  useGuideProgress,
  useGuideOverview,
} from "@/hooks/useGuideProgress";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { LabIdentityBoundary } from "@/components/processLab/LabIdentityBoundary";
import { GUIDE_CHECKS } from "@/lib/guideChecks";
import { GUIDE_STEPS } from "@/lib/guideRegistry";
import { solve, type Settings } from "@shared/pumpHydraulics";
import {
  views,
  details,
  briefs,
  viewNames,
  type View,
} from "@shared/pumpLessons";
import Scene from "@/components/processLab/Scene";
import { Compare, Controls, Readings } from "@/components/pumping/Controls";
import Curve from "@/components/pumping/Curve";
import Diagnostics from "@/components/pumping/Diagnostics";
import { Affinity, MathNotes, notes } from "@/components/pumping/Study";
import {
  steps,
  readTrial,
  trialLink,
  type Step,
  type Trial,
} from "@/components/pumping/practice";
import { pins } from "@/components/pumping/pins";
import "@/components/processLab/ProcessLab.css";
import "@/components/pumping/Pumping.css";

const StudyQuestions = lazy(() => import("@/components/StudyQuestions"));
const Tutor = lazy(() => import("@/components/AITutor"));
const Quiz = lazy(() => import("@/components/pumping/Quiz"));
const noop = () => {};
const guide = "pumping-systems";
const fallback = (
  <p role="status" className="p-6">
    Loading…
  </p>
);
export default function PumpingSystems() {
  const search = useSearch(),
    params = new URLSearchParams(search);
  const host =
    typeof window === "undefined" ? undefined : window.location.hostname;
  const trial = readTrial(search, getGuideResumeStep(guide, [...steps]));
  usePageMeta({
    title: "Pumping Systems | Operator lab",
    description:
      "Explore a 3D pump station and compare flow, head, suction margin and power. Investigate simulated faults and practise exam questions.",
    noindex: !!search,
  });
  if (params.get("quiz") === "1")
    return (
      <Suspense fallback={fallback}>
        <Quiz key={search} search={search} trial={trial} host={host} />
      </Suspense>
    );
  return <Lab key={search} first={trial} search={search} host={host} />;
}

function Lab({
  first,
  search,
  host,
}: {
  first: Trial;
  search: string;
  host?: string;
}) {
  const guideList = useGuideReturn();
  const t = useT();
  const [step, setStep] = useState<Step>(first.step);
  const [view, setView] = useState<View>(first.view);
  const [part, pick] = useState<number | null>(first.part);
  const [s, update] = useState<Settings>(first.s);
  const [cut, setCut] = useState(true);
  const [paused, pause] = useState(
    () =>
      typeof matchMedia !== "undefined" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [hover, highlight] = useState<number | null>(null);
  const [tutor, ask] = useState(false);
  const [checking, check] = useState(false);
  const top = useRef<HTMLDivElement>(null),
    article = useRef<HTMLDivElement>(null);
  const progress = useGuideProgress(guide, steps.length, step);
  const { sessionOnly } = useGuideOverview();
  const {
    isUS: us,
    link,
    course,
    practice,
    originCourse,
  } = useGuideCourse(guide, step, progress);
  const tutorCourse = originCourse ?? course;
  const v = solve(s);
  const info = part == null ? null : details[view][part];
  const [name, description] = briefs[view];
  const tab = steps.indexOf(step);
  const checkpoint = GUIDE_STEPS[guide][step].label;
  const quiz = trialLink(
    search,
    { s, step, view, part },
    true,
    host,
    us ? course?.courseKey : undefined
  );
  const state = { s, us, update };
  const tabs = [
    [t("Station", "Station"), Box],
    [t("Curves", "Courbes"), ChartSpline],
    [t("Compare", "Comparer"), GitFork],
    [t("Exam prep", "Révision"), Calculator],
  ] as const;
  const labels = [
    t("Station", "Station"),
    t("Pump", "Pompe"),
    t("Drive", "Moteur"),
    t("Discharge", "Refoulement"),
  ];
  function bring(el: typeof top) {
    requestAnimationFrame(() => {
      el.current?.focus({ preventScroll: true });
      el.current?.scrollIntoView({ block: "start" });
    });
  }
  function chooseStep(id: Step, scroll = false) {
    setStep(id);
    pick(null);
    highlight(null);
    setCut(true);
    check(false);
    if (id === "config") setView("station");
    if (scroll) bring(top);
  }
  function openView(id: View, index: number | null = null) {
    setView(id);
    pick(index);
    highlight(null);
    setCut(true);
  }
  function inspect(index: number) {
    setCut(true);
    pick(index);
    if (window.innerWidth <= 880) bring(article);
  }
  function nextPart() {
    if (
      part != null &&
      part === details[view].length - 1 &&
      step === "cutaway"
    ) {
      const next = views[(views.indexOf(view) + 1) % views.length];
      openView(next, 0);
      if (window.innerWidth <= 880) bring(top);
    } else inspect(part == null ? 0 : (part + 1) % details[view].length);
  }
  function apply(settings: Settings, id: View, index: number) {
    update(settings);
    setStep("cutaway");
    check(false);
    openView(id, index);
    bring(top);
  }
  const status = (
    <div className="pl-row rig-progress">
      <span className="pl-count">
        {tab + 1} / 4 · {checkpoint}
      </span>
      <button
        className="pl-icon"
        aria-label={t("Bookmark topic", "Enregistrer le sujet")}
        aria-pressed={progress.isCurrentBookmarked}
        onClick={() => progress.toggleBookmark(step)}
      >
        <Bookmark
          fill={progress.isCurrentBookmarked ? "currentColor" : "none"}
        />
      </button>
    </div>
  );
  const tutorLink =
    tutorCourse?.examFamily === "qc-state" ? null : (
      <button className="pl-text pl-ask" onClick={() => ask(true)}>
        <Sparkles />
        {t("Ask AI Tutor", "Demander au tuteur IA")}
      </button>
    );
  const lesson = (
    <section className="pl-card rig-lesson" lang="en">
      {status}
      <h2>{info?.[0] ?? name}</h2>
      <p>{info?.[1] ?? description}</p>
      {info && (
        <div className="pl-note">
          <b>
            <Activity />
            Operator check
          </b>
          {info[2]}
        </div>
      )}
      <div className="pl-row">
        {tutorLink}
        <button className="pl-text" onClick={nextPart}>
          {part == null
            ? "Inspect parts"
            : part === details[view].length - 1 && step === "cutaway"
              ? "Next assembly"
              : "Next part"}
          <ChevronRight />
        </button>
      </div>
    </section>
  );
  const controls = <Controls {...state} />;
  const chart = (
    <div className="pl-card rig-chart">
      {step === "curves" && (
        <div className="pl-row rig-chart-head">
          <h2>Performance curves</h2>
          <span className="pl-count">{us ? "US units" : "SI units"}</span>
        </div>
      )}
      <Curve s={s} us={us} />
    </div>
  );
  return (
    <QuizWorkspacePage
      currentPath="/pumping"
      className="process-lab pump-lab"
      title={t("Pumping systems", "Systèmes de pompage")}
      subtitle={t(
        "Study guides  /  Operator lab",
        "Guides  /  Laboratoire en anglais"
      )}
      navigation={
        <nav
          className="pl-nav"
          aria-label={t("Pumping topics", "Sujets de pompage")}
        >
          <div className="pl-switch">
            {steps.map((id, i) => {
              const [label, Icon] = tabs[i];
              return (
                <button
                  key={id}
                  aria-pressed={id === step}
                  onClick={() => chooseStep(id)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </div>
          <Link className="pl-primary" href={quiz}>
            <ClipboardCheck />
            {t("Practice quiz", "Quiz")}
          </Link>
        </nav>
      }
    >
      <div className="pl-body">
        <div ref={top} tabIndex={-1} className="rig-top">
          {step === "cutaway" && (
            <div
              className="rig-views"
              role="group"
              aria-label="Equipment views"
            >
              {views.map((id, i) => (
                <button
                  key={id}
                  aria-pressed={id === view}
                  onClick={() => openView(id)}
                >
                  <img alt="" src={"/process-lab/rig" + id + ".webp"} />
                  <span>{labels[i]}</span>
                </button>
              ))}
            </div>
          )}
          {step === "tips" ? (
            <>
              <Affinity us={us} />
              <div className="rig-notes">
                {notes.map(([n, label, detail]) => (
                  <article className="pl-card" key={n}>
                    <span className="pl-tag">Exam point {n}</span>
                    <h3>{label}</h3>
                    <p>{detail}</p>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="pl-grid">
                {step === "curves" ? (
                  chart
                ) : (
                  <Scene
                    key={view}
                    plant="field"
                    unit="pump"
                    rig={{
                      view,
                      name: viewNames[view],
                      labels: details[view].map(i => i[0]),
                      anchors: pins[view],
                    }}
                    selected={part}
                    frame={{
                      cut,
                      paused,
                      layer: 0,
                      drop: -1,
                      flow: 6000,
                      rigState: {
                        ...s,
                        flow: v.flow,
                        head: v.head,
                        suctionLoss: v.suctionLoss,
                        cavitating: v.cavitating,
                      },
                    }}
                    onPin={inspect}
                    onLayer={noop}
                    onPause={() => pause(!paused)}
                    onCut={c => {
                      setCut(c);
                      if (!c) pick(null);
                    }}
                    home={noop}
                    onMarkers={noop}
                    highlight={hover}
                    onHighlight={highlight}
                  />
                )}
                <div className="rig-side" ref={article} tabIndex={-1}>
                  {info && step !== "curves" ? (
                    <>
                      <button
                        className="pl-text rig-back"
                        onClick={() => {
                          pick(null);
                          if (window.innerWidth <= 880) bring(top);
                        }}
                      >
                        <ArrowLeft />
                        Station controls
                        <X />
                      </button>
                      {lesson}
                    </>
                  ) : (
                    controls
                  )}
                </div>
              </div>
              <Readings s={s} us={us} />
              {step === "config" && <Compare {...state} />}
              {step === "curves" ? (
                <div className="pl-card rig-study">
                  <MathNotes s={s} us={us} />
                  <Affinity us={us} />
                </div>
              ) : (
                <div className="rig-lower">
                  {info ? (
                    controls
                  ) : step === "config" ? (
                    <div className="pl-card">
                      <MathNotes s={s} us={us} />
                    </div>
                  ) : (
                    lesson
                  )}
                  {chart}
                </div>
              )}
            </>
          )}
        </div>
        <div className="pl-card rig-track">
          <div className="pl-row">
            {(step === "tips" ||
              step === "curves" ||
              (step === "config" && !info)) &&
              status}
            <span>
              {progress.record.completedStepIds.length} / 4{" "}
              {t("complete", "terminés")}
            </span>
            {step === "curves" && tutorLink}
            <button
              className="pl-text"
              aria-expanded={checking}
              aria-controls="pump-check"
              onClick={() => check(!checking)}
            >
              {checking
                ? t("Close question", "Fermer la question")
                : t("Practise this topic", "Exercice ciblé")}
            </button>
            <button
              className="pl-text"
              aria-pressed={progress.isCurrentComplete}
              onClick={() => progress.toggleComplete(step)}
            >
              <CheckCircle2 />
              {progress.isCurrentComplete
                ? t("Completed", "Terminé")
                : t("Mark complete", "Marquer comme terminé")}
            </button>
          </div>
          <div className="pl-row">
            {tab > 0 && (
              <button
                className="pl-icon"
                aria-label="Previous topic"
                onClick={() => chooseStep(steps[tab - 1], true)}
              >
                <ChevronLeft />
              </button>
            )}
            {tab < 3 ? (
              <button
                className="pl-primary"
                onClick={() => chooseStep(steps[tab + 1], true)}
              >
                {tabs[tab + 1][0]}
                <ArrowRight />
              </button>
            ) : (
              <Link className="pl-primary" href={quiz}>
                Start quiz
                <ArrowRight />
              </Link>
            )}
          </div>
        </div>
        <div id="pump-check" hidden={!checking}>
          {checking && (
            <div className="pl-card rig-question" lang="en">
              <Suspense fallback={fallback}>
                <StudyQuestions
                  key={step}
                  pool={[GUIDE_CHECKS[guide][step]]}
                  topics={[checkpoint]}
                  title={checkpoint}
                  retry="Try again"
                />
              </Suspense>
            </div>
          )}
        </div>
        <Diagnostics us={us} apply={apply} />
        <section className="pl-card rig-links">
          <div className="pl-row">
            <Link href={link("/guides")} state={{ guideList }}>
              <ArrowLeft /> {t("All study guides", "Tous les guides")}
            </Link>
            <a href={link("/distribution-guide")}>Water distribution</a>
            <a href={link("/collection-guide")}>Wastewater collection</a>
            <a href={link("/process-lab")}>
              Treatment lab
              <ArrowRight />
            </a>
          </div>
          {practice}
          <LabIdentityBoundary onRetire={() => ask(false)}>
            <GuideStudyRecording
              preferredCourse={tutorCourse?.courseKey}
              topic={"Pumping systems · " + checkpoint}
              unitsCompleted={progress.record.completedStepIds.length}
            />
            {tutor && (
              <Suspense fallback={fallback}>
                <Tutor
                  question={null}
                  userAnswer={null}
                  history={[]}
                  patternMode={false}
                  examType={
                    tutorCourse?.courseKey ??
                    (us ? "us-class1-water" : "class1-water")
                  }
                  onClose={() => ask(false)}
                  lab={{
                    focus: {
                      unit: "pump",
                      flow: 6000,
                      us,
                      pumping: { ...s, view, index: part ?? undefined },
                    },
                    title: "Pumping systems",
                    label: info?.[0] ?? viewNames[view],
                    introduction: info?.[1] ?? description,
                  }}
                />
              </Suspense>
            )}
          </LabIdentityBoundary>
        </section>
        <p className="rig-disclaimer">
          {sessionOnly ? "Progress is saved for this session only. " : ""}
          Simulated water station ·{" "}
          {us ? "US units. The instrument face reads L/s." : "SI units."} Speed
          and travel are slowed for study. Curves show nominal performance
          without cavitation losses. Always follow approved site procedures.
        </p>
      </div>
    </QuizWorkspacePage>
  );
}
