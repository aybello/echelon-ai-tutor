import { getCourseByKey, type CourseEntry } from "@shared/courseRegistry";
import type { NeweaGrade } from "@shared/neweaStudyGrade";
import { municipalMock } from "@shared/municipalMock";
import type { NYSelection } from "@shared/nyGradePractice";
import { nyStreamPass, nyStudyChoice } from "@shared/nyStudyChoice";
import { usCourseHref, usLocalExamLabel, type USStateConfig } from "@shared/usExamRouting";
import { wastewaterProductKey } from "@shared/wastewaterPaths";

export { nyStreamPass, nyStudyChoice };

export function withNYGrade(href: string, key: string, selection?: NYSelection) {
  return withStudyGrade(href, key, selection);
}

export function withStudyGrade(href: string, key: string, ny?: NYSelection, regional?: NeweaGrade) {
  const grade = ny && nyStreamPass(ny) === key ? ny.grade
    : key === wastewaterProductKey("collection") ? regional : undefined;
  if (!grade) return href;
  const [base, fragment] = href.split("#");
  return base + (base.includes("?") ? "&" : "?") + "grade=" + grade + (fragment ? "#" + fragment : "");
}

// On a practice page the course supplies the stream. Never infer a grade
// from a different stream, an ambiguous URL or a payment hint.
export function nyPracticeChoice(key: string, query: URLSearchParams) {
  if (query.get("state") !== "NY" || query.has("product") || query.has("course")) return;
  const course = getCourseByKey(key);
  if (!course || (course.track.startsWith("water-") && query.get("country") !== "US")) return;
  const source = new URLSearchParams(query);
  if (!source.has("stream")) source.set("stream", course.track);
  const selection = nyStudyChoice("NY", source);
  if (selection && nyStreamPass(selection) === key) return selection;
}

// Only the course's own pass card and water quiz accept this filter.
// The general drinking-water mock deliberately rejects a grade.
export function nyStudyReturn(href: string, key: string | undefined, search: string) {
  if (!key || !search.includes("grade=") || !href.startsWith("/") || href.startsWith("//")) return href;
  const selection = nyPracticeChoice(key, new URLSearchParams(search));
  if (!selection) return href;
  const url = new URL(href, "https://echelon.invalid");
  if (url.origin !== "https://echelon.invalid" || url.searchParams.get("state") !== "NY"
    || url.searchParams.has("grade")) return href;
  const pass = url.pathname === "/us/courses" && url.searchParams.get("usProduct") === key
    && url.searchParams.get("stream") === selection.stream;
  const quiz = selection.stream.startsWith("water-") && url.pathname === getCourseByKey(key)?.quizPath;
  return pass || quiz ? withNYGrade(href, key, selection) : href;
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
