import { CEU_COURSES, type CeuCourse } from "./ceuCourses";
import {
  isCeuModuleComplete,
  type CeuCurriculum,
  type CeuLearningRecord,
} from "./ceuLearning";

export type AcademyPath =
  "all" | "foundations" | "drinking_water" | "wastewater";

// The paths suggest a study order. No course is a prerequisite for another.
const sequence = [
  "basic-safety",
  "basic-math",
  "basic-hydraulics",
  "basic-instrumentation",
  "water-treatment-concepts",
  "chlorination-principles",
  "water-distribution-overview",
  "wastewater-treatment-concepts",
  "supervisor-essentials",
  "drinking-water-compliance",
  "sampling-data-quality",
  "instrumentation-scada",
  "water-treatment-process-control",
  "coagulation-filtration",
  "lime-softening",
  "reverse-osmosis",
  "disinfection-ct",
  "fluoride",
  "chloramines",
  "distribution-water-quality",
  "collection-wet-weather",
  "lift-stations",
  "wastewater-treatment-process-control",
  "activated-sludge-troubleshooting",
  "effluent-filtration",
  "sludge-thickening",
  "sludge-digestion",
  "sludge-dewatering",
].map(key => "ceu-" + key);

export function coursePath(course: CeuCourse) {
  return course.group === "foundations" ? course.group : course.stream;
}

export const academyPaths = [
  "all",
  "foundations",
  "drinking_water",
  "wastewater",
] as const;

// Give all three paths space on the first page, including the filter and
// solids scenarios. Selecting a path restores its own suggested order.
const featured = [
  "ceu-basic-safety",
  "ceu-water-treatment-process-control",
  "ceu-activated-sludge-troubleshooting",
  "ceu-basic-hydraulics",
  "ceu-coagulation-filtration",
  "ceu-wastewater-treatment-process-control",
];

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const searchIndex = CEU_COURSES.map(course => ({
  course,
  title: normalize(course.title + " " + course.shortTitle),
  copy: normalize(
    [
      course.title,
      course.shortTitle,
      ...course.outcomes,
      ...course.modules.flatMap(m => [m.title, m.summary]),
    ].join(" ")
  ),
  rank: featured.includes(course.key)
    ? featured.indexOf(course.key)
    : featured.length,
  order: sequence.includes(course.key)
    ? sequence.indexOf(course.key)
    : sequence.length,
}));

export function findCourses(path: AcademyPath, search: string) {
  const terms = normalize(search).split(" ").filter(Boolean);
  return searchIndex
    .filter(
      ({ course, copy }) =>
        (path === "all" || coursePath(course) === path) &&
        terms.every(term => copy.includes(term))
    )
    .map(item => ({
      ...item,
      score: terms.filter(term => item.title.includes(term)).length,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (path === "all" ? a.rank - b.rank : a.order - b.order)
    )
    .map(item => item.course);
}

// Only return the fields shown in My learning. Never ship the transcript's
// identity fields, answers, draft, exercise seeds, audit trail or private keys.
export function academyProgress(
  course: Pick<CeuCurriculum, "key" | "modules">,
  record: CeuLearningRecord
) {
  const completed = course.modules.filter(m =>
    isCeuModuleComplete(record, m.id)
  ).length;
  const current =
    course.modules.find(m => m.id === record.currentModule) ??
    course.modules[0];
  const position = record.modules[current.id];
  const state = record.completion
    ? ("certificate" as const)
    : completed < course.modules.length
      ? ("lesson" as const)
      : record.assessmentDraft
        ? ("draft" as const)
        : record.attempts.length
          ? ("results" as const)
          : ("ready" as const);
  return {
    courseKey: course.key,
    updatedAt: record.updatedAt,
    state,
    completed,
    total: course.modules.length,
    moduleTitle: current.title,
    slide: (position?.resumeSlideIndex ?? position?.slideIndex ?? 0) + 1,
    certificate: record.completion
      ? {
          date: record.completion.at,
          score: record.completion.finalScore,
          total: record.completion.finalTotal,
        }
      : null,
  };
}

export type AcademyProgress = ReturnType<typeof academyProgress>;
