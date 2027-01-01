import { useGuideReturn } from "@/lib/guideReturn";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CircleHelp,
  ClipboardCheck,
  Gauge,
  Waves,
  Clock,
  Droplets,
  FlaskConical,
  Calculator,
  X,
  RotateCcw,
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

import { equipment, chemicals as topics } from "@shared/dosingLesson";
import {
  calculate,
  defaults,
  products,
  type Chemical as Topic,
  type Settings,
  type Fault,
} from "@shared/dosing";
import { units, inventory, num } from "@shared/dosingUnits";
import { jarDose, stationStart } from "@/components/jarTest/handoff";
import { pins } from "@/components/dosing/pins";
import { Panel, Basis } from "@/components/dosing/Panel";
import Cases from "@/components/dosing/Cases";
import Calibration from "@/components/dosing/Calibration";
import { Calculators } from "@/components/dosing/Calculators";
import "@/components/processLab/ProcessLab.css";
import "@/components/instrumentation/Control.css";
import "@/components/dosing/Dosing.css";
const Quiz = lazy(() => import("@/components/dosing/Quiz"));
const Tutor = lazy(() => import("@/components/AITutor"));
const StudyQuestions = lazy(() => import("@/components/StudyQuestions"));
const noop = () => {};
const labels = equipment.map(row => row[1]);
const fallback = (
  <p className="p-6" role="status">
    Loading…
  </p>
);
const guide = "chemical-feed";
const description =
  "Inspect a chemical dosing station, practise a timed pump test and diagnose feed faults for five different products.";
