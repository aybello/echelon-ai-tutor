import { wastewaterMockFormat } from "./usWastewaterMock";
import { matchedUSCourses, US_STATE_CONFIGS, usLocalExamLabel } from "./usExamRouting";
import { getCourseByKey } from "./courseRegistry";
import { readUSStudyContext } from "./usStudyContext";
import { municipalMock, type MunicipalGrade } from "./municipalMock";

const hour = 3600;
const standardWaterI = new Set(["us-class1-water", "us-class1-water-dist"]);
const southCarolinaA = new Set(["wpi-class4-water", "wpi-class4-water-dist", "wpi-class4-wastewater"]);

type RegionalMockState = "OR" | "NV" | "SD" | "HI" | "SC" | "AZ" | "MO";
type USMockFormat = {
  count: number;
  scoredCount: number;
  duration: number;
  passThreshold: number;
  pretestState?: "OR" | "NV" | "UT" | "SD" | "HI" | "AZ" | "MO";
  timerState?: "SC";
  municipalGrade?: MunicipalGrade;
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
  if ((state === "AZ" || state === "MO") && matchedUSCourses(US_STATE_CONFIGS[state], undefined, now).some(course =>
    course.courseKey === courseKey && (course.examFamily === "us-wpi" || course.examFamily === "western"))) return state;
  if ((state === "SD" || state === "HI") && standardWaterI.has(courseKey)) return state;
  if (state === "SC" && southCarolinaA.has(courseKey)) return state;
  if ((state === "OR" || state === "NV") && courseKey.startsWith("wpi-") && wastewaterMockFormat(courseKey, state))
    return state;
}

function scoredOnly(count: number, hours = 3, passThreshold = 0.7): USMockFormat {
  return { count, scoredCount: count, duration: hours * hour, passThreshold };
}

/** Overrides for full mocks only. Practice sets, preview limits and access stay course-owned. */
export function usMockFormat(courseKey: string, state?: string, now?: Date, grade?: MunicipalGrade): USMockFormat | undefined {
  if (grade) {
    const profile = municipalMock(courseKey);
    const form = profile?.choices.find(choice => choice.grade === grade);
    if (!form || form.written || (state && state !== profile?.code)) return;
    return { ...scoredOnly(form.count, form.hours), municipalGrade: grade };
  }
  switch (courseKey) {
    case "wi-water-treatment": return scoredOnly(80, 3, 0.75);
    case "wi-water-distribution": return scoredOnly(40, 3, 0.75);
    case "wi-wastewater-general":
    case "wi-wastewater-ss-basic": return scoredOnly(50);
    case "fl-water-distribution-l3": return scoredOnly(50, 2);
    case "tx-water-a":
    case "tx-wastewater-a": return scoredOnly(100, 6);
  }
  const region = regionalMockState(courseKey, state, now);
  // Existing Arizona treatment IV attempts have no regional marker.
  // All new Missouri forms carry their region, including treatment IV.
  if (region === "MO" || region === "SD" || region === "HI" || (region === "AZ" && courseKey !== "wpi-class4-wastewater"))
    return { ...scoredOnly(100), count: 110, pretestState: region };
  const wastewater = wastewaterMockFormat(courseKey, state);
  if (region === "SC")
    return { ...scoredOnly(100, 4), ...wastewater, timerState: region };
  if (wastewater) return { ...scoredOnly(100), ...wastewater };
}

/** Existing 100-item Wisconsin water attempts were issued with the former 70% target. */
export function issuedPracticeThreshold(courseKey: string, count: number, threshold: number) {
  return count === 100 && (courseKey === "wi-water-treatment" || courseKey === "wi-water-distribution")
    ? 0.7 : threshold;
}
