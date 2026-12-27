import { afterEach, describe, expect, it, vi } from "vitest";
import { createTRPCUntypedClient, httpBatchLink } from "@trpc/client";
import { initTRPC } from "@trpc/server";
import express from "express";
import type { Server } from "node:http";
import superjson from "superjson";
import { createAppTrpcLinks } from "./trpcLinks";
import { createAppTrpcMiddleware } from "../../../server/_core/trpcMiddleware";

let server: Server | undefined;
afterEach(async () => {
  vi.unstubAllGlobals();
  if (server) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  server = undefined;
});

async function fixture() {
  const t = initTRPC.create({ transformer: superjson });
  const router = t.router({
    exam: t.router({ recoverMock: t.procedure.input((input: unknown) => input).query(({ input }) => input) }),
    teamFlex: t.router({
      checkoutOrganizations: t.procedure.input((input: unknown) => input).query(({ input }) => ({ input, rows: [] })),
      checkoutStatus: t.procedure.input((input: unknown) => input).query(({ input }) => ({ input, state: "processing" })),
    }),
    usTeam: t.router({
      offer: t.procedure.query(() => ({ tiers: [] })),
      checkoutStatus: t.procedure.input((input: unknown) => input).query(() => ({ state: "pending" })),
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
