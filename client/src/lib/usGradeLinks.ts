import type { CourseEntry } from "@shared/courseRegistry";
import { municipalMock } from "@shared/municipalMock";
import { nySelection, type NYSelection } from "@shared/nyGradePractice";
import { usCourseHref, usLocalExamLabel, type USStateConfig } from "@shared/usExamRouting";
import { wastewaterProductKey } from "@shared/wastewaterPaths";

export function nyStreamPass({ stream }: NYSelection) {
  if (stream === "wastewater-collection") return wastewaterProductKey("collection");
  if (stream === "wastewater-treatment") return wastewaterProductKey("treatment");
  return "ny-" + stream;
}

// A grade is a study filter within the selected stream. It never decides
// entitlement, price or which course gets opened. State pages supply the
// jurisdiction in their slug, while the catalogue supplies it in the query.
export function nyStudyChoice(state: string | undefined, query: URLSearchParams) {
  if (state !== "NY" || query.has("province") || query.has("lesson") ||
      ["stream", "grade"].some(k => query.getAll(k).length !== 1) ||
      ["country", "state", "usProduct"].some(k => query.getAll(k).length > 1) ||
      (query.has("country") && query.get("country") !== "US") ||
      (query.has("state") && query.get("state") !== state)) return;
  const selection = nySelection(query.get("stream"), query.get("grade"));
  if (!selection || (query.has("usProduct") && query.get("usProduct") !== nyStreamPass(selection))) return;
  return selection;
}

export function withNYGrade(href: string, key: string, selection?: NYSelection) {
  if (!selection || nyStreamPass(selection) !== key) return href;
  const [base, fragment] = href.split("#");
  return base + (base.includes("?") ? "&" : "?") + "grade=" + selection.grade + (fragment ? "#" + fragment : "");
}

// Route only to the existing grade picker. The signed mock engine checks
// the exact form and the operator's access before a timed attempt starts.
export function stateExamGuidance(course: CourseEntry, state?: USStateConfig) {
  if (state?.code === "NM" && course.courseKey === "nm-water-treatment") {
    const mock = usCourseHref(course, "mock", state.code);
    const ws3 = municipalMock(course.courseKey)?.choices.find(c => c.grade === "WS3");
    if (mock && ws3 && !ws3.written) return {
      description: `The general bank focuses on Water Supply Levels 1 and 2. For Level 3, choose WS3 to practice ${ws3.count} questions. Topic weights and timing are Echelon practice settings.`,
      link: { href: mock + "&grade=" + ws3.grade, label: "Open WS3 mock options" },
    };
  }
  if (state?.code !== "AL") return;
  const grade = usLocalExamLabel(state, course);
  if (!grade) return;
  if (course.track === "water-treatment") return {
    description: `For Alabama ${grade}. If your approval says Grade IV, ask ADEM which exam applies before choosing a pass.`,
  };
  if (course.track === "wastewater-treatment") return {
    description: `For Alabama ${grade} lagoon operators. For Grades II–IV, ask ADEM for your exam outline before choosing a pass.`,
  };
}
