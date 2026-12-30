import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { appRouter } from "./routers";
import { getDb } from "./db";
import { signedHandoff } from "./signedMockHandoff";
import { readRevisionPlan } from "./revisionPlan";
import { commitStudySave, studyReceipt } from "./studySaveReceipts";
import { commandRunHistory, studySaveReceipts, mockHandoffs, examResults, questionAttempts, productAnalyticsEvents, questions, purchases, purchaseEmailOutbox } from "../drizzle/schema";
import { recordPurchaseWithConfirmation, deliverPurchaseEmails } from "./purchaseEmailOutbox";
import type { TrpcContext } from "./_core/context";
import { hashAnalyticsEmail } from "./analytics";
import { assertLearnerIntegrationDatabaseTarget } from "./learnerIntegrationGuard";

const email = `reliability-${randomUUID()}@echelon.test`;
const bank = "class4-ww";
const databaseBank = "class4-wastewater";
const ids = Array.from({ length: 100 }, (_, i) => 880001 + i);
const sessions: string[] = [];
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
const ctx = { user: null, studentEmail: email, req: { headers: {}, cookies: {} }, res: {} } as TrpcContext;
const caller = appRouter.createCaller(ctx);
const suite = process.env.LEARNER_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;

suite("learner reliability with a real database", () => {
  beforeAll(async () => {
    assertLearnerIntegrationDatabaseTarget(process.env.DATABASE_URL);
    const connection = await getDb(); if (!connection) throw new Error("Test database required"); db = connection;
    await db.insert(purchases).values({ email, productKey: bank, productName: "Mock integrity QA", amountCAD: 29900, stripeSessionId: `cs_access_${randomUUID()}` });
    await db.insert(questions).values(ids.map(questionNum => ({ bankKey: databaseBank, questionNum,
      module: "Safety", topic: "Safety", question: `QA ${questionNum}`, options: '["A","B","C","D"]',
      correctIndex: 0, explanation: "QA only", reviewStatus: "approved" as const,
    })));
  });
  afterAll(async () => {
    if (!db) return;
    await db.delete(productAnalyticsEvents).where(eq(productAnalyticsEvents.emailHash, hashAnalyticsEmail(email)));
    await db.delete(questionAttempts).where(eq(questionAttempts.studentEmail, email));
    await db.delete(examResults).where(eq(examResults.studentEmail, email));
    await db.delete(questions).where(and(eq(questions.bankKey, databaseBank), inArray(questions.questionNum, ids)));
    if (sessions.length) await db.delete(purchaseEmailOutbox).where(inArray(purchaseEmailOutbox.stripeSessionId, sessions));
    await db.delete(purchases).where(eq(purchases.email, email));
  });
  it("keeps answer keys server-side until the complete signed mock is finalized", async () => {
    const issued = await caller.exam.startMock({ courseKey: bank });
    expect(issued.questions).toHaveLength(100);
    for (const question of issued.questions) {
      expect(question).not.toHaveProperty("correct");
      expect(question).not.toHaveProperty("correctIndex");
      expect(question).not.toHaveProperty("explanation");
    }
    const result = await caller.exam.submitMock({
      sessionId: issued.sessionId,
      sessionToken: issued.token,
      examType: issued.examType,
      bankKey: bank,
      answers: issued.questions.map(question => ({ questionNum: question.id, selectedIndex: 0 })),
    });
    expect(result.review).toHaveLength(100);
    // The populated bank can contain real rows as well as this suite's QA rows;
    // confirm the server returns the actual key only after a signed submission.
    expect(result.review.every(item => Number.isInteger(item.correctIndex))).toBe(true);
    expect(result.score).toBe(result.review.filter(item => item.correctIndex === 0).length);
  });
  it("saves incomplete exams once across concurrent retries", async () => {
    const issued = await caller.exam.startMock({ courseKey: bank });
    expect(issued.questions).toHaveLength(100);
    const input = { sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: bank,
      answers: issued.questions.map((q, i) => ({ questionNum: q.id, selectedIndex: i === 0 ? 0 : null })),
    };
    const results = await Promise.all([caller.exam.submitMock(input), caller.exam.submitMock(input)]);
    const expectedScore = results[0].review[0]?.correctIndex === 0 ? 1 : 0;
    for (const result of results) expect(result).toMatchObject({ score: expectedScore, total: 100, passed: false, persisted: true });
    const saved = await db.select().from(examResults).where(eq(examResults.sessionId, input.sessionId));
    const attempts = await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, input.sessionId));
    expect(saved).toHaveLength(1); expect(attempts).toHaveLength(100);
    expect(attempts.filter(row => row.selectedIndex === null)).toHaveLength(99);
    const plan = await readRevisionPlan(db, { userId: null, email }, bank);
    expect(plan.some(item => item.mockMisses > 0)).toBe(true);
    expect(JSON.stringify(plan)).not.toContain(input.sessionId);
  });
  it("hands the mock to one device, including retries after lost responses", async () => {
    const issued = await caller.exam.startMock({ courseKey: bank });
    expect(issued.transferable).toBe(true);
    const devices = [randomUUID(), randomUUID()];
    const save = { action: "save" as const, courseKey: bank, sessionToken: issued.token,
      progress: { selected: issued.questions.map(() => 0), flagged: [3], currentIdx: 13 } };
    const resume = (device: string) => caller.exam.transferMock({ action: "resume", courseKey: bank, device });
    const submit = (transferDevice?: string) => caller.exam.submitMock({
      sessionId: issued.sessionId, sessionToken: issued.token, transferDevice, examType: issued.examType,
      bankKey: bank, answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })),
    });
    try {
      await caller.exam.transferMock(save);
      save.progress.currentIdx = 14;
      await caller.exam.transferMock(save);
      await expect(submit()).rejects.toMatchObject({ code: "CONFLICT" });
      const claims = await Promise.allSettled(devices.map(resume));
      expect(claims.filter(c => c.status === "fulfilled")).toHaveLength(1);
      const winner = devices[claims.findIndex(c => c.status === "fulfilled")]!;
      expect(await resume(winner)).toMatchObject({ action: "resumed", progress: save.progress,
        deadline: issued.deadline, sessionId: issued.sessionId });
      await expect(caller.exam.transferMock(save)).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(submit(devices.find(d => d !== winner))).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(submit(winner)).resolves.toMatchObject({ persisted: true });
      await expect(resume(winner)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(caller.exam.transferMock(save)).rejects.toMatchObject({ code: "CONFLICT" });
    } finally {
      await db.delete(mockHandoffs).where(eq(mockHandoffs.sessionId, issued.sessionId));
    }
  });

  it("serializes concurrent claims and seals paid wastewater mocks in MySQL", async () => {
    const driver = signedHandoff("fixture", "v1");
    const c = { jti: randomUUID(), deadline: Math.floor(Date.now()/1000) + 600, sub: randomUUID() };
    const draft = { pos: 67, answers: [3, 2, ...Array(123).fill(null)] };
    const claim = (device: string) => driver.claim(c.sub, device, async () => ({ c, active: { status: "active" } }));
    try {
      await driver.register(c);
      await driver.save(c, "synthetic", draft);
      const devices = [randomUUID(), randomUUID()];
      const claims = await Promise.allSettled(devices.map(claim));
      expect(claims.filter(r => r.status === "fulfilled")).toHaveLength(1);
      const winner = devices[claims.findIndex(r => r.status === "fulfilled")]!;
      expect(await claim(winner)).toMatchObject(draft);
      await expect(driver.check(c)).rejects.toMatchObject({ code: "CONFLICT" });
      const accepted = await driver.seal(c, "f".repeat(64), winner);
      expect(await driver.seal(c, "f".repeat(64), winner)).toBe(accepted);
      await expect(driver.seal(c, "e".repeat(64), winner)).rejects.toMatchObject({ code: "CONFLICT" });
      await expect(claim(winner)).rejects.toMatchObject({ code: "NOT_FOUND" });
    } finally {
      await db.delete(mockHandoffs).where(eq(mockHandoffs.sessionId, c.jti));
    }
  });

  it("reuses a rolled-back study save ID and returns the winning review to both concurrent callers", async () => {
    const guestId = randomUUID();
    const receipt = studyReceipt(randomUUID(), "command", `guest:${guestId}`, { scenarioId: "qa" });
    const history = () => db.select({ title: commandRunHistory.scenarioTitle }).from(commandRunHistory)
      .where(eq(commandRunHistory.guestId, guestId));
    const save = (title: string, fail = false) => commitStudySave(db, receipt, async tx => {
      await tx.insert(commandRunHistory).values({
        guestId, scenarioId: "qa", scenarioTitle: title, commandScore: 100, optimalCalls: 1, totalSteps: 1,
      });
      if (fail) throw new Error("Injected study save failure");
    }, JSON.stringify({ title }));
    try {
      await expect(save("rolled back", true)).rejects.toThrow("Injected study save failure");
      expect(await history()).toHaveLength(0);
      const results = await Promise.all([save("Review A"), save("Review B")]);
      expect(results.filter(result => !result.replay)).toHaveLength(1);
      const winner = results[0].replay ? "Review B" : "Review A";
      const expected = JSON.stringify({ title: winner });
      expect(results.map(result => result.resultJson)).toEqual([expected, expected]);
      expect(await history()).toEqual([{ title: winner }]);
    } finally {
      await db.delete(commandRunHistory).where(eq(commandRunHistory.guestId, guestId));
      await db.delete(studySaveReceipts).where(eq(studySaveReceipts.operationId, receipt.operationId));
    }
  });

  it("rolls back the result if attempt persistence fails", async () => {
    const original = db.transaction.bind(db);
    const spy = vi.spyOn(db, "transaction").mockImplementation(async work => original(async tx => {
      const originalInsert = tx.insert.bind(tx);
      tx.insert = ((table: unknown) => {
        if (table === questionAttempts) throw new Error("Injected attempt failure");
        return originalInsert(table as any);
      }) as typeof tx.insert;
      return work(tx);
    }));
    const issued = await caller.exam.startMock({ courseKey: bank });
    const sessionId = issued.sessionId;
    try {
      await expect(caller.exam.submitMock({ sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: bank,
        answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) })).rejects.toThrow("Injected attempt failure");
    } finally { spy.mockRestore(); }
    expect(await db.select().from(examResults).where(eq(examResults.sessionId, sessionId))).toHaveLength(0);
  });
  it("rejects a one-question, replaced-question or cross-course submission without database writes", async () => {
    const issued = await caller.exam.startMock({ courseKey: bank });
    const full = { sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: bank,
      answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    await expect(caller.exam.submitMock({ ...full, answers: full.answers.slice(0, 1) })).rejects.toThrow("exactly once");
    await expect(caller.exam.submitMock({ ...full, answers: [...full.answers.slice(0, 99), { questionNum: 999999, selectedIndex: 0 }] })).rejects.toThrow("exactly once");
    await expect(caller.exam.submitMock({ ...full, bankKey: "oit" })).rejects.toThrow("does not match");
    expect(await db.select().from(examResults).where(eq(examResults.sessionId, issued.sessionId))).toHaveLength(0);
    expect(await db.select().from(questionAttempts).where(eq(questionAttempts.sessionId, issued.sessionId))).toHaveLength(0);
  });
  it("keeps email delivery pending after SMTP failure and retries without duplicating the purchase", async () => {
    const stripeSessionId = `cs_${randomUUID()}`; sessions.push(stripeSessionId);
    await recordPurchaseWithConfirmation(db, { email, productKey: "oit", productName: "OIT QA", amountCAD: 4900, stripeSessionId });
    const originalPurchases = await db.select().from(purchases).where(eq(purchases.stripeSessionId, stripeSessionId));
    expect(originalPurchases).toHaveLength(1);
    const send = vi.fn().mockRejectedValueOnce(new Error("SMTP down")).mockResolvedValue(undefined);
    await deliverPurchaseEmails(db, send, new Date(), stripeSessionId);
    const [pending] = await db.select().from(purchaseEmailOutbox).where(eq(purchaseEmailOutbox.stripeSessionId, stripeSessionId));
    expect(pending).toMatchObject({ status: "pending", attempts: 1 });
    expect(await db.select().from(purchases).where(eq(purchases.stripeSessionId, stripeSessionId))).toEqual(originalPurchases);
    await deliverPurchaseEmails(db, send, new Date(Date.now() + 5 * 60_000), stripeSessionId);
    const [sent] = await db.select().from(purchaseEmailOutbox).where(eq(purchaseEmailOutbox.stripeSessionId, stripeSessionId));
    expect(sent).toMatchObject({ status: "sent", attempts: 2 });
    await deliverPurchaseEmails(db, send, new Date(Date.now() + 6 * 60_000), stripeSessionId);
    expect(send).toHaveBeenCalledTimes(2);
    expect(await db.select().from(purchases).where(eq(purchases.stripeSessionId, stripeSessionId))).toEqual(originalPurchases);
    expect(await db.select().from(purchaseEmailOutbox).where(eq(purchaseEmailOutbox.stripeSessionId, stripeSessionId))).toHaveLength(1);
  });
  it("keeps account study recommendations scoped to the selected course", async () => {
    const userId = 1900991;
    await db.insert(questionAttempts).values(Array.from({ length: 5 }, (_, i) => ({
      userId: null, studentEmail: email, examType: bank, topic: "Selected course weakness",
      questionId: i + 1, correct: "no" as const,
    })));
    await db.insert(questionAttempts).values(Array.from({ length: 5 }, (_, i) => ({
      userId, studentEmail: email, examType: "other-course", topic: "Other course weakness",
      questionId: i + 1, correct: "no" as const,
    })));
    const account = appRouter.createCaller({ ...ctx, user: { id: userId, email } as TrpcContext["user"] });
    const plan = await account.dashboard.studyPlan({ examType: bank });
    expect(plan?.recommendations.some(row => row.title === "Practice: Selected course weakness")).toBe(true);
    expect(plan?.recommendations.some(row => row.title.includes("Other course weakness"))).toBe(false);
  });
  it("rejects an unknown selected course instead of aggregating every course", async () => {
    const account = appRouter.createCaller({ ...ctx, user: { id: 1900991, email } as TrpcContext["user"] });
    await expect(account.dashboard.studyPlan({ examType: "not-a-course" })).rejects.toThrow("Unknown study course");
  });
  it("does not let another learner overwrite an existing session", async () => {
    const issued = await caller.exam.startMock({ courseKey: bank });
    const input = { sessionId: issued.sessionId, sessionToken: issued.token, examType: issued.examType, bankKey: bank,
      answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    await caller.exam.submitMock(input);
    const other = appRouter.createCaller({ ...ctx, studentEmail: `other-${email}` });
    await expect(other.exam.submitMock(input)).rejects.toThrow("another learner");
  });
});
