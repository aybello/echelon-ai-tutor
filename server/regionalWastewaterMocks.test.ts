import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  examResults, questionAttempts, questionBankMeta, questions,
  type InsertExamResult, type InsertQuestionAttempt,
} from "../drizzle/schema";
import { resolveAccessForRequest } from "./_core/accessService";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { trackEvent } from "./analytics";
import { getDb } from "./db";
import * as session from "./mockExamSession";
import {
  mockOwner, mockSpecification, scoredMockQuestionNums, verifyMockReviewContext, verifyMockSession,
} from "./mockExamSession";
import { appRouter } from "./routers";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/accessService", async original => ({
  ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn(),
}));
vi.mock("./teams/attemptAttribution", async original => {
  const actual = await original<typeof import("./teams/attemptAttribution")>();
  return { ...actual, resolveAttemptAttribution: async () => ({ ...actual.PERSONAL_ATTRIBUTION }) };
});
vi.mock("./analytics", () => ({ trackEvent: vi.fn(async () => undefined) }));
vi.mock("./assessmentActivity", async original => ({
  ...await original<typeof import("./assessmentActivity")>(), issueAssessmentActivity: async () => ({ tracking: false }),
}));

const studentEmail = "operator@example.test";
const context = { user: null, studentEmail, req: { headers: {}, cookies: {} }, res: {} } as unknown as TrpcContext;
const oldSecret = ENV.cookieSecret;
beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "synthetic-regional-mock-test-only";
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  ENV.cookieSecret = oldSecret;
});

// Independent scored quotas for OR and NV. The Utah banks use the ordinary
// metadata draw, so their two labels and weights below are synthetic.
const treatment = ["Equipment Evaluation, Maintenance & Operation", "Treatment Process Evaluation & Adjustment",
  "Laboratory Analysis", "Security, Safety & Administrative Procedures"];
const collection = ["Equipment Operation, Evaluation & Maintenance", "Collection System O&M & Restoration",
  "Lift Station Operation & Maintenance", "Collection System Monitoring, Evaluation & Adjustment",
  "Security, Safety & Administrative Procedures"];
type State = "OR" | "NV" | "UT";
const editions: [State, string, number[]][] = [
  ["OR", "wpi-class1-wastewater", [39,38,10,13]],
  ["OR", "wpi-class2-wastewater", [37,40,10,13]],
  ["OR", "wpi-class3-wastewater", [30,40,15,15]],
  ["OR", "wpi-class1-water-coll", [27,27,18,14,14]],
  ["OR", "wpi-class2-water-coll", [25,25,18,16,16]],
  ["OR", "wpi-class3-water-coll", [23,24,18,18,17]],
  ["OR", "wpi-class4-water-coll", [23,23,16,20,18]],
  ["NV", "wpi-class2-wastewater", [45,30,15,10]],
  ["NV", "wpi-class3-wastewater", [45,30,15,10]],
  ["NV", "wpi-class1-water-coll", [28,20,18,18,16]],
  ["NV", "wpi-class2-water-coll", [23,23,15,15,24]],
  ["NV", "wpi-class3-water-coll", [25,25,15,15,20]],
  ["NV", "wpi-class4-water-coll", [25,25,15,15,20]],
  ["UT", "ut-wastewater-treatment", [55,45]],
  ["UT", "ut-wastewater-collection", [45,55]],
];

