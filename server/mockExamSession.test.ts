import { beforeEach, describe, expect, it, vi } from "vitest";
import * as wastewater from "../shared/usWastewaterMock";
import * as usFormats from "../shared/usMockFormat";
import { ENV } from "./_core/env";
import {
  activeMockQuestion, issuedMockQuestions, issueMockSession, mockOwner, mockSpecification,
  scoredMockQuestionNums, selectMockQuestions, validateMockSubmission, verifyMockSession,
} from "./mockExamSession";
describe("mock session authority", () => {
  beforeEach(() => { ENV.cookieSecret = "test-only-signing-key"; });
  it("does not expose answer keys or explanations in the active-exam projection", () => {
    const active = activeMockQuestion({
      id: 1, module: "Safety", question: "Prompt", options: ["A", "B", "C", "D"],
      correctIndex: 2, explanation: "Only available after scoring.", diagramId: "diagram-1", diagramAlt: "Diagram",
    });
    expect(active).toEqual({ id: 1, module: "Safety", question: "Prompt", options: ["A", "B", "C", "D"], diagramId: "diagram-1", diagramAlt: "Diagram" });
    expect(active).not.toHaveProperty("correctIndex");
    expect(active).not.toHaveProperty("explanation");
  });
  it("binds the session to the verified learner, bank, duration and complete question list", () => {
    const spec = mockSpecification("class4-ww");
    expect(spec.bankKey).toBe("class4-wastewater");
    const owner = mockOwner({ userId: null, studentEmail: "one@example.com" });
    const issued = issueMockSession({ ...spec, owner, preview: false, questionNums: Array.from({ length: 100 }, (_, i) => i + 1) }, 1000);
    expect(verifyMockSession(issued.token, owner)).toMatchObject({ deadline: 10801000, bankKey: "class4-wastewater" });
    expect(() => verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: "two@example.com" }))).toThrow("another learner");
    expect(() => validateMockSubmission(issued.manifest, { sessionId: issued.manifest.sessionId, bankKey: "class4-ww", examType: "class4-ww", answers: [{ questionNum: 1 }] })).toThrow("exactly once");
  });
  it("cannot issue a short full exam or a preview for a paid-only course", () => {
    const spec = mockSpecification("class4-ww");
    expect(() => issueMockSession({ ...spec, owner: "test", preview: false, questionNums: [1] })).toThrow("complete");
    expect(() => issueMockSession({ ...spec, owner: "test", preview: true, questionNums: Array.from({ length: 30 }, (_, i) => i + 1) })).toThrow("complete");
  });
  it("rejects a highly compressible issued snapshot above the decompression limit", () => {
    const spec = mockSpecification("class4-ww");
    const questionNums = Array.from({ length: 100 }, (_, i) => i + 1);
    const issuedQuestions = questionNums.map(questionNum => ({
      questionNum, module: "Safety", topic: null, difficulty: "easy", question: "Prompt",
      options: ["A", "B", "C", "D"], correctIndex: 0, explanation: "x".repeat(6_000),
      steps: null, tip: null, isCalc: false,
    }));

    expect(() => issueMockSession({ ...spec, owner: "test", preview: false, questionNums, issuedQuestions }))
      .toThrow("issued review context is too large");
  });
  it("keeps course-specific exam sizes and fails closed on unknown courses", () => {
    expect(mockSpecification("oit-ww")).toMatchObject({ count: 50, duration: 3600 });
    expect(mockSpecification("electrician-309a")).toMatchObject({ count: 100, duration: 14400 });
    expect(mockSpecification("class1-water").examType).toBe("class1");
    expect(() => mockSpecification("made-up")).toThrow("Unknown");
  });
  it("selects unique questions to configured targets and fills only from eligible pool", () => {
    const pool = Array.from({ length: 150 }, (_, i) => ({ id: i + 1, module: i < 75 ? "A" : "B" }));
    const sample = selectMockQuestions([...pool, pool[0]], { A: 40, B: 60 }, 100);
    expect(sample).toHaveLength(100); expect(new Set(sample.map(q => q.id)).size).toBe(100);
    expect(sample.filter(q => q.module === "A")).toHaveLength(40);
  });
  it("fills sparse module weights from the eligible bank without shortening the exam", () => {
    const pool = Array.from({ length: 110 }, (_, i) => ({ id: i + 1, module: i < 2 ? "Rare" : "Common" }));
    expect(selectMockQuestions(pool, { Rare: 80, Common: 20 }, 100)).toHaveLength(100);
    expect(selectMockQuestions(pool.slice(0, 99), { Rare: 80, Common: 20 }, 100)).toHaveLength(99);
  });

});

