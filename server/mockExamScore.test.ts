import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { examResults, type InsertExamResult } from "../drizzle/schema";
import { getAllActiveCourseKeys } from "../shared/courseRegistry";
import { resultExamType } from "./examResultType";
import { resolveAccessForRequest } from "./_core/accessService";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { getDb } from "./db";
import { issueMockSession, mockOwner, mockSpecification, type MockManifest } from "./mockExamSession";
import { appRouter } from "./routers";

const { identity, attribution } = vi.hoisted(() => ({
  identity: { userId: 5, studentEmail: "score@example.invalid", orgId: null, organizationMemberId: null },
  attribution: { orgId: null, organizationMemberId: null, flexLicenceId: null },
}));
vi.mock("./_core/accessService", async original => ({
  ...await original<typeof import("./_core/accessService")>(),
  resolveAccessForRequest: vi.fn().mockResolvedValue(false),
}));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/learningIdentity", () => ({ resolveLearningIdentity: vi.fn().mockResolvedValue(identity) }));
vi.mock("./teams/attemptAttribution", () => ({
  resolveAttemptAttribution: vi.fn().mockResolvedValue(attribution),
  validateIssuedAttribution: vi.fn().mockResolvedValue(attribution),
}));
vi.mock("./analytics", () => ({ trackEvent: vi.fn().mockResolvedValue(undefined) }));

const originalSecret = ENV.cookieSecret;
const ctx = { user: null, studentEmail: null, req: { headers: {} }, res: {} } as TrpcContext;
const caller = appRouter.createCaller(ctx);
type Answer = { questionNum: number; selectedIndex: number | null };
function questionRows(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    questionNum: i + 1, correctIndex: 0, module: "Safety", topic: null,
    difficulty: "easy", explanation: "Synthetic score fixture",
  }));
}

function makeDb(rows: ReturnType<typeof questionRows>, saved: InsertExamResult[] = []) {
  const insertValues = vi.fn().mockResolvedValue([]);
  // Only the DB boundary is fake: signing, validation and scoring remain real.
  const db: any = {
    select: vi.fn().mockReturnValue({ from: (table: unknown) => ({
      where: () => table === examResults ? { limit: async () => saved } : Promise.resolve(rows),
    }) }),
    insert: vi.fn().mockReturnValue({ values: insertValues }),
    transaction: vi.fn(async (work: (tx: any) => Promise<void>) => work(db)),
  };
  vi.mocked(getDb).mockResolvedValue(db);
  return { db, insertValues };
}

function fixture(count: number, correct: number, options: {
  courseKey?: string; preview?: boolean; legacy?: boolean; unscoredQuestionNums?: number[];
} = {}) {
  const rows = questionRows(count);
  const spec = mockSpecification(options.courseKey ?? "class4-ww");
  const questionNums = rows.map(q => q.questionNum);
  let token: string;
  let manifest: MockManifest;
  if (options.legacy) {
    // Legacy signed sessions can contain an underfilled bank. Current issuance
    // rejects short full exams; sign only the old envelope, never copy scoring.
    const now = Date.now();
    manifest = {
      version: 1, sessionId: randomUUID(), owner: mockOwner(identity),
      courseKey: spec.courseKey, bankKey: spec.bankKey, examType: spec.examType,
      questionNums, preview: false, startedAt: now, deadline: now + spec.duration * 1000,
    };
    const payload = Buffer.from(JSON.stringify(manifest)).toString("base64url");
    token = `${payload}.${createHmac("sha256", ENV.cookieSecret)
      .update("echelon-mock-session-v1:" + payload).digest("base64url")}`;
  } else {
    ({ manifest, token } = issueMockSession({
      ...spec, owner: mockOwner(identity), preview: options.preview ?? false,
      questionNums, unscoredQuestionNums: options.unscoredQuestionNums,
    }));
  }
  const answers: Answer[] = rows.map((q, i) => ({ questionNum: q.questionNum, selectedIndex: i < correct ? 0 : 1 }));
  return { rows, data: { sessionId: manifest.sessionId, sessionToken: token,
    examType: spec.examType, bankKey: spec.courseKey, answers } };
}

beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "score-tests-only-not-production";
});
afterAll(() => { ENV.cookieSecret = originalSecret; });

