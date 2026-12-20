import { Link } from "wouter";
import { ArrowRight, BookOpen, ExternalLink, ListChecks } from "lucide-react";
import USPageLayout from "@/components/USPageLayout";
import USGuideQuiz from "./USGuideQuiz";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import { readGuidePractice, guidePracticeHref } from "@shared/usGuidePractice";
import WastewaterFlowLab from "@/components/WastewaterFlowLab";
import { usePageMeta } from "@/hooks/usePageMeta";
import { alaskaPondGuide } from "@/lib/alaskaPondGuide";
import { texasWastewaterSupplement } from "@/lib/texasWastewaterSupplement";
import { alaskaPondHref, resolveWastewaterLesson } from "@/lib/usWastewaterLesson";
import { usCataloguePassHref } from "@/lib/usCoursePass";
import { usCourseHref } from "@shared/usExamRouting";
import { usWastewaterCalculations } from "@shared/usWastewaterCalculations";
import { georgiaWastewater } from "@/lib/georgiaWastewater";
import { nevadaWastewater } from "@/lib/nevadaWastewater";
import { southCarolinaWastewater } from "@/lib/southCarolinaWastewater";
import { oregonWastewater } from "@/lib/oregonWastewater";
import { mississippiWastewater } from "@/lib/mississippiWastewater";
import { virginiaWastewater } from "@/lib/virginiaWastewater";
import { regionalWastewaterOutline, hasLocalWastewaterStudy } from "@shared/usWastewaterRegionalOutline";
import { usWastewaterOutline } from "@shared/usWastewaterOutline";
import "./USWastewaterLesson.css";

type Plan = NonNullable<ReturnType<typeof resolveWastewaterLesson>>;
type Note = { title: string; body: string; count?: number };

// Study objectives written against the separate TCEQ class outlines. No weights
// are inferred from the order or length of the published list.
const texasObjectives = {
  D: [
    ["Read a discharge permit", "Locate the sampling point, limit and reporting period. Distinguish a permit condition from a process target the plant sets internally."],
    ["Follow the flow", "Trace wastewater from the sewer to final discharge. Explain what screening, settling, biological treatment and disinfection each accomplish."],
    ["Check the units", "Calculate a tank volume, then convert cubic feet to gallons. Divide by the daily flow to estimate detention time."],
  ],
  C: [
    ["Trace a reported result", "Work from a lab record to the permit report. Check sample type, flow units and the averaging period before recording a value."],
    ["Connect tests to operations", "Compare settling observations and dissolved oxygen readings across shifts. Identify which result to verify before changing the process."],
    ["Combine calculation steps", "Convert a pump rate to daily gallons for its actual run time, then calculate the daily mass applied at a stated dose."],
  ],
  B: [
    ["Check staffing requirements", "Identify the facility category, then look up the operator license required. Review who can cover a shift and how the plant documents coverage."],
    ["Diagnose a process upset", "Compare influent load, clarifier observations and effluent tests. Explain how to distinguish a hydraulic surge from a solids handling problem."],
    ["Investigate dewatering", "Use feed flow and solids concentration to calculate daily dry solids. Compare that mass with the recovered cake and investigate a drop in capture."],
  ],
  A: [
    ["Review compliance decisions", "Trace a potential violation through the permit, operating records and applicable reporting rules. Identify responsibilities for review, notification and follow-up."],
    ["Evaluate a lab result", "Decide whether a change in reported performance could reflect sampling, preservation or analytical error. Identify the records that would resolve the question."],
    ["Compare alternatives", "Compare two solids handling options on a common dry-ton basis. Select the cost and operating data you actually need from the problem statement."],
  ],
  I: [
    ["Trace the collection system", "Follow flow from a service connection through a gravity main, wet well, pump and force main. Identify where a restriction could cause a backup."],
    ["Recognize hazards", "Identify traffic, atmospheric, electrical and biological hazards before a crew starts work. Explain when to stop and call the qualified team."],
    ["Estimate pumped volume", "Multiply a constant pump rate in gallons per minute by run time in minutes. Compare the result with the recorded daily total."],
  ],
  II: [
    ["Choose an inspection method", "Compare visual inspection, CCTV and flow monitoring for a recurring wet-weather problem. Explain what each method can establish."],
    ["Read the pump curve", "Find the operating point at the intersection of system and pump curves. Compare predicted flow with a measured drawdown test that accounts for inflow."],
    ["Check design constraints", "Locate Texas separation requirements for the proposed water and wastewater lines. Check pipe size, slope and the crossing detail against the applicable rule."],
  ],
  III: [
    ["Plan a rehabilitation project", "Compare inspection, cleaning and repair options using condition, service interruptions, crew hours, equipment and cost."],
    ["Evaluate station capacity", "Estimate wet-weather flow and compare it with the station curve. Explain why two pumps in parallel rarely deliver twice the single-pump rate."],
    ["Prepare a work plan", "Check staffing and licensing needs. Identify training, traffic control and inspection requirements, then assign responsibility for each check."],
  ],
};

