import { waterPracticeForCourse, waterPracticeHref } from "@shared/usWaterPractice";
import type { RegionalWastewaterState } from "@shared/usWastewaterRegionalOutline";
import type { CourseEntry } from "@shared/courseRegistry";
import type { USStateConfig } from "@shared/usExamRouting";
import { resolveWastewaterLessonRoute, wastewaterLessonRoute } from "@shared/usWastewaterLesson";
export { alaskaPondHref } from "@shared/usWastewaterLesson";

type Lesson = NonNullable<ReturnType<typeof wastewaterLessonRoute>>;

function describeLesson(state: USStateConfig, stream: string, route: Lesson) {
  const { href } = route;
  if (route.kind === "texas") {
    const { grade } = route;
    return {
      kind: "texas" as const, grade, href, title: "Texas Class " + grade,
      link: "Class " + grade + " study plan and free practice",
      scope: "Independent practice for the TCEQ Class " + grade + " topics. This pass gives you exam prep only. Texas requires separate training and license approval.",
    };
  }
  const { grade, region, label } = route;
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
    regional: !!region,
    kind: "wpi" as const, grade, href, title: state.name + " " + label,
    link: region ? "Study plan and free local practice" : "Exam outline and US calculation practice",
    scope: region
      ? localScope[region] + " The shared WPI pass is billed in US dollars and includes metric and Canadian examples."
      : "This shared WPI bank includes metric calculations and Canadian examples. Try the US unit exercises below. Your pass is billed in US dollars.",
  };
}

export function wastewaterLesson(state?: USStateConfig, course?: CourseEntry) {
  const route = wastewaterLessonRoute(state, course);
  if (state && course && route) return describeLesson(state, course.track, route);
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
  const route = resolveWastewaterLessonRoute(query);
  if (!route || route.kind === "pond") return route;
  const { course, state, stream } = route;
  return { ...describeLesson(state, stream, route), stream, state, course } as const;
}
