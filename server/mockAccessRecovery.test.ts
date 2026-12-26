import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { examResults, questionAttempts, questionBankMeta, questions } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { issueSubscriptionToken } from "./_core/subscriptionToken";
import { getDb } from "./db";
import { mockBlueprintForBank } from "./mockBlueprint";
import { issueMockSession, mockOwner, mockSpecification, verifyMockSession } from "./mockExamSession";
import { appRouter } from "./routers";

const access = vi.hoisted(() => ({ status: "active" }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
// Keep the actual access service, JWT signature/expiry and course-scope checks.
// Only the backing entitlement query and persistence transport are synthetic.
vi.mock("./_core/access", async original => ({
  ...await original<typeof import("./_core/access")>(),
  resolveAccessByEmail: vi.fn(async () => ({ hasAccess: access.status === "active" })),
  resolveAccess: vi.fn(async () => ({ hasAccess: access.status === "active" })),
}));
vi.mock("./teams/attemptAttribution", async original => ({
  ...await original<typeof import("./teams/attemptAttribution")>(),
  resolveAttemptAttribution: async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null }),
}));
vi.mock("./assessmentActivity", async original => ({ ...await original<typeof import("./assessmentActivity")>(),
  issueAssessmentActivity: async () => ({ tracking: false }) }));
vi.mock("./analytics", () => ({ trackEvent: vi.fn(async () => undefined) }));
const email = "learner@example.test";
const ctx = { user: null, studentEmail: null, req: { headers: {}, cookies: {} }, res: {} } as any;
beforeEach(() => { vi.clearAllMocks(); access.status = "active"; ENV.cookieSecret = "synthetic-mock-access-only"; });

function fixture(courseKey: string) {
  const blueprintVersion = courseKey === "us-texas-class-d-water" || waterPractice.includes(courseKey) ? 1 : 2025;
  const blueprint = mockBlueprintForBank(courseKey, blueprintVersion);
  const rows = blueprint
    ? blueprint.flatMap((area, index) => Array.from({ length: 60 }, (_, i) => ({
      questionNum: 1000 + index * 60 + i, bankKey: courseKey, module: area.module, topic: "Synthetic topic",
      difficulty: "medium", question: "Synthetic question " + i, options: JSON.stringify(["A", "B", "C", "D"]),
      correctIndex: 0, explanation: "Synthetic explanation", cognitiveLevel: i < 16 ? "recall" : "application",
      isCalc: i >= 16 && i < 26 ? "yes" : "no",
    })))
    : JSON.parse(readFileSync(`content/us-banks/${courseKey}/questions/bank-250.json`, "utf8"))
      .map((row: any) => ({ ...row, bankKey: courseKey, options: JSON.stringify(row.options) }));
  const results: any[] = [], attempts: any[] = [];
  const db: any = {
    select: () => ({ from: (table: unknown) => ({ where: () => {
      if (table === examResults) return { limit: async () => results };
      if (table === questions) return rows;
      if (table === questionBankMeta) return { limit: async () => [{ bankKey: courseKey, modules: "[]", moduleTargets: null, blueprintVersion }] };
      throw new Error("Unexpected synthetic read");
    } }) }),
    insert: (table: unknown) => ({ values: async (values: any) => {
      if (table === examResults) results.push(values);
      else if (table === questionAttempts) attempts.push(...values);
      else throw new Error("Unexpected synthetic write");
    } }),
    transaction: (work: (tx: any) => Promise<unknown>) => work(db),
  };
  vi.mocked(getDb).mockResolvedValue(db);
  return { results, attempts, exam: appRouter.createCaller(ctx).exam };
}
const waterPractice = ["mn-water-supply", "abc-water-distribution", "il-water-supply", "ks-water-supply"];
const courses = [...waterPractice, "mi-wastewater-treatment", "nc-water-treatment", "us-texas-class-d-water", "us-class1-water"];
async function start(courseKey: string) {
  const f = fixture(courseKey);
  const accessToken = await issueSubscriptionToken({ email, examTypes: [courseKey] });
  const choice = courseKey === "us-class1-water" ? { studyState: "HI" as const }
    : courseKey === "us-texas-class-d-water" || waterPractice.includes(courseKey) ? {}
    : { municipalGrade: courseKey === "mi-wastewater-treatment" ? "C" as const : "D-Well" as const };
  const active = await f.exam.startMock({ courseKey, accessToken, ...choice });
  return { ...f, input: { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey,
    examType: active.examType, accessToken, answers: active.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) } };
}

