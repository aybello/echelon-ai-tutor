import { wastewaterMockFormat } from "./usWastewaterMock";
import { matchedUSCourses, US_STATE_CONFIGS, usLocalExamLabel } from "./usExamRouting";
import { getCourseByKey } from "./courseRegistry";
import { readUSStudyContext } from "./usStudyContext";
import { municipalMock, type MunicipalGrade } from "./municipalMock";
import { extendedStateFor, type ExtendedState } from "./extendedMock";

const hour = 3600;
const standardWaterI = new Set(["us-class1-water", "us-class1-water-dist"]);
const southCarolinaA = new Set(["wpi-class4-water", "wpi-class4-water-dist", "wpi-class4-wastewater"]);

type RegionalMockState = "OR" | "NV" | "SD" | "HI" | "SC" | "AZ" | "MO" | "OH" | "MS";
type USMockFormat = {
  count: number;
  scoredCount: number;
  duration: number;
  passThreshold: number;
  pretestState?: "OR" | "NV" | "UT" | "SD" | "HI" | "AZ" | "MO" | "OH";
  timerState?: "SC" | "MS";
  delawareThreshold?: 0.75;
  wisconsinThreshold?: 0.75;
  municipalGrade?: MunicipalGrade;
  extendedState?: ExtendedState;
};

/** Never use a conflicting URL to choose a clock, scoring plan or saved attempt. */
export function mockStudyState(search: string) {
  const params = new URLSearchParams(search);
  if (params.getAll("country").length !== 1 || params.getAll("state").length !== 1 || params.has("province")) return;
  return readUSStudyContext(search).state?.code;
}

/** Use the same dated grade on the practice page and the timed mock. */
export function missouriMockGrade(courseKey: string, search: string, now?: Date) {
  if (mockStudyState(search) !== "MO") return;
  return usLocalExamLabel(US_STATE_CONFIGS.MO, getCourseByKey(courseKey), now);
}

/** Only shared courses need state context to select their form and save a draft. */
export function regionalMockState(courseKey: string, state?: string, now?: Date): RegionalMockState | undefined {
  // Missouri's dated crosswalk excludes collection, distribution I and the
  // independent practice passes. The catalogue also resolves the US Class I bank.
  if ((state === "AZ" || state === "MO" || state === "OH") && matchedUSCourses(US_STATE_CONFIGS[state], undefined, now).some(course =>
    course.courseKey === courseKey && (course.examFamily === "us-wpi" || course.examFamily === "western"))) return state;
  if ((state === "SD" || state === "HI") && standardWaterI.has(courseKey)) return state;
  if (state === "SC" && southCarolinaA.has(courseKey)) return state;
  if (state === "MS" && courseKey.startsWith("wpi-")
    && matchedUSCourses(US_STATE_CONFIGS.MS, "wastewater-treatment", now).some(course => course.courseKey === courseKey)) return state;
  if ((state === "OR" || state === "NV") && courseKey.startsWith("wpi-") && wastewaterMockFormat(courseKey, state))
    return state;
}

function scoredOnly(count: number, hours = 3, passThreshold = 0.7): USMockFormat {
  // Whole seconds, so 110 minutes written as hours stays exact.
  return { count, scoredCount: count, duration: Math.round(hours * hour), passThreshold };
}

