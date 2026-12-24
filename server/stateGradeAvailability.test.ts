import { describe, expect, it } from "vitest";
import { indianaMockSupplement } from "./indianaMockSupplement";
import { miMockSupplement } from "./miMockSupplement";
import { ncMockSupplement } from "./ncMockSupplement";
import { supplementalReviewStatus } from "./stateGradeAvailability";

describe("private state mock review and tutor access", () => {
  it.each([
    ["in-wastewater-treatment", "IN-II", indianaMockSupplement(), 61999],
    ["mi-wastewater-treatment", "C", miMockSupplement(), 60999],
    ["nc-water-treatment", "B-Well", ncMockSupplement(), 59999],
  ] as const)("binds %s reserve items to their signed identity", (courseKey, municipalGrade, rows, unused) => {
    const form = { courseKey, municipalGrade };
    for (const row of rows) {
      const question = { ...row, questionNum: row.id, steps: row.steps ?? null, tip: null };
      expect(supplementalReviewStatus(form, question)).toBe(true);
      expect(supplementalReviewStatus(form, { ...question, questionNum: unused })).toBe(false);
      expect(supplementalReviewStatus(form, { ...question, question: "Replaced" })).toBe(false);
      expect(supplementalReviewStatus(form, { ...question, options: [...row.options].reverse() })).toBe(false);
      expect(supplementalReviewStatus(form, { ...question, correctIndex: (row.correctIndex + 1) % 4 })).toBe(false);
      expect(supplementalReviewStatus({ courseKey }, question)).toBeUndefined();
      expect(supplementalReviewStatus({ courseKey: "fl-wastewater-treatment", municipalGrade: "D" }, question)).toBeUndefined();
      expect(supplementalReviewStatus(form, { ...question, questionNum: 1 })).toBeUndefined();
    }
  });
});
