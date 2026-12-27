import type { CourseEntry } from "./courseRegistry";
import { getStateByCode, selectedUSCatalogueCourse, usCatalogueCourses, usLocalExamLabel, type USStateConfig } from "./usExamRouting";
import { hasLocalWastewaterStudy } from "./usWastewaterRegionalOutline";
import { guidePracticeHref, readGuidePractice } from "./usGuidePractice";
import { wastewaterEdition } from "./wastewaterPaths";

export type TexasWastewaterGrade = "D" | "C" | "B" | "A" | "I" | "II" | "III";

const texasClasses = new Map<string, TexasWastewaterGrade>([
  ["tx-wastewater-d", "D"], ["tx-wastewater-treatment-c", "C"],
  ["tx-wastewater-b", "B"], ["tx-wastewater-a", "A"],
  ["tx-wastewater-collection-i", "I"], ["tx-wastewater-collection-ii", "II"], ["tx-wastewater-collection-iii", "III"],
] as const);

export const alaskaPondHref = "/us/courses?state=AK&stream=wastewater-treatment&lesson=wwsp";

// A lesson adds local context to an existing catalogue entry. It never creates a
// match, switches a bank or supplies a checkout price.
export function wastewaterLessonRoute(state?: USStateConfig, course?: CourseEntry) {
  if (!state || !course) return;
  const stream = course.track;
  if (stream !== "wastewater-treatment" && stream !== "wastewater-collection") return;
  const href = "/us/courses?" + new URLSearchParams({ state: state.code, stream, lesson: course.courseKey });
  if (state.code === "TX") {
    const grade = texasClasses.get(course.courseKey);
    if (!grade) return;
    return { kind: "texas" as const, grade, href };
  }
  const code = state.code;
  const regional = hasLocalWastewaterStudy(code);
  if (!regional && state.code !== "AZ" && state.code !== "AK") return;
  const label = usLocalExamLabel(state, course);
  const grade = course.classLevel;
  if (!label || (grade !== 1 && grade !== 2 && grade !== 3 && grade !== 4)) return;
  return { kind: "wpi" as const, grade, href, region: regional ? code : undefined, label };
}

export function resolveWastewaterLessonRoute(query: URLSearchParams) {
  if (["state", "stream", "lesson"].some(key => query.getAll(key).length !== 1)
    || query.has("usProduct") || query.has("grade") || query.has("province")
    || query.getAll("country").some(country => country !== "US")) return;
  const state = getStateByCode(query.get("state"));
  const stream = query.get("stream");
  const key = query.get("lesson");
  if (!state || (stream !== "wastewater-treatment" && stream !== "wastewater-collection")) return;
  if (key === "wwsp" && state.code === "AK" && stream === "wastewater-treatment") {
    return { kind: "pond" as const, state };
  }
  const course = selectedUSCatalogueCourse(usCatalogueCourses(state, stream), key);
  const lesson = wastewaterLessonRoute(state, course);
  if (lesson && course) return { ...lesson, stream, state, course } as const;
}

// Free local quizzes and supplements share /us/courses with the pass picker.
// Sign-in may return to a lesson or its first quiz, never to a guessed pass.
export function freeWastewaterDestination(query: URLSearchParams) {
  const stream = query.get("stream");
  if (stream !== "wastewater-treatment" && stream !== "wastewater-collection") return;
  if (["grade", "course", "product", "province", "usProduct"].some(key => query.has(key))
    || query.getAll("country").length > 1 || (query.has("country") && query.get("country") !== "US")) return;

  if (query.has("lesson")) {
    const lesson = resolveWastewaterLessonRoute(query);
    if (!lesson) return;
    const href = lesson.kind === "pond" ? alaskaPondHref : lesson.href;
    if (!query.has("practice")) return href;
    if (readGuidePractice(query.toString()) === 1) return guidePracticeHref(href.split("?")[1]);
    return;
  }
  // The 29 local sets and four default NEWEA sets have no catalogue course.
  // NY has a separate grade picker. Never turn the default into a paid grade.
  if (readGuidePractice(query.toString()) !== 1) return;
  const state = getStateByCode(query.get("state"));
  if (!state || state.code === "NY") return;
  if (!wastewaterEdition(stream === "wastewater-collection" ? "collection" : "treatment", state.code)
    || usCatalogueCourses(state, stream).length) return;
  const context = new URLSearchParams(query);
  context.set("state", state.code);
  return guidePracticeHref(context.toString());
}
