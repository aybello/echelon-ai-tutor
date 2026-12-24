import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { questionBankMeta, questions } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { resolveAccessForRequest } from "./_core/accessService";
import { getDb } from "./db";
import { issueAssessmentActivity } from "./assessmentActivity";
import { issuePracticeReceipt, permitsPracticeAttempt, practiceIdentity } from "./practiceQuestionReceipt";
import { resolveAttemptAttribution } from "./teams/attemptAttribution";
import { buildFullAccessSample, buildPreviewSample, OIT_PREVIEW_CALC_MINIMUMS, previewRowsForBank, quizRouter } from "./routers/quizRouter";
import { appRouter } from "./routers";
import { issuedMockQuestions, mockOwner, verifyMockSession } from "./mockExamSession";
import { resolveCourseKey } from "../shared/courseRegistry";
import { reviewedClarifications as clarifications } from "./examFormatClarifications";

// All content and persistence dependencies are local fixtures. Receipt signing,
// owner binding, question parsing/sampling and exposed tRPC procedures stay real.
vi.mock("./stripe/stripe", () => ({ stripe: {} }));
vi.mock("./_core/env", async original => ({ ...await original<typeof import("./_core/env")>(),
  ENV: { ...(await original<typeof import("./_core/env")>()).ENV, cookieSecret: "working-set-fixture-only" } }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/accessService", async original => ({ ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn() }));
vi.mock("./assessmentActivity", async original => ({ ...await original<typeof import("./assessmentActivity")>(), issueAssessmentActivity: vi.fn(async () => ({ tracking: false as const })) }));
vi.mock("./practiceQuestionReceipt", async original => {
  const actual = await original<typeof import("./practiceQuestionReceipt")>();
  return { ...actual, issuePracticeReceipt: vi.fn(actual.issuePracticeReceipt) };
});
vi.mock("./teams/attemptAttribution", async original => ({ ...await original<typeof import("./teams/attemptAttribution")>(),
  resolveAttemptAttribution: vi.fn(async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null })) }));

const identity = { userId: null, studentEmail: "working-set@example.invalid" };
const ctx = { user: null, studentEmail: identity.studentEmail, req: { headers: {} }, res: {} } as TrpcContext;
const caller = quizRouter.createCaller(ctx);
const originalChoices = ["Original B", "Original A", "Third", "Fourth"];
const question = (questionNum: number, overrides: Record<string, unknown> = {}) => ({
  id: questionNum + 9000, questionNum, bankKey: "class1-water", module: "Safety", topic: "Pumps",
  difficulty: "easy", question: `Synthetic prompt ${questionNum}`, options: JSON.stringify(originalChoices),
  correctIndex: 1, explanation: "Synthetic explanation", steps: null, tip: null, isCalc: "no",
  cognitiveLevel: "recall", ...overrides,
});
type Row = ReturnType<typeof question>;
const reads: { params: unknown[]; ordered: boolean }[] = [];
const writes = vi.fn(() => { throw new Error("Unexpected write from working-set content read"); });

function useBank(rows: Row[]) {
  vi.mocked(getDb).mockResolvedValue({ select: (fields?: { total?: unknown }) => ({ from(table: unknown) {
    if (table !== questions && table !== questionBankMeta) throw new Error("Unexpected fixture table");
    return { where(condition: Parameters<MySqlDialect["sqlToQuery"]>[0]) {
      const params = new MySqlDialect().sqlToQuery(condition).params;
      const bankKey = params[0];
      const result = table === questions ? rows.filter(row => row.bankKey === bankKey)
        : [{ bankKey, modules: '["Safety"]', moduleTargets: "{}", blueprintVersion: 1 }];
      const read = { params, ordered: false }; reads.push(read);
      if (fields?.total) return Promise.resolve([{ total: result.length }]);
      return Object.assign(Promise.resolve(result), {
        orderBy: () => {
          read.ordered = true;
          return Object.assign(Promise.resolve(result), { limit: (n: number) => Promise.resolve(result.slice(0, n)) });
        },
        limit: () => Promise.resolve(result),
      });
    } };
  } }), insert: writes, update: writes, delete: writes, transaction: writes } as never);
}

