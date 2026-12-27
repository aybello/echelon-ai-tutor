import { waterPracticeForCourse } from "./usWaterPractice";
import { wastewaterEdition, wastewaterStreamForProduct, wastewaterStudyHref } from "./wastewaterPaths";
import { getCoursesForFamily, type CourseEntry } from "./courseRegistry";
import { US_STATE_NAMES, type USStateCode, usStateIdentity } from "./usStateNames";
import { US_EXAM_RESEARCH } from "./usExamResearch";
import { statePracticeBank } from "./pennsylvaniaBanks";
import { REPLACED_US_COURSES } from "./usCommercialRelease";

export const US_STREAMS = [
  { key: "water-treatment", label: "Water Treatment", abbr: "WT", color: "#0369A1" },
  { key: "wastewater-treatment", label: "Wastewater Treatment", abbr: "WWT", color: "#0F766E" },
  { key: "water-distribution", label: "Water Distribution", abbr: "WD", color: "#1D4ED8" },
  { key: "wastewater-collection", label: "Wastewater Collection", abbr: "WWC", color: "#6D28D9" },
] as const;
export type USStreamKey = typeof US_STREAMS[number]["key"];
export type USExamSystem = "wpi-standardized" | "wpi-customized" | "state-specific" | "association-specific" | "wpi-unspecified" | "mixed" | "unverified" | "no-separate-state-class" | "not-offered";
export interface USProgramEvidence {
  stream: USStreamKey;
  examSystem: USExamSystem;
  /** Evidence for this particular exam system. State control of a form or
   * outline does not imply in-house authorship, a supplier or a WPI mapping.
   * A dated change invalidates these findings for the previous form. */
  systemReview?: { checkedAt: string; basis: string; unresolved: string; source: string };
  /** Date the public exam note and supporting sources were checked for this stream.
   * A review can confirm timing or scoring without identifying the exam author. */
  formatReviewedAt?: string;
  authorityName: string;
  authorityUrl: string;
  localLevels: string;
  verifiedSharedLevels: number[];
  /** Local names keyed by the WPI class, only where the sources identify the pairing. */
  localLabelsByWpiClass?: Readonly<Record<number, string>>;
  note: string;
  sources: { url: string; title: string; evidence: string }[];
  /** State-specific course keys approved for this exact local program only. */
  directCourseKeys?: string[];
  /**
   * An officially announced, dated change to this program. From `effectiveFrom`
   * (an ISO timestamp) it replaces the exam system, shared levels and note, with
   * no code change or deploy. Before that moment it has no effect at all.
   */
  scheduledChange?: { effectiveFrom: string; examSystem: USExamSystem; verifiedSharedLevels: number[]; localLabelsByWpiClass?: Readonly<Record<number, string>>; note: string };
}
export interface USStateResearch {
  code: string;
  name: string;
  streams: USProgramEvidence[];
  dedicatedCourseNeeds: string[];
  limits: string[];
}
export interface USStateConfig {
  code: USStateCode;
  name: string;
  slug: string;
  programs: USProgramEvidence[];
  dedicatedCourseNeeds: string[];
  limits: string[];
}
/**
 * A coverage label is scoped to one state program and its cited evidence.
 * It is deliberately not a promise about every credential in a state.
 */
export type USProgramCoverageKind = "wpi-direct" | "state-with-wpi-component" | "state-specific"
  | "association-specific" | "class-unconfirmed" | "scope-unconfirmed" | "no-separate-state-class" | "exam-not-offered";
