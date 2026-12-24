import { describe, expect, it, vi } from "vitest";
import * as formats from "../shared/usMockFormat";
import { transferForm, unpackTransfer } from "./mockHandoff";
import {
  issueMockSession, mockSpecification, scoredMockQuestionNums,
  validateMockSubmission, verifyMockSession,
} from "./mockExamSession";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "wisconsin-mock-test-only" } }));

const owner = "wisconsin-test-learner";
const questionNums = Array.from({ length: 50 }, (_, index) => index + 1);
const issuedQuestions = questionNums.map(questionNum => ({
  questionNum, module: "Safety", difficulty: null, topic: null, question: `Question ${questionNum}`,
  options: ["A", "B", "C", "D"], correctIndex: 0, explanation: null, steps: null, tip: null, isCalc: false,
}));

function issue(courseKey: string, snapshot: boolean) {
  return issueMockSession({
    ...mockSpecification(courseKey), owner, preview: false, questionNums,
    // The server must supply the marker even if its caller omits it.
    wisconsinThreshold: undefined, issuedQuestions: snapshot ? issuedQuestions : undefined,
    transferForm: snapshot ? transferForm(courseKey) : undefined,
  }).token;
}

function checkBoundary(token: string, threshold: 0.7 | 0.75) {
  const manifest = verifyMockSession(token, owner);
  expect(manifest.wisconsinThreshold).toBe(threshold === 0.75 ? 0.75 : undefined);
  expect(manifest.delawareThreshold).toBeUndefined();
  expect(scoredMockQuestionNums(manifest)).toEqual(questionNums);
  if (manifest.version === 3) {
    const moved = unpackTransfer(owner, transferForm(manifest.courseKey), token, {
      currentIdx: 1, selected: questionNums.map(() => null), flagged: [],
    });
    expect(moved.wisconsinThreshold).toBe(manifest.wisconsinThreshold);
    expect(moved.deadline).toBe(manifest.deadline);
  }
  const submission = {
    sessionId: manifest.sessionId, examType: manifest.examType, bankKey: manifest.courseKey,
    answers: questionNums.map(questionNum => ({ questionNum })),
    wisconsinThreshold: threshold === 0.75 ? 0.7 : 0.75, // Client input cannot change the issued target.
  };
  const result = validateMockSubmission(manifest, submission);
  const required = threshold === 0.75 ? 38 : 35;
  expect(result.passes(required - 1, 50)).toBe(false);
  expect(result.passes(required, 50)).toBe(true);
  expect(formats.issuedPracticeThreshold(manifest.courseKey, 50, 0.75, manifest)).toBe(threshold);
}

describe.each(["wi-wastewater-general", "wi-wastewater-ss-basic"])("%s scoring under NR 114.54(1)", courseKey => {
  it.each([false, true])("requires 38/50 for a new form, preserving 35/50 for an earlier signed form (snapshot %s)", snapshot => {
    expect(mockSpecification(courseKey)).toMatchObject({
      count: 50, scoredCount: 50, duration: 10800, passThreshold: 0.75, wisconsinThreshold: 0.75,
    });
    // Recreate the former issuer to exercise verification of a real markerless
    // receipt. Question count and duration alone cannot distinguish this form.
    const former = vi.spyOn(formats, "usMockFormat").mockReturnValue({
      count: 50, scoredCount: 50, duration: 10800, passThreshold: 0.7,
    });
    let previous: string;
    try {
      previous = issue(courseKey, snapshot);
    } finally {
      former.mockRestore();
    }
    checkBoundary(previous, 0.7);
    checkBoundary(issue(courseKey, snapshot), 0.75);
  });
});

it("rejects a Wisconsin scoring marker on another 50-question course", () => {
  expect(() => issueMockSession({
    ...mockSpecification("ok-water-distribution"), owner, questionNums, preview: false, wisconsinThreshold: 0.75,
  })).toThrow("valid exam");
});
