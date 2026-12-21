import { waterPracticeForCourse, waterPracticeHref } from "@shared/usWaterPractice";
import { hasLocalWastewaterStudy, type RegionalWastewaterState } from "@shared/usWastewaterRegionalOutline";
import type { TexasWastewaterGrade } from "./texasWastewaterSupplement";
import type { CourseEntry } from "@shared/courseRegistry";
import {
  getStateByCode, selectedUSCatalogueCourse, usCatalogueCourses, usLocalExamLabel, type USStateConfig,
} from "@shared/usExamRouting";

const texasClasses = new Map<string, TexasWastewaterGrade>([
  ["tx-wastewater-d", "D"], ["tx-wastewater-treatment-c", "C"],
  ["tx-wastewater-b", "B"], ["tx-wastewater-a", "A"],
  ["tx-wastewater-collection-i", "I"], ["tx-wastewater-collection-ii", "II"], ["tx-wastewater-collection-iii", "III"],
] as const);

export const alaskaPondHref = "/us/courses?state=AK&stream=wastewater-treatment&lesson=wwsp";

// A lesson adds local context to an existing catalogue entry. It never creates a
// match, switches a bank or supplies a checkout price.
export function wastewaterLesson(state?: USStateConfig, course?: CourseEntry) {
  if (!state || !course) return;
  const stream = course.track;
  if (stream !== "wastewater-treatment" && stream !== "wastewater-collection") return;
  const href = "/us/courses?" + new URLSearchParams({ state: state.code, stream, lesson: course.courseKey });
  if (state.code === "TX") {
    const grade = texasClasses.get(course.courseKey);
    if (!grade) return;
    return {
      kind: "texas" as const, grade, href, title: "Texas Class " + grade,
      link: "Class " + grade + " study plan and free practice",
      scope: "Independent practice for the TCEQ Class " + grade + " topics. This pass gives you exam prep only. Texas requires separate training and license approval.",
    };
  }
  const code = state.code;
  const regional = hasLocalWastewaterStudy(code);
  if (!regional && state.code !== "AZ" && state.code !== "AK") return;
  const label = usLocalExamLabel(state, course);
  const grade = course.classLevel;
  if (!label || (grade !== 1 && grade !== 2 && grade !== 3 && grade !== 4)) return;
  const collection = stream === "wastewater-collection";
  const localScope: Record<RegionalWastewaterState, string> = {
    GA: collection ? "Georgia requires a separate, unnumbered collection certificate." : "Georgia uses different biological class numbers. Small systems and industrial exams are separate.",
    NV: collection ? "This NWEA collection credential is voluntary." : "Check your treatment grade and exam edition with NWEA.",
    SC: collection ? "This WEASC collection credential is voluntary." : "This plan covers biological treatment. Physical/chemical exams are separate.",
    OR: "Check the grade on your DEQ approval. Small Wastewater System has its own exam.",
    MS: "MDEQ uses the 2025 WPI treatment exam. Voluntary collection certificates are separate.",
    VA: "Virginia Class 4 corresponds to WPI I and Class 1 to WPI IV. Confirm your exam edition with DPOR before buying.",
  };
  return {
    regional,
    kind: "wpi" as const, grade, href, title: state.name + " " + label,
    link: regional ? "Study plan and free local practice" : "Exam outline and US calculation practice",
    scope: regional
      ? localScope[code] + " The shared WPI pass is billed in Canadian dollars and includes metric and Canadian examples."
      : "This shared WPI bank includes metric calculations and Canadian examples. Try the US unit exercises below. Your pass is billed in Canadian dollars.",
  };
}

export function localStudyLesson(state?: USStateConfig, course?: CourseEntry) {
  if (state?.code === "NY" && course && (course.courseKey === "ny-water-treatment" || course.courseKey === "ny-water-distribution")) {
    const distribution = course.track === "water-distribution";
    return {
      kind: "water" as const,
      title: "New York water " + (distribution ? "distribution" : "treatment"),
      href: "/us/courses?state=NY&stream=" + course.track + "#free-study",
      link: "New York grade plans and free practice",
      scope: "Choose Grade " + (distribution ? "C or D" : "C, IIB, IB, IIA or IA") +
        " for the free study plan. The optional pass covers this whole stream. Check your approved exam with NYSDOH.",
    };
  }
  const water = waterPracticeForCourse(state?.code, course?.courseKey);
  if (!water) return wastewaterLesson(state, course);
  return {
    kind: "water" as const, title: water.title, href: waterPracticeHref(water),
    link: water.title + " · Free lessons and exercises",
    scope: water.scope + " The optional pass covers shared practice across states and does not match a specific state exam.",
  };
}

export function resolveWastewaterLesson(query: URLSearchParams) {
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
  const lesson = wastewaterLesson(state, course);
  if (lesson && course) return { ...lesson, stream, state, course } as const;
}
