import { useGuideReturn } from "@/lib/guideReturn";
import {
  lazy,
  memo,
  Suspense,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link, useSearch } from "wouter";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  FastForward,
  Gauge,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import { useGuideCourse } from "@/components/GuideNav";
import GuideStudyRecording from "@/components/GuideStudyRecording";
import { LabIdentityBoundary } from "@/components/processLab/LabIdentityBoundary";
import Scene from "@/components/processLab/Scene";
import {
  getGuideResumeStep,
  useGuideProgress,
  useGuideOverview,
} from "@/hooks/useGuideProgress";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { GUIDE_STEPS } from "@/lib/guideRegistry";
import { GUIDE_CHECKS } from "@/lib/guideChecks";
import {
  equipment,
  lessonTopics,
  topics,
  type Topic,
} from "@shared/controlLesson";
import { alarms, type Fault } from "@shared/levelControl";
import {
  current,
  reduce,
  startup,
  clock,
} from "@/components/instrumentation/console";
import {
  Faceplate,
  Meters,
  EquipmentNote,
  AlarmPanel,
  Tuning,
  Calibration,
} from "@/components/instrumentation/Faceplate";
import Historian from "@/components/instrumentation/Historian";
import { pins } from "@/components/instrumentation/pins";
import {
  ExamNotes,
  InstrumentLibrary as Library,
  SignalPath as PathDiagram,
} from "@/components/instrumentation/Reference";
import Exercises from "@/components/instrumentation/Exercises";
import "@/components/processLab/ProcessLab.css";
import "@/components/instrumentation/Control.css";

const InstrumentLibrary = memo(Library);
const SignalPath = memo(PathDiagram);
const Quiz = lazy(() => import("@/components/instrumentation/Quiz"));
const Tutor = lazy(() => import("@/components/AITutor"));
const StudyQuestions = lazy(() => import("@/components/StudyQuestions"));
const noop = () => {};
const labels = equipment.map(row => row[1]);
const fallback = (
  <p className="p-6" role="status">
    Loading…
  </p>
);
const guide = "instrumentation";
const description =
  "Run a simulated SCADA panel, inspect a 3D tank station, tune a level controller, diagnose alarms and practise transmitter calibration.";
