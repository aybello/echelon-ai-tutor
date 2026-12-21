import { describe, expect, it, vi } from "vitest";
import { issuedPracticeThreshold, usMockFormat } from "../shared/usMockFormat";
import {
  issueMockSession, mockSpecification, scoredMockQuestionNums,
  validateMockSubmission, verifyMockSession, type MockManifest,
} from "./mockExamSession";

vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "delaware-mock-test-only" } }));

const owner = "delaware-test-learner";
const questionNums = Array.from({ length: 100 }, (_, index) => index + 1);
const issuedQuestions = questionNums.map(questionNum => ({
  questionNum, module: "Safety", difficulty: null, topic: null, question: `Question ${questionNum}`,
  options: ["A", "B", "C", "D"], correctIndex: 0, explanation: null, steps: null, tip: null, isCalc: false,
}));

function checkBoundary(manifest: MockManifest, required: number) {
  const submission = {
    sessionId: manifest.sessionId, examType: manifest.examType, bankKey: manifest.courseKey,
    answers: questionNums.map(questionNum => ({ questionNum })),
    delawareThreshold: 0, // Submission parameters cannot lower the issued target.
  };
  const scoring = validateMockSubmission(manifest, submission);
  const count = scoredMockQuestionNums(manifest).length;
  expect(count).toBe(100);
  expect(scoring.passes(required - 1, count)).toBe(false);
  expect(scoring.passes(required, count)).toBe(true);
  const format = usMockFormat(manifest.courseKey)!;
  expect(issuedPracticeThreshold(manifest.courseKey, count, format.passThreshold, {
    delawareThreshold: manifest.delawareThreshold,
  })).toBe(required / count);
}

describe("Delaware mock cut scores", () => {
  it.each(["de-wastewater-treatment", "de-water-treatment", "de-water-distribution"])(
    "requires 75% on new %s exams and preserves 70% on restored exams",
    courseKey => {
      const spec = mockSpecification(courseKey);
      expect(spec).toMatchObject({ count: 100, scoredCount: 100, duration: 10800, passThreshold: 0.75 });
      const base = { ...spec, owner, preview: false, questionNums };
      const v2 = verifyMockSession(issueMockSession({ ...base, delawareThreshold: undefined }).token, owner);
      const v3 = verifyMockSession(issueMockSession({ ...base, issuedQuestions }).token, owner);
      expect([v2.version, v3.version]).toEqual([2, 3]);
      for (const current of [v2, v3]) {
        expect(current.delawareThreshold).toBe(0.75);
        checkBoundary(current, 75);
        // Old signed sessions have the same count and duration but no marker.
        checkBoundary({ ...current, delawareThreshold: undefined }, 70);
      }
      checkBoundary({ ...v2, version: 1, delawareThreshold: undefined }, 70);
    },
  );

  it("rejects a Delaware marker on a different course", () => {
    expect(() => issueMockSession({
      ...mockSpecification("oit"), owner, questionNums, preview: false, delawareThreshold: 0.75,
    })).toThrow("valid exam");
  });
});
