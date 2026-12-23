import cookieParser from "cookie-parser";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./_core/env", async importOriginal => {
  const real = await importOriginal<typeof import("./_core/env")>();
  return { ENV: { ...real.ENV, cookieSecret: "rate-limit-test-secret" } };
});

import { signInEmail } from "./rateLimit";
import { hasBatchedSignIn, trpcRateLimitDispatcher } from "./trpcRateLimit";

let server: Server;
let base: string;

beforeAll(async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(cookieParser());
  app.use(express.json());
  app.use("/api/trpc", trpcRateLimitDispatcher, (_req, res) => { res.json({ ok: true }); });
  await new Promise<void>(done => { server = app.listen(0, "127.0.0.1", done); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/trpc/`;
});
afterAll(() => new Promise<void>(done => { server.close(() => done()); }));

const session = (email: string, secret = "rate-limit-test-secret") => new SignJWT({ email, type: "dashboard" })
  .setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(secret));

async function send(path: string, count: number, options: { ip: string; cookie?: string; body?: unknown }) {
  const responses: Response[] = [];
  for (let i = 0; i < count; i += 1) {
    responses.push(await fetch(base + path, {
      method: options.body ? "POST" : "GET",
      headers: {
        "x-forwarded-for": options.ip,
        ...(options.cookie ? { cookie: `echelon_dashboard_session=${options.cookie}` } : {}),
        ...(options.body ? { "content-type": "application/json" } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    }));
  }
  return responses;
}
const refused = (responses: Response[]) => responses.filter(response => response.status === 429).length;

describe("request limits for a crew on one connection", () => {
  it("gives every signed-in operator a separate tutor allowance", async () => {
    const ip = "203.0.113.10";
    for (const email of ["one@example.test", "two@example.test", "three@example.test"]) {
      expect(refused(await send("tutor.chat", 15, { ip, cookie: await session(email) }))).toBe(0);
    }
    expect(refused(await send("tutor.chat", 1, { ip, cookie: await session("one@example.test") }))).toBe(1);
  });

  it("does not give a forged or unsigned session a new allowance", async () => {
    const ip = "203.0.113.11";
    let blocked = 0;
    for (let i = 0; i < 16; i += 1) {
      blocked += refused(await send("tutor.chat", 1, { ip, cookie: await session(`fake${i}@example.test`, "wrong-secret") }));
    }
    expect(blocked).toBe(1);
  });

  it("lets a crew of 25 request and enter sign-in codes in the same minute", async () => {
    const ip = "203.0.113.12";
    let blocked = 0;
    for (let i = 0; i < 25; i += 1) {
      const body = { 0: { json: { email: `operator${i}@example.test` } } };
      blocked += refused(await send("dashboardAuth.sendOtp?batch=1", 1, { ip, body }));
      blocked += refused(await send("dashboardAuth.verifyOtp?batch=1", 1, { ip, body }));
    }
    expect(blocked).toBe(0);
  });

  it("limits guesses against one email even when the address changes", async () => {
    let blocked = 0;
    for (let i = 0; i < 16; i += 1) {
      blocked += refused(await send("dashboardAuth.verifyOtp?batch=1", 1, {
        ip: `198.51.100.${i + 1}`, body: { 0: { json: { email: " Target@Example.test " } } },
      }));
    }
    expect(blocked).toBe(1);
  });

  it("refuses several sign-in guesses packed into one request", async () => {
    const [response] = await send("dashboardAuth.verifyOtp,dashboardAuth.verifyOtp?batch=1", 1, {
      ip: "203.0.113.13", body: { 0: { json: { email: "a@example.test" } }, 1: { json: { email: "a@example.test" } } },
    });
    expect(response.status).toBe(400);
    expect(hasBatchedSignIn("/api/trpc/dashboardAuth.me,auth.me?batch=1")).toBe(false);
  });

  it("answers in the shape the browser client reads, one entry per call", async () => {
    const ip = "203.0.113.14";
    const last = (await send("contact.submit,dashboard.summary?batch=1", 6, { ip, body: { 0: { json: {} } } })).at(-1)!;
    expect(last.status).toBe(429);
    const body = await last.json() as { error: { json: { message: string; data: { code: string } } } }[];
    expect(body).toHaveLength(2);
    expect(body[0].error.json.data.code).toBe("TOO_MANY_REQUESTS");
    expect(body[0].error.json.message).toMatch(/try again later/i);
  });

  it("reads the email from plain and batched sign-in bodies only", () => {
    expect(signInEmail({ json: { email: "A@Example.test" } })).toBe("a@example.test");
    expect(signInEmail({ 0: { json: { email: "a@example.test" } } })).toBe("a@example.test");
    expect(signInEmail({ 0: { json: {} } })).toBeNull();
    expect(signInEmail(undefined)).toBeNull();
  });
});
