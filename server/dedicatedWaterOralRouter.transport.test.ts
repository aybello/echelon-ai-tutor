import { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { Duplex } from "node:stream";
import express from "express";
import { createTRPCUntypedClient } from "@trpc/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppTrpcLinks } from "../client/src/lib/trpcLinks";
import { resolveAccessForRequest } from "./_core/accessService";
import type { TrpcContext } from "./_core/context";
import { databaseCutoverWriteFreeze } from "./_core/databaseCutover";
import { ENV } from "./_core/env";
import { interactiveContentNoStore } from "./_core/interactiveContentCache";
import { publicProcedure, router } from "./_core/trpc";
import { createAppTrpcMiddleware } from "./_core/trpcMiddleware";
import { dedicatedWaterOralRouter } from "./dedicatedWaterOralRouter";
import { trpcRateLimitDispatcher } from "./trpcRateLimit";

vi.mock("./_core/accessService", () => ({ resolveAccessForRequest: vi.fn() }));
const originalSecret = ENV.cookieSecret;
beforeEach(() => {
  ENV.cookieSecret = "synthetic-oral-transport-secret";
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
});
afterEach(() => {
  ENV.cookieSecret = originalSecret;
  delete process.env.DATABASE_CUTOVER_MODE;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

// Exercise real Express/HTTP objects without listen(), sockets, or network.
async function request(app: express.Express, url: string, options: {
  method?: string; body?: string; contentType?: string;
} = {}) {
  const body = options.body ?? "";
  const stream = new Duplex({ read() {}, write(_chunk, _encoding, callback) { callback(); } });
  const socket = stream as unknown as Socket;
  const req = new IncomingMessage(socket);
  req.method = options.method ?? "GET";
  req.url = url;
  req.headers = { host: "oral.example.test", ...(options.contentType ? {
    "content-type": options.contentType, "content-length": String(Buffer.byteLength(body)),
  } : {}) };
  const res = new ServerResponse(req);
  res.assignSocket(socket);
  const chunks: Buffer[] = [];
  const write = res.write.bind(res);
  const end = res.end.bind(res);
  res.write = ((chunk: any, ...args: any[]) => {
    chunks.push(Buffer.from(chunk));
    return (write as any)(chunk, ...args);
  }) as typeof res.write;
  res.end = ((chunk?: any, ...args: any[]) => {
    if (chunk !== undefined && chunk !== null && typeof chunk !== "function") chunks.push(Buffer.from(chunk));
    return (end as any)(chunk, ...args);
  }) as typeof res.end;
  const done = new Promise<void>(resolve => res.on("finish", resolve));
  (app as unknown as { handle(req: IncomingMessage, res: ServerResponse): void }).handle(req, res);
  req.complete = true;
  req.push(body || null);
  if (body) req.push(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([done, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("In-memory response timeout")), 1500);
    })]);
  } finally { clearTimeout(timer); }
  return { status: res.statusCode, cache: res.getHeader("cache-control"), body: Buffer.concat(chunks).toString() };
}

function fixture() {
  const app = express();
  app.use("/api/trpc", interactiveContentNoStore);
  app.use(databaseCutoverWriteFreeze());
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/trpc", trpcRateLimitDispatcher);
  app.use("/api/trpc", createAppTrpcMiddleware({
    router: router({ dedicatedWaterOral: dedicatedWaterOralRouter, other: publicProcedure.mutation(() => "ok"),
      tutor: router({ chat: publicProcedure.mutation(() => "ok") }) }),
    createContext: ({ req, res }) => ({ user: null, studentEmail: null, req, res } as TrpcContext),
  }));
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.status ?? 500).send("parser error");
  });
  const requests: Array<{ url: string; method: string; body?: string; credentials?: RequestCredentials; cache?: unknown }> = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "https://oral.example.test");
    const captured = { url: url.href, method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : undefined,
      credentials: init?.credentials, cache: undefined as unknown };
    requests.push(captured);
    const result = await request(app, url.pathname + url.search, {
      method: captured.method, body: captured.body, contentType: new Headers(init?.headers).get("content-type") ?? undefined,
    });
    captured.cache = result.cache;
    return new Response(result.status === 204 ? null : result.body, {
      status: result.status, headers: { "content-type": "application/json", ...(result.cache ? { "cache-control": String(result.cache) } : {}) },
    });
  });
  const client = createTRPCUntypedClient({ links: createAppTrpcLinks() });
  return { app, client, requests };
}

