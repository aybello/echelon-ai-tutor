import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUEBEC_PRACTICE_BANKS } from "../shared/quebecBanks";
import { questions, questionBankMeta, examResults, mockHandoffs } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { mockOwner, verifyMockSession } from "./mockExamSession";

import * as accessService from "./_core/accessService";

const m = vi.hoisted(() => ({ getDb: vi.fn(), byEmail: vi.fn(), verify: vi.fn(), mail: vi.fn(), invoke: vi.fn(), quota: vi.fn() }));
vi.mock("./stripe/stripe", () => ({ stripe: {} }));
vi.mock("./db", () => ({ getDb: m.getDb }));
vi.mock("./_core/subscriptionToken", () => ({ verifySubscriptionToken: m.verify }));
vi.mock("./_core/access", async original => ({ ...await original<typeof import("./_core/access")>(), resolveAccessByEmail: m.byEmail }));
vi.mock("./teams/attemptAttribution", () => ({ resolveAttemptAttribution: vi.fn().mockResolvedValue({ orgId: null, organizationMemberId: null, flexLicenceId: null }), validateIssuedAttribution: vi.fn().mockResolvedValue({ orgId: null, organizationMemberId: null, flexLicenceId: null }) }));
vi.mock("./assessmentActivity", async original => ({ ...await original<typeof import("./assessmentActivity")>(), issueAssessmentActivity: vi.fn().mockResolvedValue({ tracking: false, recorded: false, source: "observed" }) }));
vi.mock("./analytics", () => ({ trackEvent: vi.fn().mockResolvedValue(undefined), hashAnalyticsEmail: vi.fn(), hashAnalyticsAnonymousId: vi.fn() }));
vi.mock("./previewStudyPlanEmail", () => ({ sendPreviewStudyPlanEmail: m.mail }));
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn().mockResolvedValue(true) }));
vi.mock("./_core/llm", () => ({ invokeLLM: m.invoke }));
vi.mock("./_core/aiTutorPolicy", async original => ({ ...await original<typeof import("./_core/aiTutorPolicy")>(), enforceAiTutorDailyQuota: m.quota, recordAiTutorUsage: vi.fn(), releaseAiTutorReservation: vi.fn() }));
import { appRouter } from "./routers";

const context = (email: string | null = null) => ({ user: null, studentEmail: email, req: { headers: { dnt: "1" }, get: () => "test-agent", ip: "192.0.2.3" }, res: {} }) as any;
const owner = (email: string) => mockOwner({ userId: null, studentEmail: email });
let inserts: ReturnType<typeof vi.fn>;
let rows: any[];
let handoffTableMissing = false;
beforeEach(() => {
  handoffTableMissing = false;
  vi.clearAllMocks(); ENV.cookieSecret = "quebec-restore-test-secret";
  m.byEmail.mockResolvedValue({ hasAccess: true });
  m.verify.mockImplementation(async token => {
    const email = token === "restore-a" ? "a@example.test" : token === "restore-b" ? "b@example.test" : null;
    return email ? { email, examTypes: QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey) } : null;
  });
  m.mail.mockResolvedValue(undefined); m.quota.mockResolvedValue({ eventId: 1 });
  m.invoke.mockResolvedValue({ choices: [{ message: { content: "Explication de pratique." } }] });
  inserts = vi.fn().mockResolvedValue([]);
  rows = Array.from({ length: 75 }, (_, i) => ({ id: i + 1, questionNum: i + 1, module: "Sécurité", topic: "Sécurité", difficulty: "easy", question: `Question ${i + 1}`, options: '["A","B","C","D"]', correctIndex: 0, explanation: "Explication", steps: null, tip: null, isCalc: "no" }));
  const db: any = {
    select: () => {
      let result: any[] = [];
      const chain: any = { from(table: unknown) {
          if (table === mockHandoffs && handoffTableMissing) throw Object.assign(new Error("Synthetic missing handoff table"), { code: "ER_NO_SUCH_TABLE", errno: 1146 });
          result = table === questions ? rows : table === questionBankMeta ? [{ modules: '["Sécurité"]', totalQuestions: 75, contentVersion: 1, blueprintVersion: 1, moduleTargets: null }] : []; return chain;
        },
        where() { return chain; }, orderBy() { return chain; }, groupBy() { return chain; }, for() { return chain; },
        limit: async () => result, then(resolve: any, reject: any) { return Promise.resolve(result).then(resolve, reject); } };
      return chain;
    },
    insert: () => ({ values: inserts }), transaction: async (work: any) => work(db),
  };
  m.getDb.mockResolvedValue(db);
});

