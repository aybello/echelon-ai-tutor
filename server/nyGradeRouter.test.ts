import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { purchases, teamFlexLicences } from "../drizzle/schema";
import { nyGradePaths, type NYStream } from "../shared/nyGradePractice";
import { buildTutorSystemPrompt, enforceAiTutorDailyQuota, recordAiTutorUsage } from "./_core/aiTutorPolicy";
import type { TrpcContext } from "./_core/context";
import { invokeCourseTutorLLM } from "./courseTutorLLM";
import { getDb } from "./db";
import { nyRevision } from "./nyGrade/library";
import { nyGradeRouter } from "./routers/nyGradeRouter";

// Keep the real access mapping, bank assembler, receipts, feedback proofs and
// tutor policy. Only external services and the signing root are test fixtures.
vi.mock("./_core/env", () => ({ ENV: { get cookieSecret() { return process.env.JWT_SECRET; } } }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./courseTutorLLM", () => ({
  invokeCourseTutorLLM: vi.fn(async () => ({ status: "completed", text: "Worked example." })),
}));
vi.mock("./_core/aiTutorPolicy", async importOriginal => ({
  ...await importOriginal<typeof import("./_core/aiTutorPolicy")>(),
  enforceAiTutorDailyQuota: vi.fn(async () => ({ eventId: 91 })),
  recordAiTutorUsage: vi.fn(),
}));

const email = "student@example.test";
const other = "second@example.test";
const products: Record<NYStream, string> = {
  "water-treatment": "ny-water-treatment",
  "water-distribution": "ny-water-distribution",
  "wastewater-treatment": "us-ww-treatment",
  "wastewater-collection": "us-ww-collection",
};
const distribution = "ny-water-distribution-c";
const treatment = "ny-wastewater-treatment-1a";
const invalid = { code: "BAD_REQUEST" };
const denied = { code: "FORBIDDEN" };
const messages = [{ role: "user" as const, content: "Explain my answer." }];
const purchase = (productKey: string) => ({
  productKey, status: "active", accessExpiresAt: new Date("2027-01-01T00:00:00Z"),
});
let orders: ReturnType<typeof purchase>[];
let flexOnly: string | undefined;

function caller(studentEmail: string | null = email, user: { id?: number; role: string; email: string } | null = null,
  assessment?: { candidateEmail: string; learner: boolean }) {
  const setHeader = vi.fn();
  const ctx = { studentEmail, user, res: { setHeader }, assessmentOnlySession: assessment,
    assessmentOnlyHasLearnerAccess: assessment?.learner } as unknown as TrpcContext;
  return { rpc: nyGradeRouter.createCaller(ctx), setHeader };
}

