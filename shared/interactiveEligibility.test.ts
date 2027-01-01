import { QUEBEC_PRACTICE_BANKS } from "./quebecBanks";
import { describe, expect, it } from "vitest";
import { getAllCourses } from "./courseRegistry";
import { statePracticeBank, US_STATE_PRACTICE_BANKS } from "./pennsylvaniaBanks";
import { eligibleInteractiveCourseKeys, isInteractiveCourseEligible } from "./interactiveEligibility";

describe("trusted interactive course eligibility", () => {
  const standaloneKeys = [...QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey), "us-ww-treatment", "us-ww-collection"];

  it.each(standaloneKeys)("keeps %s active for practice but ineligible for interactive games", courseKey => {
    expect(isInteractiveCourseEligible(courseKey)).toBe(false);
    expect(getAllCourses().find(course => course.courseKey === courseKey)?.isActive).toBe(true);
  });

  it("preserves the exact canonical cohort without loading independent-bank labels at runtime", () => {
    const expected = getAllCourses()
      .filter(course => course.isActive && !["electrician-309a", "tx-journeyman-electrician"].includes(course.courseKey) &&
        !statePracticeBank(course.courseKey) && !standaloneKeys.includes(course.courseKey) &&
        course.courseKey !== "limited-surface-water")
      .map(course => course.courseKey)
      .sort();
    expect(eligibleInteractiveCourseKeys()).toEqual(expected);
    expect(expected).toHaveLength(38);
    for (const bank of US_STATE_PRACTICE_BANKS) expect(isInteractiveCourseEligible(bank.courseKey)).toBe(false);
    expect(isInteractiveCourseEligible("us-texas-class-d-water")).toBe(true);
    expect(isInteractiveCourseEligible("unknown")).toBe(false);
    // Its drills come from its own bank on /limited-surface-water-games, not the trusted engine.
    expect(isInteractiveCourseEligible("limited-surface-water")).toBe(false);
  });
});
