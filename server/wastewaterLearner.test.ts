import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { purchases, teamFlexLicences } from "../drizzle/schema";
import { wastewaterPaths, wastewaterProductKey, wastewaterStreams } from "../shared/wastewaterPaths";
import { enforceAiTutorDailyQuota, recordAiTutorUsage } from "./_core/aiTutorPolicy";
import type { TrpcContext } from "./_core/context";
import { invokeCourseTutorLLM } from "./courseTutorLLM";
import { getDb } from "./db";
import { wastewaterCourseRouter } from "./routers/wastewaterCourseRouter";
import { createSignedMock } from "./signedMock";
import { banks, prompt, VERSION } from "./wastewaterCourses/banks";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./courseTutorLLM", () => ({ invokeCourseTutorLLM: vi.fn(async () => ({ status: "completed", text: "Worked example." })) }));
vi.mock("./_core/aiTutorPolicy", async importOriginal => ({
  ...await importOriginal<typeof import("./_core/aiTutorPolicy")>(),
  enforceAiTutorDailyQuota: vi.fn(async () => ({ eventId: 41 })),
  recordAiTutorUsage: vi.fn(),
}));

const email = "student@example.test";
const treatment = "us-ww-treatment";
const collection = "us-ww-collection";
const key = "us-ww-ny-treatment";
const messages = [{ role: "user" as const, content: "Explain the method." }];
const denied = { code: "FORBIDDEN" };
const invalid = { code: "BAD_REQUEST" };
const pass = { productKey: treatment, status: "active", accessExpiresAt: new Date("2027-01-01T00:00:00Z") };
let orders: (typeof pass)[] = [];
let flexOnly = false;

