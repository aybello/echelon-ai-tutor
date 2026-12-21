import { nyPracticeHref, nyPracticeQuery, nyStreamTitles } from "@shared/nyGradePractice";
import { nyStudyPageHref, readNYStudyPage, type NYStudyActivity } from "@shared/nyStudyPages";
import { getStateByCode, US_STREAMS, usCatalogueCourses } from "@shared/usExamRouting";
import { backToGuideHref, guidePracticeHref, readGuidePractice } from "@shared/usGuidePractice";
import { waterPracticeFromQuery } from "@shared/usWaterPractice";
import { neweaGrade } from "./newea";
import { resolveWastewaterLesson } from "./usWastewaterLesson";
import { wastewaterStudy } from "./wastewaterStudy";

type Tool = "practice" | NYStudyActivity;
type Workspace = {
  shortName: string;
  subtitle: string;
  active: Tool;
  tabs: { label: string; href: string; kind: Tool }[];
};

/** The course catalogue and several study tools share a pathname. Use the
 * same route validators as the pages. Never infer access to a paid tool. */
export function usPracticeNavigation(path: string, search: string, hash = ""): Workspace | undefined {
  const [pathname, embedded] = path.split("#")[0].split("?");
  if (pathname.replace(/\/$/, "") !== "/us/courses") return;
  const query = new URLSearchParams(search || embedded);
  const quiz = nyPracticeQuery(query);
  const reading = readNYStudyPage(query);
  const selection = quiz?.selection ?? reading?.selection;
  if (selection) {
    // Preserve the source when returning from a reading tab. The practice
    // page rechecks course access independently of these navigation links.
    const course = quiz ? !quiz.sample : query.get("from") === "course";
    const from = course ? "course" : undefined;
    const topic = reading && query.has("section") ? Number(query.get("section")) : undefined;
    const section = Number.isSafeInteger(topic) ? topic : undefined;
    const study = (activity: NYStudyActivity) => nyStudyPageHref(selection, activity, { from, section });
    return {
      shortName: "New York · Grade " + selection.grade,
      subtitle: nyStreamTitles[selection.stream],
      active: reading?.activity ?? "practice",
      tabs: [
        { label: "Practice", kind: "practice", href: nyPracticeHref(selection, course ? "course" : "sample") },
        { label: "Study plan", kind: "plan", href: study("plan") },
        { label: "Worked case", kind: "case", href: study("case") },
        { label: "Equipment", kind: "equipment", href: study("equipment") },
      ],
    };
  }

  const source = query.toString();
  const unit = readGuidePractice(source);
  if (query.has("practice") && !unit) return;
  const state = getStateByCode(query.get("state"));
  const stream = US_STREAMS.find(item => item.key === query.get("stream"));
  if (!state || !stream) return;
  let shortName: string = state.name;
  let practiceUnit = unit ?? 1;
  if (query.has("lesson")) {
    if (waterPracticeFromQuery(query)) {
      // The return link from a quiz opens its exact water lesson.
      const anchor = /^#water-unit-([1-4])$/.exec(hash);
      if (!unit && anchor) practiceUnit = Number(anchor[1]);
      if (unit || anchor) shortName += " · Unit " + practiceUnit;
    } else {
      const lesson = resolveWastewaterLesson(query);
      if (!lesson || (unit && unit !== 1)) return;
      shortName = lesson.kind === "pond" ? "Alaska WWSP" : lesson.title;
    }
  } else {
    if (unit !== 1) return;
    const hasCourses = usCatalogueCourses(state, stream.key).length > 0;
    const guide = wastewaterStudy(state.code, stream.key, hasCourses);
    if (guide?.kind === "regional") {
      const grade = neweaGrade(query.get("grade") ?? (hasCourses ? null : "I"));
      if (!grade) return;
      shortName += " · Grade " + grade;
    } else if (guide?.kind !== "local" || query.has("grade")) return;
  }
  const practiceHref = guidePracticeHref(source, practiceUnit);
  return {
    shortName,
    subtitle: stream.label,
    active: unit ? "practice" : "plan",
    tabs: [
      { label: "Practice", kind: "practice", href: practiceHref },
      { label: "Study guide", kind: "plan", href: backToGuideHref(practiceHref.split("?")[1]) },
    ],
  };
}
