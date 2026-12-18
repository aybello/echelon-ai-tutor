import { isNovaScotiaCourseSupported } from "@shared/novaScotiaPreparation";
import { getAllCourses, type CourseEntry } from "@shared/courseRegistry";
import { getStateByCode, independentUSPracticeCourses, matchedUSCourses, US_STREAMS, usCourseHref } from "@shared/usExamRouting";

export const FINDER_PROVINCES = [
  { id: "on", label: "Ontario" }, { id: "bc", label: "British Columbia" },
  { id: "ab", label: "Alberta" }, { id: "sk", label: "Saskatchewan" },
  { id: "mb", label: "Manitoba" }, { id: "ns", label: "Nova Scotia" },
  { id: "qc", label: "Québec" },
] as const;

/** French names for the finder's provinces, systems and levels. */
export const FINDER_FR: Record<string, string> = {
  "Ontario": "Ontario", "British Columbia": "Colombie-Britannique", "Alberta": "Alberta",
  "Saskatchewan": "Saskatchewan", "Manitoba": "Manitoba", "Nova Scotia": "Nouvelle-Écosse", "Québec": "Québec",
  "Water treatment": "Traitement de l'eau potable", "Wastewater treatment": "Traitement des eaux usées",
  "Water distribution": "Distribution de l'eau potable", "Water distribution and supply": "Distribution et approvisionnement en eau potable",
  "Wastewater collection": "Collecte des eaux usées", "Water quality analyst": "Analyste de la qualité de l'eau",
  "Water Quality Analyst": "Analyste de la qualité de l'eau", "Operator-in-Training (OIT)": "Opérateur en formation (OIT)",
  "Limited System Surface Water": "Réseau limité d’eau de surface",
};

export const FINDER_TRACKS = [
  { id: "water-treatment", label: "Water treatment" },
  { id: "wastewater-treatment", label: "Wastewater treatment" },
  { id: "water-distribution", label: "Water distribution" },
  { id: "wastewater-collection", label: "Wastewater collection" },
  { id: "water-quality", label: "Water quality analyst" },
] as const;

/** Ontario uses the full certification category; Western/WPI keeps its own name. */
export function getFinderTrackLabel(province: string, track: string): string {
  if (province === "on" && track === "water-distribution") return "Water distribution and supply";
  return FINDER_TRACKS.find(item => item.id === track)?.label ?? track;
}

/** Match only supported, active registry entries. Never silently switch province or stream. */
export function getFinderCourses(province: string, track: string): CourseEntry[] {
  if (!FINDER_PROVINCES.some(item => item.id === province)) return [];
  // Quebec has its own French certificates, never WPI or Ontario courses.
  if (province === "qc") return getAllCourses().filter(course => course.isActive && course.examFamily === "qc-state" && course.track === track);
  const family = province === "on" ? "ontario" : "western";
  return getAllCourses().filter(course => {
    if (!course.isActive || course.examFamily !== family) return false;
    if (province === "ns" && !isNovaScotiaCourseSupported(course.courseKey)) return false;
    if (course.track === track) return true;
    if (family !== "ontario" || course.track !== "oit") return false;
    return (track === "water-treatment" && course.courseKey === "oit")
      || (track === "wastewater-treatment" && course.courseKey === "oit-ww");
  }).sort((a, b) => a.classLevel - b.classLevel);
}

export function getFinderLevelLabel(course: CourseEntry): string {
  if (course.examFamily === "qc-state") return course.displayName.replace(/, qualification du Québec$/, "");
  if (course.track === "water-quality") return "Water Quality Analyst";
  if (course.classLevel === 0) return course.track === "oit" ? "Operator-in-Training (OIT)" : course.displayName;
  return `Class ${course.classLevel}`;
}

/** Use exactly the same region and course eligibility as the existing US catalogue. */
export function getUSFinderCourses(stateCode: string, track: string): CourseEntry[] {
  const state = getStateByCode(stateCode);
  if (!state || !US_STREAMS.some(item => item.key === track)) return [];
  return [...new Map([...matchedUSCourses(state, track), ...independentUSPracticeCourses(state, track)]
    .filter(course => course.isActive && usCourseHref(course, "practice", state.code))
    .map(course => [course.courseKey, course])).values()];
}

export type USFinderResult =
  /** State or system not chosen yet. */
  | { kind: "incomplete"; courses: CourseEntry[]; course?: undefined }
  /** Nothing is offered for this state and system. No other state is substituted. */
  | { kind: "none"; courses: CourseEntry[]; course?: undefined }
  /** Exactly one course: it is the answer, no Level menu needed. */
  | { kind: "single"; courses: CourseEntry[]; course: CourseEntry }
  /** Several levels: the person picks one (or a deep link names a valid one). */
  | { kind: "several"; courses: CourseEntry[]; course?: CourseEntry };

/**
 * Decide what the US finder shows for a state, system and requested course.
 * A requested course only counts when it belongs to this state and system,
 * so a stale or foreign course key never carries over.
 */
export function resolveUSFinder(stateCode: string, track: string, requestedCourseKey?: string | null): USFinderResult {
  if (!getStateByCode(stateCode) || !US_STREAMS.some(item => item.key === track)) return { kind: "incomplete", courses: [] };
  const courses = getUSFinderCourses(stateCode, track);
  if (courses.length === 0) return { kind: "none", courses };
  if (courses.length === 1) return { kind: "single", courses, course: courses[0] };
  return { kind: "several", courses, course: courses.find(course => course.courseKey === requestedCourseKey) };
}

/** True when a state has no course in any system. */
export function usStateHasNoCourses(stateCode: string): boolean {
  return Boolean(getStateByCode(stateCode)) && US_STREAMS.every(item => getUSFinderCourses(stateCode, item.key).length === 0);
}