type Rpc = ReturnType<typeof caller>["rpc"];
async function session(rpc: Rpc, path = distribution) {
  const { owner, version } = await rpc.open({ path });
  const scope = { owner, version, path };
  const { token } = await rpc.page({ ...scope, ids: [1] });
  const answer = { ...scope, id: 1, token, choice: 2 };
  const { feedback } = await rpc.answer(answer);
  if (!feedback) throw new Error("A selected answer must issue a tutor proof");
  const reference = { kind: "practice" as const, id: "1", feedback };
  return { scope, answer, reference, tutor: { ...scope, reference, messages } };
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test-only-not-for-production");
  vi.stubEnv("NY_GRADE_PRACTICE_RELEASE", nyRevision);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
  orders = Object.values(products).map(purchase);
  flexOnly = undefined;
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({ from: (table: unknown) => {
      const where = (condition: SQL) => {
        if (table === purchases) {
          const [address] = new MySqlDialect().sqlToQuery(condition).params;
          return address === email || address === other ? orders : [];
        }
        if (table === teamFlexLicences && flexOnly) return [{
          courseKey: flexOnly, status: "active", startsAt: new Date(0), accessEndsAt: purchase(flexOnly).accessExpiresAt,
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

describe("New York grade practice access", () => {
  it("allows authenticated admin review before release and fails closed without a signing secret", async () => {
    const admin = caller(null, { id: 7, role: "admin", email });
    const learner = caller();
    for (const flag of [undefined, "true", "ny-0000000000000000"]) {
      vi.stubEnv("NY_GRADE_PRACTICE_RELEASE", flag);
      expect(await learner.rpc.status()).toEqual({ enabled: false });
      await expect(learner.rpc.open({ path: distribution })).rejects.toMatchObject(denied);
    }
    expect(await admin.rpc.status()).toEqual({ enabled: true });
    const unverified = caller(null, { role: "admin", email });
    await expect(unverified.rpc.open({ path: distribution })).rejects.toMatchObject(denied);
    const review = await session(admin.rpc);
    await expect(admin.rpc.tutor(review.tutor)).resolves.toEqual({ reply: "Worked example." });
    expect(enforceAiTutorDailyQuota).toHaveBeenCalledWith(
      { userId: "7", email, anonymousId: null },
      expect.objectContaining({ ledger: "signed-suite-free", scopeExamType: distribution }),
    );
    expect(getDb).not.toHaveBeenCalled();
    vi.stubEnv("NY_GRADE_PRACTICE_RELEASE", nyRevision);
    expect(await learner.rpc.status()).toEqual({ enabled: true });
    expect((await learner.rpc.open({ path: distribution })).owner).not.toBe(review.scope.owner);
    await expect(learner.rpc.answer(review.answer)).rejects.toMatchObject(denied);
    vi.stubEnv("JWT_SECRET", "  ");
    for (const { rpc } of [admin, learner]) {
      await expect(rpc.open({ path: distribution })).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    }
  });

  it("resolves all 19 complete indexes from exactly the verified OTP learner's purchased stream", async () => {
    const { rpc, setHeader } = caller(" Student@Example.test ");
    const grades = {
      "wastewater-treatment": ["1", "2", "3", "4", "1a", "2a", "3a", "4a"],
      "wastewater-collection": ["1", "2", "3", "4"],
      "water-treatment": ["c", "iib", "ib", "iia", "ia"],
      "water-distribution": ["c", "d"],
    };
    const expected = Object.entries(grades).flatMap(([stream, values]) => values.map(g => `ny-${stream}-${g}`));
    expect(nyGradePaths.map(p => p.id).sort()).toEqual(expected.sort());
    for (const path of nyGradePaths) {
      const input = { path: path.id };
      for (const key of Object.values(products)) {
        orders = [purchase(key)];
        if (key !== products[path.stream]) {
          await expect(rpc.open(input)).rejects.toMatchObject(denied);
          continue;
        }
        const book = await rpc.open(input);
        expect(Object.keys(book).sort()).toEqual(["index", "notes", "owner", "path", "version"]);
        expect(book).toMatchObject({ path: path.id, version: nyRevision });
        expect(book.owner).toMatch(/^[a-f0-9]{64}$/);
        expect(JSON.stringify(book)).not.toContain(email);
        expect(book.index).toHaveLength(1000);
        expect(book.index.every((row, i) => row.id === i + 1 && row.module.trim() &&
          Object.keys(row).sort().join() === "difficulty,id,isCalc,module")).toBe(true);
        expect(book.index.some(row => row.isCalc)).toBe(true);
        if (path.stream.startsWith("water-")) {
          const rules = JSON.stringify(book.notes["New York water operator certification rules"]);
          expect(rules).toContain("Grade D applies to qualifying");
          expect(rules).toContain("1,000 people or fewer");
          expect(rules).not.toContain("Grade family C applies to distribution and purchased-water systems");
        }
      }
    }
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  }, 30000);

  it("rejects unsupported paths, unverified users, conflicting sessions and wastewater Flex alone", async () => {
    const { rpc } = caller();
    for (const path of ["ny-water-treatment-d", "ny-wastewater-collection-4a", "../inventory", "ny-water-distribution", ""]) {
      await expect(rpc.open({ path })).rejects.toMatchObject(invalid);
    }
    const spoof = { path: distribution, reviewer: true, email, studentEmail: email, paid: true };
    for (const account of [
      caller(null),
      caller(email, { id: 9, role: "user", email: "unpaid@example.test" }),
      caller(email, null, { candidateEmail: email, learner: false }),
      caller(email, null, { candidateEmail: other, learner: true }),
    ]) {
      await expect(account.rpc.open(spoof)).rejects.toMatchObject(denied);
      expect(account.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
    }
    orders = [];
    await expect(rpc.open(spoof)).rejects.toMatchObject(denied);
    flexOnly = "us-ww-treatment";
    await expect(rpc.open({ path: treatment })).rejects.toMatchObject(denied);
  });

  it.each([distribution, treatment])("rechecks release and entitlement on every operation for %s", async path => {
    const { rpc } = caller();
    const { scope, answer, tutor } = await session(rpc, path);
    const initial = orders;
    for (const revoked of ["refunded", "disputed", "cancelled", "expired", "unreleased"]) {
      if (revoked === "unreleased") {
        vi.stubEnv("NY_GRADE_PRACTICE_RELEASE", undefined);
        orders = initial;
      } else {
        orders = initial.map(p => revoked === "expired" ? { ...p, accessExpiresAt: new Date() } : { ...p, status: revoked });
      }
      await expect(rpc.open({ path })).rejects.toMatchObject(denied);
      await expect(rpc.page({ ...scope, ids: [1] })).rejects.toMatchObject(denied);
      await expect(rpc.answer(answer)).rejects.toMatchObject(denied);
      await expect(rpc.tutor(tutor)).rejects.toMatchObject(denied);
    }
    expect(enforceAiTutorDailyQuota).not.toHaveBeenCalled();
    expect(invokeCourseTutorLLM).not.toHaveBeenCalled();
  });
});

describe("New York question delivery and grading", () => {
  it("reveals only the requested page and withholds explanations and working until grading", async () => {
    const { rpc } = caller();
    const { owner, version, index } = await rpc.open({ path: treatment });
    const scope = { owner, version, path: treatment };
    const id = index.find(row => row.isCalc)!.id;
    const ids = [id, ...index.filter(row => !row.isCalc).slice(0, 19).map(row => row.id)];
    const page = await rpc.page({ ...scope, ids });
    expect(Object.keys(page).sort()).toEqual(["items", "token"]);
    expect(page.items.map(row => row.id)).toEqual(ids);
    for (const row of page.items) {
      expect(Object.keys(row).sort()).toEqual(["difficulty", "id", "isCalc", "module", "options", "question"]);
      expect(row.options).toHaveLength(4);
      expect(row.question.trim()).not.toBe("");
    }
    const claims = decodeJwt(page.token);
    expect(claims).toMatchObject({ bankKey: treatment + ":" + version, ids, owner, preview: false });
    expect(Object.keys(claims).sort()).toEqual(["aud", "bankKey", "exp", "iat", "ids", "owner", "preview"]);
    const result = await rpc.answer({ ...scope, token: page.token, id, choice: 3 });
    expect(Object.keys(result).sort()).toEqual(["correctIndex", "explanation", "feedback", "id", "steps"]);
    expect(result.id).toBe(id);
    expect(page.items[0].options[result.correctIndex]).toBeTruthy();
    expect(result.explanation.trim()).not.toBe("");
    expect(result.steps.length).toBeGreaterThan(0);
    const graded = await rpc.answer({ ...scope, token: page.token, id, choice: 3, includeReview: true });
    const mark = { id, choice: 3, review: graded.review! };
    expect(await rpc.review({ ...scope, marks: [mark] })).toMatchObject([{ id, correctIndex: result.correctIndex }]);
    await expect(rpc.review({ ...scope, marks: [{ ...mark, choice: 2 }] })).rejects.toMatchObject(invalid);
    await expect(rpc.review({ ...scope, marks: [{ ...mark, id: ids[1] }] })).rejects.toMatchObject(invalid);
    await expect(caller(other).rpc.review({ ...scope, marks: [mark] })).rejects.toMatchObject(denied);
    const timeout = await rpc.answer({ ...scope, token: page.token, id, choice: null });
    expect(timeout).toEqual({ ...result, feedback: null });
    await expect(rpc.answer({ ...scope, token: "missing", id, choice: null })).rejects.toMatchObject(invalid);
    for (const ids of [[], [1, 1], [0], [1001], [1.5], Array.from({ length: 21 }, (_, i) => i + 1)]) {
      await expect(rpc.page({ ...scope, ids })).rejects.toMatchObject(invalid);
    }
  });

  it("returns the corrected distribution grade and explanation for each system type", async () => {
    const { rpc } = caller();
    for (const path of [distribution, "ny-water-distribution-d"]) {
      const { owner, version, index } = await rpc.open({ path });
      const scope = { path, owner, version };
      const ids = index.filter(row => row.module === "New York operator roles").map(row => row.id);
      const page = await rpc.page({ ...scope, ids });
      for (const [match, expected] of [
        [/town qualifies as a purchasing water system/i, "Grade D"],
        [/nonpurchasing.*exactly 1,000 people/i, "Grade C"],
      ] as const) {
        const item = page.items.find(row => match.test(row.question))!;
        expect(item).toBeDefined();
        const answer = await rpc.answer({ ...scope, token: page.token, id: item.id, choice: 0 });
        expect(item.options[answer.correctIndex]).toBe(expected);
        expect(answer.explanation).toContain("5-4.2(a)(5)");
      }
    }
  });

  it("binds every receipt and tutor proof to the learner, revision, grade and item", async () => {
    const { rpc } = caller();
    const { scope, answer, reference, tutor } = await session(rpc);
    const second = caller(other).rpc;
    const { owner } = await second.open({ path: distribution });
    expect(owner).not.toBe(scope.owner);
    await expect(second.page({ ...scope, ids: [1] })).rejects.toMatchObject(denied);
    await expect(second.answer(answer)).rejects.toMatchObject(denied);
    await expect(second.tutor(tutor)).rejects.toMatchObject(denied);
    await expect(second.answer({ ...answer, owner })).rejects.toMatchObject(invalid);
    await expect(second.tutor({ ...tutor, owner })).rejects.toMatchObject(invalid);
    for (const path of ["ny-water-distribution-d", "ny-water-treatment-c", treatment]) {
      await expect(rpc.answer({ ...answer, path })).rejects.toMatchObject(invalid);
      await expect(rpc.tutor({ ...tutor, path })).rejects.toMatchObject(invalid);
    }
    for (const patch of [
      { id: 2 }, { id: 0 }, { id: 1001 }, { choice: -1 }, { choice: 4 },
      { token: "" }, { token: "invalid" }, { token: reference.feedback }, { version: "stale" },
    ]) {
      await expect(rpc.answer({ ...answer, ...patch })).rejects.toMatchObject(invalid);
    }
    await expect(rpc.page({ ...scope, ids: [1], version: "stale" })).rejects.toMatchObject(invalid);
    await expect(rpc.tutor({ ...tutor, version: "stale" })).rejects.toMatchObject(invalid);
    for (const forged of [
      { ...reference, id: "2" }, { ...reference, feedback: "invalid" },
      { ...reference, feedback: answer.token }, { ...reference, selectedIndex: 0 },
      { kind: "review" as const, id: "1", receipt: reference.feedback },
    ]) {
      await expect(rpc.tutor({ ...tutor, reference: forged })).rejects.toMatchObject(invalid);
    }
    await expect(rpc.tutor({ ...tutor, messages: [{ role: "user", content: answer.token }] })).rejects.toMatchObject(invalid);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await expect(rpc.tutor(tutor)).rejects.toMatchObject(invalid);
    vi.setSystemTime(Date.now() + 2 * 60 * 60_000);
    await expect(rpc.answer(answer)).rejects.toMatchObject(invalid);
    expect(enforceAiTutorDailyQuota).not.toHaveBeenCalled();
    expect(invokeCourseTutorLLM).not.toHaveBeenCalled();
  });

  it.each([
    [distribution, "ny-water-distribution"],
    [treatment, "us-ww-treatment"],
  ])("charges the signed %s tutor turn to the purchased stream and withholds private data", async (path, productKey) => {
    const { rpc } = caller();
    const { scope, tutor, answer, reference } = await session(rpc, path);
    const { items } = await rpc.page({ ...scope, ids: [1, 2] });
    await expect(rpc.tutor(tutor)).resolves.toEqual({ reply: "Worked example." });
    const usage = { examType: productKey, productKey, extra: { edition: path } };
    expect(enforceAiTutorDailyQuota).toHaveBeenCalledWith({ email, userId: null, anonymousId: null }, { usage });
    expect(recordAiTutorUsage).toHaveBeenCalledWith({ eventId: 91 }, usage);
    expect(invokeCourseTutorLLM).toHaveBeenCalledTimes(1);
    const request = vi.mocked(invokeCourseTutorLLM).mock.calls[0][0];
    expect(request.systemPrompt).toContain(path === distribution
      ? "New York Water distribution · Grade C"
      : "New York Wastewater treatment · Grade 1A");
    expect(request.systemPrompt).toContain("US customary units");
    expect(request.systemPrompt).toContain('"courseKey":"' + path + '"');
    expect(request.systemPrompt).not.toContain("Course stream and level are unverified");
    expect(request.systemPrompt).toContain(JSON.stringify(items[0].question));
    expect(request.systemPrompt).toContain('"selectedOptionText":' + JSON.stringify(items[0].options[answer.choice]));
    expect(request.systemPrompt).not.toContain(JSON.stringify(items[1].question));
    for (const privateValue of [scope.owner, email, answer.token, reference.feedback]) {
      expect(JSON.stringify(request)).not.toContain(privateValue);
    }
  });
});

describe("New York grade tutor scope", () => {
  const context: Parameters<typeof buildTutorSystemPrompt>[0] = {
    courseName: "Untrusted display label", courseKey: distribution,
    subject: "water_operator", examFamily: "us-state",
    usContext: { stateName: "New York", unitConvention: "us-customary" },
    question: null, selectedIndex: null, recentPerformance: [], patternMode: false,
  };

  it("uses the exact approved stream and local grade without assigning a registry class", () => {
    for (const path of nyGradePaths) {
      const prompt = buildTutorSystemPrompt({ ...context, courseKey: path.id });
      const scope = JSON.parse(prompt.split("CANONICAL COURSE SCOPE:\n")[1].split("\n\n")[0]);
      expect(scope).toMatchObject({
        courseKey: path.id, stream: path.stream, grade: path.grade,
        examFamily: "us-state", studyJurisdiction: "united-states",
      });
      expect(scope).not.toHaveProperty("classLevel");
      expect(prompt).not.toContain(context.courseName);
      expect(prompt).toContain("Never state a specific state's requirement as fact from memory");
    }
  });

  it("keeps a missing, mismatched or invented grade context unverified", () => {
    const mismatches: Partial<typeof context>[] = [
      { courseKey: undefined }, { courseKey: "ny-water-treatment-d" },
      { courseKey: distribution + "-copy" }, { examFamily: "us-wpi" },
      { subject: "construction_electrician" }, { subject: undefined },
      { usContext: null }, { usContext: { stateName: "Texas", unitConvention: "us-customary" } },
    ];
    for (const mismatch of mismatches) {
      expect(buildTutorSystemPrompt({ ...context, ...mismatch })).toContain("Course stream and level are unverified");
    }
  });
});