export interface USProgramCoverage {
  kind: USProgramCoverageKind;
  label: string;
  note: string;
  hasSharedCourse: boolean;
}
export const US_RESEARCH_CHECKED_DATE = "2026-10-11";
/** The program as it stands at `now`: a scheduled change applies only once its date has passed. */
export function resolveUSProgram(program: USProgramEvidence, now: Date = new Date()): USProgramEvidence {
  const change = program.scheduledChange;
  if (!change) return program;
  const from = Date.parse(change.effectiveFrom);
  if (!Number.isFinite(from) || now.getTime() < from) return program;
  const { scheduledChange: _applied, systemReview: _priorReview, ...rest } = program;
  return { ...rest, examSystem: change.examSystem, verifiedSharedLevels: change.verifiedSharedLevels, localLabelsByWpiClass: change.localLabelsByWpiClass, note: change.note };
}
export const US_STATE_CONFIGS = Object.fromEntries(US_STATE_NAMES.map(identity => {
  const research = US_EXAM_RESEARCH.find(item => item.code === identity.code);
  const programs = US_STREAMS.map(({ key }): USProgramEvidence => research?.streams.find(program => program.stream === key) ?? {
    stream: key, examSystem: "unverified", authorityName: "", authorityUrl: "", localLevels: "Not confirmed",
    verifiedSharedLevels: [], note: "The exam system and local class mapping have not been confirmed. No state-matched course is linked yet.", sources: [],
  });
  return [identity.code, { ...identity, programs, dedicatedCourseNeeds: research?.dedicatedCourseNeeds ?? [], limits: research?.limits ?? ["State program sources need further verification."] }];
})) as Record<USStateCode, USStateConfig>;
export function getStateBySlug(slug: string): USStateConfig | undefined {
  const identity = US_STATE_NAMES.find(state => state.slug === slug);
  return identity ? US_STATE_CONFIGS[identity.code] : undefined;
}
export function getStateByCode(code?: string | null): USStateConfig | undefined {
  const identity = usStateIdentity(code);
  return identity ? US_STATE_CONFIGS[identity.code] : undefined;
}
export function isSharedProgram(evidence: USProgramEvidence, now?: Date): boolean {
  const program = resolveUSProgram(evidence, now);
  return ["wpi-standardized", "mixed"].includes(program.examSystem) && program.sources.length > 0 && program.verifiedSharedLevels.some(level => Number.isInteger(level) && level >= 1 && level <= 4);
}
/**
 * Classify only what the existing source record establishes for this stream.
 * In particular, a WPI mention, membership, provider, or generic ABC reference
 * never creates a shared-course match on its own.
 */
export function getUSProgramCoverage(evidence: USProgramEvidence, now?: Date): USProgramCoverage {
  const program = resolveUSProgram(evidence, now);
  if (program.examSystem === "wpi-standardized" && isSharedProgram(program)) {
    return {
      kind: "wpi-direct",
      label: "WPI Direct",
      note: "The cited state record confirms the listed WPI class matches for this stream.",
      hasSharedCourse: true,
    };
  }
  if (program.examSystem === "mixed" && isSharedProgram(program)) {
    return {
      kind: "state-with-wpi-component",
      label: "State program + WPI component",
      note: "Only the listed standardized WPI classes are linked. State-specific or specialist credentials remain separate.",
      hasSharedCourse: true,
    };
  }
  // An employer may require a local or voluntary credential even when
  // the state program does not list a standalone class for this work.
  if (program.examSystem === "no-separate-state-class") {
    return {
      kind: "no-separate-state-class",
      label: "No separate class listed by the state",
      note: "Confirm with your utility whether your duties require a facility license or a voluntary credential.",
      hasSharedCourse: false,
    };
  }
  if (program.examSystem === "not-offered") {
    return {
      kind: "exam-not-offered",
      label: "Exam currently unavailable",
      note: "Check with the authority for the latest exam dates and requirements for your role.",
      hasSharedCourse: false,
    };
  }
  if (program.examSystem === "wpi-standardized" && program.sources.length) {
    return {
      kind: "class-unconfirmed",
      label: "WPI exam confirmed, class match pending",
      note: "The program uses a standardized exam. Confirm the WPI class for your local grade before choosing a course.",
      hasSharedCourse: false,
    };
  }
  if (program.examSystem === "association-specific" && program.sources.length) {
    return {
      kind: "association-specific",
      label: "Association certification",
      note: "Check the association's grade requirements and whether your employer accepts this credential.",
      hasSharedCourse: false,
    };
  }
  if (program.examSystem === "wpi-unspecified" && program.sources.length) {
    return {
      kind: "scope-unconfirmed",
      label: "WPI provider, exam version unconfirmed",
      note: "WPI involvement alone does not identify a standardized exam or its class. Check the form for your grade.",
      hasSharedCourse: false,
    };
  }
  if (["unverified", "mixed", "wpi-standardized", "wpi-unspecified", "association-specific"].includes(program.examSystem)) {
    return {
      kind: "scope-unconfirmed",
      label: "Exam scope unconfirmed",
      note: "Check the exam outline for your grade with the authority. We have no verified shared class match for this stream.",
      hasSharedCourse: false,
    };
  }
  return {
    kind: "state-specific",
    label: "State-specific / no shared course",
    note: "No shared WPI course is linked unless the cited record confirms an exact standardized class match.",
    hasSharedCourse: false,
  };
}
export function sharedUSCourses(stream?: string): CourseEntry[] {
  // Dedicated US courses take precedence for the exact track and class level
  // they cover. Every other shared western course, including higher classes of
  // the same track, stays available, and Canadian routes are untouched.
  const dedicated = getCoursesForFamily("us-wpi").filter(course => course.isActive);
  const covered = new Set(dedicated.map(course => `${course.track}:${course.classLevel}`));
  const fallback = getCoursesForFamily("western")
    .filter(course => !covered.has(`${course.track}:${course.classLevel}`));
  return [...dedicated, ...fallback].filter(course => !stream || course.track === stream);
}
/**
 * State-specific courses are linked only when their exact course keys appear in
 * the official-evidence record for the current state and program. This is
 * intentionally separate from shared WPI matching: a local course never gains
 * visibility from a WPI class number, and inactive courses never surface.
 */
