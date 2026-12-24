import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { decodeJwt } from "jose";
import { municipalMock, municipalSelection } from "../shared/municipalMock";
import type { TrpcContext } from "./_core/context";
import { resolveAccessForRequest } from "./_core/accessService";
import { ENV } from "./_core/env";
import { dedicatedWaterOralRouter } from "./dedicatedWaterOralRouter";

vi.mock("./_core/accessService", () => ({ resolveAccessForRequest: vi.fn() }));
const original = ENV.cookieSecret;
const caller = (studentEmail: string | null = "operator@example.test") =>
  dedicatedWaterOralRouter.createCaller({ studentEmail, user: null, req: { cookies: {}, headers: {} }, res: {} } as unknown as TrpcContext);
const key = "ca-water-treatment-t5";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  ENV.cookieSecret = "synthetic-water-oral-test";
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  ENV.cookieSecret = original;
});

it("keeps the California selection separate from all scored grades", () => {
  expect(municipalMock(key)?.choices).toMatchObject([{ grade: "T5", oral: true, count: 6, hours: 0.5 }]);
  expect(municipalSelection(key, new URLSearchParams("state=CA&grade=T5"))).toBe("T5");
  expect(municipalSelection(key, new URLSearchParams("state=UT&grade=T5"))).toBe("invalid");
  expect(municipalSelection(key, new URLSearchParams("grade=T5&grade=T5"))).toBe("invalid");
  expect(municipalSelection(key, new URLSearchParams())).toBeUndefined();
});

it("issues 2 + 2 + 2 original T5 prompts under a single clock and withholds review until completion", async () => {
  const client = caller();
  const form = await client.start({});
  expect(form.deadline - Date.now()).toBe(30 * 60_000);
  expect(form.questions.map(q => q.area)).toEqual([
    "Regulations", "Regulations", "Utility management", "Emergencies", "Operations", "Operations",
  ]);
  expect(new Set(form.questions.map(q => q.prompt)).size).toBe(6);
  expect(JSON.stringify([form, decodeJwt(form.token)])).not.toMatch(/operator@example|"review"|checklist|correctIndex|rubric/i);
  const { token } = form;
  vi.setSystemTime(form.deadline - 1000);
  expect(await client.resume({ token })).toEqual(form);
  const result = await client.finish({ token });
  expect(result.expired).toBe(false);
  expect(result.review.every(list => list.length === 3 && list.every(Boolean))).toBe(true);
  expect(result).not.toHaveProperty("passed");
  vi.setSystemTime(form.deadline + 1);
  expect((await client.finish({ token })).expired).toBe(true);
  vi.setSystemTime(form.deadline + 86401_000);
  await expect(client.resume({ token })).rejects.toMatchObject({ code: "BAD_REQUEST" });
});

it("requires the original owner and a current T5 pass for start, resume and review", async () => {
  const client = caller();
  const { token } = await client.start({});
  await expect(caller(null).access({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller("other@example.test").resume({ token })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(client.finish({ token: token + "bad" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  const pass = await caller(null).start({ accessToken: "test-first" });
  await expect(caller(null).finish({ token: pass.token, accessToken: "test-second" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
  await expect(client.start({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(client.resume({ token })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(client.finish({ token })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(vi.mocked(resolveAccessForRequest).mock.calls.every(call => call[1] === key)).toBe(true);
});