function fixture(courseKey: string, targets?: number[], blueprintVersion = 1) {
  // Collection has a different canonical course and question-bank key.
  const bankKey = courseKey.replace("-water-coll", "-wastewater-coll");
  const modules = courseKey.startsWith("ut-") ? ["Local operations", "Field checks"]
    : courseKey.endsWith("-water-coll") ? collection : treatment;
  const rows = modules.flatMap((module, area) => Array.from({ length: 60 }, (_, i) => {
    const questionNum = 1000 + area * 60 + i;
    return {
      questionNum, bankKey, module, topic: "Private topic", difficulty: "medium",
      question: "Synthetic prompt " + questionNum, options: JSON.stringify(["Alpha", "Beta", "Gamma", "Delta"]),
      correctIndex: questionNum % 4, explanation: "Private explanation " + questionNum,
      cognitiveLevel: i < 12 ? "recall" : "application", isCalc: i >= 12 && i < 22 ? "yes" : "no",
    };
  }));
  const meta = {
    bankKey, modules: JSON.stringify(modules), blueprintVersion,
    moduleTargets: targets ? JSON.stringify(Object.fromEntries(modules.map((m, i) => [m, targets[i]]))) : null,
  };
  const results: InsertExamResult[] = [];
  const attempts: InsertQuestionAttempt[] = [];
  const dialect = new MySqlDialect();
  const tx = {
    insert: (table: unknown) => ({
      values: async (values: InsertExamResult | InsertQuestionAttempt[]) => {
        if (table === examResults && !Array.isArray(values)) results.push(values);
        else if (table === questionAttempts && Array.isArray(values)) attempts.push(...values);
        else throw new Error("Unexpected write during mock submission");
      },
    }),
  };
  const db = {
    select: () => ({ from: (table: unknown) => ({
      where: (condition: SQL) => {
        const [key] = dialect.sqlToQuery(condition).params;
        if (table === examResults) return { limit: async () => results.filter(r => r.sessionId === key) };
        expect(key).toBe(bankKey);
        if (table === questions) return rows;
        if (table === questionBankMeta) return { limit: async () => [meta] };
        throw new Error("Unexpected read during mock exam");
      },
    }) }),
    transaction: (work: (connection: typeof tx) => Promise<void>) => work(tx),
  };
  vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
  return { bankKey, rows, modules, results, attempts, exam: appRouter.createCaller(context).exam };
}