export function directUSStateCourses(state: USStateConfig, stream?: string): CourseEntry[] {
  const allowed = new Set(
    state.programs
      .filter(program => !stream || program.stream === stream)
      .flatMap(program => program.directCourseKeys ?? []),
  );
  return getCoursesForFamily("us-state")
    .filter(course => allowed.has(course.courseKey))
    .filter(course => !stream || state.programs.some(program =>
      program.stream === stream && (program.directCourseKeys ?? []).includes(course.courseKey),
    ));
}
export function matchedUSCourses(state: USStateConfig, stream?: string, now?: Date): CourseEntry[] {
  const direct = directUSStateCourses(state, stream);
  const programs = state.programs.map(program => resolveUSProgram(program, now));
  const shared = sharedUSCourses(stream).filter(course => programs.some(program => program.stream === course.track && isSharedProgram(program) && program.verifiedSharedLevels.includes(course.classLevel)));
  return [...new Map([...direct, ...shared].map(course => [course.courseKey, course])).values()];
}
/** Local grade names are display-only. Never infer a credential from matching numbers. */
export function usLocalExamLabel(state: USStateConfig | undefined, course: CourseEntry | undefined, now?: Date) {
  if (!state || !course?.isActive || (course.examFamily !== "us-wpi" && course.examFamily !== "western")) return undefined;
  const program = state.programs.find(item => item.stream === course.track);
  if (!program || !matchedUSCourses(state, course.track, now).some(item => item.courseKey === course.courseKey)) return undefined;
  return resolveUSProgram(program, now).localLabelsByWpiClass?.[course.classLevel];
}

export function usCourseChoiceLabel(state: USStateConfig | undefined, course: CourseEntry) {
  const local = usLocalExamLabel(state, course);
  if (!local) return course.displayName;
  const wpi = ["", "I", "II", "III", "IV"][course.classLevel];
  return `${local} · WPI Class ${wpi}`;
}

// These three water-supply packages include distribution mains, storage,
// hydraulics and cross-connection control alongside treatment. Keep one bank
// and product per state, even when learners find it through either stream.
const combinedWaterPractice = new Map([
  ["il-water-supply", "Practice treatment and distribution for Illinois community water supplies. Class D focuses on pumping, storage and distribution."],
  ["mn-water-supply", "Minnesota combines treatment and distribution in one water supply certification program for Classes A through E."],
  ["ks-water-supply", "Practice treatment and distribution for KDHE Small System and Classes I through IV. The voluntary KWEA Distribution Systems exam is separate."],
]);

export function combinedUSWaterPracticeScope(courseKey: string): string | undefined {
  return combinedWaterPractice.get(courseKey);
}