const regionalStudies = {
  GA: georgiaWastewater, NV: nevadaWastewater, SC: southCarolinaWastewater,
  MS: mississippiWastewater, VA: virginiaWastewater, OR: oregonWastewater,
} as const;

function studyPlan(plan: Plan) {
  if (plan.kind === "pond") return {
    ...alaskaPondGuide, caption: "Alaska DEC · Separate credential", practice: "Pond operations",
    intro: alaskaPondGuide.eligibility, advice: alaskaPondGuide.nextStep,
  };
  const track = plan.stream === "wastewater-treatment" ? "Wastewater treatment" : "Wastewater collection";
  const title = track + " · " + plan.title;
  const program = plan.state.programs.find(item => item.stream === plan.stream)!;
  if (plan.kind === "texas") return {
    ...texasWastewaterSupplement(plan.grade), title, caption: "Texas · Independent exam prep", practice: "Texas operator decisions",
    intro: "Start with these three tasks, then check the full Class " + plan.grade + " outline. " +
      (plan.grade === "I" || plan.grade === "D" ? "This is the entry class for this stream." : "Review earlier classes in the same stream as well."),
    advice: "TCEQ requires a separate license application and approval to test. Echelon practice does not count toward required training hours.",
    scope: plan.scope,
    notes: texasObjectives[plan.grade].map(([title, body]) => ({ title, body })),
  };
  const code = plan.state.code;
  if (hasLocalWastewaterStudy(code)) {
    const study = regionalStudies[code][plan.course.courseKey];
    const outline = regionalWastewaterOutline(code, plan.course.courseKey);
    if (!study || !outline) return;
    const math = usWastewaterCalculations(plan.stream, plan.grade);
    const sources = [
      { title: outline.edition + " outline (PDF)", url: outline.url },
      ...study.sources,
      { title: "WPI formula and conversion tables", url: "https://gowpi.org/services/abc-testing/formula-conversion-tables/" },
    ];
    return {
      title, caption: plan.course.displayName,
      scope: study.scope, advice: study.advice, fieldNotes: study.notes,
      intro: "The " + outline.edition + " outline lists " + outline.calculations +
        " calculations within 100 scored questions. Confirm your exam edition before using these study targets. The practice mock can have a different mix.",
      sources: sources.filter((source, i) => sources.findIndex(other => other.url === source.url) === i),
      notes: outline.topics.map(topic => ({ title: topic.name, count: topic.count, body: topic.objective })),
      practice: plan.state.name + " decisions and US calculations",
      questions: [...study.questions, ...math.questions],
      topics: [...study.questions.map(q => q.topic), ...math.topics],
    };
  }
  const outline = usWastewaterOutline(plan.stream, plan.grade);
  const az = plan.state.code === "AZ";
  return {
    ...usWastewaterCalculations(plan.stream, plan.grade), title, caption: plan.course.displayName, practice: "US unit calculations",
    intro: "The 2025 WPI outline has 100 scored questions, including " + outline.calculations + " calculations. The numbers below describe the exam. Your practice mix can vary.",
    advice: az
      ? "GateWay lists three hours for 100 scored questions and up to 10 unscored items. Check your education and experience with ADEQ. Get prior approval to test early or skip a grade."
      : "Confirm your exam edition with Alaska DEC before using the 2025 outline. Provisional and Level 1 share the Level 1 exam. Levels 2–4 require a valid passing score one level below in the same field.",
    scope: "Use US customary or metric units on the 2025 WPI exam. This free set uses US units. The shared course bank also includes metric calculations and Canadian examples.",
    sources: [
      { title: "2025 WPI class outline (PDF)", url: outline.url },
      { title: "WPI formula and conversion tables", url: "https://gowpi.org/services/abc-testing/formula-conversion-tables/" },
      ...(az ? [{ title: "GateWay exam instructions", url: "https://sites.google.com/gatewaycc.edu/adeq-water-operator-cert/home/about-the-exam" }] : []),
      { title: program.authorityName, url: program.authorityUrl },
    ],
    notes: outline.topics.map(topic => ({ title: topic.name, count: topic.count, body: topic.objective })),
  };
}