describe("regional wastewater mock issuance and submission", () => {
  const cases = editions.flatMap(([state, courseKey, quotas]) =>
    [69, 70].map(score => ({ state, courseKey, quotas, score })));
  it.each(cases)("scores $state $courseKey at $score/100 with 10 hidden pretests", async ({ state, courseKey, quotas, score }) => {
    const { bankKey, rows, modules, results, attempts, exam } = fixture(courseKey, state === "UT" ? quotas : undefined);
    const studyState = state === "UT" ? undefined : state;
    const spec = mockSpecification(courseKey, studyState);
    expect(spec).toMatchObject({ courseKey, bankKey, count: 110, scoredCount: 100, duration: 10800, passThreshold: 0.7 });
    const active = await exam.startMock(studyState ? { courseKey, studyState } : { courseKey });
    expect(resolveAccessForRequest).toHaveBeenCalledWith(expect.anything(), courseKey, expect.anything());
    expect(active).toMatchObject({ duration: 10800, examType: courseKey, preview: false });
    expect(active).not.toHaveProperty("generalPractice");
    expect(active).not.toHaveProperty("reviewToken");
    const ids = active.questions.map(q => q.id);
    expect(ids).toHaveLength(110);
    expect(new Set(ids).size).toBe(110);
    const safe = new Set(["id", "module", "question", "options", "diagramId", "diagramAlt"]);
    expect(active.questions.every(q => Object.keys(q).every(key => safe.has(key)))).toBe(true);
    const readable = Buffer.from(active.token.split(".")[0], "base64url").toString();
    expect(readable).not.toMatch(/unscored|scoredQuestionNums|correctIndex|Private explanation|operator@example/i);
    expect(JSON.parse(readable)).toMatchObject({ scoring: expect.any(String), issuedSnapshot: expect.any(String) });
    const owner = mockOwner({ userId: null, studentEmail });
    const manifest = verifyMockSession(active.token, owner);
    expect(manifest).toMatchObject({ sessionId: active.sessionId, courseKey, bankKey, pretestState: state, questionNums: ids });
    expect(active.deadline - manifest.startedAt).toBe(10800 * 1000);
    // Only the server can read this set. Make every pretest answer correct
    // at 69 and leave all ten blank at 70 to detect either grading error.
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(scored.size).toBe(100);
    const byId = new Map(rows.map(q => [q.questionNum, q]));
    let answered = 0;
    const answers = ids.map(questionNum => {
      const right = scored.has(questionNum) ? answered++ < score : score === 69;
      return { questionNum, selectedIndex: right ? byId.get(questionNum)!.correctIndex : null };
    });
    const submission = { sessionId: active.sessionId, sessionToken: active.token, examType: active.examType, bankKey: courseKey, answers };
    await expect(exam.submitMock({ ...submission, answers: answers.filter(a => scored.has(a.questionNum)) }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(results).toHaveLength(0);
    expect(attempts).toHaveLength(0);
    const result = await exam.submitMock(submission);
    expect(result).toMatchObject({ score, pct: score, total: 100, passed: score === 70, persisted: true, unavailableCount: 0 });
    expect(result.review).toEqual(ids.map(questionNum => ({
      questionNum, scored: scored.has(questionNum), correctIndex: byId.get(questionNum)!.correctIndex,
      explanation: byId.get(questionNum)!.explanation,
    })));
    expect(result.review.filter(q => !q.scored)).toHaveLength(10);
    expect(verifyMockReviewContext(active.token, result.reviewToken!, owner)).toEqual(manifest);
    expect(modules.map(m => result.moduleBreakdown[m].total)).toEqual(quotas);
    expect(Object.values(result.moduleBreakdown).reduce((n, area) => n + area.correct, 0)).toBe(score);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      sessionId: active.sessionId, courseKey, bankKey: courseKey, stream: "wastewater",
      score, total: 100, passed: score === 70 ? "yes" : "no", studentEmail,
    });
    expect(JSON.parse(results[0].moduleBreakdown!)).toEqual(result.moduleBreakdown);
    expect(attempts.map(a => a.questionId)).toEqual([...scored]);
    expect(attempts.filter(a => a.correct === "yes")).toHaveLength(score);
    expect(attempts.filter(a => a.selectedIndex === null)).toHaveLength(100 - score);
    expect(attempts.every(a => a.quizMode === "mock" && a.courseKey === courseKey && a.sessionId === active.sessionId)).toBe(true);
    expect(await exam.submitMock(submission)).toEqual(result);
    expect(results).toHaveLength(1);
    expect(attempts).toHaveLength(100);
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith("mock_exam_completed", expect.objectContaining({
      extra: { passed: score === 70, totalQuestions: 100 },
    }));
  });

  it.each(["wpi-class4-water-coll", "wpi-class4-wastewater"])("keeps the reviewed 2025 Class IV draw for Nevada %s", async courseKey => {
    const { exam, modules, rows } = fixture(courseKey, undefined, 2025);
    const active = await exam.startMock({ courseKey, studyState: "NV" });
    expect(active).toMatchObject({ uses2025Blueprint: true });
    expect(active.questions).toHaveLength(110);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    const areas = modules.map(m => rows.filter(q => q.module === m && scored.has(q.questionNum)));
    // Topic, recall and calculation totals apply only to the scored subset.
    expect(areas.map(group => [group.length, group.filter(q => q.cognitiveLevel === "recall").length,
      group.filter(q => q.isCalc === "yes").length])).toEqual(courseKey.endsWith("-coll")
      ? [[23,5,3], [23,4,5], [16,3,1], [20,5,0], [18,3,7]]
      : [[28,6,7], [42,7,4], [15,7,0], [15,5,5]]);
  });

  it("redraws an oversized form once with the same scored mix and ten hidden items", async () => {
    const courseKey = "wpi-class2-wastewater";
    const { exam, modules, rows } = fixture(courseKey);
    const issue = vi.spyOn(session, "issueMockSession").mockImplementationOnce(() => {
      throw new session.MockReviewTooLargeError();
    });
    const active = await exam.startMock({ courseKey, studyState: "NV" });
    expect(issue).toHaveBeenCalledTimes(2);
    expect(active.questions).toHaveLength(110);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(modules.map(m => rows.filter(q => q.module === m && scored.has(q.questionNum)).length))
      .toEqual([45, 30, 15, 10]);
  });

  it("stops after a single redraw and never retries unrelated issuance errors", async () => {
    const courseKey = "ut-wastewater-collection";
    const { exam } = fixture(courseKey);
    const issue = vi.spyOn(session, "issueMockSession").mockImplementation(() => {
      throw new session.MockReviewTooLargeError();
    });
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(issue).toHaveBeenCalledTimes(2);
    issue.mockClear().mockImplementationOnce(() => { throw new Error("Invalid exam"); });
    await expect(exam.startMock({ courseKey })).rejects.toThrow("Invalid exam");
    expect(issue).toHaveBeenCalledTimes(1);
  });

  it("checks the pass before reading the bank and never shortens an incomplete form", async () => {
    const courseKey = "ut-wastewater-collection";
    const { exam, rows, results } = fixture(courseKey);
    vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(false);
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getDb).not.toHaveBeenCalled();
    rows.length = 109;
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(results).toHaveLength(0);
  });
});