function readPart(p: URLSearchParams) {
  const id = p.get("part") ?? "";
  return p.getAll("part").length === 1 && /^[0-6]$/.test(id)
    ? Number(id)
    : null;
}
export default function ChemCalc() {
  const guideList = useGuideReturn();
  const t = useT(),
    search = useSearch(),
    params = new URLSearchParams(search);
  const quiz = params.get("quiz") === "1";
  const requested = topics.find(k => k === params.get("step"));

  const [s, set] = useState(() =>
    stationStart(
      requested ??
        (getGuideResumeStep(guide, [...topics]) as Topic | null) ??
        "chlorine",
      params
    )
  );
  const topic = s.chemical;
  const [part, selectPart] = useState<number | null>(() => readPart(params));
  const [testing, test] = useState(false);
  const [clock, tick] = useState({ elapsed: 0, run: false });
  const { elapsed, run } = clock;
  function update(elapsed: number, run: boolean) {
    tick({ elapsed, run: run && elapsed < 60 });
  }
  const [display, setDisplay] = useState<boolean | null>(null);
  const [revision, bump] = useState(0);
  const [paused, pause] = useState(
    () =>
      typeof matchMedia !== "undefined" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [cut, setCut] = useState(true);
  const [hover, highlight] = useState<number | null>(null);
  const [checking, check] = useState(false);
  const [asking, ask] = useState(false);

  const top = useRef<HTMLDivElement>(null),
    controls = useRef<HTMLDivElement>(null),
    note = useRef<HTMLDivElement>(null),
    calculator = useRef<HTMLDivElement>(null),
    cases = useRef<HTMLDivElement>(null);
  const progress = useGuideProgress(guide, 5, topic);
  const { sessionOnly } = useGuideOverview();
  const { link, course, practice, isUS, originCourse } = useGuideCourse(
    guide,
    topic,
    progress
  );
  const preferred = originCourse ?? course;
  const labQuery = new URLSearchParams(link("/lab").split("?")[1]);
  if (preferred && isUS && !labQuery.has("course"))
    labQuery.set("course", preferred.courseKey);
  const jarLab = labQuery.size ? "/lab?" + labQuery : "/lab";
  labQuery.set("tab", "residual");
  const residualLab = "/lab?" + labQuery;
  const us = display ?? isUS;
  const [entry, setEntry] = useState(search);
  if (entry !== search) {
    setEntry(search);
    if (quiz && run) update(elapsed, false);
    if (requested && (requested !== topic || jarDose(params) !== null)) {
      set(stationStart(requested, params));
      test(false);
      update(0, false);
    }
    selectPart(readPart(params));
    ask(false);
    check(false);
    highlight(null);
  }
  usePageMeta({
    title: "Chemical Feed & Dosing Systems | Operator Lab",
    description,
    noindex: quiz,
  });
  useEffect(() => {
    if (!run || quiz) return;
    function stop() {
      if (document.hidden) tick(c => ({ ...c, run: false }));
    }
    stop();
    document.addEventListener("visibilitychange", stop);
    const timer = window.setInterval(
      () =>
        tick(c =>
          c.run ? { elapsed: c.elapsed + 1, run: c.elapsed < 59 } : c
        ),
      100
    );
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [run, quiz]);
  function href(
    test: boolean,
    step: Topic = topic,
    index: number | null = part
  ) {
    const p = new URLSearchParams(link("/chem-calc", true, step).split("?")[1]);
    if (preferred && isUS && !p.has("course"))
      p.set("course", preferred.courseKey);
    if (index !== null) p.set("part", String(index));
    if (test) p.set("quiz", "1");
    return "/chem-calc?" + p;
  }
  if (quiz)
    return (
      <Suspense fallback={fallback}>
        <Quiz href={href} />
      </Suspense>
    );

  const stepIndex = topics.indexOf(topic),
    stepLabel = GUIDE_STEPS[guide][topic].label;
  const r = calculate(s),
    u = units(us);
  function focus(ref: typeof top, block: ScrollLogicalPosition = "start") {
    // Existing sections can take focus immediately. A deferred focus could
    // otherwise interrupt typing in the calculator after keyboard navigation.
    function move() {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView({ block });
    }
    if (ref.current) move();
    else requestAnimationFrame(move);
  }

  function change(next: Topic, scroll = false, fault: Fault = "normal") {
    set({ ...defaults(next), fault });
    update(0, false);
    test(false);
    ask(false);
    check(false);
    highlight(null);
    selectPart(null);
    setCut(true);
    bump(n => n + 1);
    if (scroll) focus(top);
  }
  function patch(p: Partial<Settings>) {
    set(c => ({ ...c, ...p }));
    update(0, false);
    ask(false);
    bump(n => n + 1);
  }
  function calibrate(active: boolean) {
    test(active);
    ask(false);
    update(0, false);
    selectPart(null);
    highlight(null);
    setCut(true);
    focus(controls, "nearest");
  }
  function inspect(index: number | null) {
    setCut(true);
    selectPart(index);
    highlight(null);
    ask(false);
    if (index !== null) focus(note, "nearest");
  }

  const tip = part === null ? null : equipment[part];
  const meters = [
    [Waves, "Water flow", u.water(s.flow), "Main line", 6],
    [Gauge, "Pressure", u.pressure(r.pressure), "Pump discharge", 4],
    [
      FlaskConical,
      "Day tank",
      u.stock(inventory(s) * 10),
      inventory(s) + "% full",
      0,
    ],
    [
      Clock,
      "Time to empty",
      r.remaining === null ? "—" : num(r.remaining, 1) + " h",
      "At this feed rate",
      0,
    ],
  ] as const;
  const tutor =
    preferred?.examFamily === "qc-state" ? null : (
      <button className="pl-text pl-ask" onClick={() => ask(true)}>
        <Sparkles />
        {t("Ask AI Tutor", "Demander au tuteur IA")}
      </button>
    );

  return (
    <QuizWorkspacePage
      className="process-lab inst-lab dose-lab"
      currentPath="/chem-calc"
      title={t(
        "Chemical feed & dosing systems",
        "Alimentation et dosage des produits chimiques"
      )}
      subtitle={t(
        "Study guides  /  Operator lab",
        "Guides  /  Laboratoire en anglais"
      )}
      navigation={
        <nav className="pl-nav" aria-label="Dosing activities">
          <div className="pl-switch">
            <button
              aria-pressed={!testing}
              onClick={() => {
                if (testing) calibrate(false);
                focus(top);
              }}
            >
              <Droplets />
              Station
            </button>
            <button
              aria-pressed={testing}
              onClick={() =>
                testing ? focus(controls, "nearest") : calibrate(true)
              }
            >
              <Gauge />
              Calibration
            </button>
            <button onClick={() => focus(calculator)}>
              <Calculator />
              Calculators
            </button>
            <button onClick={() => focus(cases)}>
              <BookOpen />
              Scenarios
            </button>
          </div>
          <Link className="pl-primary" href={href(true)}>
            <ClipboardCheck />
            {t("Practice quiz", "Quiz")}
          </Link>
        </nav>
      }
    >
      <div className="pl-body" ref={top} tabIndex={-1} lang="en">
        {topic === "alum" && jarDose(params) === s.dose && (
          <p className="pl-card p-3 mb-3">
            Jar test · {s.dose} mg/L as dry alum. This simulator uses liquid
            stock and a separate pump. Confirm the delivered dose and check pump
            capacity. <Link href={jarLab}>Jar test</Link>
          </p>
        )}
        <div className="ic-strip dose-strip">
          <div className="dose-presets" role="group" aria-label="Chemical">
            {topics.map(k => (
              <button
                key={k}
                aria-pressed={k === topic}
                onClick={() => {
                  if (k !== topic) change(k);
                }}
              >
                {products[k].name}
              </button>
            ))}
          </div>
          <div className="ic-sim-buttons">
            <button className="pl-text ic-jump" onClick={() => focus(controls)}>
              Controls ↓
            </button>
            <div className="ic-rate" role="group" aria-label="Display units">
              <button aria-pressed={!us} onClick={() => setDisplay(false)}>
                Metric
              </button>
              <button aria-pressed={us} onClick={() => setDisplay(true)}>
                US
              </button>
            </div>
            <button
              className="pl-icon"
              aria-label="Reset"
              onClick={() => change(topic)}
            >
              <RotateCcw />
              Reset
            </button>
          </div>
        </div>
        <div className="ic-layout">
          <div className="ic-stage">
            <Scene
              plant="field"
              unit="laboratory"
              rig={{
                view: "skid",
                name: "Chemical feed station",
                labels,
                anchors: pins.skid,
              }}
              selected={part}
              frame={{
                paused: testing ? !run : paused,
                cut,
                layer: 0,
                drop: -1,
                flow: 6000,
                skidState: {
                  ...s,
                  ...r,
                  fill: inventory(s),
                  testing,
                  columnFill: (1800 - (r.feed * elapsed) / 3.6) / 20,
                  pressurePct: (r.pressure / 6) * 100,
                },
              }}
              onPin={inspect}
              onLayer={noop}
              onPause={() =>
                testing
                  ? update(elapsed === 60 ? 0 : elapsed, !run)
                  : pause(!paused)
              }
              onCut={v => {
                setCut(v);
                if (!v) selectPart(null);
              }}
              home={noop}
              highlight={hover}
              onHighlight={highlight}
              onMarkers={noop}
            />
            <div className="ic-meters">
              {meters.map(([Icon, label, value, caption, index]) => (
                <button key={label} onClick={() => inspect(index)}>
                  <span>
                    <Icon />
                    {label}
                  </span>
                  <strong>{value}</strong>
                  <small>{caption}</small>
                </button>
              ))}
            </div>
          </div>
          <div ref={controls} tabIndex={-1} className="ic-side ic-anchor">
            {testing ? (
              <Calibration
                key={revision}
                s={s}
                us={us}
                elapsed={elapsed}
                run={run}
                update={update}
                close={() => calibrate(false)}
              />
            ) : (
              <Panel
                s={s}
                us={us}
                change={patch}
                calibrate={() => calibrate(true)}
              />
            )}
          </div>
        </div>
        {tip && part !== null && (
          <div ref={note} tabIndex={-1} className="ic-anchor">
            <section className="ic-note pl-card">
              <div className="ic-flex">
                <span className="ic-code">
                  {tip[0]} · {part + 1} / {equipment.length}
                </span>
                <button
                  className="pl-icon"
                  aria-label="Close inspection"
                  onClick={() => inspect(null)}
                >
                  <X />
                </button>
              </div>
              <h2>{tip[1]}</h2>
              <p>{tip[2]}</p>
              <div className="ic-flex">
                <p>
                  <b>Try this. </b>
                  {tip[3]}
                </p>
                <button
                  className="pl-text"
                  onClick={() => inspect((part + 1) % equipment.length)}
                >
                  Next component <ArrowRight />
                </button>
              </div>
            </section>
          </div>
        )}
        <Basis s={s} us={us} change={patch} />
        <div ref={calculator} tabIndex={-1} className="ic-anchor">
          <Calculators chemical={topic} />
        </div>
        <div ref={cases} tabIndex={-1} className="ic-anchor">
          <Cases
            key={topic}
            chemical={topic}
            us={us}
            load={fault => change(topic, true, fault)}
          />
        </div>
        <section className="pl-card ic-study">
          <div className="ic-flex">
            <div className="ic-flex">
              <span className="ic-code">
                {progress.record.completedStepIds.length}/5 complete ·{" "}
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
            {stepIndex < topics.length - 1 ? (
              <button
                className="pl-primary"
                onClick={() => change(topics[stepIndex + 1], true)}
              >
                {products[topics[stepIndex + 1]].name}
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
            <Link href={jarLab}>Jar test</Link>
            <Link href={residualLab}>Chlorine residual</Link>
            <a href={link("/process-lab")}>Treatment lab</a>
            <a href={link("/instrumentation")}>
              Process control <ArrowRight />
            </a>
          </div>
          {practice}
          <LabIdentityBoundary onRetire={() => ask(false)}>
            <GuideStudyRecording
              preferredCourse={preferred?.courseKey}
              topic={"Chemical feed · " + stepLabel}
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

                      dosing: { ...s, index: part ?? undefined },
                    },
                    title: "Chemical feed · " + stepLabel,
                    label: tip?.[1] ?? stepLabel,
                    introduction: tip?.[2] ?? products[topic].lesson,
                  }}
                />
              </Suspense>
            )}
          </LabIdentityBoundary>
        </section>
        <p className="ic-foot">
          {sessionOnly ? "Progress is saved for this session only. " : ""}
          Training only. Each product represents a separate, dedicated system.
          Never mix chemicals based on this simulation. Use your site procedures
          and product safety data sheets.
        </p>
      </div>
    </QuizWorkspacePage>
  );
}
