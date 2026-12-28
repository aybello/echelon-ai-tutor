import { describe, expect, it, vi } from "vitest";
import { getAllCourses } from "../shared/courseRegistry";
import { QC_PRACTICE_MOCK, QUEBEC_PRACTICE_BANKS, quebecBank } from "../shared/quebecBanks";
import { issueMockSession, mockPassThreshold, mockSpecification, scoredMockQuestionNums, validateMockSubmission, verifyMockSession, type MockManifest } from "./mockExamSession";

vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "mock-boundary-test-only" } }));

const owner = "mock-boundary-test-owner";

describe("issued mock scoring", () => {
  it.each(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey))("uses the Quebec practice settings for %s", key => {
    const spec = mockSpecification(key);
    expect(spec).toMatchObject({ courseKey: key, examType: key, bankKey: quebecBank(key)!.bankKey, count: 50, scoredCount: 50, duration: 10800, passThreshold: 0.6 });
    expect(spec).toMatchObject(QC_PRACTICE_MOCK);
    expect(mockPassThreshold(key)).toBe(spec.passThreshold);
  });

  it("uses 75% for Wisconsin and Delaware mocks and 70% for other non-Quebec courses", () => {
    for (const course of getAllCourses().filter(c => c.examFamily !== "qc-state")) {
      const requires75 = [
        "wi-water-treatment", "wi-water-distribution", "wi-wastewater-general", "wi-wastewater-ss-basic",
        "de-water-treatment", "de-water-distribution", "de-wastewater-treatment",
      ].includes(course.courseKey);
      expect(mockPassThreshold(course.courseKey), course.courseKey).toBe(requires75 ? 0.75 : 0.7);
    }
  });

  it.each([
    ...QUEBEC_PRACTICE_BANKS.map(bank => ({ key: bank.courseKey, count: 50, below: 29, passing: 30 })),
    { key: "oit", count: 100, below: 69, passing: 70 },
    { key: "wi-water-treatment", count: 80, below: 59, passing: 60 },
    { key: "wi-water-distribution", count: 40, below: 29, passing: 30 },
  ])("grades $key at the inclusive boundary for every manifest version", ({ key, count, below, passing }) => {
    const spec = mockSpecification(key);
    const ids = Array.from({ length: count }, (_, i) => i + 1);
    const base = { ...spec, owner, preview: false, questionNums: ids };
    const v2 = verifyMockSession(issueMockSession(base).token, owner);
    const issuedQuestions = ids.map(questionNum => ({ questionNum, module: "Test", topic: null, difficulty: null, question: `Question ${questionNum}`, options: ["A", "B", "C", "D"], correctIndex: 0, explanation: null, steps: null, tip: null, isCalc: false }));
    const v3 = verifyMockSession(issueMockSession({ ...base, issuedQuestions }).token, owner);
    expect([v2.version, v3.version]).toEqual([2, 3]);
    // V1 manifests have no snapshot or encrypted pre-test plan. Exercise the
    // decoded legacy shape without adding a V1 issuing path to production.
    const v1: MockManifest = { ...v2, version: 1 };
    for (const manifest of [v1, v2, v3]) {
      const submission = { sessionId: manifest.sessionId, examType: spec.examType, bankKey: key, answers: ids.map(questionNum => ({ questionNum })), passThreshold: 0 };
      const scoring = validateMockSubmission(manifest, submission);
      const scoredCount = scoredMockQuestionNums(manifest).length;
      expect(scoredCount).toBe(count);
      expect(scoring.passes(below, scoredCount)).toBe(false);
      expect(scoring.passes(passing, scoredCount)).toBe(true);
    }
  });

  it("never reports a preview as a pass", () => {
    const spec = mockSpecification("oit");
    const questionNums = Array.from({ length: 30 }, (_, i) => i + 1);
    const { manifest } = issueMockSession({ ...spec, questionNums, owner, preview: true });
    const scoring = validateMockSubmission(manifest, { sessionId: manifest.sessionId, examType: spec.examType, bankKey: spec.courseKey, answers: questionNums.map(questionNum => ({ questionNum })) });
    expect(scoring.passes(30, 30)).toBe(false);
  });
});
