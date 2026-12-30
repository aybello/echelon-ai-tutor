import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssessmentActivityCapability } from "@shared/assessmentActivity";
import {
  loadAssessmentActivityOutbox, saveAssessmentActivityOutbox,
  type AssessmentActivityOutbox, type AssessmentActivityStorage,
} from "@/lib/assessmentActivityOutbox";

// Run the real hook and its asynchronous continuations with a deterministic dispatcher.
// Storage and RPCs are in memory; no browser, provider, database or network is involved.
const h = vi.hoisted(() => ({
  slots: [] as any[], cursor: 0, effects: [] as (() => void)[],
  record: vi.fn(), resume: vi.fn(), allowed: true,
}));
vi.mock("react", () => {
  const changed = (a: unknown[], b: unknown[]) => !a || a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));
  return {
    useRef: (value: unknown) => { const i = h.cursor++; return h.slots[i] ??= { current: value }; },
    useState: (value: unknown) => {
      const i = h.cursor++; h.slots[i] ??= { value };
      return [h.slots[i].value, (next: unknown) => { h.slots[i].value = next; }];
    },
    useCallback: (fn: unknown, deps: unknown[]) => {
      const i = h.cursor++;
      if (!h.slots[i] || changed(h.slots[i].deps, deps)) h.slots[i] = { fn, deps };
      return h.slots[i].fn;
    },
    useEffect: (fn: () => (() => void) | void, deps: unknown[]) => {
      const i = h.cursor++;
      if (!h.slots[i] || changed(h.slots[i].deps, deps)) {
        const old = h.slots[i]; h.slots[i] = { deps };
        h.effects.push(() => { old?.cleanup?.(); h.slots[i].cleanup = fn(); });
      }
    },
  };
});
vi.mock("@/lib/trpc", () => ({ trpc: { assessmentActivity: {
  record: { useMutation: () => ({ mutateAsync: h.record }) },
  resume: { useMutation: () => ({ mutateAsync: h.resume }) },
} } }));
vi.mock("@/lib/learnerActivityPreference", () => ({ learnerActivityPreference: () => h.allowed ? "allowed" : "denied" }));
vi.mock("@/lib/readAccessToken", () => ({ readAccessToken: () => undefined }));
import { useAssessmentActivity } from "./useAssessmentActivity";