describe("Class IV unscored practice items", () => {
  beforeEach(() => { ENV.cookieSecret = "test-only-signing-key"; });
  it("issues 110 unique items, conceals the scoring plan, and requires all answers", () => {
    const spec = mockSpecification("wpi-class4-wastewater");
    const ids = Array.from({ length: 110 }, (_, i) => i + 1);
    const owner = mockOwner({ studentEmail: "test@example.invalid", userId: null });
    const issued = issueMockSession({ ...spec, owner, preview: false, questionNums: ids, unscoredQuestionNums: ids.slice(100) });
    const verified = verifyMockSession(issued.token, owner);
    expect(scoredMockQuestionNums(verified)).toEqual(ids.slice(0, 100));
    const decoded = JSON.parse(Buffer.from(issued.token.split(".")[0], "base64url").toString());
    expect(decoded).not.toHaveProperty("unscoredQuestionNums");
    expect(decoded.scoring).not.toContain(JSON.stringify(ids.slice(100)));
    expect(() => validateMockSubmission(verified, { sessionId: verified.sessionId, examType: spec.examType, bankKey: spec.courseKey, answers: ids.slice(0, 100).map(questionNum => ({ questionNum })) })).toThrow("exactly once");
    expect(() => issueMockSession({ ...spec, owner, preview: false, questionNums: ids, unscoredQuestionNums: Array(10).fill(101) })).toThrow("scoring");
  });
  it("keeps scoring of existing v1 100-item mocks", () => {
    const ids = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(scoredMockQuestionNums({ version: 1, courseKey: "wpi-class4-wastewater", questionNums: ids } as any)).toEqual(ids);
  });
});