/** Overrides for full mocks only. Practice sets, preview limits and access stay course-owned. */
export function usMockFormat(courseKey: string, state?: string, now?: Date, grade?: MunicipalGrade, extendedPractice = false): USMockFormat | undefined {
  if (extendedPractice) {
    const extendedState = extendedStateFor(courseKey, state);
    if (!grade && extendedState) return { ...scoredOnly(100), count: 110, extendedState };
    return;
  }
  if (grade) {
    const profile = municipalMock(courseKey);
    const form = profile?.choices.find(choice => choice.grade === grade);
    if (!form || form.written || (state && state !== profile?.code)) return;
    if (courseKey === "de-wastewater-treatment")
      return { ...scoredOnly(form.count, form.hours, 0.75), delawareThreshold: 0.75, municipalGrade: grade };
    return { ...scoredOnly(form.count, form.hours), scoredCount: form.scoredCount ?? form.count, municipalGrade: grade };
  }
  switch (courseKey) {
    case "ok-wastewater-collection":
    case "ok-water-distribution": return scoredOnly(50);
    // DNREC's License Exam guidance and 16 Del. Admin. Code 4463 §7.1.1
    // set the cut score. Count and clock remain Echelon practice settings.
    case "de-wastewater-treatment":
    case "de-water-treatment":
    case "de-water-distribution":
      return { ...scoredOnly(100, 3, 0.75), delawareThreshold: 0.75 };
    case "wi-water-treatment": return scoredOnly(80, 3, 0.75);
    case "wi-water-distribution": return scoredOnly(40, 3, 0.75);
    // NR 114.54(1) requires 75% per wastewater exam. Old 50-item drafts
    // have the same length, so the signed session must carry the target.
    case "wi-wastewater-general":
    case "wi-wastewater-ss-basic": return { ...scoredOnly(50, 3, 0.75), wisconsinThreshold: 0.75 };
    // DEP Operator Certification Program Handbook, July 2026: distribution and
    // Class D exams have 50 questions in two hours. Classes A to C have 100 in three.
    case "fl-water-distribution-l1":
    case "fl-water-distribution-l2":
    case "fl-water-distribution-l3":
    case "fl-water-treatment-d":
    case "fl-wastewater-treatment-d": return scoredOnly(50, 2);
    // PSI bulletin 7764, p. 1 gives MDEQ treatment I–IV and collection I–II
    // four hours. These dedicated banks keep their existing scoring plan.
    case "ms-wastewater-treatment":
    case "ms-wastewater-collection": return scoredOnly(100, 4);
    // State Water Board exam information sheets, Rev. 2/2021. Grades IV and V
    // are all two-point multiple choice. Grade I also has true or false items,
    // so its form keeps only the total and the clock.
    case "ca-wastewater-treatment-i": return scoredOnly(80, 2.5);
    case "ca-wastewater-treatment-iv": return scoredOnly(64, 4);
    case "ca-wastewater-treatment-v": return scoredOnly(70, 4);
    // CWEA CSM Candidate Handbook, May 2025: Grade 4 has 85 questions.
    case "ca-wastewater-collection-csm4": return scoredOnly(85);
    case "tx-water-a":
    case "tx-wastewater-a": return scoredOnly(100, 6);
  }
  const region = regionalMockState(courseKey, state, now);
  // Existing Arizona treatment IV attempts have no regional marker.
  // All new Missouri forms carry their region, including treatment IV.
  if (region === "MO" || region === "OH" || region === "SD" || region === "HI" || (region === "AZ" && courseKey !== "wpi-class4-wastewater"))
    return { ...scoredOnly(100), count: 110, pretestState: region };
  const wastewater = wastewaterMockFormat(courseKey, state);
  if (region === "SC" || region === "MS")
    return { ...scoredOnly(100, 4), ...wastewater, timerState: region };
  if (wastewater) return { ...scoredOnly(100), ...wastewater };
}

/** Old receipts keep the target they were issued, even when the length is unchanged. */
export function issuedPracticeThreshold(courseKey: string, count: number, threshold: number, issued?: { delawareThreshold?: 0.75; wisconsinThreshold?: 0.75 }) {
  if (issued && (courseKey === "wi-wastewater-general" || courseKey === "wi-wastewater-ss-basic"))
    return count === 50 && issued.wisconsinThreshold === 0.75 ? 0.75 : 0.7;
  if (issued && threshold === 0.75 && usMockFormat(courseKey)?.delawareThreshold) return issued.delawareThreshold ?? 0.7;
  return count === 100 && (courseKey === "wi-water-treatment" || courseKey === "wi-water-distribution")
    ? 0.7 : threshold;
}