const cap = (n: number): AssessmentActivityCapability => ({
  tracking: true, sessionId: `550e8400-e29b-41d4-a716-${String(n).padStart(12, "0")}`,
  capability: `cap-${n}`, nextSequence: 2, expiresAt: "2027-01-01T00:00:00.000Z", source: "observed",
});
const event = {
  eventId: "550e8400-e29b-41d4-a716-111111111111", action: "answer_submitted" as const,
  itemId: "original-item", chosenAnswer: "2",
};
const box = (n: number, actorKey = "user:7"): AssessmentActivityOutbox => ({
  version: 1, actorKey, capability: cap(n), queue: [{ ...event }],
});
let store: AssessmentActivityStorage;
let onlineListeners: Set<() => void>;
function effects() { for (const effect of h.effects.splice(0)) effect(); }
function render(tracking: AssessmentActivityCapability | null, actor = "user:7", paused = false, commitEffects = true) {
  h.cursor = 0;
  const result = useAssessmentActivity(tracking, actor, paused);
  if (commitEffects) effects();
  return result;
}
function online() { for (const callback of onlineListeners) callback(); }
async function settle() { for (let i = 0; i < 30; i++) await Promise.resolve(); }
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const acknowledgement = { tracking: true, recorded: true, nextSequence: 3 };
beforeEach(() => {
  h.slots = []; h.effects = []; h.cursor = 0; h.allowed = true;
  h.record.mockReset(); h.resume.mockReset();
  const values = new Map<string, string>();
  store = {
    get length() { return values.size; }, key: i => [...values.keys()][i] ?? null,
    getItem: k => values.get(k) ?? null, setItem: (k, v) => { values.set(k, v); }, removeItem: k => { values.delete(k); },
  };
  onlineListeners = new Set();
  vi.stubGlobal("window", {
    sessionStorage: store,
    addEventListener: (name: string, callback: () => void) => { if (name === "online") onlineListeners.add(callback); },
    removeEventListener: (name: string, callback: () => void) => { if (name === "online") onlineListeners.delete(callback); },
  });
  h.resume.mockImplementation(async ({ capability }) => ({ ...cap(Number(capability.split("-")[1])), status: "active" }));
  h.record.mockResolvedValue(acknowledgement);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("assessment activity identity pause", () => {
  it("preserves retained-actor historical queues through paused mount, lifecycle, online and explicit retries", async () => {
    const original = box(1); const other = box(2, "user:8");
    [original, other].forEach(value => saveAssessmentActivityOutbox(store, value));
    let hook = render(null, "user:7", true); await settle();
    await Promise.all([hook.retry(), hook.retry()]); online(); await settle();
    hook = render(cap(3), "user:7", true); await settle();
    render(null, "user:7", true); online(); await hook.retry(); await settle();
    expect(h.resume).not.toHaveBeenCalled(); expect(h.record).not.toHaveBeenCalled();
    expect(loadAssessmentActivityOutbox(store, original).value).toEqual(original);
    expect(loadAssessmentActivityOutbox(store, other).value).toEqual(other);
    expect(render(null, "user:7", true).saveError).toBe(false);

    hook = render(null, "user:7", false); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1);
    expect(h.resume).toHaveBeenCalledWith({ capability: "cap-1", accessToken: undefined });
    expect(h.record).toHaveBeenCalledTimes(1);
    expect(h.record).toHaveBeenCalledWith({ capability: "cap-1", accessToken: undefined, events: [{ ...event, sequence: 2 }] });
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    expect(loadAssessmentActivityOutbox(store, other).value).toEqual(other);
    online(); await Promise.all([hook.retry(), hook.retry()]); await settle();
    expect(h.record).toHaveBeenCalledTimes(1);
  });

  it("holds a hydrated historical worker and late same-actor observations without sending while pending", async () => {
    const original = box(1); saveAssessmentActivityOutbox(store, original);
    h.record.mockResolvedValueOnce({ tracking: false, recorded: false });
    const retained = render(cap(1)); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(1);
    const paused = render(null, "user:7", true); await settle();
    retained.observeFor(cap(1), { action: "answer_submitted", itemId: "late-item", chosenAnswer: "3" });
    online(); await Promise.all([retained.retry(), paused.retry()]); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(1);
    const queued = loadAssessmentActivityOutbox(store, original).value!.queue;
    expect(queued).toHaveLength(2);
    expect(queued[0]).toEqual({ ...event, sequence: 2 });
    expect(queued[1]).toEqual({ eventId: expect.any(String), action: "answer_submitted", itemId: "late-item", chosenAnswer: "3" });

    const ready = render(null); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(2);
    expect(h.record.mock.calls[1][0]).toEqual({ capability: "cap-1", accessToken: undefined, events: [queued[0], { ...queued[1], sequence: 3 }] });
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    online(); await ready.retry(); await settle();
    expect(h.record).toHaveBeenCalledTimes(2);
  });

  it("settles an in-flight resume during pause but blocks its next record and requested reflush until ready", async () => {
    const original = box(1); saveAssessmentActivityOutbox(store, original);
    const pending = deferred<unknown>(); h.resume.mockReturnValueOnce(pending.promise);
    const retained = render(cap(1)); await settle();
    await retained.retry(); // Request a reflush while hydration is still in flight.
    render(null, "user:7", true, false); // Readiness changes before passive lifecycle effects.
    pending.resolve({ ...cap(1), status: "active" }); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).not.toHaveBeenCalled();
    expect(loadAssessmentActivityOutbox(store, original).value?.queue).toEqual([{ ...event, sequence: 2 }]);
    effects(); online(); await retained.retry(); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).not.toHaveBeenCalled();

    const ready = render(null); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(1);
    expect(h.record).toHaveBeenCalledWith({ capability: "cap-1", accessToken: undefined, events: [{ ...event, sequence: 2 }] });
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    online(); await ready.retry(); await settle();
    expect(h.record).toHaveBeenCalledTimes(1);
  });

  it("acknowledges only the dispatched batch during pause and releases the remaining batch exactly once", async () => {
    const original = box(1);
    original.queue = Array.from({ length: 26 }, (_, i) => ({
      ...event, eventId: `550e8400-e29b-41d4-a716-${String(i + 1).padStart(12, "0")}`, itemId: `item-${i}`,
    }));
    saveAssessmentActivityOutbox(store, original);
    const pending = deferred<unknown>(); h.record.mockReturnValueOnce(pending.promise);
    const retained = render(cap(1)); await settle();
    expect(h.record).toHaveBeenCalledTimes(1);
    const sent = h.record.mock.calls[0][0].events;
    expect(sent).toHaveLength(25);
    await retained.retry();
    render(null, "user:7", true, false);
    pending.resolve({ ...acknowledgement, nextSequence: 27 }); await settle();
    expect(h.record).toHaveBeenCalledTimes(1);
    const remaining = { ...original.queue[25], sequence: 27 };
    expect(loadAssessmentActivityOutbox(store, original).value?.queue).toEqual([remaining]);
    effects(); online(); await retained.retry(); await settle();
    expect(h.record).toHaveBeenCalledTimes(1);

    render(null); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(2);
    expect(h.record.mock.calls[1][0]).toEqual({ capability: "cap-1", accessToken: undefined, events: [remaining] });
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    online(); await retained.retry(); await settle();
    expect(h.record).toHaveBeenCalledTimes(2);
  });

  it("retires a changed actor even while paused and permanently blocks its retained callbacks and late resume", async () => {
    const original = box(1); const other = box(2, "user:8");
    [original, other].forEach(value => saveAssessmentActivityOutbox(store, value));
    const pending = deferred<unknown>(); h.resume.mockReturnValueOnce(pending.promise);
    const old = render(cap(1)); await settle();
    render(null, "user:7", true); await settle();
    render(null, "user:8", true); await settle();
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    expect(loadAssessmentActivityOutbox(store, other).value).toEqual(other);
    old.observeFor(cap(1), { action: "answer_submitted", itemId: "retired-item", chosenAnswer: "4" });
    pending.resolve({ ...cap(1), status: "active" });
    online(); await old.retry(); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).not.toHaveBeenCalled();
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();

    render(null, "user:8", false); await settle();
    expect(h.resume).toHaveBeenCalledTimes(2); expect(h.record).toHaveBeenCalledTimes(1);
    expect(h.record.mock.calls[0][0].capability).toBe("cap-2");
    expect(loadAssessmentActivityOutbox(store, other).value).toBeNull();
    render(null, "user:7", false); await settle();
    old.observeFor(cap(1), { action: "answer_submitted", itemId: "retired-item", chosenAnswer: "4" });
    online(); await old.retry(); await settle();
    expect(h.resume).toHaveBeenCalledTimes(2); expect(h.record).toHaveBeenCalledTimes(1);
    expect(store.length).toBe(0);
  });

  it("never restores a retired actor's late record acknowledgement into the settled actor", async () => {
    const original = box(1); saveAssessmentActivityOutbox(store, original);
    const pending = deferred<unknown>(); h.record.mockReturnValueOnce(pending.promise);
    const old = render(cap(1)); await settle();
    render(null, "user:7", true); await settle();
    render(null, "user:8", true); await settle();
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    pending.resolve(acknowledgement); await settle();
    old.observeFor(cap(1), { action: "answer_submitted", itemId: "retired-item", chosenAnswer: "4" });
    render(null, "user:8", false); online(); await old.retry(); await settle();
    expect(h.record).toHaveBeenCalledTimes(1); expect(store.length).toBe(0);
  });

  it("still clears denied-preference queues while paused without hydrating or recording", async () => {
    const original = box(1); const other = box(2, "user:8");
    [original, other].forEach(value => saveAssessmentActivityOutbox(store, value));
    h.allowed = false;
    const paused = render(null, "user:7", true); online(); await paused.retry(); await settle();
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
    expect(loadAssessmentActivityOutbox(store, other).value).toEqual(other);
    expect(h.resume).not.toHaveBeenCalled(); expect(h.record).not.toHaveBeenCalled();
  });

  it("keeps legacy null-capability draining when the third argument is omitted", async () => {
    const original = box(1); saveAssessmentActivityOutbox(store, original);
    h.cursor = 0;
    useAssessmentActivity(null, "user:7"); effects(); await settle();
    expect(h.resume).toHaveBeenCalledTimes(1); expect(h.record).toHaveBeenCalledTimes(1);
    expect(h.record).toHaveBeenCalledWith({ capability: "cap-1", accessToken: undefined, events: [{ ...event, sequence: 2 }] });
    expect(loadAssessmentActivityOutbox(store, original).value).toBeNull();
  });
});