describe("regional wastewater session compatibility", () => {
  beforeEach(() => { ENV.cookieSecret = "test-only-signing-key"; });
  const owner = "synthetic-learner";
  const ids = Array.from({ length: 110 }, (_, i) => i + 1);
  const hundred = ids.slice(0, 100);
  const utah = ["ut-wastewater-treatment", "ut-wastewater-collection"];

  it.each(["wi-water-treatment", "wi-water-distribution", "wi-wastewater-general", "wi-wastewater-ss-basic", "fl-water-distribution-l3"])(
    "honors the original clock and 70%% target for existing 100-item %s attempts", courseKey => {
      const previous = vi.spyOn(usFormats, "usMockFormat").mockReturnValue(undefined);
      let token: string;
      try {
        token = issueMockSession({ ...mockSpecification(courseKey), questionNums: hundred, owner, preview: false }, 1000).token;
      } finally {
        previous.mockRestore();
      }
      const manifest = verifyMockSession(token, owner);
      expect(manifest.deadline).toBe(10801000);
      expect(scoredMockQuestionNums(manifest)).toEqual(hundred);
      const scoring = validateMockSubmission(manifest, {
        sessionId: manifest.sessionId, bankKey: courseKey, examType: courseKey,
        answers: hundred.map(questionNum => ({ questionNum })),
      });
      expect(scoring.passes(70, 100)).toBe(true);
      expect(scoring.passes(69, 100)).toBe(false);
      expect(() => issueMockSession({ ...mockSpecification(courseKey), owner, preview: false, questionNums: hundred })).toThrow("complete");
    },
  );

  it("binds the South Carolina timer to its specific grade and rejects mismatched marks", () => {
    const form = { ...mockSpecification("wpi-class4-water", "SC"), questionNums: hundred, owner, preview: false };
    expect(() => issueMockSession({ ...form, duration: 10800 })).toThrow("complete");
    expect(() => issueMockSession({ ...form, timerState: undefined })).toThrow("complete");
    expect(() => issueMockSession({ ...form, pretestState: "SD" })).toThrow("complete");
    expect(() => issueMockSession({ ...form, ...mockSpecification("wpi-class3-water") })).toThrow("complete");
  });

  it.each(utah)("honors existing 100-item v2 and v3 %s sessions without issuing new ones", courseKey => {
    const issuedQuestions = hundred.map(questionNum => ({
      questionNum, module: "Safety", topic: null, difficulty: "easy", question: "Prompt " + questionNum,
      options: ["A", "B", "C", "D"], correctIndex: questionNum % 4, explanation: "Original explanation",
      steps: null, tip: null, isCalc: false,
    }));
    // Recreate the former Utah format only while issuing the fixtures. Use
    // the real signing, snapshot, verification and scoring paths throughout.
    const previous = vi.spyOn(wastewater, "wastewaterMockFormat").mockReturnValue(undefined);
    const legacy = { courseKey, examType: courseKey, bankKey: courseKey, owner,
      duration: 10800, preview: false, questionNums: hundred };
    let sessions: ReturnType<typeof issueMockSession>[];
    try {
      sessions = [issueMockSession(legacy), issueMockSession({ ...legacy, issuedQuestions })];
    } finally {
      previous.mockRestore();
    }
    expect(mockSpecification(courseKey)).toMatchObject({ count: 110, scoredCount: 100, pretestState: "UT" });
    expect(() => issueMockSession(legacy)).toThrow("complete");
    sessions.forEach(({ token }, index) => {
      const verified = verifyMockSession(token, owner);
      expect(verified.version).toBe(index + 2);
      expect(verified.pretestState).toBeUndefined();
      expect(verified.scoring).toBeUndefined();
      expect(scoredMockQuestionNums(verified)).toEqual(hundred);
      expect(issuedMockQuestions(verified)).toEqual(index === 0 ? null : issuedQuestions);
      const scoring = validateMockSubmission(verified, {
        sessionId: verified.sessionId, examType: courseKey, bankKey: courseKey,
        answers: hundred.map(questionNum => ({ questionNum })),
      });
      expect(scoring.passes(69, 100)).toBe(false);
      expect(scoring.passes(70, 100)).toBe(true);
      expect(() => scoredMockQuestionNums({ ...verified, pretestState: "UT" })).toThrow("scoring plan");
      expect(() => scoredMockQuestionNums({ ...verified, questionNums: ids })).toThrow("scoring plan");
    });
  });

  it.each([
    ["wpi-class1-wastewater", "NV"], ["wpi-class2-wastewater", undefined],
    ["wpi-class3-wastewater", "AK"], ["wpi-class4-water-coll", "AK"],
    ["wpi-class1-water", "AZ"], ["wpi-class1-water-dist", "AZ"],
    ["wpi-class4-water-coll", undefined], ["wpi-class2-water-coll", "GA"],
    ["wpi-class2-water", "OR"], ["ut-water-treatment", undefined],
    ["oh-wastewater-treatment", "NV"],
  ] as const)("keeps %s in %s on its standard 100 scored questions", (courseKey, state) => {
    const spec = mockSpecification(courseKey, state);
    expect(spec).toMatchObject({ count: 100, scoredCount: 100, duration: 10800 });
    expect(spec.pretestState).toBeUndefined();
    const form = { ...spec, owner, preview: false, questionNums: hundred };
    const verified = verifyMockSession(issueMockSession(form).token, owner);
    expect(scoredMockQuestionNums(verified)).toEqual(hundred);
    expect(() => issueMockSession({ ...form, questionNums: ids, unscoredQuestionNums: ids.slice(100) })).toThrow("complete");
  });

  it.each([undefined, "OR", "NV", "AZ"])("preserves global WPI treatment IV in %s", state => {
    const spec = mockSpecification("wpi-class4-wastewater", state);
    expect(spec).toMatchObject({ count: 110, scoredCount: 100, duration: 10800 });
    expect(spec.pretestState).toBeUndefined();
    const issued = issueMockSession({ ...spec, owner, preview: false, questionNums: ids, unscoredQuestionNums: ids.slice(0, 10) });
    expect(scoredMockQuestionNums(verifyMockSession(issued.token, owner))).toEqual(ids.slice(10));
  });

  it.each([
    ["ut-wastewater-treatment", "UT", 100], ["ut-wastewater-collection", undefined, 110],
    ["ut-wastewater-treatment", "OR", 110], ["wpi-class1-wastewater", "NV", 110],
    ["wpi-class2-wastewater", "OR", 100], ["wpi-class3-water-coll", "NV", 100],
    ["wpi-class4-water-coll", "UT", 110], ["wpi-class4-wastewater", "NV", 110],
    ["wpi-class2-water", "OR", 110], ["wpi-class1-water", "AZ", 110],
    ["us-class1-water-dist", "AZ", 100], ["wpi-class4-water-coll", "AZ", 100],
    ["wpi-class4-wastewater", "AZ", 110], ["tx-water-a", "AZ", 110],
  ] as const)("rejects an invalid %s form with marker %s and %i questions", (courseKey, pretestState, count) => {
    const spec = mockSpecification(courseKey, pretestState);
    expect(() => issueMockSession({ ...spec, owner, preview: false, pretestState,
      questionNums: ids.slice(0, count), unscoredQuestionNums: ids.slice(100, count) })).toThrow("complete");
  });

  it("requires exactly ten distinct in-form pretests for a regional collection mock", () => {
    const form = { ...mockSpecification("wpi-class2-water-coll", "OR"), owner, preview: false, questionNums: ids };
    for (const unscoredQuestionNums of [[], ids.slice(101), ids.slice(99), Array(10).fill(1), [...ids.slice(101), 111]]) {
      expect(() => issueMockSession({ ...form, unscoredQuestionNums })).toThrow("scoring plan");
    }
    const { manifest } = issueMockSession({ ...form, unscoredQuestionNums: ids.slice(100) });
    expect(() => scoredMockQuestionNums({ ...manifest, scoring: undefined })).toThrow("scoring plan");
    expect(() => scoredMockQuestionNums({ ...manifest, pretestState: undefined })).toThrow("scoring plan");
  });
});