function readPart(p: URLSearchParams) {
  const id = p.get("part") ?? "";
  return p.getAll("part").length === 1 && /^[0-6]$/.test(id)
    ? Number(id)
    : null;
}
export default function ProcessControl() {
  const guideList = useGuideReturn();
  const t = useT(),
    search = useSearch(),
    params = new URLSearchParams(search);
  const quiz = params.get("quiz") === "1";
  const requested = topics.find(k => k === params.get("step"));
  const [topic, setTopic] = useState<Topic>(
    () =>
      requested ??
      (params.get("resume") === "1"
        ? (getGuideResumeStep(guide, [...topics]) as Topic)
        : null) ??
      "scada"
  );
  const [part, selectPart] = useState<number | null>(() => readPart(params));
  const [run, dispatch] = useReducer(reduce, undefined, startup);
  const [paused, pause] = useState(
    () =>
      typeof matchMedia !== "undefined" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [rate, setRate] = useState(1);
  const [cut, setCut] = useState(true);
  const [hover, highlight] = useState<number | null>(null);
  const [checking, check] = useState(false);
  const [asking, ask] = useState(false);
  const [revision, bump] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );
  const top = useRef<HTMLDivElement>(null),
    note = useRef<HTMLDivElement>(null),
    controls = useRef<HTMLDivElement>(null),
    alarm = useRef<HTMLDivElement>(null);
  const progress = useGuideProgress(guide, 4, topic);
  const { sessionOnly } = useGuideOverview();
  const {
    link,
    course,
    practice,
    isUS: us,
    originCourse,
  } = useGuideCourse(guide, topic, progress);
  const preferred = originCourse ?? course;
  const labQuery = new URLSearchParams(link("/lab").split("?")[1]);
  if (preferred && us && !labQuery.has("course")) labQuery.set("course", preferred.courseKey);
  labQuery.set("tab", "probes");
  const onPanel = topic !== "tips",
    s = current(run);
  const [entry, setEntry] = useState(search);
  if (entry !== search) {
    setEntry(search);
    if (requested) setTopic(requested);
    selectPart(readPart(params));
    ask(false);
    check(false);
    highlight(null);
  }
  usePageMeta({
    title: "Process Control & Instrumentation | SCADA Lab",
    description,
    noindex: quiz,
  });
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  const running = onPanel && visible && !paused && !quiz;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(
      () => dispatch({ type: "tick", count: 1 }),
      1000 / rate
    );
    return () => window.clearInterval(timer);
  }, [running, rate]);
  function href(
    test: boolean,
    step: Topic = topic,
    index: number | null = part
  ) {
    const p = new URLSearchParams(
      link("/instrumentation", true, step).split("?")[1]
    );
    if (preferred && us && !p.has("course"))
      p.set("course", preferred.courseKey);
    if (index !== null) p.set("part", String(index));
    if (test) p.set("quiz", "1");
    return "/instrumentation?" + p;
  }
  if (quiz)
    return (
      <Suspense fallback={fallback}>
        <Quiz href={href} />
      </Suspense>
    );
  const tabs = [
    [t("SCADA", "SCADA"), Monitor],
    [t("Instruments", "Instruments"), Gauge],
    [t("PID control", "Régulation PID"), SlidersHorizontal],
    [t("Exam prep", "Révision"), BookOpen],
  ] as const;
  const stepIndex = topics.indexOf(topic),
    stepLabel = GUIDE_STEPS[guide][topic].label;
  const active = alarms(s),
    missing = active.filter(a => !run.acknowledged.includes(a.id));
  const panel = {
    s,
    us,
    send: (action: Parameters<typeof reduce>[1]) => {
      if (action.type === "calibrate") setCalibrated(true);
      if (action.type === "set" && action.patch.fault) setCalibrated(false);
      dispatch(action);
    },
  };
  const focus = (ref: typeof top, block: ScrollLogicalPosition = "start") =>
    requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView({ block });
    });
  function change(next: Topic, scroll = false) {
    setTopic(next);
    ask(false);
    check(false);
    highlight(null);
    selectPart(null);
    if (scroll) focus(top);
  }
  function inspect(index: number | null) {
    setCut(true);
    selectPart(index);
    highlight(null);
    ask(false);
    if (index !== null) focus(note, "nearest");
  }
  function restart(fault: Fault = "normal") {
    dispatch({ type: "start", fault });
    bump(n => n + 1);
    setShowLog(false);
    setCalibrated(false);
    ask(false);
    selectPart(null);
    setCut(true);
  }
  function load(fault: Fault) {
    restart(fault);
    change("scada", true);
    setRate(1);
    pause(true);
  }
  const tip = part === null ? null : equipment[part];
  const health = s.interlock
    ? "High-high trip"
    : s.measured === null
      ? "Signal lost"
      : s.fault === "trip"
        ? "Drive tripped"
        : active.length
          ? "Check readings"
          : s.speed < 0.05
            ? "Pump stopped"
            : "Pump running";
  const tutor =
    preferred?.examFamily === "qc-state" ? null : (
      <button className="pl-text pl-ask" onClick={() => ask(true)}>
        <Sparkles />
        {t("Ask AI Tutor", "Demander au tuteur IA")}
      </button>
    );
  return (
    <QuizWorkspacePage
      className="process-lab inst-lab"
      currentPath="/instrumentation"
      title={t(
        "Process control & instrumentation",
        "Contrôle des procédés et instrumentation"
      )}
      subtitle={t(
        "Study guides  /  Operator lab",
        "Guides  /  Laboratoire en anglais"
      )}
      navigation={
        <nav className="pl-nav" aria-label="Control topics">
          <div className="pl-switch">
            {topics.map((k, i) => {
              const [label, Icon] = tabs[i];
              return (
                <button
                  key={k}
                  aria-pressed={k === topic}
                  onClick={() => change(k)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </div>
          <Link className="pl-primary" href={href(true)}>
            <ClipboardCheck />
            {t("Practice quiz", "Quiz")}
          </Link>
        </nav>
      }
    >
      <div className="pl-body" ref={top} tabIndex={-1} lang="en">
        {onPanel ? (
          <>
            <div className="ic-strip">
              <div className="ic-flex">
                <span className={"ic-on" + (running ? "" : " paused")}>
                  <i />
                  {running ? "Simulating" : "Paused"}
                </span>
                <time>{clock(s.seconds)}</time>
                <span className="ic-strip-name">Millbrook · Tank 101</span>
                <button
                  className="pl-text ic-jump"
                  onClick={() => focus(controls)}
                >
                  Controls ↓
                </button>
              </div>
              <div className="ic-sim-buttons">
                <button
                  className="pl-icon ic-toggle"
                  onClick={() => pause(!paused)}
                >
                  {running ? <Pause /> : <Play />}
                  {running ? "Pause" : "Run"}
                </button>
                <button
                  className="pl-icon"
                  aria-label="Advance ten seconds"
                  title="Advance ten seconds"
                  onClick={() => {
                    dispatch({ type: "tick", count: 10 });
                    pause(true);
                  }}
                >
                  <FastForward />
                  +10 s
                </button>
                <div
                  className="ic-rate"
                  role="group"
                  aria-label="Simulation speed"
                >
                  {[1, 4, 10].map(n => (
                    <button
                      key={n}
                      aria-pressed={rate === n}
                      onClick={() => setRate(n)}
                    >
                      {n}×
                    </button>
                  ))}
                </div>
                <button
                  className="pl-icon"
                  title="Reset station"
                  aria-label="Reset station"
                  onClick={() => {
                    restart();
                    setRate(1);
                  }}
                >
                  <RotateCcw />
                </button>
              </div>
            </div>
            {topic === "instruments" && (
              <div className="ic-layout ic-tools">
                <InstrumentLibrary us={us} />
                <Calibration
                  key={revision + "-" + s.fault}
                  {...panel}
                  corrected={calibrated}
                />
              </div>
            )}
            {topic === "pid" && (
              <div className="ic-layout ic-tools">
                <Historian samples={run.samples} us={us} key={revision} />
                <Tuning {...panel} />
              </div>
            )}
            <div className="ic-layout">
              <div className="ic-stage">
                <Scene
                  plant="field"
                  unit="laboratory"
                  rig={{
                    view: "twin",
                    name: "Tank level station",
                    labels,
                    anchors: pins.twin,
                  }}
                  selected={part}
                  frame={{
                    paused: !running,
                    cut,
                    layer: 0,
                    drop: -1,
                    flow: 6000,
                    twinState: s,
                  }}
                  onPin={inspect}
                  onLayer={noop}
                  onPause={() => pause(!paused)}
                  onCut={v => {
                    setCut(v);
                    if (!v) selectPart(null);
                  }}
                  home={noop}
                  highlight={hover}
                  onHighlight={highlight}
                  onMarkers={noop}
                />
                <Meters s={s} us={us} pick={inspect} />
              </div>
              <div ref={controls} tabIndex={-1} className="ic-side ic-anchor">
                <Faceplate {...panel} />
                <button
                  className={"ic-status" + (active.length ? " warn" : "")}
                  onClick={() => {
                    setShowLog(false);
                    focus(alarm);
                  }}
                >
                  <Activity />
                  {health}
                  <span>
                    {missing.length
                      ? missing.length + " unacknowledged"
                      : active.length
                        ? "Acknowledged"
                        : "Alarms"}
                    <ChevronRight />
                  </span>
                </button>
              </div>
            </div>
            {part !== null && (
              <div ref={note} tabIndex={-1} className="ic-anchor">
                <EquipmentNote part={part} setPart={inspect} s={s} us={us} />
              </div>
            )}
            <div className="ic-layout ic-analysis">
              {topic === "pid" ? (
                <section className="pl-card ic-notes">
                  {" "}
                  <h2>How the loop responds</h2>
                  <p>
                    <b>P</b> reacts to the current error. A larger gain drives a
                    stronger response and can increase overshoot.
                  </p>
                  <p>
                    <b>I</b> accumulates error in time to correct persistent
                    offset. This model limits accumulation at command
                    saturation.
                  </p>
                  <p>
                    <b>D</b> resists rapid changes in measurement. Filtering
                    helps reduce sensitivity to noise.
                  </p>
                  <p>
                    Test one gain at a time. Compare settling time, offset and
                    overshoot on the trend.
                  </p>
                </section>
              ) : (
                <Historian samples={run.samples} us={us} key={revision} />
              )}
              <div className="ic-anchor" ref={alarm} tabIndex={-1}>
                <AlarmPanel
                  log={showLog}
                  show={setShowLog}
                  run={run}
                  send={panel.send}
                  calibration={() => {
                    change("instruments");
                    requestAnimationFrame(() =>
                      document
                        .querySelector(".ic-cal")
                        ?.scrollIntoView({ block: "center" })
                    );
                  }}
                />
              </div>
            </div>
            {topic === "scada" && <SignalPath />}
            <Exercises load={load} us={us} />
          </>
        ) : (
          <ExamNotes us={us} />
        )}
        <section className="pl-card ic-study">
          <div className="ic-flex">
            <div className="ic-flex">
              <span className="ic-code">
                {progress.record.completedStepIds.length}/4 complete ·{" "}
                {stepLabel}
              </span>
              <button
                className="pl-icon"
                aria-pressed={progress.isCurrentBookmarked}
                aria-label="Bookmark topic"
                onClick={() => progress.toggleBookmark(topic)}
              >
                <Bookmark
                  fill={progress.isCurrentBookmarked ? "currentColor" : "none"}
                />
              </button>
            </div>
            {tutor}
            <button
              className="pl-text"
              aria-expanded={checking}
              onClick={() => check(!checking)}
            >
              <CircleHelp />
              {checking ? "Close question" : "Practise this topic"}
            </button>
            <button
              className="pl-text"
              onClick={() => progress.toggleComplete(topic)}
              aria-pressed={progress.isCurrentComplete}
            >
              <Check />
              {progress.isCurrentComplete ? "Completed" : "Mark complete"}
            </button>
            {stepIndex < 3 ? (
              <button
                className="pl-primary"
                onClick={() => change(topics[stepIndex + 1], true)}
              >
                {tabs[stepIndex + 1][0]}
                <ArrowRight />
              </button>
            ) : (
              <Link className="pl-primary" href={href(true)}>
                Start quiz <ArrowRight />
              </Link>
            )}
          </div>
          {checking && (
            <Suspense fallback={fallback}>
              <StudyQuestions
                key={topic}
                title={stepLabel}
                topics={[stepLabel]}
                retry="Try again"
                pool={[GUIDE_CHECKS[guide][topic]]}
              />
            </Suspense>
          )}
        </section>
        <section className="pl-card ic-study">
          <div className="ic-flex">
            <Link href={link("/guides")} state={{ guideList }}>
              <ArrowLeft />
              {t("All study guides", "Tous les guides")}
            </Link>
            <a href={link("/pumping", true, "cutaway")}>Pumping systems</a>
            <a href={link("/process-lab")}>Treatment lab</a>
            <a href={"/lab?" + labQuery}>pH and conductivity</a>
            <a href={link("/chem-calc")}>
              Chemical feed <ArrowRight />
            </a>
          </div>
          {practice}
          <LabIdentityBoundary onRetire={() => ask(false)}>
            <GuideStudyRecording
              preferredCourse={preferred?.courseKey}
              topic={"Instrumentation · " + stepLabel}
              unitsCompleted={progress.record.completedStepIds.length}
            />
            {asking && (
              <Suspense fallback={fallback}>
                <Tutor
                  question={null}
                  userAnswer={null}
                  history={[]}
                  patternMode={false}
                  examType={
                    preferred?.courseKey ??
                    (us ? "us-class1-water" : "class1-water")
                  }
                  onClose={() => ask(false)}
                  lab={{
                    focus: {
                      unit: "laboratory",
                      flow: 6000,
                      us,
                      control: {
                        topic,
                        index: part ?? undefined,
                        mode: s.mode,
                        fault: s.fault,
                        setpoint: s.setpoint,
                        interlock: s.interlock,
                      },
                    },
                    title: "Process control · " + stepLabel,
                    label: tip?.[1] ?? stepLabel,
                    introduction: tip?.[2] ?? lessonTopics[topic],
                  }}
                />
              </Suspense>
            )}
          </LabIdentityBoundary>
        </section>
        <p className="ic-foot">
          {sessionOnly ? "Progress is saved for this session only. " : ""}
          Training simulation only. No connection to operating equipment. The
          opening trend shows a simulated 50% to 60% setpoint change. Reset
          starts a steady 60% run. Follow site procedures at your plant.
        </p>
      </div>
    </QuizWorkspacePage>
  );
}
