import { describe, expect, it } from "vitest";
import { getAllCourses } from "./courseRegistry";
import { statePracticeBank, US_STATE_PRACTICE_BANKS } from "./pennsylvaniaBanks";
import { eligibleInteractiveCourseKeys, isInteractiveCourseEligible } from "./interactiveEligibility";

describe("trusted interactive course eligibility", () => {
  it("preserves the exact canonical cohort without loading independent-bank labels at runtime", () => {
    const expected = getAllCourses().filter(course => course.isActive && course.courseKey !== "electrician-309a" && !statePracticeBank(course.courseKey) && course.examFamily !== "qc-state").map(course => course.courseKey).sort();
    expect(eligibleInteractiveCourseKeys()).toEqual(expected);
    expect(expected).toHaveLength(38);
    for (const bank of US_STATE_PRACTICE_BANKS) expect(isInteractiveCourseEligible(bank.courseKey)).toBe(false);
    expect(isInteractiveCourseEligible("us-texas-class-d-water")).toBe(true);
    expect(isInteractiveCourseEligible("unknown")).toBe(false);
    expect(isInteractiveCourseEligible("qc-opa")).toBe(false);
    expect(isInteractiveCourseEligible("qc-ord")).toBe(false);
  });
});
