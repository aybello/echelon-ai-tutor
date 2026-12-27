import { createHash } from "node:crypto";
import { once } from "node:events";
import { createTRPCClient } from "@trpc/client";
import cookieParser from "cookie-parser";
import express from "express";
import { createAppTrpcLinks } from "../client/src/lib/trpcLinks";
import { createContext } from "./_core/context";
import { issueVerifiedEmailSessionCookie } from "./_core/emailSession";
import { createAppTrpcMiddleware } from "./_core/trpcMiddleware";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { examResults, questionAttempts, questionBankMeta, questions } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { issueSubscriptionToken } from "./_core/subscriptionToken";
import { getDb } from "./db";
import { mockBlueprintForBank } from "./mockBlueprint";
import { issueMockSession, mockOwner, mockSpecification, verifyMockSession, MOCK_SUBMISSION_GRACE_MS } from "./mockExamSession";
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

function fixture(courseKey: string, modules?: string[], text?: (id: number) => string) {
  const blueprintVersion = courseKey === "us-texas-class-d-water" || waterPractice.includes(courseKey) ? 1 : 2025;
  const blueprint = mockBlueprintForBank(courseKey, blueprintVersion) ?? modules?.map(module => ({ module }));
  const rows = blueprint
    ? blueprint.flatMap((area, index) => Array.from({ length: 60 }, (_, i) => ({
      questionNum: 1000 + index * 60 + i, bankKey: courseKey, module: area.module, topic: "Synthetic topic",
      difficulty: "medium", question: text?.(index * 60 + i) ?? "Synthetic question " + i, options: JSON.stringify(["A", "B", "C", "D"]),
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
const waterPractice = ["mn-water-supply", "abc-water-treatment", "abc-water-distribution", "il-water-supply", "ks-water-supply"];
const courses = [...waterPractice, "mi-wastewater-treatment", "nc-water-treatment", "us-texas-class-d-water", "us-class1-water", "us-class1-water-dist"];
async function start(courseKey: string) {
  const f = fixture(courseKey);
  const accessToken = await issueSubscriptionToken({ email, examTypes: [courseKey] });
  const choice = courseKey === "us-class1-water" ? { studyState: "HI" as const }
    : courseKey === "us-class1-water-dist" ? { studyState: "SD" as const }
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

describe("dedicated state mock continuity", () => {
  it.each([
    ["ny-water-treatment", 100, 100, 3],
    ["tx-wastewater-a", 100, 100, 6],
    ["de-wastewater-treatment", 100, 100, 3],
    ["wi-wastewater-general", 50, 50, 3],
    ["ut-wastewater-treatment", 110, 100, 3],
  ] as const)("restores the issued %s form after pass renewal", async (courseKey, count, scored, hours) => {
    const municipalGrade = courseKey === "de-wastewater-treatment" ? "II" as const : undefined;
    // Use the reviewed local module mix for Delaware's grade-specific draw.
    const { exam, attempts, results } = fixture(courseKey, municipalGrade ? undefined : ["Local operations", "Field checks"]);
    const accessToken = await issueSubscriptionToken({ email, examTypes: [courseKey] });
    const active = await exam.startMock({ courseKey, accessToken, municipalGrade });
    const signed = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail: email }));
    expect(signed.deadline - signed.startedAt).toBe(hours * 3_600_000);
    expect(signed.pretestState).toBe(courseKey === "ut-wastewater-treatment" ? "UT" : undefined);
    expect(signed.wisconsinThreshold).toBe(courseKey === "wi-wastewater-general" ? 0.75 : undefined);
    expect(signed.delawareThreshold).toBe(courseKey === "de-wastewater-treatment" ? 0.75 : undefined);

    const request = { courseKey, sessionToken: active.token, accessToken };
    const submission = { sessionId: active.sessionId, sessionToken: active.token, accessToken,
      bankKey: courseKey, examType: active.examType,
      answers: active.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    const wrongScope = await issueSubscriptionToken({ email, examTypes: ["oit"] });
    await expect(exam.recoverMock({ ...request, accessToken: wrongScope })).rejects.toMatchObject({ code: "FORBIDDEN" });
    access.status = "expired-entitlement";
    await expect(exam.recoverMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(exam.submitMock(submission)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect([results.length, attempts.length]).toEqual([0, 0]);

    access.status = "active";
    const recovered = await exam.recoverMock(request);
    expect(recovered).toMatchObject({ mode: "owned", sessionId: signed.sessionId, deadline: signed.deadline, preview: false });
    if (recovered.mode !== "owned") throw new Error("Expected an owned state attempt");
    // Utah's hidden pretest marker is not a learner-selected region.
    expect(recovered.region).toBeUndefined();
    expect(recovered.municipalGrade).toBe(municipalGrade);
    expect(recovered.wisconsinThreshold).toBe(signed.wisconsinThreshold);
    expect(recovered.delawareThreshold).toBe(signed.delawareThreshold);
    expect(recovered.questionNums).toHaveLength(count);
    expect(recovered.questionNums).toEqual(active.questions.map(q => q.id));
    expect(recovered.questions?.map(q => q.id)).toEqual(recovered.questionNums);
    expect(recovered.questions?.every(q => !("correctIndex" in q || "explanation" in q || "scored" in q || "unscored" in q))).toBe(true);

    const result = await exam.submitMock(submission);
    expect(result).toMatchObject({ persisted: true, total: scored, unavailableCount: 0 });
    expect(result.review.filter(item => !item.scored)).toHaveLength(count - scored);
    expect([results.length, attempts.length]).toEqual([1, scored]);
  });
});

describe("Class I paid mock continuity", () => {
  const cases = [
    { courseKey: "us-class1-water", region: "HI" },
    { courseKey: "us-class1-water-dist", region: "SD" },
  ];
  it.each(cases)("keeps the issued $region form and deadline when access returns", async ({ courseKey, region }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const began = Date.now();
      const { input, exam, attempts, results } = await start(courseKey);
      const { sessionToken } = input;
      const request = { courseKey, sessionToken };
      const signedIn = appRouter.createCaller({ ...ctx, studentEmail: email }).exam;
      access.status = "expired-entitlement";
      await expect(signedIn.recoverMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(exam.submitMock(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect([results.length, attempts.length]).toEqual([0, 0]);

      vi.setSystemTime(began + 15 * 60_000);
      access.status = "active";
      const recovered = await signedIn.recoverMock(request);
      expect(recovered).toMatchObject({
        mode: "owned", sessionId: input.sessionId, courseKey, region, preview: false,
        deadline: began + 3 * 60 * 60_000,
      });
      if (recovered.mode !== "owned") throw new Error("Expected an owned attempt");
      expect(recovered.questionNums).toEqual(input.answers.map(answer => answer.questionNum));
      expect(new Set(recovered.questionNums).size).toBe(110);
      expect(recovered.questions?.map(q => q.id)).toEqual(recovered.questionNums);
      for (const question of recovered.questions ?? []) {
        for (const field of ["correctIndex", "explanation", "steps", "scored", "unscored"]) {
          expect(question).not.toHaveProperty(field);
        }
      }
      const submission = { ...input, accessToken: undefined };
      const result = await signedIn.submitMock(submission);
      expect(result).toMatchObject({ persisted: true, total: 100 });
      expect(result.review.filter(item => !item.scored)).toHaveLength(10);
      vi.setSystemTime(recovered.deadline + MOCK_SUBMISSION_GRACE_MS + 1);
      expect(await signedIn.submitMock(submission)).toEqual(result);
      expect(results).toHaveLength(1);
      expect(attempts).toHaveLength(100);
      expect(attempts.map(row => row.questionId)).toEqual(
        result.review.filter(item => item.scored).map(item => item.questionNum),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(cases)("does not reopen $region for a first submission after its original window", async ({ courseKey }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const { input, results, attempts } = await start(courseKey);
      const signedIn = appRouter.createCaller({ ...ctx, studentEmail: email }).exam;
      const request = { courseKey, sessionToken: input.sessionToken };
      const { deadline } = await signedIn.recoverMock(request);
      if (!deadline) throw new Error("Expected the issued deadline");
      access.status = "expired-entitlement";
      await expect(signedIn.recoverMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
      vi.setSystemTime(deadline + MOCK_SUBMISSION_GRACE_MS + 1);
      access.status = "active";
      await expect(signedIn.submitMock({ ...input, accessToken: undefined })).rejects.toMatchObject({
        code: "BAD_REQUEST", message: expect.stringContaining("submission window has expired"),
      });
      expect([results.length, attempts.length]).toEqual([0, 0]);
    } finally {
      vi.useRealTimers();
    }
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

it("recovers a long signed receipt over HTTP only for the active owner and commits once", async () => {
  const courseKey = "us-class1-water";
  // Distinct synthetic text keeps the compressed, signed form above typical URL limits.
  const { results, attempts } = fixture(courseKey, undefined, id =>
    Array.from({ length: 4 }, (_, i) => createHash("sha256").update(`item-${id}-${i}`).digest("hex")).join(""));
  const app = express();
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/trpc", createAppTrpcMiddleware({ router: appRouter, createContext }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing isolated server address");
    const origin = "http://127.0.0.1:" + address.port;
    const send = globalThis.fetch;
    let cookie = "";
    const signIn = (identity: string) => issueVerifiedEmailSessionCookie({
      cookie(name: string, value: string) { cookie = name + "=" + value; },
    } as unknown as express.Response, identity);

    let recoveries = 0;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), origin);
      if (url.origin !== origin || url.href.length > 160) throw new Error("Unexpected exam request URL");
      if (url.pathname === "/api/trpc/exam.recoverMock") {
        recoveries++;
        expect(init?.method).toBe("POST");
        expect(init?.credentials).toBe("include");
        expect(url.searchParams.has("input")).toBe(false);
      }
      const headers = new Headers(init?.headers);
      if (cookie) headers.set("cookie", cookie);
      return send(url, { ...init, headers, redirect: "error" });
    });
    const client = createTRPCClient<typeof appRouter>({ links: createAppTrpcLinks() });
    const accessToken = await issueSubscriptionToken({ email, examTypes: [courseKey] });
    const issued = await client.exam.startMock.mutate({ courseKey, accessToken, studyState: "HI" });
    expect(issued.token.length).toBeGreaterThan(16_384);
    const request = { courseKey, sessionToken: issued.token };
    const expired = await issueSubscriptionToken({ email, examTypes: [courseKey] }, -60_000);
    const forbidden = { data: { code: "FORBIDDEN" } };
    await expect(client.exam.recoverMock.query({ ...request, accessToken: expired })).rejects.toMatchObject(forbidden);
    access.status = "expired-entitlement";
    await expect(client.exam.recoverMock.query({ ...request, accessToken })).rejects.toMatchObject(forbidden);
    access.status = "active";
    await signIn("other@example.test");
    await expect(client.exam.recoverMock.query({ ...request, accessToken })).rejects.toMatchObject({ data: { code: "BAD_REQUEST" } });
    expect([results.length, attempts.length]).toEqual([0, 0]);

    await signIn(email);
    const restored = await client.exam.recoverMock.query(request);
    expect(recoveries).toBe(4);
    expect(restored).toMatchObject({ mode: "owned", sessionId: issued.sessionId, deadline: issued.deadline,
      questionNums: issued.questions.map(q => q.id) });
    const submission = { sessionId: issued.sessionId, sessionToken: issued.token, bankKey: courseKey,
      examType: issued.examType, answers: issued.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    const result = await client.exam.submitMock.mutate(submission);
    expect(result).toMatchObject({ persisted: true, total: 100 });
    expect(await client.exam.submitMock.mutate(submission)).toEqual(result);
    expect([results.length, attempts.length]).toEqual([1, 100]);
  } finally {
    vi.unstubAllGlobals();
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