it("keeps bearer tokens and signed attempts out of URLs through the actual application transport and oral router", async () => {
  const { client, requests } = fixture();
  const accessToken = "synthetic+bearer/private?capability=only-body";
  const owner = await client.mutation("dedicatedWaterOral.access", { accessToken });
  expect(owner).toMatchObject({ owner: expect.any(String) });
  const form = await client.mutation("dedicatedWaterOral.start", { accessToken }) as
    Awaited<ReturnType<ReturnType<typeof dedicatedWaterOralRouter.createCaller>["start"]>>;
  expect(await client.mutation("dedicatedWaterOral.resume", { accessToken, token: form.token })).toEqual(form);
  expect(await client.mutation("dedicatedWaterOral.finish", { accessToken, token: form.token })).not.toHaveProperty("passed");
  expect(requests).toHaveLength(4);
  for (const item of requests) {
    expect(item.method).toBe("POST");
    expect(decodeURIComponent(item.url)).not.toContain(accessToken);
    expect(item.url).not.toContain(form.token);
    expect(item.url).not.toContain("input=");
    expect(item.body).toContain(accessToken);
    expect(item.credentials).toBe("include");
    expect(item.cache).toBe("private, no-store");
  }
  expect(JSON.stringify(owner)).not.toContain(accessToken);
  expect(vi.mocked(resolveAccessForRequest).mock.calls.every(call => call[1] === "ca-water-treatment-t5")).toBe(true);
  vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
  await expect(client.mutation("dedicatedWaterOral.access", { accessToken })).rejects.toMatchObject({ data: { code: "FORBIDDEN" } });
  expect(requests.at(-1)?.cache).toBe("private, no-store");
});

it("protects the entire oral namespace before method, input, JSON, size, batch and gate failures without broadening unrelated paths", async () => {
  const { app } = fixture();
  const json = { method: "POST", contentType: "application/json" };
  for (const procedure of ["access", "start", "resume", "finish", "notAProcedure"]) {
    const path = "/api/trpc/dedicatedWaterOral." + procedure;
    for (const [url, options, status] of [
      [path, json, procedure === "notAProcedure" ? 404 : 400],
      [path, {}, procedure === "notAProcedure" ? 404 : 405],
      [path, { method: "HEAD" }, 204],
      [path, { ...json, body: "{" }, 400],
      [path, { ...json, body: JSON.stringify({ x: "x".repeat(1_048_577) }) }, 413],
      [path + ",other?batch=1", { ...json, body: "{" }, 400],
      [path.replace(".", "%2E") + "%2Cother?batch=1", { ...json, body: "{" }, 400],
      ["/api/trpc/other,dedicatedWaterOral." + procedure + ",%ZZ?batch=1", {}, 500],
    ] as const) {
      const result = await request(app, url, options);
      expect(result.status, url).toBe(status);
      expect(result.cache, url).toBe("private, no-store");
    }
    process.env.DATABASE_CUTOVER_MODE = "freeze";
    const frozen = await request(app, path, { ...json, body: "{" });
    expect(frozen.status).toBe(503);
    expect(frozen.cache).toBe("private, no-store");
    delete process.env.DATABASE_CUTOVER_MODE;
  }
  const accessToken = "synthetic-batch-pass";
  const batch = await request(app, "/api/trpc/dedicatedWaterOral.access,other?batch=1", {
    ...json, body: JSON.stringify({ 0: { json: { accessToken } }, 1: { json: null } }),
  });
  expect(batch.status).toBe(200);
  expect(batch.cache).toBe("private, no-store");
  for (const url of ["/api/trpc/other", "/api/trpc/dedicatedWaterOralExtra.access", "/api/trpc/other?input=dedicatedWaterOral.access"]) {
    expect((await request(app, url, { ...json, body: "null" })).cache, url).toBeUndefined();
  }
});

it("protects the complete oral namespace when a mixed batch is rejected by the actual strict limiter", async () => {
  const { app } = fixture();
  let limited: Awaited<ReturnType<typeof request>> | undefined;
  for (let count = 0; count < 16; count++) {
    limited = await request(app, "/api/trpc/tutor.chat,dedicatedWaterOral.access?batch=1", {
      method: "POST", contentType: "application/json", body: "{}",
    });
  }
  expect(limited?.status).toBe(429);
  expect(limited?.cache).toBe("private, no-store");
  for (const procedure of ["start", "resume", "finish", "notAProcedure"]) {
    const response = await request(app, "/api/trpc/tutor.chat,dedicatedWaterOral." + procedure + "?batch=1", {
      method: "POST", contentType: "application/json", body: "{}",
    });
    expect(response.status).toBe(429);
    expect(response.cache).toBe("private, no-store");
  }
});
