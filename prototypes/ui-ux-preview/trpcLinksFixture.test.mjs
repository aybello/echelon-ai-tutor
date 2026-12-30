import safety from "../../scripts/test-safety.cjs";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createTRPCUntypedClient } from "@trpc/client";
import { createAppTrpcLinks, createOperationDispatchGuard } from "./trpcLinksFixture.ts";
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

test("guarded writes retain the exact bound input and resolve authority only once", async () => {
  const guard = createOperationDispatchGuard();
  const input = Object.freeze({ action: Object.freeze({ type: "draft" }) });
  let predicateCalls = 0;
  assert.equal(guard.bind(input, () => { predicateCalls++; return true; }), input);
  const resolve = guard.trpc.context.echelonDispatchAuthority;
  let contextReads = 0;
  let resolutions = 0;
  const context = {
    get echelonDispatchAuthority() {
      contextReads++;
      return value => {
        resolutions++;
        assert.equal(value, input);
        return resolve(value);
      };
    },
  };
  const revision = record().revision;
  const result = await client().mutation("ceu.save", input, { context });
  assert.equal(result.record.revision, revision + 1);
  assert.equal(record().revision, revision + 1);
  assert.deepEqual(input, { action: { type: "draft" } });
  assert.equal(contextReads, 1);
  assert.equal(resolutions, 1);
  assert.equal(predicateCalls, 3);
});

test("guarded unbound inputs, including copies of bound inputs, fail closed", async () => {
  const guard = createOperationDispatchGuard();
  const bound = guard.bind({ action: { type: "draft" } }, () => true);
  const revision = record().revision;
  for (const input of [{ ...bound }, null, undefined, "unbound", 1]) {
    await assert.rejects(client().mutation("ceu.save", input, guard.trpc), /paused|retired/);
  }
  assert.equal(record().revision, revision);
});

test("the first authority binding cannot be replaced for the same input", async () => {
  const guard = createOperationDispatchGuard();
  let originalCalls = 0;
  let replacementCalls = 0;
  const input = guard.bind({ action: { type: "draft" } }, () => { originalCalls++; return false; });
  assert.equal(guard.bind(input, () => { replacementCalls++; return true; }), input);
  const revision = record().revision;
  await assert.rejects(client().mutation("ceu.save", input, guard.trpc), /paused|retired/);
  assert.equal(record().revision, revision);
  assert.equal(originalCalls, 1);
  assert.equal(replacementCalls, 0);
});

for (const authority of ["pending", "foreign"]) {
  test(`queued guarded saves fail closed when authority becomes ${authority}`, async () => {
    const guard = createOperationDispatchGuard();
    let currentAuthority = "original";
    let predicateCalls = 0;
    const input = guard.bind({ action: { type: "draft" } }, () => {
      predicateCalls++;
      return currentAuthority === "original";
    });
    const context = { ...guard.trpc.context };
    const revision = record().revision;
    const pending = client().mutation("ceu.save", input, { context });
    assert.equal(predicateCalls, 1);
    currentAuthority = authority;
    // Neither a new context resolver nor a rebind can rescue the queued input.
    context.echelonDispatchAuthority = () => () => true;
    guard.bind(input, () => true);
    await assert.rejects(pending, /paused|retired/);
    assert.equal(predicateCalls, 2);
    assert.equal(record().revision, revision);
  });
}

test("guarded responses recheck the captured predicate after synthetic work", async () => {
  const guard = createOperationDispatchGuard();
  let current = true;
  let predicateCalls = 0;
  let inputReads = 0;
  const input = guard.bind({
    get changes() {
      inputReads++;
      current = false;
      return [];
    },
  }, () => { predicateCalls++; return current; });
  await assert.rejects(client().mutation("flashcard.updateProgress", input, guard.trpc), /paused|retired/);
  assert.equal(inputReads, 1);
  assert.equal(predicateCalls, 3);
});

test("callers isolate bindings and mixed-owner saves on the same preview client", async () => {
  const retired = createOperationDispatchGuard();
  const current = createOperationDispatchGuard();
  const transport = client();
  const input = retired.bind({ action: { type: "draft" } }, () => false);
  const revision = record().revision;
  await assert.rejects(transport.mutation("ceu.save", input, current.trpc), /paused|retired/);
  current.bind(input, () => true);
  const results = await Promise.allSettled([
    transport.mutation("ceu.save", input, retired.trpc),
    transport.mutation("ceu.save", input, current.trpc),
  ]);
  assert.deepEqual(results.map(result => result.status), ["rejected", "fulfilled"]);
  assert.match(results[0].reason.message, /paused|retired/);
  assert.equal(results[1].value.record.revision, revision + 1);
  assert.equal(record().revision, revision + 1);
});

test("guarded operations retain lifetime, cancellation and mutation allowlist protections", async () => {
  const guard = createOperationDispatchGuard();
  const input = guard.bind({ action: { type: "draft" } }, () => true);
  const revision = record().revision;
  await assert.rejects(client(() => false).mutation("ceu.save", input, guard.trpc), /account session has retired/);
  let current = true;
  const retired = client(() => current).mutation("ceu.save", input, guard.trpc);
  current = false;
  await assert.rejects(retired, /account session has retired/);
  const controller = new AbortController();
  const cancelled = client().mutation("ceu.save", input, { ...guard.trpc, signal: controller.signal });
  controller.abort();
  await assert.rejects(cancelled, /abort/i);
  await assert.rejects(client().mutation("stripe.createCheckout", input, guard.trpc), /External actions are disabled/);
  assert.equal(record().revision, revision);
});