beforeEach(() => {
  vi.clearAllMocks(); reads.length = 0;
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
  vi.spyOn(Math, "random").mockReturnValue(0.999999);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

async function expectPracticeIssuance(result: Awaited<ReturnType<typeof caller.getQuestions>>, ids: number[], bankKey: string, preview: boolean) {
  expect(result.questions.map(q => q.id)).toEqual(ids);
  expect(issuePracticeReceipt).toHaveBeenLastCalledWith(bankKey, ids, expect.any(String), preview, preview ? undefined : expect.any(Object));
  const actor = await practiceIdentity(ctx);
  const token = result.questions[0]?.attemptToken;
  if (token) {
    expect(await permitsPracticeAttempt(token, bankKey, ids[0], actor.owner, !preview)).toBe(true);
    expect(await permitsPracticeAttempt(token, bankKey, 41, actor.owner, !preview)).toBe(false);
    expect(await permitsPracticeAttempt(token, bankKey, ids[0], "different-owner", !preview)).toBe(false);
  }
  const [, issue, attribution] = vi.mocked(issueAssessmentActivity).mock.calls.at(-1)!;
  expect(issue).toEqual({ courseKey: resolveCourseKey(bankKey)!.courseKey, mode: "practice", timed: null,
    items: result.questions.map(q => ({ id: String(q.id), prompt: q.question, topic: q.topic ?? q.module,
      options: q.options.map((text, index) => ({ id: String(index), text })), steps: [] })) });
  expect(attribution).toEqual(preview ? undefined : { orgId: null, organizationMemberId: null, flexLicenceId: null });
  expect(writes).not.toHaveBeenCalled();
}

describe("reviewed exam guidance in learner practice", () => {
  it.each(clarifications)("keeps $bankKey #$questionNum consistent across practice, flashcards and paged draws",
    async ({ bankKey, questionNum, expected, set }) => {
      const row = Object.freeze(question(questionNum, { bankKey, ...expected, options: JSON.stringify(expected.options) }));
      useBank([row]);
      const reviewed = {
        id: questionNum, question: set.question ?? expected.question, explanation: set.explanation,
        options: expected.options, correctIndex: expected.correctIndex, module: row.module,
      };
      vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
      const preview = await caller.getQuestions({ bankKey });
      expect(preview.locked).toBe(true);
      expect(preview.questions[0]).toMatchObject(reviewed);
      await expectPracticeIssuance(preview, [questionNum], bankKey, true);
      const cards = await caller.getQuestions({ bankKey, previewSurface: "flashcards" });
      expect(cards.questions[0]).toMatchObject(reviewed);
      expect(issueAssessmentActivity).toHaveBeenCalledTimes(1);

      vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
      const practice = await caller.getRandomQuestions({ bankKey, limit: 1 });
      expect(practice).toMatchObject({ total: 1, locked: false, hasMore: false });
      expect(practice.questions[0]).toMatchObject(reviewed);
      expect(issuePracticeReceipt).toHaveBeenLastCalledWith(bankKey, [questionNum], expect.any(String), false, expect.any(Object));
      expect(vi.mocked(issueAssessmentActivity).mock.calls.at(-1)![1].items[0].prompt).toBe(reviewed.question);
      expect(writes).not.toHaveBeenCalled();
    });

  it("respects a replacement explanation instead of rewriting part of the item", async () => {
    const { bankKey, questionNum, expected } = clarifications.find(c => c.bankKey === "il-water-supply" && c.questionNum === 3)!;
    const explanation = "A newer reviewed solution from the current bank.";
    useBank([question(questionNum, { ...expected, bankKey, options: JSON.stringify(expected.options), explanation })]);
    const practice = await caller.getQuestions({ bankKey });
    expect(practice.questions[0]).toMatchObject({ id: questionNum, question: expected.question, explanation });
    await expectPracticeIssuance(practice, [questionNum], bankKey, false);
  });
});

describe("exposed working-set eligibility and fixed membership", () => {
  it.each([true, false])("default getQuestions rejects a blank correct answer before receipts/activity (paid=%s)", async hasAccess => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(hasAccess);
    useBank([question(41, { options: '["A","","C","D"]' }), question(201)]);
    const result = await caller.getQuestions({ bankKey: "class1-water" });
    expect(result).toMatchObject({ locked: !hasAccess, total: 2, trialLimit: 15 });
    await expectPracticeIssuance(result, [201], "class1-water", !hasAccess);
    expect(result.questions[0]).toMatchObject({ options: originalChoices, correctIndex: 1 });
  });

  it("drops all parser-invalid options, indexes and steps without rewriting accepted strings", async () => {
    const badOptions = ['broken', '[]', '["A","B","C"]', '["A","B","C","D","E"]',
      '["A",null,"C","D"]', '["A",7,"C","D"]', '["","B","C","D"]', JSON.stringify(["A", "x".repeat(20001), "C", "D"])];
    useBank([...badOptions.map((options, i) => question(41 + i, { options })),
      question(61, { correctIndex: -1 }), question(62, { correctIndex: 4 }), question(63, { steps: 'broken' }),
      question(201, { options: JSON.stringify([" ", "😀", "x".repeat(20000), "D"]), steps: "" }),
      question(202, { steps: "null" }), question(203, { steps: '[{"l":"Original step","c":"Original calculation"}]' })]);
    const result = await caller.getQuestions({ bankKey: "class1-water" });
    await expectPracticeIssuance(result, [201, 202, 203], "class1-water", false);
    expect(result.questions[0].options).toEqual([" ", "😀", "x".repeat(20000), "D"]);
    expect(result.questions[0].steps).toBeUndefined();
    expect(result.questions[1].steps).toBeNull();
    expect(result.questions[2].steps).toEqual([{ l: "Original step", c: "Original calculation" }]);
  });

  it.each(["class1", "oit", "oit-ww"])("filters only existing free-practice membership without refill for %s", async bankKey => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const bank = resolveCourseKey(bankKey)!.questionBankKey;
    const rows = [question(41, { bankKey: bank, options: '["A","","C","D"]' }),
      ...Array.from({ length: 35 }, (_, i) => question(i + 201, { bankKey: bank, isCalc: i >= 30 ? "yes" : "no" }))];
    useBank(rows);
    const fixed = buildPreviewSample(previewRowsForBank(rows, bankKey), 15, "practice",
      bankKey === "class1" ? 0 : OIT_PREVIEW_CALC_MINIMUMS.practice);
    const ids = fixed.filter(row => row.questionNum !== 41).map(row => row.questionNum);
    expect(fixed.some(row => row.questionNum === 41)).toBe(true);
    const result = await caller.getQuestions({ bankKey });
    await expectPracticeIssuance(result, ids, bank, true);
    expect(result.questions).toHaveLength(14);
    expect(result).toMatchObject({ total: rows.length, trialLimit: 15, locked: true });
    const again = await caller.getQuestions({ bankKey });
    expect(again.questions.map(q => q.id)).toEqual(ids);
    expect(resolveAttemptAttribution).not.toHaveBeenCalled();
  });

  it.each(["class1", "wpi-class1-water", "us-class1-water"])("keeps canonical entitlement, bank projection and governance for %s", async bankKey => {
    const course = resolveCourseKey(bankKey)!;
    useBank([question(41, { bankKey: course.questionBankKey, options: '["A","","C","D"]' }),
      question(201, { bankKey: course.questionBankKey }), question(999, { bankKey: "class1-ww" })]);
    const result = await caller.getQuestions({ bankKey });
    await expectPracticeIssuance(result, [201], course.questionBankKey, false);
    expect(resolveAccessForRequest).toHaveBeenCalledWith(ctx, course.courseKey, { accessToken: undefined });
    expect(reads[0]).toMatchObject({ ordered: true });
    expect(reads[0].params).toEqual(expect.arrayContaining([course.questionBankKey, "rejected", "in_review"]));
  });

  it("retains the paid 200-row working-set selection/cap and inventory total", async () => {
    const rows = [question(41, { options: '["A","","C","D"]' }),
      ...Array.from({ length: 220 }, (_, i) => question(i + 201))];
    const fixed = buildFullAccessSample(rows);
    useBank(rows);
    const result = await caller.getQuestions({ bankKey: "class1-water" });
    await expectPracticeIssuance(result, fixed.filter(row => row.questionNum !== 41).map(row => row.questionNum), "class1-water", false);
    expect(result.questions).toHaveLength(199);
    expect(result).toMatchObject({ total: 221, locked: false, trialLimit: 15 });
  });

  it("shares safe parsing on interactive POST without creating practice activity or changing privilege policy", async () => {
    useBank([question(41, { options: '["A","","C","D"]' }), question(201)]);
    const result = await caller.getInteractiveQuestions({ bankKey: "class1" });
    expect(result.questions.map(q => q.id)).toEqual([201]);
    expect(result.activityTracking).toEqual({ tracking: false });
    expect(issueAssessmentActivity).not.toHaveBeenCalled();
    expect(resolveAccessForRequest).toHaveBeenCalledWith(ctx, "class1-water", { accessToken: undefined, privilegedInteractiveAccess: true });
    expect(issuePracticeReceipt).toHaveBeenCalledWith("class1-water", [201], expect.any(String), false, expect.any(Object));
    await expect(caller.getInteractiveQuestions({ bankKey: "electrician-309a" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(writes).not.toHaveBeenCalled();
  });

  it.each(["practice", "flashcards", "mock"] as const)("keeps mapped wastewater out of the Water OIT %s preview only", async previewSurface => {
    const rows = [question(1600, { bankKey: "oit", module: "Secondary & Biological Treatment" }),
      question(1611, { bankKey: "oit", module: "Secondary & Biological Treatment" }),
      question(1700, { bankKey: "oit", module: "Math & Calculations" }),
      question(1701, { bankKey: "oit", module: "Hydraulics" })];
    useBank(rows);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const preview = await caller.getQuestions({ bankKey: "oit", previewSurface });
    expect(preview.questions.map(q => q.id)).toEqual([1600, 1701]);
    expect(preview).toMatchObject({ locked: true, total: 4 });
    expect(issuePracticeReceipt).toHaveBeenLastCalledWith("oit", [1600, 1701], expect.any(String), true, undefined);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
    const full = await caller.getQuestions({ bankKey: "oit", previewSurface });
    expect(full.questions.map(q => q.id)).toEqual([1600, 1611, 1700, 1701]);
    expect(full).toMatchObject({ locked: false, total: 4 });
    expect(writes).not.toHaveBeenCalled();
  });

  it.each(["oit", "oit-ww"])("excludes malformed steps before new %s mock-preview selection with valid alternatives", async bankKey => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const valid = Array.from({ length: 34 }, (_, i) => question(i + 301, { bankKey, isCalc: i >= 30 ? "yes" : "no" }));
    const crossStream = question(99, { bankKey, module: "Wastewater Treatment" });
    const rows = [question(41, { bankKey, options: '["A","","C","D"]' }),
      question(42, { bankKey, steps: "broken" }), question(43, { bankKey, correctIndex: 4 }), crossStream, ...valid];
    useBank(rows);
    const expected = buildPreviewSample(previewRowsForBank([crossStream, ...valid], bankKey), 30, "mock", 4);
    const result = await caller.getQuestions({ bankKey, previewSurface: "mock" });
    expect(result.questions.map(q => q.id)).toEqual(expected.map(row => row.questionNum));
    expect(result.questions).toHaveLength(30);
    expect(result.questions.filter(q => q.isCalc)).toHaveLength(4);
    expect(result).toMatchObject({ total: rows.length, locked: true, trialLimit: 30 });
    expect(issueAssessmentActivity).not.toHaveBeenCalled();
    expect(issuePracticeReceipt).toHaveBeenLastCalledWith(bankKey, expected.map(row => row.questionNum), expect.any(String), true, undefined);
    expect(writes).not.toHaveBeenCalled();
  });

  it("actual exam.startMock issues a complete signed OIT preview despite malformed steps in first candidate", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const valid = Array.from({ length: 31 }, (_, i) => question(i + 301, { bankKey: "oit" }));
    useBank([question(42, { bankKey: "oit", steps: "broken" }), ...valid]);
    const issued = await appRouter.createCaller(ctx).exam.startMock({ courseKey: "oit" });
    const manifest = verifyMockSession(issued.token, mockOwner(identity));
    const ids = valid.slice(0, 30).map(row => row.questionNum);
    expect(issued.preview).toBe(true);
    expect(manifest.questionNums).toEqual(ids);
    expect(issued.questions.map(q => q.id)).toEqual(ids);
    expect(issuedMockQuestions(manifest)?.map(q => [q.questionNum, q.options, q.correctIndex]))
      .toEqual(ids.map(id => [id, originalChoices, 1]));
    expect(writes).not.toHaveBeenCalled();
  });
});