export default function USWastewaterLesson({ search }: { search: string }) {
  const plan = resolveWastewaterLesson(new URLSearchParams(search));
  const lesson = plan && studyPlan(plan);
  usePageMeta({
    title: (lesson?.title ?? "Choose a wastewater exam") + " | Echelon Institute",
    description: lesson?.scope ?? "Choose a state, wastewater stream and exam level.",
    noindex: true,
  });
  if (!plan || !lesson) return <USPageLayout><main className="us-main">
    <h1>Choose a wastewater exam</h1>
    <p role="alert">We couldn’t match this study link to a state, stream and exam. Check your exam notice and select your course again.</p>
    <Link className="us-action" href="/us/courses">Find a course</Link>
  </main></USPageLayout>;

  const notes: Note[] = lesson.notes;
  const course = plan.kind !== "pond" ? plan.course : undefined;
  const practice = course && usCourseHref(course, "practice", plan.state.code);
  const back = course ? usCataloguePassHref(course, plan.state) : "/us/states/alaska?stream=wastewater-treatment";
  if (readGuidePractice(search) === 1) return <USGuideQuiz key={search} title={lesson.title}
    pool={lesson.questions} topics={lesson.topics} returnLabel="Return to lesson" />;
  return <QuizWorkspacePage title={lesson.title} subtitle={lesson.caption}>
    <div className="us-main us-ww-lesson" data-lesson={course?.courseKey ?? "wwsp"}>
      <header>
        <p>{lesson.scope}</p>
        <div className="us-actions">
          <Link className="us-action" href={guidePracticeHref(search)}><ListChecks size={18} aria-hidden="true" />Try {lesson.questions.length} free questions</Link>
          <Link className="us-text-link" href={back}>{course ? "View course and pricing" : "Alaska exam details"}<ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </header>
      {"fieldNotes" in lesson && lesson.fieldNotes && <section className="ww-local" aria-label={plan.state.name + " field notes"}>
        {lesson.fieldNotes.map(note => <article className="us-card" key={note.title}>
          <h2>{note.title}</h2><p>{note.body}</p>
        </article>)}
      </section>}
      <div className="ww-guide">
        <section className="us-card">
          <h2>{plan.kind === "wpi" ? plan.regional ? "Exam guide by topic" : "What’s on the exam" : "What to study"}</h2>
          <p>{lesson.intro}</p>
          <ol className="ww-objectives">{notes.map(({ title, body, count }) => <li key={title}>
            <div><h3>{title}</h3>{count !== undefined && <strong>{count} of 100</strong>}</div>
            {count !== undefined && <div className="ww-count" aria-hidden="true"><span style={{ width: count + "%" }} /></div>}
            <p>{body}</p>
          </li>)}</ol>
        </section>
        <aside className="us-card">
          <BookOpen size={24} aria-hidden="true" />
          <h2>Before you book</h2>
          <p>{lesson.advice}</p>
          {plan.state.code === "AK" && course?.track === "wastewater-treatment" &&
            <Link className="us-text-link" href={alaskaPondHref}>Taking the separate WWSP exam?</Link>}
          {plan.kind === "wpi" && plan.regional && <>
            <h3>What the pass covers</h3>
            <p>The local questions here are free. The 12-month pass unlocks the shared WPI course shown above. It includes metric calculations and Canadian examples. If you own this course already, use your existing access.</p>
          </>}
          <h3>Reference materials</h3>
          {lesson.sources.map(source => <a key={source.url} className="us-text-link" href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}<ExternalLink size={15} aria-hidden="true" /></a>)}
        </aside>
      </div>
      <section id="free-exercises" className="ww-exercises" tabIndex={-1}>
        <span className="us-kicker">Free practice · {plan.state.name}</span>
        <h2>{lesson.practice}</h2>
        <p>Check each answer to see the reasoning. Your free practice score stays separate from course progress.</p>
        {plan.kind !== "pond" && <details className="ww-lab">
          <summary>{plan.stream === "wastewater-treatment" ? "Explore flow and detention time" : "Explore wet well drawdown"} · Interactive example</summary>
          <WastewaterFlowLab stream={plan.stream} />
        </details>}
        <Link className="us-action" href={guidePracticeHref(search)}>Start free practice</Link>
        <div className="us-actions">
          {practice && <Link className="us-action" href={practice}>Open course practice<ArrowRight size={17} aria-hidden="true" /></Link>}
          <Link className="us-text-link" href={back}>{course ? "View this course pass" : "Back to Alaska exam details"}</Link>
        </div>
      </section>
    </div>
  </QuizWorkspacePage>;
}
