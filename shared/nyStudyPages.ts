import { nyExamProfile } from "./nyExamPrep";
import { nySelection, type NYSelection } from "./nyGradePractice";

export type NYStudyActivity = "plan" | "case" | "equipment";
export type NYStudyPage = { selection: NYSelection; activity: NYStudyActivity };
type Options = { section?: number; from?: "course" };

// "from" only chooses a return link. It never authorizes access to course questions.
export function readNYStudyPage(query: URLSearchParams): NYStudyPage | undefined {
  const activity = query.get("practice");
  if (activity !== "plan" && activity !== "case" && activity !== "equipment") return;
  if (!["state", "stream", "grade", "practice"].every(k => query.getAll(k).length === 1)
    || query.get("state") !== "NY" || ["province", "lesson", "usProduct", "editionGrade"].some(k => query.has(k))
    || ["country", "section", "from"].some(k => query.getAll(k).length > 1)
    || (query.has("country") && query.get("country") !== "US")
    || (query.has("from") && query.get("from") !== "course")) return;
  const selection = nySelection(query.get("stream"), query.get("grade"));
  if (!selection) return;
  const section = query.get("section");
  // Every drinking-water guide has four topics. Wastewater topic counts
  // come from the grade's outline, including the non-A and collection paths.
  const count = nyExamProfile(selection.stream, selection.grade)?.topics.length ?? 4;
  if (section !== null && (!/^\d$/.test(section) || Number(section) >= count)) return;
  return { selection, activity };
}

export function nyStudyPageHref({ stream, grade }: NYSelection, activity: NYStudyActivity, options: Options = {}) {
  const query = new URLSearchParams({ state: "NY", stream, grade, practice: activity });
  if (options.section !== undefined) query.set("section", String(options.section));
  if (options.from === "course") query.set("from", "course");
  return "/us/courses?" + query.toString();
}