describe("Quebec restored learner identity", () => {
  it.each(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey))("binds %s start, submission and answer review to the restored purchaser", async courseKey => {
    const caller = appRouter.createCaller(context());
    const issued = await caller.exam.startMock({ courseKey, accessToken: "restore-a" });
    const manifest = verifyMockSession(issued.token, owner("a@example.test"));
    expect(manifest.preview).toBe(false); expect(manifest.questionNums).toHaveLength(50);
    expect(() => verifyMockSession(issued.token, owner("b@example.test"))).toThrow();
    const submission = { sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: courseKey, accessToken: "restore-a", answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    const result = await caller.exam.submitMock(submission);
    expect(result).toMatchObject({ persisted: true, score: 50, total: 50, passed: true });
    expect(inserts.mock.calls[0][0]).toMatchObject({ studentEmail: "a@example.test", bankKey: manifest.bankKey, courseKey });
    expect(inserts.mock.calls[1][0]).toHaveLength(50);
    expect(inserts.mock.calls[1][0].every((q: any) => q.studentEmail === "a@example.test" && q.bankKey === manifest.bankKey && q.courseKey === courseKey)).toBe(true);
    await expect(caller.exam.submitMock({ ...submission, accessToken: "restore-b" })).rejects.toThrow();
    await expect(caller.exam.submitMock({ ...submission, accessToken: undefined })).rejects.toThrow();
    const response = await caller.tutor.chat({ examType: courseKey, accessToken: "restore-a", questionNum: issued.questions[0].id, messages: [{ role: "user", content: "Expliquez ma réponse." }], patternMode: false, recentPerformance: [], mockSessionToken: issued.token, mockReviewToken: result.reviewToken });
    expect(response.reply).toContain("Explication");
    await expect(caller.tutor.chat({ examType: courseKey, accessToken: "restore-b", questionNum: issued.questions[0].id, messages: [{ role: "user", content: "Expliquez." }], patternMode: false, recentPerformance: [], mockSessionToken: issued.token, mockReviewToken: result.reviewToken })).rejects.toThrow();
  });

  it("never issues a full Quebec mock with the guest owner even if an access adapter returns true", async () => {
    const faultyGrant = vi.spyOn(accessService, "resolveAccessForRequest").mockResolvedValue(true);
    try {
      await expect(appRouter.createCaller(context()).exam.startMock({ courseKey: "qc-opa" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    } finally { faultyGrant.mockRestore(); }
  });

  it.each(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey))("starts and submits %s without enabling transfer when its additive table is absent", async courseKey => {
    handoffTableMissing = true;
    const caller = appRouter.createCaller(context());
    const issued = await caller.exam.startMock({ courseKey, accessToken: "restore-a" });
    expect(issued.transferable).toBe(false);
    expect(verifyMockSession(issued.token, owner("a@example.test")).transferForm).toBeUndefined();
    const result = await caller.exam.submitMock({
      sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: courseKey,
      accessToken: "restore-a", answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })),
    });
    expect(result).toMatchObject({ persisted: true, score: 50, total: 50, passed: true });
    expect(inserts.mock.calls[0][0]).toMatchObject({ studentEmail: "a@example.test", courseKey });
    expect(inserts.mock.calls[1][0]).toHaveLength(50);
  });

  it.each(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey))("a finalized %s review cannot tutor outside the current preview after access ends", async courseKey => {
    const caller = appRouter.createCaller(context("a@example.test"));
    const issued = await caller.exam.startMock({ courseKey });
    const result = await caller.exam.submitMock({
      sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: courseKey,
      answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })),
    });
    expect(result).toMatchObject({ persisted: true, total: 50, reviewToken: expect.any(String) });
    m.byEmail.mockResolvedValue({ hasAccess: false });

    const chat = { examType: courseKey, messages: [{ role: "user" as const, content: "Expliquez." }], patternMode: false, recentPerformance: [] };
    const denial = { code: "FORBIDDEN", message: "This question is outside your free course preview." };
    // Find an issued number denied by the ordinary question path. Sixteen distinct
    // items cannot all be in the preview; don't assume the selector takes IDs 1–15.
    let withheld: number | undefined;
    for (const { id } of issued.questions.slice(0, 16)) {
      try { await caller.tutor.chat({ ...chat, questionNum: id }); }
      catch (error) {
        expect(error).toMatchObject(denial);
        withheld = id;
        break;
      }
    }
    expect(withheld).toBeDefined();
    const reservations = m.quota.mock.calls.length;
    const providerCalls = m.invoke.mock.calls.length;
    await expect(caller.tutor.chat({ ...chat, questionNum: withheld, mockSessionToken: issued.token, mockReviewToken: result.reviewToken })).rejects.toMatchObject(denial);
    expect(m.quota).toHaveBeenCalledTimes(reservations);
    expect(m.invoke).toHaveBeenCalledTimes(providerCalls);
  });

  it("does not let a restore token replace a verified account", async () => {
    const issued = await appRouter.createCaller(context("verified@example.test")).exam.startMock({ courseKey: "qc-ord", accessToken: "restore-a" });
    expect(verifyMockSession(issued.token, owner("verified@example.test")).courseKey).toBe("qc-ord");
    expect(() => verifyMockSession(issued.token, owner("a@example.test"))).toThrow();
  });
});

describe("Quebec study plan offer destination", () => {
  it.each(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey))("sends %s learners to the French catalogue using a mocked mailer", async productKey => {
    await appRouter.createCaller(context()).trial.studyPlan({ email: "lead@example.test", productKey, score: 60, correct: 9, total: 15, weakTopics: ["Sécurité"] });
    expect(m.mail).toHaveBeenCalledWith(expect.objectContaining({ offerUrl: "https://echeloninstitute.ca/quebec#qc-certificats", courseUrl: `https://echeloninstitute.ca/quebec/pratique/${productKey}` }));
  });
});
