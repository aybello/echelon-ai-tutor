import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq, inArray } from "drizzle-orm";
import { appRouter } from "./routers";
import { getDb } from "./db";
import { signedHandoff } from "./signedMockHandoff";
import { readRevisionPlan } from "./revisionPlan";
import { bookmarks, mockHandoffs, examResults, questionAttempts, productAnalyticsEvents, questions, purchases, purchaseEmailOutbox } from "../drizzle/schema";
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
  it.each([["mi-wastewater-treatment", 60001], ["nc-water-treatment", 50001],
    ["in-wastewater-treatment", 61001], ["in-wastewater-treatment", 61999]] as const)(
    "keeps private %s mock item %i out of signed review even before limiting the draw", async (examType, reserve) => {
      const learner = `review-${randomUUID()}@example.test`;
      const { quiz } = appRouter.createCaller({ ...ctx, studentEmail: learner });
      const item = { bankKey: examType, questionNum: 19, module: "Practice", topic: "Synthetic only",
        question: "Synthetic practice", options: '["One","Two","Three","Four"]', correctIndex: 0,
        explanation: "Synthetic review", reviewStatus: "approved" as const };
      const attempt = (questionId: number, correct: "yes" | "no", courseKey: string = examType) =>
        db.insert(questionAttempts).values({ examType: courseKey, courseKey, studentEmail: learner,
          topic: item.topic, questionId, correct });
      // The reserve exists only in the signed mock. A newer miss there must
      // never crowd an available practice question out of a short review.
      await db.insert(questions).values(item);
      try {
        await db.insert(purchases).values({ email: learner, productKey: examType, productName: "Mock QA",
          amountCAD: 12900, stripeSessionId: `cs_review_${randomUUID()}`, accessExpiresAt: new Date(Date.now() + 86400000) });
        await attempt(19, "no");
        await attempt(reserve, "no");
        expect(await quiz.getMissedQuestions({ examType, limit: 1 })).toEqual({ questionIds: [19], total: 1 });
        expect((await quiz.getRandomQuestions({ bankKey: examType, reviewMode: "missed" })).questions.map(q => q.id)).toEqual([19]);
        await attempt(19, "yes");
        expect(await quiz.getMissedQuestions({ examType })).toEqual({ questionIds: [], total: 0 });
        await attempt(reserve, "no", "other");
        expect(await quiz.getMissedQuestions({ examType: "other" })).toEqual({ questionIds: [reserve], total: 1 });
      } finally {
        await db.delete(questionAttempts).where(eq(questionAttempts.studentEmail, learner));
        await db.delete(purchases).where(eq(purchases.email, learner));
        await db.delete(questions).where(and(eq(questions.bankKey, examType), eq(questions.questionNum, item.questionNum)));
      }
    });
  it("recommends missed questions and weak modules only inside the selected practice pool", async () => {
    const courseKey = "wpi-class2-water";
    const regional = [990201, 990202, 990203, 990204, 990205];
    const neutral = [990206, 990207];
    const numbers = [...regional, ...neutral];
    const topic = "Regional fixture";
    const record = (questionId: number, correct: "yes" | "no") => ({
      examType: courseKey, courseKey, topic, studentEmail: email, questionId, correct,
    });
    const next = async (usPractice?: true) => (await caller.dashboard.nextStep({ courseKey, usPractice })).step.rule;
    try {
      await db.insert(purchases).values({ email, productKey: courseKey, productName: "Review fixture",
        amountCAD: 12900, stripeSessionId: `cs_review_${randomUUID()}` });
      await db.insert(questions).values(numbers.map(questionNum => ({
        bankKey: courseKey, questionNum, module: "Practice", topic,
        question: regional.includes(questionNum) ? `British Columbia fixture ${questionNum}` : `Neutral fixture ${questionNum}`,
        options: '["One","Two","Three","Four"]', correctIndex: 0, explanation: "Synthetic fixture",
        reviewStatus: "approved" as const,
      })));
      await db.insert(questionAttempts).values([...regional, ...regional].map(id => record(id, "no")));
      expect((await caller.quiz.getMissedQuestions({ examType: courseKey, usPractice: true })).total).toBe(0);
      expect(await next(true)).toBe("quick-10");
      expect(await next()).toBe("missed");
      await db.insert(questionAttempts).values(record(numbers[0], "yes"));
      expect(await next()).toBe("weak-topic");
      expect(await next(true)).toBe("quick-10");

      // All ten misses here are on one eligible item. Confident correct
      // attempts on a separate item must count towards module accuracy.
      await db.insert(questionAttempts).values(Array.from({ length: 10 }, () => record(neutral[0], "no")));
      expect(await next(true)).toBe("weak-topic");
      await db.insert(questionAttempts).values(Array.from({ length: 24 }, () => ({
        ...record(neutral[1], "yes"), confidence: "high" as const,
      })));
      expect(await next(true)).toBe("quick-10");
      expect(await next()).toBe("missed");
    } finally {
      await db.delete(questions).where(and(eq(questions.bankKey, courseKey), inArray(questions.questionNum, numbers)));
    }
  });

  it("matches US follow-up recommendations to the same signed learner's actual fresh draw", async () => {
    const courseKey = "wpi-class1-wastewater";
    const topic = "Synthetic regional review";
    const numbers = [990101, 990102, 990103];
    const item = (questionNum: number, question: string) => ({
      bankKey: courseKey, questionNum, module: "Practice", topic, question,
      options: '["One","Two","Three","Four"]', correctIndex: 0, explanation: "Synthetic fixture",
      reviewStatus: "approved" as const,
    });
    const draw = (usPractice?: true) => caller.quiz.getRandomQuestions({
      bankKey: courseKey, usPractice, topic, limit: 1, skill: "topic", revision: "fresh",
    });
    try {
      await db.insert(purchases).values({ email, productKey: courseKey, productName: "Review fixture",
        amountCAD: 12900, stripeSessionId: `cs_review_${randomUUID()}` });
      await db.insert(questions).values([item(numbers[0], "Neutral previous item"), item(numbers[1], "Ontario rules")]);
      await db.insert(questionAttempts).values({
        examType: courseKey, courseKey, topic, studentEmail: email, questionId: numbers[0], correct: "no",
        createdAt: new Date(Date.now() - 96 * 3600_000),
      });
      const usa = () => caller.dashboard.revisionPlan({ courseKey, usPractice: true });
      const study = { bankKey: courseKey, usPractice: true, previewSurface: "flashcards" } as const;
      const signed = await caller.quiz.getQuestions(study);
      expect(signed).toMatchObject({ locked: false, total: 1 });
      expect(signed.questions.map(q => q.id)).toEqual([numbers[0]]);
      const guest = appRouter.createCaller({ ...ctx, studentEmail: null });
      const sample = await guest.quiz.getQuestions(study);
      expect(sample).toMatchObject({ locked: true, total: 1 });
      expect(sample.questions.map(q => q.id)).toEqual([numbers[0]]);
      expect(await caller.quiz.getQuestions({ bankKey: courseKey, previewSurface: "flashcards" }))
        .toMatchObject({ locked: false, total: 2 });
      expect(await usa()).toMatchObject([{ first: 1, right: 0, due: false, checkAt: null }]);
      expect((await draw(true)).questions).toHaveLength(0);
      expect(await caller.dashboard.revisionPlan({ courseKey })).toMatchObject([{ due: true, first: 1 }]);
      expect((await draw()).questions.map(q => q.id)).toEqual([numbers[1]]);
      await db.insert(questions).values(item(numbers[2], "Neutral follow-up"));
      expect(await usa()).toMatchObject([{ first: 1, due: true }]);
      expect((await draw(true)).questions.map(q => q.id)).toEqual([numbers[2]]);

      const when = new Date();
      const record = (questionId: number, correct: "yes" | "no", confidence: "low" | "high") =>
        db.insert(questionAttempts).values({
          examType: courseKey, courseKey, studentEmail: email, topic, questionId, correct, confidence, createdAt: when,
        });
      await record(numbers[2], "no", "low");
      await record(numbers[1], "no", "low"); // latest, but Canadian-only
      const otherDevice = appRouter.createCaller({ ...ctx });
      const check = async (ids: number[], low: number, usPractice?: true) => {
        const input = { examType: courseKey, usPractice };
        expect(await otherDevice.dashboard.studyPlan(input)).toMatchObject({ totalMissed: ids.length, totalLowConf: low });
        expect(await otherDevice.quiz.getMissedQuestions(input)).toEqual({ questionIds: ids, total: ids.length });
        const review = await otherDevice.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, reviewMode: "missed" });
        expect(review.locked).toBe(false);
        expect(review.questions.map(q => q.id).sort()).toEqual([...ids].sort());
        const lowReview = await otherDevice.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, reviewMode: "low-confidence" });
        expect(lowReview.total).toBe(low);
      };
      await check([numbers[2], numbers[0]], 1, true);
      // OAuth uses the verified account email even if a stale OTP cookie remains.
      const accountFor = (id: number, accountEmail: string, staleEmail: string) => appRouter.createCaller({
        ...ctx, user: { id, email: accountEmail } as TrpcContext["user"], studentEmail: staleEmail,
      });
      const account = accountFor(1900007, email, "other-" + email);
      const shared = { examType: courseKey, usPractice: true } as const;
      expect(await account.dashboard.studyPlan(shared)).toMatchObject({ totalMissed: 2, totalLowConf: 1 });
      const retry = await account.quiz.getRandomQuestions({ bankKey: courseKey, usPractice: true, reviewMode: "missed" });
      expect(retry.questions.map(q => q.id).sort()).toEqual([numbers[0], numbers[2]]);
      expect(await account.quiz.getMissedQuestions(shared)).toEqual({ questionIds: [numbers[2], numbers[0]], total: 2 });
      const unrelated = accountFor(1900008, "other-" + email, email);
      expect(await unrelated.quiz.getMissedQuestions(shared)).toEqual({ questionIds: [], total: 0 });
      expect(await unrelated.dashboard.studyPlan(shared)).toMatchObject({ totalMissed: 0, totalLowConf: 0 });
      await check([numbers[1], numbers[2], numbers[0]], 2);
      expect(await otherDevice.quiz.getMissedQuestions({ examType: courseKey, usPractice: true, limit: 1 }))
        .toEqual({ questionIds: [numbers[2]], total: 2 });
      // A correction in the same second supersedes the previous miss in both pools.
      await record(numbers[2], "yes", "high");
      await record(numbers[0], "yes", "high");
      await check([], 0, true);
      await check([numbers[1]], 1);
      const stranger = appRouter.createCaller({ ...ctx, studentEmail: "other-" + email });
      expect(await stranger.quiz.getMissedQuestions({ examType: courseKey, usPractice: true })).toEqual({ questionIds: [], total: 0 });
      expect((await stranger.quiz.getRandomQuestions({ bankKey: courseKey, usPractice: true, reviewMode: "missed" })).locked).toBe(true);
    } finally {
      await db.delete(questions).where(and(eq(questions.bankKey, courseKey), inArray(questions.questionNum, numbers)));
    }
  });
  it.each([
    ["wpi-class1-wastewater", true, "/wpi-class1-wastewater"],
    ["wpi-class1-wastewater", undefined, "/wpi-class1-wastewater"],
    ["us-class1-water", undefined, "/us-class1-water"],
    ["us-class1-water-dist", undefined, "/us-class1-water-dist"],
    ["co-wastewater-treatment", undefined, "/us/practice/co-wastewater-treatment"],
    ["ca-wastewater-collection-csm1", undefined, "/us/practice/ca-wastewater-collection-csm1"],
  ] as const)("only recommends drawable review items after %s expires (US subset: %s)", async (courseKey, usPractice, path) => {
    const topic = "Synthetic fixed practice";
    const weak = "Synthetic advanced treatment";
    const learner = `preview-${randomUUID()}@echelon.test`;
    const session = `cs_preview_${randomUUID()}`;
    const numbers = Array.from({ length: 16 }, (_, i) => 990501 + i);
    const account = appRouter.createCaller({ ...ctx, studentEmail: learner });
    const input = { examType: courseKey, usPractice };
    const record = (questionId: number, count = 1) => db.insert(questionAttempts).values(Array.from({ length: count }, () => ({
      examType: courseKey, courseKey, studentEmail: learner, topic: questionId === numbers[15] ? weak : topic,
      questionId, correct: "no" as const, confidence: "low" as const,
    })));
    const check = async (expected: number[], locked: boolean, attemptedPreviewTopic = false) => {
      for (const reviewMode of ["missed", "low-confidence"] as const) {
        const draw = await account.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, reviewMode });
        expect(draw.locked).toBe(locked);
        expect(draw.total).toBe(expected.length);
        expect(draw.questions.map(q => q.id).sort()).toEqual([...expected].sort());
      }
      const plan = await account.dashboard.studyPlan(input);
      expect.soft(plan).toMatchObject({
        totalMissed: expected.length, totalLowConf: expected.length,
      });
      const saved = await account.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, reviewMode: "bookmarked" });
      expect(saved.total).toBe((locked ? 1 : 2) + (usPractice ? 0 : 1));
      expect.soft(plan?.totalBookmarked).toBe(saved.total);
      // Progress includes weak topics with a single attempt. Only make
      // existing learner topics with an available draw actionable.
      expect.soft(plan?.availableWeakTopics?.sort()).toEqual([
        ...(!locked ? [weak] : []),
        ...(attemptedPreviewTopic ? [topic] : []),
      ].sort());
      const focused = await account.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, topic: weak });
      expect(focused.total).toBe(locked ? 0 : 1);
      expect.soft(plan?.recommendations.find(item => item.type === "weak_topic")?.actionHref)
        .toBe(focused.total ? `${path}?topic=${encodeURIComponent(weak)}` : undefined);
      expect.soft(plan?.recommendations.some(item => item.type === "mock_exam")).toBe(false);
      expect.soft(await account.quiz.getMissedQuestions(input)).toEqual({ questionIds: expected, total: expected.length });
    };
    try {
      await db.insert(purchases).values({ email: learner, productKey: courseKey, productName: "Preview fixture",
        amountCAD: 12900, stripeSessionId: session, accessExpiresAt: new Date(Date.now() + 86400000) });
      await db.insert(questions).values(numbers.map(questionNum => ({
        bankKey: courseKey, questionNum, module: "Practice", topic: questionNum === numbers[15] ? weak : topic,
        question: questionNum === numbers[0] ? "Ontario rules" : `Synthetic item ${questionNum}`,
        options: '["One","Two","Three","Four"]', correctIndex: 0, explanation: "Fixture",
        reviewStatus: "approved" as const,
      })));
      // Include unattempted bookmarks, a Canadian-only slot and an off-preview weak topic.
      await db.insert(bookmarks).values([numbers[0], numbers[1], numbers[15]].map(questionId => ({
        bankKey: courseKey, questionId, studentEmail: learner,
      })));
      // Crossing the mock threshold must not turn an inaccessible weakness into readiness.
      await record(numbers[15], 50);
      await check([numbers[15]], false);
      await db.update(purchases).set({ accessExpiresAt: new Date(Date.now() - 86400000) })
        .where(eq(purchases.stripeSessionId, session));
      // A filtered shared-bank slot must not pull #16 into the preview.
      // Dedicated banks use their whole approved sample without a WPI filter.
      await check([], true);
      expect(await account.dashboard.revisionPlan({ courseKey, usPractice })).toEqual([]);
      expect((await account.dashboard.topicAccuracy({ courseKey })).topics)
        .toContainEqual(expect.objectContaining({ name: weak, total: 50, accuracy: 0 }));
      await record(numbers[0]);
      // The excluded miss contributes to topic history. Other eligible questions
      // on that topic are still available to a U.S. learner in the shared bank.
      expect((await account.quiz.getRandomQuestions({ bankKey: courseKey, usPractice, topic })).total)
        .toBe(usPractice ? 14 : 15);
      await check(usPractice ? [] : [numbers[0]], true, true);
      await record(numbers[1]);
      await check(usPractice ? [numbers[1]] : [numbers[1], numbers[0]], true, true);
      await db.update(purchases).set({ accessExpiresAt: new Date(Date.now() + 86400000) })
        .where(eq(purchases.stripeSessionId, session));
      await check(usPractice ? [numbers[1], numbers[15]] : [numbers[1], numbers[0], numbers[15]], false, true);
    } finally {
      await db.delete(bookmarks).where(eq(bookmarks.studentEmail, learner));
      await db.delete(questionAttempts).where(eq(questionAttempts.studentEmail, learner));
      await db.delete(purchases).where(eq(purchases.stripeSessionId, session));
      await db.delete(productAnalyticsEvents).where(eq(productAnalyticsEvents.emailHash, hashAnalyticsEmail(learner)));
      await db.delete(questions).where(and(eq(questions.bankKey, courseKey), inArray(questions.questionNum, numbers)));
    }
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
