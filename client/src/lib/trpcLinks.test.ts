import { afterEach, describe, expect, it, vi } from "vitest";
import { createTRPCUntypedClient, httpBatchLink } from "@trpc/client";
import { initTRPC } from "@trpc/server";
import express from "express";
import type { Server } from "node:http";
import superjson from "superjson";
import { createAppTrpcLinks } from "./trpcLinks";
import { createAppTrpcMiddleware } from "../../../server/_core/trpcMiddleware";
import { issueMockSession, mockSpecification, verifyMockSession } from "../../../server/mockExamSession";

vi.mock("../../../server/_core/env", () => ({ ENV: { cookieSecret: "offline-mock-transport-test" } }));

let server: Server | undefined;
afterEach(async () => {
  vi.unstubAllGlobals();
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  server = undefined;
});

async function fixture(verifyReceipt = false) {
  const t = initTRPC.create({ transformer: superjson });
  const router = t.router({
    stripe: t.router({
      checkAccess: t.procedure.input((input: unknown) => input).query(({ input }) => ({ input, hasAccess: false })),
      checkAccessExtra: t.procedure.query(() => "other"),
    }),
    teamFlex: t.router({
      checkoutOrganizations: t.procedure.input((input: unknown) => input).query(({ input }) => ({ input, rows: [] })),
      checkoutStatus: t.procedure.input((input: unknown) => input).query(({ input }) => ({ input, state: "processing" })),
    }),
    usTeam: t.router({
      offer: t.procedure.query(() => ({ tiers: [] })),
      checkoutStatus: t.procedure.input((input: unknown) => input).query(() => ({ state: "pending" })),
    }),
    exam: t.router({
      recoverMock: t.procedure.input((input: unknown) => input as { sessionToken: string }).query(({ input }) => {
        if (!verifyReceipt) return input;
        const manifest = verifyMockSession(input.sessionToken, "fixture-owner");
        return { sessionId: manifest.sessionId, questions: manifest.questionNums.length };
      }),
      recoverMockExtra: t.procedure.query(() => "other"),
    }),
    ordinary: t.procedure.query(() => "ordinary result"),
    save: t.procedure.mutation(() => "saved result"),
  });
  const app = express();
  app.use(express.json());
  app.use("/api/trpc", createAppTrpcMiddleware({ router, createContext: () => ({}) }));
  server = await new Promise<Server>(resolve => { const listening = app.listen(0, "127.0.0.1", () => resolve(listening)); });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing isolated HTTP address");
  const origin = `http://127.0.0.1:${address.port}`;
  const originalFetch = globalThis.fetch;
  const requests: { url: string; method: string; body: string | null; credentials?: RequestCredentials; activity: string | null }[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), origin).href;
    requests.push({ url, method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : null, credentials: init?.credentials, activity: new Headers(init?.headers).get("x-echelon-activity") });
    return originalFetch(url, init);
  });
  const client = createTRPCUntypedClient({ links: createAppTrpcLinks() });
  return { client, requests, origin };
}