describe("real server mock scoring and denominator", () => {
  it("keeps every active course within the result field without code collisions", () => {
    const keys = getAllActiveCourseKeys().map(resultExamType);
    expect(keys.every(k => k.length <= 32)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("saves PA Part I practice once while preserving the signed course, attempts and owner checks", async () => {
    const courseKey = "pa-wastewater-treatment-part1-general";
    const { rows, data } = fixture(100, 76, { courseKey });
    const saved: InsertExamResult[] = [];
    const { insertValues } = makeDb(rows, saved);
    const submit = () => caller.exam.submitMock(data);
    const access = vi.mocked(resolveAccessForRequest);
    access.mockResolvedValue(true);
    try {
      expect(await submit()).toMatchObject({ score: 76, total: 100, persisted: true });
      expect(data.examType).toBe(courseKey);
      const result = insertValues.mock.calls[0][0] as InsertExamResult;
      expect(result).toMatchObject({ examType: "pa-ww-part1", courseKey, bankKey: courseKey });
      expect(insertValues.mock.calls[1][0][0]).toMatchObject({ examType: courseKey, courseKey, bankKey: courseKey });
      for (const examType of [result.examType, courseKey, courseKey.slice(0, 32)]) {
        saved[0] = { ...result, examType };
        expect(await submit()).toMatchObject({ score: 76, total: 100, persisted: true });
      }
      for (const change of [{ examType: "pa-water-treatment" }, { bankKey: "pa-water-treatment" },
        { userId: 121, studentEmail: null }]) {
        saved[0] = { ...result, ...change };
        await expect(submit()).rejects.toMatchObject({ code: "CONFLICT" });
      }
      saved[0] = result;
      access.mockResolvedValue(false);
      await expect(submit()).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(insertValues).toHaveBeenCalledTimes(2);
    } finally {
      access.mockResolvedValue(false);
    }
  });

  it("scores and saves a perfect full 100-question exam", async () => {
    const { rows, data } = fixture(100, 100);
    const { insertValues } = makeDb(rows);
    expect(await caller.exam.submitMock(data)).toMatchObject({ score: 100, total: 100, pct: 100, passed: true, persisted: true });
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: 100, total: 100, passed: "yes" });
    expect(insertValues.mock.calls[1][0]).toHaveLength(100);
  });

  it.each([
    { count: 60, correct: 60, pct: 100, passed: true, savedPass: "yes" },
    { count: 60, correct: 42, pct: 70, passed: true, savedPass: "yes" },
    { count: 60, correct: 41, pct: 68, passed: false, savedPass: "no" },
    { count: 99, correct: 69, pct: 70, passed: false, savedPass: "no" },
  ])("legacy $correct/$count displays $pct% but passes only at the raw threshold ($passed)", async ({ count, correct, pct, passed, savedPass }) => {
    const { rows, data } = fixture(count, correct, { legacy: true });
    const { insertValues } = makeDb(rows);
    expect(await caller.exam.submitMock(data)).toMatchObject({ score: correct, total: count, pct, passed, persisted: true });
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: correct, total: count, passed: savedPass });
    expect(insertValues.mock.calls[1][0]).toHaveLength(count);
  });

  it("does not issue a new 60-question full exam against the 100-question configuration", () => {
    const spec = mockSpecification("class4-ww");
    expect(spec.count).toBe(100);
    expect(() => issueMockSession({ ...spec, owner: mockOwner(identity), preview: false,
      questionNums: questionRows(60).map(q => q.questionNum) })).toThrow("complete, valid exam");
  });

  it("retains the full issued denominator when the available bank shrinks to 60 questions", async () => {
    const { rows, data } = fixture(100, 100);
    const { insertValues } = makeDb(rows.slice(0, 60));
    expect(await caller.exam.submitMock(data)).toMatchObject({
      score: 60, total: 100, pct: 60, passed: false, unavailableCount: 40,
    });
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: 60, total: 100, passed: "no" });
    expect(insertValues.mock.calls[1][0]).toHaveLength(100);
  });

  it("scores zero and nonzero answer indices and keeps null skips in the denominator", async () => {
    const { rows, data } = fixture(100, 0);
    rows[1].correctIndex = 2;
    data.answers.forEach(answer => { answer.selectedIndex = null; });
    data.answers[0].selectedIndex = 0;
    data.answers[1].selectedIndex = 2;
    data.answers[2].selectedIndex = 1;
    const { insertValues } = makeDb(rows);
    expect(await caller.exam.submitMock(data)).toMatchObject({ score: 2, total: 100, pct: 2, passed: false });
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: 2, total: 100, passed: "no" });
    const attempts = insertValues.mock.calls[1][0];
    expect(attempts).toHaveLength(100);
    expect(attempts.filter((a: Answer) => a.selectedIndex === null)).toHaveLength(97);
    expect(attempts[0]).toMatchObject({ selectedIndex: 0, correct: "yes" });
    expect(attempts[1]).toMatchObject({ selectedIndex: 2, correct: "yes" });
    expect(attempts[2]).toMatchObject({ selectedIndex: 1, correct: "no" });
    expect(attempts[3]).toMatchObject({ selectedIndex: null, correct: "no" });
  });

  it("returns a finite zero percent when every issued question is unanswered", async () => {
    const { rows, data } = fixture(100, 0);
    data.answers.forEach(answer => { answer.selectedIndex = null; });
    const { insertValues } = makeDb(rows);
    const result = await caller.exam.submitMock(data);
    expect(result).toMatchObject({ score: 0, total: 100, pct: 0, passed: false });
    expect(Number.isFinite(result.pct)).toBe(true);
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: 0, total: 100, passed: "no" });
    expect(insertValues.mock.calls[1][0]).toHaveLength(100);
    expect(insertValues.mock.calls[1][0].every((a: Answer) => a.selectedIndex === null)).toBe(true);
  });

  it.each(["empty", "missing one"])("rejects %s answer arrays instead of inventing a smaller denominator", async kind => {
    const { rows, data } = fixture(100, 100);
    data.answers = kind === "empty" ? [] : data.answers.slice(0, 99);
    const { db, insertValues } = makeDb(rows);
    await expect(caller.exam.submitMock(data)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(insertValues).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
  });
});

