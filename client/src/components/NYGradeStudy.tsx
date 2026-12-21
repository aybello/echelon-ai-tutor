import { lazy, Suspense, type ReactNode } from "react";
import { Link } from "wouter";
import { BookOpen, ClipboardCheck, Gauge, NotebookPen } from "lucide-react";
import { loadGuide } from "@/lib/nyPrep/load";
import type { GradeGuide } from "@/lib/nyPrep/types";
import { nyExamProfile } from "@shared/nyExamPrep";
import { wastewaterStudyHref } from "@shared/wastewaterPaths";
import type { USStreamKey } from "@shared/usExamRouting";
import { nyPracticeHref, nySelection, type NYSelection } from "@shared/nyGradePractice";
import { nyStudyPageHref } from "@shared/nyStudyPages";
import NYPracticeLink from "./NYPracticeLink";
import "./NYGradeStudy.css";

type Props = { stream: USStreamKey; grade: string; hasOffer: boolean; waterPractice?: string | null };
type ReaderProps = { selection: NYSelection; children: (guide: GradeGuide) => ReactNode };

// The catalogue and the reading pages load only the selected public guide family.
function family(load: () => Promise<{ default: GradeGuide[] }>) {
  return lazy(async () => {
    const guides = (await load()).default;
    return { default: ({ selection, children }: ReaderProps) => {
      const guide = guides.find(g => g.grade === selection.grade);
      return guide ? <>{children(guide)}</> : <p role="alert">Check your grade and choose a study plan.</p>;
    } };
  });
}
const families = {
  activated: family(loadGuide.activated),
  nonactivated: family(loadGuide.nonactivated),
  collection: family(loadGuide.collection),
  treatment: family(loadGuide.treatment),
  distribution: family(loadGuide.distribution),
};

export function GradeReader(props: ReaderProps) {
  const Guide = families[props.selection.family];
  return <Suspense fallback={<p role="status">Loading Grade {props.selection.grade}…</p>}>
    <Guide {...props} />
  </Suspense>;
}

export function GuideSources({ guide }: { guide: GradeGuide }) {
  return <details className="ny-sources"><summary>Check sources and formulas</summary>
    <ul>{guide.sources.map(({ title, url }) => <li key={url + title}><a href={url} target="_blank" rel="noopener noreferrer">{title} ↗</a></li>)}</ul>
  </details>;
}

export function StudyTopics({ guide, selection, current, from }: {
  guide: GradeGuide; selection: NYSelection; current?: number; from?: "course";
}) {
  return <nav className="ny-topics" aria-label="Study topics">
    {guide.sections.map(({ title }, section) => <Link key={title}
      href={nyStudyPageHref(selection, "plan", { section, from })}
      aria-current={current === section ? "step" : undefined}>
      <span aria-hidden="true">{section + 1}</span>{title}
    </Link>)}
  </nav>;
}

export default function NYGradeStudy(props: Props) {
  const selection = nySelection(props.stream, props.grade);
  if (!selection) return null;
  return <div id="ny-grade-plan"><GradeReader selection={selection}>
    {guide => <Overview {...props} guide={guide} selection={selection} />}
  </GradeReader></div>;
}

function Overview({ guide, selection, hasOffer, waterPractice }: Props & { guide: GradeGuide; selection: NYSelection }) {
  const { stream, grade } = selection;
  const profile = nyExamProfile(stream, grade);
  const track = stream === "wastewater-collection" ? "collection" : "treatment";

  return <section className="ny-plan" data-grade-plan={grade} aria-labelledby="ny-plan-title">
    <header>
      <span className="us-kicker">New York · Grade {grade} · {guide.questions.length} free questions</span>
      <h2 id="ny-plan-title">{guide.title}</h2>
      <p>{guide.scope}</p>
      <NYPracticeLink selection={selection} />
      <div className="ny-plan-nav" role="group" aria-label="Study activity">
        <Link href={nyStudyPageHref(selection, "plan")}><BookOpen aria-hidden size={17} />Study plan</Link>
        <Link href={nyStudyPageHref(selection, "case")}><NotebookPen aria-hidden size={17} />Worked case</Link>
        <Link href={nyStudyPageHref(selection, "equipment")}><Gauge aria-hidden size={17} />Equipment</Link>
        <Link href={nyPracticeHref(selection, "sample")}><ClipboardCheck aria-hidden size={17} />Practice</Link>
      </div>
    </header>
    <div className="ny-plan-outline">
      <h3>Study topics</h3>
      <StudyTopics guide={guide} selection={selection} />
    </div>
    <footer>
      <h3>Before you apply</h3>
      <p>{guide.eligibility}</p>
      <GuideSources guide={guide} />
      {profile && hasOffer && <div className="ny-pass-link">
        <p>The optional pass includes a three-hour Grade {grade} mock exam with {profile.questions} Echelon questions.
          {profile.unscored > 0
            ? <> Answer all {profile.questions}. We mix in {profile.unscored} unscored questions at random and identify them only in your review.</>
            : <> All {profile.questions} questions count toward your score.</>}
          {" "}The practice target is 70% (70 of 100 scored questions).</p>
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