/** Display context only. Texas Class D is a direct state credential, separate
 * from the three independent supply banks and their scope descriptions. */
export function dualStreamWaterState(courseKey: string) {
  if (courseKey === "us-texas-class-d-water") return "TX";
  return combinedWaterPractice.has(courseKey) ? statePracticeBank(courseKey)?.stateCode : undefined;
}

/** Independent practice is not a verified state exam match or a commercial grant. */
export function independentUSPracticeCourses(state?: USStateConfig, stream?: string): CourseEntry[] {
  return statePracticeCourses(state, stream).filter(course => !Object.hasOwn(REPLACED_US_COURSES, course.courseKey));
}
/** Includes replaced courses, so the links of a learner who bought one keep working. */
function statePracticeCourses(state?: USStateConfig, stream?: string): CourseEntry[] {
  return getCoursesForFamily("us-state").filter(course => {
    const bank = statePracticeBank(course.courseKey);
    if (!bank || (state && bank.stateCode !== state.code && !waterPracticeForCourse(state.code, course.courseKey))) return false;
    return !stream || bank.track === stream
      || (stream === "water-distribution" && combinedWaterPractice.has(course.courseKey));
  });
}
/**
 * Every course the US catalogue lists for this state and stream, in page order.
 * The catalogue page and every link into it use this one list, so a link can
 * only ever point at a course the page will actually show.
 */
export function usCatalogueCourses(state?: USStateConfig, stream?: string, now?: Date): CourseEntry[] {
  const listed = state ? matchedUSCourses(state, stream, now) : sharedUSCourses(stream);
  const practice = independentUSPracticeCourses(state, stream);
  return [...new Map([...listed, ...practice].map(course => [course.courseKey, course])).values()];
}
/**
 * A requested course is honoured only when this exact list contains it. An
 * unknown, unlisted or mismatched key selects nothing: never a substitute, and
 * never a course from another state presented as equivalent.
 */
export function selectedUSCatalogueCourse(courses: readonly CourseEntry[], requested: string | null | undefined): CourseEntry | undefined {
  if (!requested) return undefined;
  return courses.find(course => course.courseKey === requested);
}
/** Display context only: existing WPI product, bank and paid access identity remain unchanged. */
export function usCourseHref(
  course: CourseEntry, tool: "practice" | "mock" | "flashcards" | "formula", state?: USStateCode, stream?: string,
): string | null {
  if (!["western", "us-wpi", "us-state"].includes(course.examFamily) || !course.isActive) return null;
  const wastewater = wastewaterStreamForProduct(course.courseKey);
  if (wastewater) {
    if (tool === "formula" || (state && !wastewaterEdition(wastewater, state))) return null;
    const href = wastewaterStudyHref(wastewater, state);
    return href + (state ? "&" : "?") + "tab=" + tool;
  }
  if (state && ![...matchedUSCourses(US_STATE_CONFIGS[state]), ...statePracticeCourses(US_STATE_CONFIGS[state])].some(item => item.courseKey === course.courseKey)) return null;
  const path = tool === "practice" ? course.quizPath : tool === "mock" ? course.mockExamPath : tool === "formula" ? course.formulaPath : course.flashcardPath;
  if (!path) return null;
  const query = new URLSearchParams({ country: "US" });
  if (state) query.set("state", state);
  // Combined supply banks default to treatment. Remember a distribution
  // selection on the preview so its course details reopen the same filter.
  if (tool === "practice" && stream === "water-distribution" && dualStreamWaterState(course.courseKey)) {
    query.set("stream", stream);
  }
  // Treatment and distribution (or collection) can share a formula sheet.
  if (tool === "formula") query.set("course", course.courseKey);
  return `${path}?${query}`;
}
export function usProgramLabel(evidence: USProgramEvidence, now?: Date): string {
  const program = resolveUSProgram(evidence, now);
  const coverage = getUSProgramCoverage(program);
  if (coverage.kind === "wpi-direct") return "WPI Direct";
  if (coverage.kind === "state-with-wpi-component") return "State program + WPI component";
  if ((program.directCourseKeys ?? []).length > 0) return "State-specific preparation available";
  return coverage.label;
}