function caller(studentEmail: string | null = email, user: { id: number; role: string; email: string } | null = null,
  assessment?: { candidateEmail: string; learner: boolean }) {
  const setHeader = vi.fn();
  const ctx = { studentEmail, user, res: { setHeader }, assessmentOnlySession: assessment,
    assessmentOnlyHasLearnerAccess: assessment?.learner } as unknown as TrpcContext;
  return { rpc: wastewaterCourseRouter.createCaller(ctx), setHeader };
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "synthetic-water-test-key-for-local-validation");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
  orders = [{ ...pass }];
  flexOnly = false;
  // Exercise the real access resolver and product mapping. Only the database,
  // quota ledger and tutor provider boundaries have synthetic responses.
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({ from: (table: unknown) => {
      const where = (condition: SQL) => {
        if (table === purchases) {
          const [mailbox] = new MySqlDialect().sqlToQuery(condition).params;
          return mailbox === email ? orders : [];
        }
        if (table === teamFlexLicences && flexOnly) return [{
          courseKey: treatment, status: "active", startsAt: new Date(0), accessEndsAt: pass.accessExpiresAt,
        }];
        return [];
      };
      return { where, innerJoin: () => ({ where }) };
    } }),
  } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("individual wastewater passes", () => {
  it("identifies the current account without revealing email or letting an old OTP override OAuth", async () => {
    const { rpc, setHeader } = caller(" Student@Example.test ");
    const identity = await rpc.identity();
    expect(identity.owner).toMatch(/^ww-[A-Za-z0-9_-]{43}$/);
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
    const oauth = caller(null, { id: 7, email, role: "user" }).rpc;
    expect(await oauth.identity()).toEqual(identity);
    const scope = { ...identity, key, version: VERSION } as const;
    const book = await oauth.open(scope);
    expect(book.owner).toBe(identity.owner);
    expect(JSON.stringify(book)).not.toContain(email);
    expect(await caller(null, { id: 7, email, role: "admin" }).rpc.identity()).toEqual({ owner: "7" });
    const switched = caller(email, { id: 9, email: "another@example.test", role: "user" }).rpc;
    const other = await switched.identity();
    expect(other).not.toEqual(identity);
    await expect(switched.open(scope)).rejects.toMatchObject(denied);
    await expect(switched.open({ ...scope, ...other })).rejects.toMatchObject(denied);
    await expect(caller(null).rpc.identity()).rejects.toMatchObject(denied);
    await expect(caller(null).rpc.open(scope)).rejects.toMatchObject(denied);
    vi.stubEnv("JWT_SECRET", "");
    await expect(rpc.identity()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("permits exactly the purchased stream across every state edition", async () => {
    const { rpc } = caller();
    const identity = await rpc.identity();
    for (const stream of wastewaterStreams) {
      orders = [{ ...pass, productKey: wastewaterProductKey(stream) }];
      for (const path of wastewaterPaths) {
        const scope = { ...identity, version: VERSION, key: path.key } as const;
        if (path.stream !== stream) await expect(rpc.open(scope)).rejects.toMatchObject(denied);
        else expect((await rpc.open(scope)).suite.key).toBe(path.key);
      }
    }
    await expect(rpc.open({ ...identity, key: treatment, version: VERSION })).rejects.toMatchObject({ code: "NOT_FOUND" });
    orders = [];
    flexOnly = true;
    await expect(rpc.open({ ...identity, key, version: VERSION })).rejects.toMatchObject(denied);
  });

  it("keeps assessment-only capabilities separate from learner access", async () => {
    const scope = { ...await caller().rpc.identity(), key, version: VERSION } as const;
    for (const session of [{ candidateEmail: email, learner: false }, { candidateEmail: "someone@example.test", learner: true }]) {
      const { rpc } = caller(email, null, session);
      await expect(rpc.identity()).rejects.toMatchObject(denied);
      await expect(rpc.open(scope)).rejects.toMatchObject(denied);
    }
  });

  it.each(["refunded", "disputed", "cancelled", "expired"])("rechecks %s access before every learner operation", async state => {
    const { rpc } = caller();
    const scope = { ...await rpc.identity(), key, version: VERSION } as const;
    const id = (await rpc.open(scope)).practice[0]!.id;
    const feedback = await rpc.practiceAnswer({ ...scope, id, choice: 1 });
    const { ticket } = await rpc.start(scope);
    const answers = Array(100).fill(null);
    const submitted = await rpc.finish({ ...scope, ticket, answers });
    if (submitted.status !== "submitted") throw new Error("Expected grade");
    orders = [state === "expired" ? { ...pass, accessExpiresAt: new Date() } : { ...pass, status: state }];
    await expect(rpc.open(scope)).rejects.toMatchObject(denied);
    await expect(rpc.practiceAnswer({ ...scope, id, choice: 0 })).rejects.toMatchObject(denied);
    await expect(rpc.start(scope)).rejects.toMatchObject(denied);
    await expect(rpc.saveTransfer({ ...scope, ticket, pos: 0, answers })).rejects.toMatchObject(denied);
    await expect(rpc.claimTransfer({ ...scope, device: "cbff3595-f535-485f-9a81-f7047aea2de8" })).rejects.toMatchObject(denied);
    await expect(rpc.resume({ ...scope, ticket })).rejects.toMatchObject(denied);
    await expect(rpc.finish({ ...scope, ticket, answers })).rejects.toMatchObject(denied);
    await expect(rpc.review({ ...scope, ticket: submitted.ticket })).rejects.toMatchObject(denied);
    await expect(rpc.tutor({ ...scope, messages, reference: { kind: "practice", id, feedback: feedback.tutorReceipt } })).rejects.toMatchObject(denied);
    expect(enforceAiTutorDailyQuota).not.toHaveBeenCalled();
    expect(invokeCourseTutorLLM).not.toHaveBeenCalled();
  });

  it.each(wastewaterStreams)("charges signed %s feedback and submitted review to the paid daily ledger", async stream => {
    const productKey = stream === "treatment" ? treatment : collection;
    orders = [{ ...pass, productKey }];
    const { rpc } = stream === "treatment" ? caller(null, { id: 7, role: "user", email }) : caller();
    const scope = { ...await rpc.identity(), key: "us-ww-ny-" + stream, version: VERSION } as const;
    const id = (await rpc.open(scope)).practice[0]!.id;
    const grade = await rpc.practiceAnswer({ ...scope, id, choice: 2 });
    const reference = { kind: "practice" as const, id, feedback: grade.tutorReceipt };
    await expect(rpc.tutor({ ...scope, messages, reference })).resolves.toEqual({ reply: "Worked example." });
    const { ticket, items } = await rpc.start(scope);
    const active = { kind: "review" as const, receipt: ticket, id: items[0]!.id };
    await expect(rpc.tutor({ ...scope, messages, reference: active })).rejects.toMatchObject(invalid);
    const submitted = await rpc.finish({ ...scope, ticket, answers: Array(100).fill(2) });
    if (submitted.status !== "submitted") throw new Error("Expected grade");
    await rpc.tutor({ ...scope, messages, reference: { ...active, receipt: submitted.ticket } });
    const usage = { examType: productKey, productKey, extra: { edition: scope.key } };
    expect(enforceAiTutorDailyQuota).toHaveBeenCalledTimes(2);
    expect(recordAiTutorUsage).toHaveBeenCalledTimes(2);
    for (const n of [1, 2]) {
      const userId = stream === "treatment" ? "7" : null;
      expect(enforceAiTutorDailyQuota).toHaveBeenNthCalledWith(n, { email, userId, anonymousId: null }, { usage });
      expect(recordAiTutorUsage).toHaveBeenNthCalledWith(n, { eventId: 41 }, usage);
      const request = vi.mocked(invokeCourseTutorLLM).mock.calls[n - 1]![0];
      expect(request.systemPrompt).toContain("New York");
      expect(JSON.stringify(request)).not.toContain(scope.owner);
      expect(JSON.stringify(request)).not.toContain(email);
      expect(JSON.stringify(request)).not.toContain(grade.tutorReceipt);
    }
  });

  it("locks the first valid selections even when two submissions race on one worker", async () => {
    const { rpc } = caller();
    const scope = { ...await rpc.identity(), key, version: VERSION } as const;
    const { ticket } = await rpc.start(scope);
    const results = await Promise.allSettled([0, 1].map(choice =>
      rpc.finish({ ...scope, ticket, answers: Array(100).fill(choice) })));
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find(result => result.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    expect(await rpc.resume({ ...scope, ticket })).toEqual({ status: "sealed" });
  });

  it("recovers a signed paid draft after a worker change without extending time or exposing grades", async () => {
    const { rpc } = caller();
    const scope = { ...await rpc.identity(), key, version: VERSION } as const;
    const bank = banks[key]!;
    const exam = bank.metadata.exam;
    const otherWorker = createSignedMock({
      version: VERSION, issuer: "echelon:private:" + key, type: "echelon-wastewater+jwt",
      questions: exam.questions, poolSize: exam.poolSize, guaranteed: 4, seconds: exam.durationMinutes * 60,
      passPercent: exam.passPercent, areas: bank.lessons.map(l => l.area), data: () => bank, prompt,
    });
    const packet = await otherWorker.startMock(scope.owner);
    const { ticket } = packet;
    const claims = decodeJwt(ticket);
    expect(claims.sub).toBe(scope.owner);
    expect(claims).not.toHaveProperty("answers");
    expect(JSON.stringify(claims)).not.toContain(email);
    const wrongOwner = await otherWorker.startMock("ww-other");
    await expect(rpc.resume({ ...scope, ticket: wrongOwner.ticket })).rejects.toMatchObject(invalid);
    await expect(rpc.resume({ ...scope, key: "us-ww-wa-treatment", ticket })).rejects.toMatchObject(invalid);
    const admin = caller(null, { id: 7, role: "admin", email }).rpc;
    const privateDraft = await otherWorker.startMock("7");
    await expect(admin.resume({ ...scope, owner: "7", ticket: privateDraft.ticket })).rejects.toMatchObject({ code: "CONFLICT" });
    vi.advanceTimersByTime(60000);
    const resumed = await rpc.resume({ ...scope, ticket });
    expect(resumed).toEqual({ ...packet, serverNow: Date.now() });
    const answers = Array(100).fill(null);
    const result = await rpc.finish({ ...scope, ticket, answers });
    if (result.status !== "submitted") throw new Error("Expected grade");
    expect(await rpc.finish({ ...scope, ticket, answers })).toEqual(result);
    await expect(rpc.finish({ ...scope, ticket, answers: Array(100).fill(3) })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await otherWorker.readReview(scope.owner, result.ticket)).toEqual(result);
    vi.setSystemTime(packet.deadline);
    expect(await rpc.finish({ ...scope, ticket, answers })).toEqual({ status: "expired" });
  });
});
