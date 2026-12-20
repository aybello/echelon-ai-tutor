import { lazy, Suspense, useRef, useState } from "react";
import { Link } from "wouter";
import { BookOpen, ClipboardCheck, Gauge, NotebookPen } from "lucide-react";
import type { GradeGuide } from "@/lib/nyPrep/types";
import { nyExamProfile } from "@shared/nyExamPrep";
import { wastewaterStudyHref } from "@shared/wastewaterPaths";
import type { USStreamKey } from "@shared/usExamRouting";
import StudyQuestions from "./StudyQuestions";
import WaterModel from "./WaterStudyModel";
import "@/pages/USWaterStudy.css";
import "./NYGradeStudy.css";

const Diagram = lazy(() => import("./WastewaterLessonDiagram"));
type Props = { stream: USStreamKey; grade: string; hasOffer: boolean; waterPractice?: string | null };

// Load only the selected family of public lessons. The protected exams, their
// answer keys and assessment logic never enter these bundles.
function group(load: () => Promise<{ default: GradeGuide[] }>) {
  return lazy(async () => {
    const guides = (await load()).default;
    return { default: (props: Props) => {
      const guide = guides.find(g => g.grade === props.grade);
      return guide ? <Study key={props.stream + props.grade} {...props} guide={guide} />
        : <p role="alert">Check your grade and choose a study plan above.</p>;
    } };
  });
}
const families = {
  activated: group(() => import("@/lib/nyPrep/activated")),
  nonactivated: group(() => import("@/lib/nyPrep/nonactivated")),
  collection: group(() => import("@/lib/nyPrep/collection")),
  "water-treatment": group(() => import("@/lib/nyPrep/treatment")),
  "water-distribution": group(() => import("@/lib/nyPrep/distribution")),
};

export default function NYGradeStudy(props: Props) {
  const { stream, grade } = props;
  const track = stream === "water-treatment" || stream === "water-distribution" ? stream : nyExamProfile(stream, grade)?.track;
  if (!track) return null;
  const Plan = families[track];
  return <div id="ny-grade-plan"><Suspense fallback={<p role="status">Loading Grade {grade}…</p>}>
    <Plan {...props} />
  </Suspense></div>;
}

const diagrams = {
  activated: ["3","4","5","6"], nonactivated: ["2","7","6","7"], collection: ["2","5","6","4"],
};
const pages = [
  ["Study plan", BookOpen], ["Worked case", NotebookPen], ["Equipment", Gauge], ["Practice", ClipboardCheck],
] as const;