describe("application tRPC owner-read transport privacy", () => {
  it("sends expected manager identity only in the body through the real HTTP link and Express adapter", async () => {
    const { client, requests } = await fixture();
    const input = { expectedManagerEmail: "manager@echelon.test" };
    await expect(client.query("teamFlex.checkoutOrganizations", input)).resolves.toEqual({ input, rows: [] });
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe("POST");
    expect(decodeURIComponent(requests[0].url)).not.toContain(input.expectedManagerEmail);
    expect(requests[0].url).not.toContain("input=");
    expect(requests[0].body).toContain(input.expectedManagerEmail);
    expect(requests[0].credentials).toBe("include");
    expect(requests[0].activity).toBeTruthy();
  });

  it("keeps Canadian and US pass checks, email and signed credentials in isolated POST bodies", async () => {
    const { client, requests } = await fixture();
    const inputs = [
      { examType: "ny-water-treatment", email: "learner@echelon.test", accessToken: "fixture-signed-us" },
      { examType: "qc-opa", accessToken: "fixture-signed-ca" },
      { examType: "us-class1-water-dist", email: "learner-us@echelon.test" },
      { examType: "vt-wastewater-treatment", extra: "unexpected-credential" },
    ];
    const [results, other] = await Promise.all([
      Promise.all(inputs.map(input => client.query("stripe.checkAccess", input))),
      client.query("ordinary"),
    ]);
    expect(results).toEqual(inputs.map(input => ({ input, hasAccess: false })));
    expect(other).toBe("ordinary result");
    expect(requests).toHaveLength(inputs.length + 1);
    for (const input of inputs) {
      const request = requests.find(item => item.body?.includes(input.examType))!;
      expect(request).toMatchObject({ method: "POST", credentials: "include" });
      expect(new URL(request.url).pathname).toBe("/api/trpc/stripe.checkAccess");
      expect(request.activity).toBeTruthy();
      for (const value of Object.values(input)) expect(request.body).toContain(value);
    }
    expect(requests.every(r => !/examType|accessToken|email|fixture-signed|learner|unexpected-credential/.test(decodeURIComponent(r.url)))).toBe(true);
    expect(requests.find(r => r.url.includes("ordinary"))?.method).toBe("GET");
  });

  it("keeps anonymous course checks batched with ordinary reads, apart from a signed check", async () => {
    const { client, requests } = await fixture();
    const first = { examType: "us-class1-water-dist" };
    const second = { examType: "qc-opa", email: undefined, accessToken: undefined };
    const signed = { examType: "tx-wastewater-d", accessToken: "fixture-private" };
    const results = await Promise.all([
      client.query("stripe.checkAccess", first), client.query("ordinary"),
      client.query("stripe.checkAccess", second), client.query("stripe.checkAccess", signed),
    ]);
    expect(results).toEqual([
      { input: first, hasAccess: false }, "ordinary result",
      { input: second, hasAccess: false }, { input: signed, hasAccess: false },
    ]);
    expect(requests).toHaveLength(2);
    const get = requests.find(r => r.method === "GET")!;
    expect(new URL(get.url).pathname).toBe("/api/trpc/stripe.checkAccess,ordinary,stripe.checkAccess");
    expect(get.url).toContain(first.examType);
    expect(get.url).toContain(second.examType);
    expect(requests.every(r => !/fixture-private|tx-wastewater-d/.test(decodeURIComponent(r.url)))).toBe(true);
    expect(requests.find(r => r.method === "POST")?.body).toContain(signed.accessToken);
  });

  it("does not extend the pass check POST override to similar paths or mixed batches", async () => {
    const { origin } = await fixture();
    const forced = createTRPCUntypedClient({ links: [httpBatchLink({
      url: `${origin}/api/trpc`, transformer: superjson, methodOverride: "POST",
    })] });
    const refused = { data: { code: "METHOD_NOT_SUPPORTED" } };
    await expect(forced.query("stripe.checkAccessExtra")).rejects.toMatchObject(refused);
    await Promise.all([
      expect(forced.query("stripe.checkAccess", { examType: "qc-opa" })).rejects.toMatchObject(refused),
      expect(forced.query("ordinary")).rejects.toMatchObject(refused),
    ]);
  });

  it("keeps the US checkout reference out of API URLs and uses individual POST reads", async () => {
    const { client, requests } = await fixture();
    const sessionId = "cs_test_123";
    const [offer, result] = await Promise.all([
      client.query("usTeam.offer"),
      client.query("usTeam.checkoutStatus", { sessionId }),
    ]);
    expect(offer).toEqual({ tiers: [] });
    expect(result).toEqual({ state: "pending" });
    expect(requests.map(r => r.method)).toEqual(["POST", "POST"]);
    expect(requests.every(r => !r.url.includes(sessionId))).toBe(true);
    expect(requests.find(r => r.url.includes("checkoutStatus"))?.body).toContain(sessionId);
  });

  it("isolates each Course Pass checkout reference in an authenticated POST body for both sites", async () => {
    const { client, requests } = await fixture();
    const orders = [{ orderId: 8517, sessionId: "cs_test_FlexUS" }, { orderId: 7941, sessionId: "cs_test_FlexCA" }];
    const results = await Promise.all(orders.map(order => client.query("teamFlex.checkoutStatus", order)));
    expect(results).toEqual(orders.map(input => ({ input, state: "processing" })));
    expect(requests).toHaveLength(2);
    for (const order of orders) {
      const request = requests.find(r => r.body?.includes(order.sessionId))!;
      expect(request).toMatchObject({ method: "POST", credentials: "include" });
      expect(request.body).toContain(String(order.orderId));
      expect(request.url).not.toMatch(/input=|cs_test|orderId|sessionId/);
    }
  });

  it("recovers a signed full exam larger than the HTTP header limit in one isolated POST", async () => {
    const { client, requests } = await fixture(true);
    const spec = mockSpecification("mn-water-supply");
    // Use a real receipt with varied synthetic text so compression cannot shrink
    // the fixture below the size of an ordinary full exam.
    let seed = 37;
    const text = () => Buffer.from(Array.from({ length: 128 }, () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed >>> 24;
    })).toString("base64");
    const issuedQuestions = Array.from({ length: spec.count }, (_, i) => ({
      questionNum: i + 1, question: text(), module: "Practice", topic: null, difficulty: null,
      options: ["A", "B", "C", "D"], correctIndex: 0, isCalc: false, explanation: null, steps: null, tip: null,
    }));
    const issued = issueMockSession({
      ...spec, preview: false, owner: "fixture-owner", issuedQuestions,
      questionNums: issuedQuestions.map(q => q.questionNum),
    });
    expect(issued.token.length).toBeGreaterThan(16_384);
    const input = { courseKey: spec.courseKey, sessionToken: issued.token, accessToken: "fixture-access-token" };
    const [result, other] = await Promise.all([client.query("exam.recoverMock", input), client.query("ordinary")]);
    expect(result).toEqual({ sessionId: issued.manifest.sessionId, questions: spec.count });
    expect(other).toBe("ordinary result");
    expect(requests).toHaveLength(2);
    const request = requests.find(r => new URL(r.url).pathname === "/api/trpc/exam.recoverMock")!;
    expect(request.method).toBe("POST");
    expect(request.credentials).toBe("include");
    expect(request.body).toContain(input.sessionToken);
    expect(request.body).toContain(input.accessToken);
    expect(request.url).not.toContain("input=");
    expect(requests.every(r => !/sessionToken|accessToken|fixture-access-token/.test(r.url))).toBe(true);
    expect(requests.find(r => r.url.includes("ordinary"))?.method).toBe("GET");
  });

  it("does not allow POST on a similar exam procedure or a mixed batch", async () => {
    const { origin } = await fixture();
    const forced = createTRPCUntypedClient({ links: [httpBatchLink({
      url: `${origin}/api/trpc`, transformer: superjson, methodOverride: "POST",
    })] });
    const refused = { data: { code: "METHOD_NOT_SUPPORTED" } };
    await expect(forced.query("exam.recoverMockExtra")).rejects.toMatchObject(refused);
    await Promise.all([
      expect(forced.query("exam.recoverMock", { sessionToken: "unused" })).rejects.toMatchObject(refused),
      expect(forced.query("ordinary")).rejects.toMatchObject(refused),
    ]);
  });

  it("recovers full exam receipts without putting the signed form or pass in a URL", async () => {
    const { client, requests } = await fixture();
    const inputs = ["abc-water-treatment", "us-class1-water"].map(courseKey => ({
      courseKey, sessionToken: "fixture-signed-form-".padEnd(64_000, "x"), accessToken: "fixture-pass",
    }));
    const recovered = await Promise.all(inputs.map(input => client.query("exam.recoverMock", input)));
    expect(recovered).toEqual(inputs);
    expect(requests).toHaveLength(2);
    for (const input of inputs) {
      const request = requests.find(item => item.body?.includes(input.courseKey))!;
      expect(request).toMatchObject({ method: "POST", credentials: "include" });
      expect(new URL(request.url).pathname).toBe("/api/trpc/exam.recoverMock");
      expect(request.url).not.toMatch(/input=|fixture-|sessionToken|accessToken/);
      expect(request.body).toContain(input.sessionToken);
      expect(request.body).toContain(input.accessToken);
      expect(request.activity).toBeTruthy();
    }
  });

  it("preserves ordinary query and mutation methods and does not enable POST for unrelated reads", async () => {
    const { client, requests, origin } = await fixture();
    await expect(client.query("ordinary")).resolves.toBe("ordinary result");
    await expect(client.mutation("save")).resolves.toBe("saved result");
    expect(requests.map(request => request.method)).toEqual(["GET", "POST"]);
    const forced = createTRPCUntypedClient({ links: [httpBatchLink({ url: `${origin}/api/trpc`, transformer: superjson, methodOverride: "POST" })] });
    await expect(forced.query("ordinary")).rejects.toMatchObject({ data: { code: "METHOD_NOT_SUPPORTED" } });
    const legacy = createTRPCUntypedClient({ links: [httpBatchLink({ url: `${origin}/api/trpc`, transformer: superjson })] });
    await expect(legacy.query("teamFlex.checkoutOrganizations")).resolves.toMatchObject({ rows: [] });
    expect(requests.at(-1)?.method).toBe("GET");
  });
});
