import safety from "../../scripts/test-safety.cjs";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createTRPCUntypedClient } from "@trpc/client";
import { createAppTrpcLinks } from "./trpcLinksFixture.ts";
import { previewResult } from "./fixtures.ts";

safety.assertPreloaded();
const originalFetch = globalThis.fetch;
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls++;
  throw new Error("No outbound transport is permitted in this fixture.");
};
after(() => {
  globalThis.fetch = originalFetch;
  assert.equal(fetchCalls, 0);
});
const client = isCurrent => createTRPCUntypedClient({ links: createAppTrpcLinks(isCurrent) });
const record = () => previewResult("ceu.myRecord");

test("each preview client receives fresh link instances", () => {
  const first = createAppTrpcLinks();
  const second = createAppTrpcLinks();
  assert.notEqual(first, second);
  assert.notEqual(first[0], second[0]);
});

test("nested guarded clients read the same synthetic CEU result without fetch", async () => {
  assert.deepEqual(await client(() => true).query("ceu.myRecord"), record());
});

test("allowlisted mutations retain the existing preview result", async () => {
  assert.deepEqual(await client().mutation("quiz.logAttempt", {}), { success: true });
});

test("non-allowlisted mutations remain disabled", async () => {
  await assert.rejects(client().mutation("stripe.createCheckout", {}), /External actions are disabled/);
});

test("retired clients reject before scheduling synthetic work", async () => {
  const revision = record().revision;
  await assert.rejects(client(() => false).mutation("ceu.save", { action: { type: "draft" } }), /account session has retired/);
  assert.equal(record().revision, revision);
});

test("queued saves cannot mutate the sample record after their lifetime retires", async () => {
  let current = true;
  const revision = record().revision;
  const pending = client(() => current).mutation("ceu.save", { action: { type: "draft" } });
  current = false;
  await assert.rejects(pending, /account session has retired/);
  assert.equal(record().revision, revision);
});

test("cancelled saves clear their synthetic timer", async () => {
  const revision = record().revision;
  const controller = new AbortController();
  const pending = client().mutation("ceu.save", { action: { type: "draft" } }, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, /abort/i);
  await delay(110);
  assert.equal(record().revision, revision);
});
