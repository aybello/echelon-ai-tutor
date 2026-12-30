import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTRPCUntypedClient } from "@trpc/client";
import { MutationObserver, QueryClient, onlineManager } from "@tanstack/react-query";
import superjson from "superjson";
import { createAppTrpcLinks, createOperationDispatchGuard } from "./trpcLinks";

const h = vi.hoisted(() => ({ header: undefined as (() => void) | undefined }));
vi.mock("./learnerActivityPreference", () => ({ learnerActivityPreference: () => { h.header?.(); return "allowed"; } }));

let requests: { url: URL; init?: RequestInit; input: any }[];
let client: ReturnType<typeof createTRPCUntypedClient>;
let query: QueryClient;
beforeEach(() => {
  h.header = undefined; requests = []; onlineManager.setOnline(true);
  query = new QueryClient(); query.mount();
  // No server, provider or database is contacted, even inside the network namespace.
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const parsed = new URL(url, "https://final-dispatch.practice.test");
    const raw = JSON.parse(String(init?.body ?? parsed.searchParams.get("input") ?? "null"));
    const batch = parsed.searchParams.has("batch");
    requests.push({ url: parsed, init, input: batch ? Object.values(raw).map(value => superjson.deserialize(value as any)) : superjson.deserialize(raw) });
    const result = { result: { data: superjson.serialize({ success: true }) } };
    return new Response(JSON.stringify(batch ? Object.keys(raw).map(() => result) : result), { headers: { "content-type": "application/json" } });
  }));
  client = createTRPCUntypedClient({ links: createAppTrpcLinks() });
});
afterEach(() => { h.header = undefined; query.unmount(); query.clear(); onlineManager.setOnline(true); vi.unstubAllGlobals(); });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

describe("practice operation final dispatch authority", () => {
  it("checks after real async HTTP headers, retains the exact input, and sends only an explicit original-ID retry", async () => {
    const guard = createOperationDispatchGuard();
    let pending = false;
    const input = { operationId: "550e8400-e29b-41d4-a716-111111111111", questionId: 4, selectedIndex: 2 };
    guard.bind(input, () => !pending);
    // tRPC awaits its header callback before invoking the guarded fetch closure.
    h.header = () => { queueMicrotask(() => { pending = true; }); };
    await expect(client.mutation("quiz.logAttempt", input, guard.trpc)).rejects.toThrow(/paused|retired/);
    expect(requests).toEqual([]);
    expect(input).toEqual({ operationId: "550e8400-e29b-41d4-a716-111111111111", questionId: 4, selectedIndex: 2 });
    h.header = undefined; pending = false; await tick();
    expect(requests).toEqual([]); // No transport replay after same-owner verification.
    const retry = { ...input };
    guard.bind(retry, () => !pending);
    await expect(client.mutation("quiz.logAttempt", retry, guard.trpc)).resolves.toEqual({ success: true });
    expect(requests).toHaveLength(1);
    expect(requests[0].input).toEqual(input);
    expect(requests[0].url.searchParams.has("batch")).toBe(false);
    expect(requests[0].init?.credentials).toBe("include");
  });

  it("fences a real React Query offline-paused mutation when reconnecting during identity recheck", async () => {
    const guard = createOperationDispatchGuard();
    let pending = false;
    const input = guard.bind({ operationId: "original-offline-uuid" }, () => !pending);
    onlineManager.setOnline(false);
    const mutation = new MutationObserver(query, { retry: false, mutationFn: (value: typeof input) => client.mutation("quiz.logAttempt", value, guard.trpc) });
    const result = mutation.mutate(input);
    const rejected = expect(result).rejects.toThrow(/paused|retired/);
    await vi.waitFor(() => expect(mutation.getCurrentResult().isPaused).toBe(true));
    pending = true; onlineManager.setOnline(true);
    await rejected;
    expect(requests).toEqual([]);
    pending = false; await tick();
    expect(requests).toEqual([]);
  });

  it("networkMode always does not leave a guarded mutation for reconnect auto-resume", async () => {
    const guard = createOperationDispatchGuard();
    onlineManager.setOnline(false);
    const input = guard.bind({ operationId: "always-original-uuid" }, () => false);
    const mutation = new MutationObserver(query, { retry: false, networkMode: "always", mutationFn: (value: typeof input) => client.mutation("quiz.logAttempt", value, guard.trpc) });
    await expect(mutation.mutate(input)).rejects.toThrow(/paused|retired/);
    expect(mutation.getCurrentResult().isPaused).toBe(false);
    onlineManager.setOnline(true); await tick();
    expect(requests).toEqual([]);
  });

  it("does not adopt a later authority for the same input or a retired generation", async () => {
    const guard = createOperationDispatchGuard();
    let generation = 1;
    const original = generation;
    const input = guard.bind({ operationId: "retired-uuid" }, () => generation === original);
    guard.bind(input, () => true); // Never replace the authority on an existing input.
    h.header = () => { generation = 2; };
    await expect(client.mutation("quiz.logAttempt", input, guard.trpc)).rejects.toThrow(/paused|retired/);
    generation = 3; h.header = undefined;
    await expect(client.mutation("quiz.logAttempt", input, guard.trpc)).rejects.toThrow(/paused|retired/);
    expect(requests).toEqual([]);
  });

  it("isolates mixed-owner writes while preserving real ordinary batching and individual team POST queries", async () => {
    const guard = createOperationDispatchGuard();
    let retired = false;
    const first = guard.bind({ operationId: "retired-owner" }, () => !retired);
    const second = guard.bind({ operationId: "live-owner" }, () => true);
    h.header = () => { retired = true; };
    const results = await Promise.allSettled([
      client.mutation("quiz.logAttempt", first, guard.trpc),
      client.mutation("quiz.logAttempt", second, guard.trpc),
      client.mutation("ordinarySave", { value: 1 }),
      client.mutation("ordinarySave", { value: 2 }),
      client.query("teamFlex.checkoutStatus", { orderId: 7 }),
    ]);
    expect(results.map(result => result.status)).toEqual(["rejected", "fulfilled", "fulfilled", "fulfilled", "fulfilled"]);
    expect(requests).toHaveLength(3);
    expect(requests.map(request => request.input)).not.toContainEqual(first);
    expect(requests.find(request => request.url.pathname.endsWith("quiz.logAttempt"))?.input).toEqual(second);
    const ordinary = requests.find(request => request.url.pathname.includes("ordinarySave"))!;
    expect(ordinary.url.searchParams.get("batch")).toBe("1");
    expect(ordinary.input).toEqual([{ value: 1 }, { value: 2 }]);
    const team = requests.find(request => request.url.pathname.includes("teamFlex.checkoutStatus"))!;
    expect(team.init?.method).toBe("POST"); expect(team.url.search).not.toContain("input=");
  });

  it("keeps the existing client-lifetime guard on both guarded and ordinary HTTP links", async () => {
    const guard = createOperationDispatchGuard();
    let current = true;
    client = createTRPCUntypedClient({ links: createAppTrpcLinks(() => current) });
    h.header = () => { current = false; };
    const input = guard.bind({ operationId: "qc-lifetime" }, () => true);
    const results = await Promise.allSettled([client.mutation("quiz.logAttempt", input, guard.trpc), client.query("ordinary")]);
    expect(results.map(result => result.status)).toEqual(["rejected", "rejected"]);
    expect(requests).toEqual([]);
  });
});
