import { useT } from "@/lib/siteLanguage";
import { nyStreamPass } from "@/lib/usGradeLinks";
import { labLink, wastewaterUnit } from "@/lib/processLabLinks";
import { lazy, Suspense } from "react";
import { Link, useSearch } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import { GradeReader, GuideSources, StudyTopics } from "@/components/NYGradeStudy";
import { usePageMeta } from "@/hooks/usePageMeta";
import { nyExamProfile } from "@shared/nyExamPrep";
import { nyPracticeHref, nyStreamTitles } from "@shared/nyGradePractice";
import { nyStudyPageHref, type NYStudyPage } from "@shared/nyStudyPages";
import WaterModel from "@/components/WaterStudyModel";
import "./USWaterStudy.css";

const Diagram = lazy(() => import("@/components/WastewaterLessonDiagram"));
const diagrams = {
  activated: ["3", "4", "5", "6"],
  nonactivated: ["2", "7", "6", "7"],
  collection: ["2", "5", "6", "4"],
};
const titles = { plan: "Study plan", case: "Worked case", equipment: "Equipment" };

export default function NYGradeStudyPage({ selection, activity }: NYStudyPage) {
  const t = useT();
  const query = new URLSearchParams(useSearch());
  const from = query.get("from") === "course" ? "course" : undefined;
  const { stream, grade } = selection;
  const profile = nyExamProfile(stream, grade);
  const labUnit = profile && activity === "equipment"
    ? wastewaterUnit(profile.track === "collection" ? "collection" : "treatment", diagrams[profile.track][profile.level - 1])
    : stream === "water-distribution" ? "distribution" : stream === "wastewater-collection" ? "collection" : undefined;
  const title = titles[activity];
  const subtitle = "New York · " + nyStreamTitles[stream] + " · Grade " + grade;
  usePageMeta({ title: title + " · " + subtitle + " | Echelon", description: title + " for " + subtitle, noindex: true });

  return <QuizWorkspacePage title={title} subtitle={subtitle}
    navigation={<Link className="ny-grade-overview" href={nyPracticeHref(selection, "guide")}>
      <ArrowLeft aria-hidden size={16} />Grade overview
    </Link>}>
    <GradeReader selection={selection}>{guide => {
      const requested = Number(query.get("section"));
      const section = guide.sections[requested] ? requested : 0;
      const topic = guide.sections[section];
      const more = section + 1 < guide.sections.length;
      return <section className="ny-reading" data-grade-plan={grade} data-ny-activity={activity}>
        {activity === "plan" && <>
          <h2>{guide.title}</h2>
          <div className="ny-lesson">
            <article>
              <span className="us-kicker">Topic {section + 1} of {guide.sections.length}{profile && " · " + profile.topics[section].area}</span>
              <h3>{topic.title}</h3>
              <p>{topic.lesson}</p>
              <div className="ny-field"><strong>On shift</strong><p>{topic.fieldCheck}</p></div>
              <div className="ny-progress-links">
                {section > 0 && <Link className="us-text-link" href={nyStudyPageHref(selection, "plan", { section: section - 1, from })}>
                  <ArrowLeft aria-hidden size={16} />Previous topic
                </Link>}
                <Link className="us-action" href={more
                  ? nyStudyPageHref(selection, "plan", { section: section + 1, from })
                  : nyStudyPageHref(selection, "case", { section, from })}>
                  {more ? "Next topic" : "Worked case"}<ArrowRight aria-hidden size={16} />
                </Link>
              </div>
            </article>
            <StudyTopics guide={guide} selection={selection} current={section} from={from} />
          </div>
        </>}
        {activity === "case" && <article className="ny-case">
          <h2>{guide.title}</h2>
          <p>{guide.worked.problem}</p>
          <h3>Worked solution</h3>
          <ol>{guide.worked.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
          <div className="ny-field"><strong>On shift</strong><p>{guide.worked.takeaway}</p></div>
          <div className="ny-progress-links">
            <Link className="us-action" href={nyStudyPageHref(selection, "equipment", { section: query.has("section") ? section : undefined, from })}>
              Explore equipment<ArrowRight aria-hidden size={16} />
            </Link>
          </div>
        </article>}
        {activity === "equipment" && <>
          {profile ? <Suspense fallback={<p role="status">Loading equipment…</p>}>
            <Diagram stream={profile.track === "collection" ? "collection" : "treatment"}
              area={diagrams[profile.track][profile.level - 1]} />
          </Suspense> : <WaterModel distribution={stream === "water-distribution"} />}
          <div className="ny-progress-links">
            <Link className="us-action" href={nyPracticeHref(selection, from ?? "sample")}>
              {from ? "Open course practice" : "Try free practice"}<ArrowRight aria-hidden size={16} />
            </Link>
          </div>
        </>}
        <a className="us-text-link" target="_blank" rel="noopener noreferrer"
          href={labLink(query.toString(), { us: true, course: nyStreamPass(selection),
            plant: stream === "wastewater-treatment" ? "wastewater" : "water",
            unit: labUnit })}>
          {t("Explore the 3D process lab", "Explorer le laboratoire 3D (en anglais)")} ↗
        </a>
        <GuideSources guide={guide} />
      </section>;
    }}</GradeReader>
  </QuizWorkspacePage>;
}