describe("direct RPC token-only submission authorization", () => {
  it.each(courses.flatMap(course => ["refunded", "disputed", "revoked", "expired-entitlement", "wrong-scope", "expired-token"]
    .map(reason => [course, reason]))) ("denies %s first submit after %s with zero result/attempt writes", async (course, reason) => {
    const f = await start(course);
    if (reason === "wrong-scope") f.input.accessToken = await issueSubscriptionToken({ email, examTypes: ["oit"] });
    else if (reason === "expired-token") f.input.accessToken = await issueSubscriptionToken({ email, examTypes: [course] }, -10000);
    else access.status = reason;
    await expect(f.exam.submitMock(f.input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(f.results).toHaveLength(0); expect(f.attempts).toHaveLength(0);
  });
  it.each(waterPractice)("recovers the signed %s attempt for the same verified learner only", async courseKey => {
    const { input, exam, results, attempts } = await start(courseKey);
    const request = { courseKey, accessToken: input.accessToken, sessionToken: input.sessionToken };
    const recovered = await exam.recoverMock(request);
    expect(recovered).toMatchObject({ mode: "owned", sessionId: input.sessionId, preview: false });
    if (recovered.mode !== "owned") throw new Error("Expected an owned receipt");
    expect(recovered.questionNums).toHaveLength(100);
    expect(recovered.questions).toHaveLength(100);
    for (const item of recovered.questions ?? []) {
      expect(item).not.toHaveProperty("correctIndex");
      expect(item).not.toHaveProperty("explanation");
      expect(item).not.toHaveProperty("steps");
    }
    const otp = appRouter.createCaller({ ...ctx, studentEmail: email });
    expect(await otp.exam.recoverMock({ courseKey, sessionToken: input.sessionToken })).toEqual(recovered);
    const other = await issueSubscriptionToken({ email: "other@example.test", examTypes: [courseKey] });
    await expect(exam.recoverMock({ ...request, accessToken: other })).rejects.toThrow();
    access.status = "revoked";
    await expect(exam.recoverMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect([results.length, attempts.length]).toEqual([0, 0]);
  });
  it.each(courses)("replays committed %s only with current access and never adds writes", async course => {
    const f = await start(course);
    const first = await f.exam.submitMock(f.input);
    expect(first.persisted).toBe(true);
    const count = f.attempts.length;
    expect(await f.exam.submitMock(f.input)).toEqual(first);
    access.status = "refunded";
    await expect(f.exam.submitMock(f.input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(f.results).toHaveLength(1); expect(f.attempts).toHaveLength(count);
  });
});

function receipt(courseKey: string, studentEmail: string | null, grade?: "D" | "I-SP") {
  const spec = mockSpecification(courseKey, undefined, undefined, grade);
  const issuedQuestions = Array.from({ length: spec.count }, (_, i) => ({ questionNum: i + 1,
    module: "Safety", topic: null, difficulty: null, question: "Original question " + i,
    options: ["A", "B", "C", "D"], correctIndex: 0, explanation: "Private explanation", steps: null, tip: null, isCalc: false }));
  return issueMockSession({ ...spec, owner: mockOwner({ userId: null, studentEmail }), preview: false,
    questionNums: issuedQuestions.map(q => q.questionNum), issuedQuestions });
}
describe("server-verified recovery, never typed-email migration", () => {
  it.each([["fl-wastewater-treatment", "D"], ["in-wastewater-treatment", "I-SP"]] as const)(
    "retains %s %s for same verified OTP→OAuth owner, not a different owner", async (courseKey, grade) => {
      const issued = receipt(courseKey, email, grade);
      const input = { courseKey, sessionToken: issued.token };
      const otp = appRouter.createCaller({ ...ctx, studentEmail: email });
      const oauth = appRouter.createCaller({ ...ctx, user: { id: 7, email: " LEARNER@example.test " } });
      for (const caller of [otp, oauth]) {
        const result = await caller.exam.recoverMock(input);
        expect(result).toMatchObject({ mode: "owned", sessionId: issued.manifest.sessionId, deadline: issued.manifest.deadline, municipalGrade: grade });
        expect(JSON.stringify(result)).not.toMatch(/correctIndex|Private explanation/);
      }
      await expect(appRouter.createCaller({ ...ctx, user: { id: 8, email: "other@example.test" } }).exam.recoverMock(input)).rejects.toThrow();
      await expect(appRouter.createCaller(ctx).exam.recoverMock(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  it.each([...waterPractice, "mi-wastewater-treatment", "nc-water-treatment", "us-texas-class-d-water", "us-class1-water", "pa-water-treatment", "fl-wastewater-treatment", "in-wastewater-treatment"])(
    "preserves the pre-upgrade generic %s receipt without assigning guest work to buyer", async courseKey => {
      const f = fixture("mi-wastewater-treatment");
      const issued = receipt(courseKey, null);
      const buyer = appRouter.createCaller({ ...ctx, user: { id: 7, email } });
      const input = { courseKey, sessionToken: issued.token };
      expect(await buyer.exam.recoverMock(input)).toEqual({ mode: "anonymous" });
      expect(await buyer.exam.recoverMock({ ...input, legacyAnonymous: true })).toMatchObject({ mode: "anonymous",
        sessionId: issued.manifest.sessionId, deadline: issued.manifest.deadline });
      const result = await buyer.exam.submitMock({ sessionId: issued.manifest.sessionId, sessionToken: issued.token,
        bankKey: courseKey, examType: issued.manifest.examType, legacyAnonymous: true,
        answers: issued.manifest.questionNums.map(questionNum => ({ questionNum, selectedIndex: null })) });
      expect(result.persisted).toBe(false); expect(f.results).toHaveLength(0); expect(f.attempts).toHaveLength(0);
      expect(verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: null })).owner).toBe(issued.manifest.owner);
    });
});
