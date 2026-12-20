import { wastewaterMockFormat } from "./usWastewaterMock";
import { matchedUSCourses, US_STATE_CONFIGS } from "./usExamRouting";
import { readUSStudyContext } from "./usStudyContext";

const hour = 3600;
const standardWaterI = new Set(["us-class1-water", "us-class1-water-dist"]);
const southCarolinaA = new Set(["wpi-class4-water", "wpi-class4-water-dist", "wpi-class4-wastewater"]);

type RegionalMockState = "OR" | "NV" | "SD" | "SC" | "AZ";
type USMockFormat = {
  count: number;
  scoredCount: number;
  duration: number;
  passThreshold: number;
  pretestState?: "OR" | "NV" | "UT" | "SD" | "AZ";
  timerState?: "SC";
};

/** Never use a conflicting URL to choose a clock, scoring plan or saved attempt. */
export function mockStudyState(search: string) {
  const params = new URLSearchParams(search);
  if (params.getAll("country").length !== 1 || params.getAll("state").length !== 1 || params.has("province")) return;
  return readUSStudyContext(search).state?.code;
}

/** Only shared courses need state context to select their form and save a draft. */
export function regionalMockState(courseKey: string, state?: string): RegionalMockState | undefined {
  // Arizona uses the US Class I drinking-water banks and shared WPI banks
  // for the other grades. Match the exact catalogue course, not just a level.
  if (state === "AZ" && matchedUSCourses(US_STATE_CONFIGS.AZ).some(course =>
    course.courseKey === courseKey && (course.examFamily === "us-wpi" || course.examFamily === "western"))) return state;
  if (state === "SD" && standardWaterI.has(courseKey)) return state;
  if (state === "SC" && southCarolinaA.has(courseKey)) return state;
  if ((state === "OR" || state === "NV") && courseKey.startsWith("wpi-") && wastewaterMockFormat(courseKey, state))
    return state;
}

function scoredOnly(count: number, hours = 3, passThreshold = 0.7): USMockFormat {
  return { count, scoredCount: count, duration: hours * hour, passThreshold };
}

/** Overrides for full mocks only. Practice sets, preview limits and access stay course-owned. */
export function usMockFormat(courseKey: string, state?: string): USMockFormat | undefined {
  switch (courseKey) {
    case "wi-water-treatment": return scoredOnly(80, 3, 0.75);
    case "wi-water-distribution": return scoredOnly(40, 3, 0.75);
    case "wi-wastewater-general":
    case "wi-wastewater-ss-basic": return scoredOnly(50);
    case "fl-water-distribution-l3": return scoredOnly(50, 2);
    case "tx-water-a":
    case "tx-wastewater-a": return scoredOnly(100, 6);
  }
  const region = regionalMockState(courseKey, state);
  // Treatment IV already uses 100 scored plus ten hidden items everywhere.
  // Its existing signed attempts carry no regional scoring marker.
  if (region === "SD" || (region === "AZ" && courseKey !== "wpi-class4-wastewater"))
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