function Study({ guide, stream, grade, hasOffer, waterPractice }: Props & { guide: GradeGuide }) {
  const [page, setPage] = useState(0);
  const [section, setSection] = useState(0);
  const [drill, setDrill] = useState(guide.questions);
  const [attempt, setAttempt] = useState(0);
  const [started, setStarted] = useState(false);
  const work = useRef<HTMLDivElement>(null);
  const profile = nyExamProfile(stream, grade);
  const area = guide.sections[section];
  const track = stream === "wastewater-collection" ? "collection" : "treatment";
  function open(next: number) {
    setPage(next);
    if (next === 3) setStarted(true);
    requestAnimationFrame(() => {
      work.current?.focus({ preventScroll: true });
      work.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function review(answers: readonly number[]) {
    const missed = drill.filter((q, i) => answers[i] !== q.correct);
    const scores = guide.sections.map(({ title }, i) => {
      const total = drill.filter(q => q.section === i).length;
      const wrong = missed.filter(q => q.section === i).length;
      return { title, i, total, wrong, priority: (wrong / (total || 1)) * (profile?.topics[i].count ?? 1) };
    }).filter(row => row.total);
    const focus = [...scores].sort((a, b) => b.priority - a.priority)[0];
    return <section className="ny-report" aria-label="Your topic results">
      <h4>Results by topic</h4>
      {scores.map(({ title, total, i, wrong }) => <div key={i}>
        <span>{title}</span><strong>{total - wrong} / {total}</strong>
      </div>)}
      {missed.length > 0 && <div className="us-actions">
        <button type="button" className="us-text-link" onClick={() => { setSection(focus.i); open(0); }}>Review {focus.title}</button>
        <button type="button" className="us-action" onClick={() => { setDrill(missed); setAttempt(n => n + 1); open(3); }}>Retry missed questions ({missed.length})</button>
      </div>}
    </section>;
  }
  return <section className="ny-plan" data-grade-plan={grade} aria-labelledby="ny-plan-title">
    <header>
      <span className="us-kicker">New York · Grade {grade} · {guide.questions.length} free questions</span>
      <h2 id="ny-plan-title">{guide.title}</h2>
      <p>{guide.scope}</p>
      <div className="ny-plan-nav" role="group" aria-label="Study activity">
        {pages.map(([label, Icon], i) => <button key={label} type="button" aria-pressed={page === i} onClick={() => open(i)}>
          <Icon aria-hidden size={17} />{label}
        </button>)}
      </div>
    </header>
    <div ref={work} className="ny-plan-work" tabIndex={-1} aria-label={pages[page][0]} role="region">
      {page === 0 && <div className="ny-plan-lessons">
        <div role="group" aria-label="Study topics">
          {guide.sections.map(({ title }, i) => <button key={title} type="button" onClick={() => setSection(i)} aria-pressed={i === section}>
            <span>{i+1}</span>{title}
          </button>)}
        </div>
        <article aria-live="polite">
          <span className="us-kicker">{profile ? profile.topics[section].area : "Water operator skills"}</span>
          <h3>{area.title}</h3>
          <p>{area.lesson}</p>
          <div className="ny-field"><strong>On shift</strong><p>{area.fieldCheck}</p></div>
          <button className="us-text-link" type="button" onClick={() => section + 1 < guide.sections.length ? setSection(section + 1) : open(1)}>
            {section + 1 < guide.sections.length ? "Next topic" : "Work through a case"} →
          </button>
        </article>
      </div>}
      {page === 1 && <article className="ny-case">
        <h3>Work through the decision</h3>
        <p>{guide.worked.problem}</p>
        <ol>{guide.worked.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
        <p className="ny-field">{guide.worked.takeaway}</p>
        <button type="button" className="us-action" onClick={() => open(3)}>Practice Grade {grade}</button>
      </article>}
      {page === 2 && (profile ? <Suspense fallback={<p role="status">Loading equipment…</p>}>
        <Diagram stream={track} area={diagrams[profile.track][profile.level-1]} />
      </Suspense> : <WaterModel distribution={stream === "water-distribution"} />)}
      {started && <div hidden={page !== 3} className="ny-check">
        <StudyQuestions key={attempt} pool={drill} topics={drill.map(q => guide.sections[q.section].title)}
          title={"Grade " + grade} retry="Try the full set again" renderReview={review}
          onRestart={() => { setDrill(guide.questions); setAttempt(n => n + 1); open(3); }} />
      </div>}
    </div>
    <footer>
      <h3>Before you apply</h3>
      <p>{guide.eligibility}</p>
      <details><summary>Check sources and formulas</summary>
        <ul>{guide.sources.map(({ title, url }) => <li key={title}><a href={url} target="_blank" rel="noopener noreferrer">{title} ↗</a></li>)}</ul>
      </details>
      {profile && hasOffer && <div className="ny-pass-link">
        <p>The optional pass includes a 100-question Grade {grade} practice exam based on the linked topic counts. It uses Echelon questions. Your exam may differ.</p>
        <div className="us-actions">
          <Link className="us-action" href={wastewaterStudyHref(track, "NY") + "&tab=mock&grade=" + grade}>Open Grade {grade} mock</Link>
          <a className="us-text-link" href="#course-prices">View pass details</a>
        </div>
      </div>}
      {!profile && grade === "C" && <p>Grade C covers both parts of a qualifying small system.{" "}
        <Link className="us-text-link" href={"/us/courses?state=NY&stream=water-" + (stream === "water-treatment" ? "distribution" : "treatment") + "&grade=C#free-study"}>
          Study Grade C {stream === "water-treatment" ? "distribution" : "treatment"} →
        </Link>
      </p>}
      {!profile && <div className="ny-pass-link">
        <p>The course bank covers the wider stream. These exercises carry no training credit.</p>
        {waterPractice && <p>Choose Practice options in the quiz to see your grade plan. An active pass unlocks suggested chapters.</p>}
        <div className="us-actions">
          {waterPractice && <Link className="us-action" href={waterPractice + "&grade=" + grade}>Open water {stream === "water-treatment" ? "treatment" : "distribution"} quiz</Link>}
          <a className="us-text-link" href="#course-prices">View course details</a>
        </div>
      </div>}
    </footer>
  </section>;
}