describe("real server scoring configurations", () => {
  it("passes a full OIT wastewater exam at exactly 35/50, not 35/100", async () => {
    expect(mockSpecification("oit-ww")).toMatchObject({ count: 50, scoredCount: 50, duration: 3600 });
    const { rows, data } = fixture(50, 35, { courseKey: "oit-ww" });
    const { insertValues } = makeDb(rows);
    expect(await caller.exam.submitMock(data)).toMatchObject({ score: 35, total: 50, pct: 70, passed: true, persisted: true });
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: 35, total: 50, passed: "yes" });
  });

  it("reports a perfect 30-question OIT preview without a full-exam pass or persistence", async () => {
    const { rows, data } = fixture(30, 30, { courseKey: "oit", preview: true });
    const { db, insertValues } = makeDb(rows);
    expect(await caller.exam.submitMock(data)).toMatchObject({ score: 30, total: 30, pct: 100, passed: false, persisted: false });
    expect(insertValues).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it.each([
    { correct: 0, passed: false, savedPass: "no" },
    { correct: 70, passed: true, savedPass: "yes" },
  ])("excludes all ten correct WPI pretest items with $correct/100 scored answers correct", async ({ correct, passed, savedPass }) => {
    expect(mockSpecification("wpi-class4-wastewater")).toMatchObject({ count: 110, scoredCount: 100 });
    const { rows, data } = fixture(110, 0, {
      courseKey: "wpi-class4-wastewater", unscoredQuestionNums: questionRows(110).slice(100).map(q => q.questionNum),
    });
    data.answers.forEach((answer, i) => { answer.selectedIndex = i < correct || i >= 100 ? 0 : null; });
    const { insertValues } = makeDb(rows);
    // A still-valid signed session alone must not release answers or save a score.
    await expect(caller.exam.submitMock(data)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(insertValues).not.toHaveBeenCalled();
    vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(true);
    const result = await caller.exam.submitMock(data);
    expect(result).toMatchObject({ score: correct, total: 100, pct: correct, passed });
    expect(result.review).toHaveLength(110);
    expect(result.review.filter(q => !q.scored).map(q => q.questionNum)).toEqual([101, 102, 103, 104, 105, 106, 107, 108, 109, 110]);
    expect(Object.values(result.moduleBreakdown).reduce((total, area) => total + area.total, 0)).toBe(100);
    expect(insertValues.mock.calls[0][0]).toMatchObject({ score: correct, total: 100, passed: savedPass });
    const attempts = insertValues.mock.calls[1][0];
    expect(attempts).toHaveLength(100);
    expect(attempts.every((a: { questionId: number }) => a.questionId <= 100)).toBe(true);
  });
});
