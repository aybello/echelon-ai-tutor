import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { resolveAccessForRequest } from "./_core/accessService";
import { ENV } from "./_core/env";
import { michiganWrittenRouter } from "./routers/michiganWrittenRouter";

vi.mock("./_core/accessService", () => ({ resolveAccessForRequest: vi.fn() }));
const original = ENV.cookieSecret;
const caller = (studentEmail: string | null = "operator@example.test") =>
  michiganWrittenRouter.createCaller({ studentEmail, user: null, req: { cookies: {}, headers: {} }, res: {} } as unknown as TrpcContext);

describe("Michigan written practice", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    ENV.cookieSecret = "synthetic-written-exam-secret";
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
  });
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    ENV.cookieSecret = original;
  });

  it.each([["A", 1, 150, 40], ["A", 2, 300, 60], ["B", 1, 150, 40], ["B", 2, 300, 60]] as const)(
    "issues class %s part %d for %d minutes and withholds the marking guide until completion",
    async (grade, part, minutes, points) => {
      const client = caller();
      const { token, startedAt, deadline, questions } = await client.start({ grade, part });
      expect(deadline - startedAt).toBe(minutes * 60000);
      expect(questions.reduce((total, q) => total + q.points, 0)).toBe(points);
      expect(questions.some(q => q.kind === "math")).toBe(true);
      expect(questions.some(q => q.kind === "essay")).toBe(grade === "A" || part === 2);
      expect(questions.some(q => q.kind === "fill")).toBe(grade === "B" && part === 1);
      expect(JSON.stringify([decodeJwt(token), questions])).not.toMatch(/"model"|"rubric"|operator@example/);
      const answers = questions.map(() => "My written response");
      await expect(client.submit({ token, answers: answers.slice(1) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(client.submit({ token, answers: ["x".repeat(6001), ...answers.slice(1)] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      const review = await client.submit({ token, answers });
      expect(review).toMatchObject({ grade, part, expired: false });
      expect(review.review.map(q => [q.id, q.rubric.length])).toEqual(questions.map(q => [q.id, q.points]));
      expect(review.review.every(q => q.model && q.rubric.every(Boolean))).toBe(true);
      expect(review).not.toHaveProperty("passed");
      vi.setSystemTime(deadline + 1000);
      await expect(client.submit({ token, answers })).resolves.toMatchObject({ expired: true });
      vi.setSystemTime(deadline + 86401_000);
      await expect(client.submit({ token, answers })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

  it("rechecks entitlement and ownership and never issues written answers on an unrelated form", async () => {
    const client = caller();
    const { token, questions } = await client.start({ grade: "B", part: 1 });
    const answers = questions.map(() => "");
    await expect(caller("other@example.test").submit({ token, answers })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(client.submit({ token: token + "bad", answers })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(client.start({ grade: "C" as "B", part: 2 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(null).access({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    await expect(client.submit({ token, answers })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(client.start({ grade: "A", part: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(vi.mocked(resolveAccessForRequest).mock.calls.every(call => call[1] === "mi-wastewater-treatment")).toBe(true);
  });

  it("isolates verified pass holders without storing their raw tokens in the draft identity", async () => {
    const first = "mock-access-key-one", second = "mock-access-key-two";
    const client = caller(null);
    const { owner } = await client.access({ accessToken: first });
    expect(owner).not.toContain(first);
    expect((await client.access({ accessToken: second })).owner).not.toBe(owner);
    const { token, questions } = await client.start({ grade: "A", part: 1, accessToken: first });
    expect(JSON.stringify(decodeJwt(token))).not.toContain(first);
    const answers = questions.map(() => "");
    await expect(client.submit({ token, answers, accessToken: second })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(client.submit({ token, answers, accessToken: first })).resolves.toMatchObject({ grade: "A", part: 1 });
  });
});
