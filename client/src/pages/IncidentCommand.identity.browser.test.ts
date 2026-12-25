import { existsSync, readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real page, private identity boundary, QueryClients, and application tRPC links.
// Only unrelated widgets and the synthetic HTTP boundary are substituted.
let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";
const identityPath = "access.auditMyEntitlements";
const historyPath = "incidentCommand.getMyHistory";
const drillPath = "incidentCommand.getQueuedDrill";
const queuePath = "incidentCommand.queueDrill";
const modules: Record<string, string> = {
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/components/TeamsWaterworks": "export default ()=>null;",
  "./SiteNav": "export default ()=>null;",
  "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=> 'synthetic-command-guest';",
  "@/lib/learnerActivityPreference": "export const learnerActivityPreference=()=> 'denied';",
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "command-identity.js",
    define: { "process.env.NODE_ENV": '"development"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {StrictMode} from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {QueryClient,QueryClientProvider,focusManager} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import Page from '@/pages/IncidentCommand';
      import {ALL_SCENARIOS,getScenarioStepAtIndex} from '@shared/commandScenarios';
      const cache = new QueryClient({defaultOptions:{queries:{staleTime:Infinity,retry:false}}});
      const cachedA = {id:1,email:'cached-a@example.test'};
      cache.setQueryData(getQueryKey(trpc.auth.me),cachedA);
      cache.setQueryData(getQueryKey(trpc.access.auditMyEntitlements),{identityType:'otp',email:cachedA.email});
      cache.setQueryData(getQueryKey(trpc.incidentCommand.getMyHistory),window.commandFixture.history.A);
      cache.setQueryData(getQueryKey(trpc.incidentCommand.getQueuedDrill),{drillName:'Cached A drill'});
      window.sharedCommandCache=cache;
      window.sharedCommandIdentity=()=>cache.getQueryData(getQueryKey(trpc.auth.me));
      window.refreshCommand=()=>{focusManager.setFocused(false);focusManager.setFocused(true);};
      const scenario=ALL_SCENARIOS[0];
      const choices=[];
      window.commandSteps=scenario.steps.map((_,index)=>{
        const step=getScenarioStepAtIndex(scenario,index,choices);
        choices.push(step.choices[0].id);
        return {label:step.choices[0].label,judgment:!!step.judgment};
      });
      const client=trpc.createClient({links:createAppTrpcLinks()});
      const root=createRoot(document.getElementById('root'));
      const mount=()=>root.render(
        <trpc.Provider client={client} queryClient={cache}>
          <QueryClientProvider client={cache}>{window.commandFixture.strict ? <StrictMode><Page/></StrictMode> : <Page/>}</QueryClientProvider>
        </trpc.Provider>);
      window.unmountCommand=()=>flushSync(()=>root.render(null));
      window.mountCommand=mount;
      mount();` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "command-identity-fixture", setup(builder) {
      builder.onLoad({ filter: /[/\\]@trpc[/\\]client[/\\]dist[/\\]httpBatchLink-[^/\\]+\.mjs$/ }, args => {
        const source = readFileSync(args.path, "utf8");
        const dispatch = "setTimeout(dispatch)";
        if (source.split(dispatch).length !== 2) throw new Error("Installed tRPC batch-loader dispatch changed; update the precise fixture latch");
        // Keep the actual loader, operations, cancellation and HTTP links. Only
        // delay its dispatch timer, AFTER pendingItems.push and BEFORE fetch.
        return { loader: "js", contents: source.replace(dispatch,
          "window.commandFixture.scheduleBatch(dispatch, pendingItems)") };
      });
      builder.onResolve({ filter: /^(?:@\/|\.\/SiteNav$)/ }, args => Object.hasOwn(modules, args.path)
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
        loader: "tsx", contents: modules[args.path], resolveDir: process.cwd(),
      }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(run: (page: Page) => Promise<void>, anonymous = false, strict = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(({ anonymous, strict }) => {
      const w = window as any;
      document.cookie = `synthetic_command_owner=${anonymous ? "guest" : "A"}; Path=/; Secure`;
      const history = (owner: string) => [{ id: owner === "A" ? 1 : 2, scenarioId: "cedar-ridge-storm",
        scenarioTitle: owner + " private saved run", commandScore: owner === "A" ? 91 : 82,
        optimalCalls: 4, totalSteps: 5, elapsedSeconds: 120, completedAt: "2026-12-24T12:00:00Z" }];
      const state: any = w.commandFixture = {
        calls: [], holds: new Set(), batchHolds: new Set(), batches: [], strict,
        online: true, history: { A: history("A"), B: history("B") },
        scheduleBatch(dispatch: () => void, items: any[]) {
          return setTimeout(() => {
            if (!items.some(item => state.batchHolds.has(item.key.path))) return dispatch();
            const batch = { operations: items.map(item => ({ path: item.key.path, input: item.key.input })), released: false,
              release() { batch.released = true; dispatch(); } };
            state.batches.push(batch);
          }, 0);
        },
        data(path: string, owner: string) {
          if (path === "access.auditMyEntitlements") return {
            identityType: owner === "guest" ? "anonymous" : "otp", email: owner === "guest" ? null : owner.toLowerCase() + "@example.test",
          };
          if (path === "auth.me") return null;
          if (path === "incidentCommand.getMyHistory") return state.history[owner] ?? [];
          if (path === "incidentCommand.getQueuedDrill") return owner === "guest" ? null : { drillName: owner + " private queued drill" };
          if (path === "incidentCommand.getLeaderboard") return [{ rank: 1, bestScore: 93, totalRuns: 5 }];
          if (path === "incidentCommand.queueDrill") return { queued: true, drillName: owner + " current recommendation" };
          if (path === "incidentCommand.evaluateJudgment") return { mode: "degraded" };
          if (path === "incidentCommand.debrief") return {
            summary: "Synthetic record-grounded review", strengths: ["Verified signals"], improvements: ["Preserve records"],
            nextDrill: "Synthetic next scenario", generatedBy: "rules-engine",
            verification: { verified: true, label: "Synthetic review", attempts: 0 },
            commandScore: 100, optimalCalls: 5, totalSteps: 5, runSaved: true,
          };
          return { tracked: true };
        },
      };
      // The mandatory network namespace has only loopback, so Chromium reports
      // offline even though this synthetic transport is available. Model the
      // caller's connection explicitly, including the offline regression below.
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => state.online });
      w.fetch = (url: string, init: RequestInit = {}) => {
        const parsed = new URL(String(url), location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
        const owner = document.cookie.match(/(?:^|;\s*)synthetic_command_owner=([^;]+)/)?.[1] ?? "guest";
        // Intentionally ignore AbortSignal: responses can settle after retirement.
        return Promise.all(paths.map((path, index) => new Promise((resolve, reject) => {
          const value = state.data(path, owner);
          const call = { path, owner, input: payload[index]?.json, method: init.method, credentials: init.credentials,
            signal: init.signal, settled: false,
            resolve(data = value) { call.settled = true; resolve({ result: { data: { json: data } } }); },
            reject() { call.settled = true; reject(new Error("Synthetic late A rejection")); },
          };
          state.calls.push(call);
          if (!state.holds.has(path)) call.resolve();
        }))).then(results => new Response(JSON.stringify(results), { headers: { "content-type": "application/json" } }));
      };
    }, { anonymous, strict });
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.goto(origin + "/command");
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

async function calls(page: Page, path: string, count: number) {
  await expect.poll(() => page.evaluate(path => (window as any).commandFixture.calls.filter((call: any) => call.path === path).length, path)).toBe(count);
}
async function holdBatch(page: Page, path: string) {
  await page.evaluate(path => (window as any).commandFixture.batchHolds.add(path), path);
}
async function queuedBatch(page: Page, path: string) {
  await expect.poll(() => page.evaluate(path => (window as any).commandFixture.batches.filter((batch: any) =>
    !batch.released && batch.operations.some((op: any) => op.path === path)).length, path)).toBe(1);
  return page.evaluate(path => (window as any).commandFixture.batches.find((batch: any) =>
    !batch.released && batch.operations.some((op: any) => op.path === path)).operations, path);
}
async function releaseBatch(page: Page, path: string) {
  await page.evaluate(path => {
    const state = (window as any).commandFixture;
    state.batchHolds.delete(path);
    const batch = state.batches.find((batch: any) => !batch.released && batch.operations.some((op: any) => op.path === path));
    if (!batch) throw new Error(`Missing queued batch for ${path}`);
    batch.release();
  }, path);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function submitPrivatePanel(page: Page, kind: "feedback" | "email", owner: string) {
  if (kind === "feedback") {
    await page.getByText("Rate this scenario", { exact: true }).click();
    await page.getByRole("radio", { name: "5 stars", exact: true }).check();
    await page.getByLabel("Comment (optional)").fill(`${owner} private feedback marker`);
    await page.getByRole("button", { name: "Send private feedback", exact: true }).click();
  } else {
    await page.getByText("New scenario alerts", { exact: true }).click();
    await page.getByLabel("Email address", { exact: true }).fill(`${owner.toLowerCase()}-private@example.test`);
    await page.getByRole("button", { name: "Notify me", exact: true }).click();
  }
}
async function settle(page: Page, path: string, owner: string, reject = false) {
  await page.evaluate(({ path, owner, reject }) => {
    const pending = (window as any).commandFixture.calls.filter((call: any) => call.path === path && call.owner === owner && !call.settled);
    if (!pending.length) throw new Error(`Missing held ${owner} ${path}`);
    for (const call of pending) reject ? call.reject() : call.resolve();
  }, { path, owner, reject });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function retire(page: Page, persisted: boolean, owner = "B") {
  return page.evaluate(({ persisted, owner }) => {
    document.cookie = `synthetic_command_owner=${owner}; Path=/; Secure`;
    if (persisted) window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    else window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: "1".repeat(32) }));
    // Sample in the dispatch task, before fresh server reads can resolve.
    return document.getElementById("root")!.textContent;
  }, { persisted, owner });
}
async function finishScenario(page: Page, waitForReview = true) {
  await page.getByRole("button", { name: /Cedar Ridge Storm Response/ }).click();
  const steps = await page.evaluate(() => (window as any).commandSteps as { label: string; judgment: boolean }[]);
  for (const [index, step] of steps.entries()) {
    if (step.judgment) {
      await page.locator("textarea").fill("I would verify the barrier, escalate and preserve the complete incident record.");
      await page.getByRole("button", { name: /Commit judgment/ }).click();
      await page.getByText("AI judgment is temporarily unavailable", { exact: true }).waitFor();
    }
    await page.getByRole("button", { name: step.label, exact: false }).click();
    await page.getByRole("button", { name: index === steps.length - 1 ? /Generate after-action review/ : /Advance incident/ }).click();
  }
  if (waitForReview) await page.getByRole("heading", { name: "After-action review", exact: true }).waitFor();
}

it.each([false, true].flatMap(persisted => [false, true].map(reject => ({ persisted, reject }))))(
  "synchronously retires visible A history/drill, ignores late A, and freshly reads B with stale shared auth (persisted=$persisted, reject=$reject)",
  async ({ persisted, reject }) => {
    await fixture(async page => {
      await page.getByText("A private saved run", { exact: true }).waitFor();
      await page.getByText("A private queued drill", { exact: true }).waitFor();
      await page.evaluate(() => {
        const state = (window as any).commandFixture;
        state.holds.add("incidentCommand.getMyHistory");
        state.holds.add("incidentCommand.getQueuedDrill");
        (window as any).refreshCommand();
      });
      await calls(page, historyPath, 2);
      await calls(page, drillPath, 2);
      // A is visible while its normal same-account background refresh runs.
      expect(await page.locator("#root").textContent()).toContain("A private saved run");
      await page.evaluate(() => (window as any).commandFixture.holds.add("access.auditMyEntitlements"));
      const immediate = await retire(page, persisted);
      expect(immediate).toContain("Checking your Command account");
      expect(immediate).not.toContain("A private");
      expect(immediate).not.toContain("Cached A");
      await calls(page, identityPath, 2);
      // No personal request for B before the fresh identity resolver settles.
      expect(await page.evaluate(() => (window as any).commandFixture.calls.filter((call: any) =>
        call.owner === "B" && ["incidentCommand.getMyHistory", "incidentCommand.getQueuedDrill"].includes(call.path)).length)).toBe(0);
      expect(await page.evaluate(() => (window as any).commandFixture.calls.filter((call: any) =>
        call.owner === "A" && !call.settled).every((call: any) => call.signal.aborted))).toBe(true);
      expect(await page.locator("#root").textContent()).toContain("Checking your Command account");
      expect(await page.locator("#root").textContent()).not.toContain("A private");
      await settle(page, identityPath, "B");
      await calls(page, historyPath, 3);
      await calls(page, drillPath, 3);
      expect(await page.locator("#root").textContent()).not.toContain("A private");
      await settle(page, historyPath, "B");
      await settle(page, drillPath, "B");
      await page.getByText("B private saved run", { exact: true }).waitFor();
      await page.getByText("B private queued drill", { exact: true }).waitFor();
      await settle(page, historyPath, "A", reject);
      await settle(page, drillPath, "A", reject);
      expect(await page.locator("#root").textContent()).not.toContain("A private");
      expect(await page.getByText("B private saved run", { exact: true }).count()).toBe(1);
      expect(await page.getByText("B private queued drill", { exact: true }).count()).toBe(1);
      expect(await page.evaluate(() => (window as any).sharedCommandIdentity())).toEqual({ id: 1, email: "cached-a@example.test" });
      expect(await page.evaluate(() => (window as any).commandFixture.history.A[0].scenarioTitle)).toBe("A private saved run");
      expect(await page.evaluate(() => (window as any).commandFixture.calls.every((call: any) => call.credentials === "include"))).toBe(true);
      // Return to A through a new persisted visit: server-owned history survived.
      await page.evaluate(() => (window as any).commandFixture.holds.clear());
      await retire(page, true, "A");
      await page.getByText("A private saved run", { exact: true }).waitFor();
      expect(await page.locator("#root").textContent()).not.toContain("B private");
    });
  }, 20000
);

it.each([false, true].flatMap(persisted => [false, true].map(reject => ({ persisted, reject }))))(
  "fences retired A queued-drill feedback/refetch without resetting the public review, and B can queue (persisted=$persisted, reject=$reject)",
  async ({ persisted, reject }) => {
    await fixture(async page => {
      await page.getByText("A private saved run", { exact: true }).waitFor();
      await finishScenario(page);
      await page.evaluate(() => {
        (window as any).commandFixture.holds.add("incidentCommand.queueDrill");
        (window as any).commandFixture.holds.add("access.auditMyEntitlements");
      });
      await page.getByRole("button", { name: /Queue simulation/ }).click();
      await calls(page, queuePath, 1);
      const immediate = await retire(page, persisted);
      expect(immediate).toContain("After-action review");
      expect(immediate).toContain("Synthetic record-grounded review");
      expect(immediate).not.toContain("Drill queued");
      await calls(page, identityPath, 2);
      await settle(page, identityPath, "B");
      await calls(page, drillPath, 2);
      const before = await page.evaluate(() => (window as any).commandFixture.calls.length);
      await settle(page, queuePath, "A", reject);
      expect(await page.getByRole("button", { name: /Drill queued/ }).count()).toBe(0);
      expect(await page.getByRole("button", { name: /Queue simulation/ }).isEnabled()).toBe(true);
      expect(await page.evaluate(() => (window as any).commandFixture.calls.length)).toBe(before);
      await page.getByRole("button", { name: /Queue simulation/ }).click();
      await calls(page, queuePath, 2);
      await settle(page, queuePath, "B");
      await page.getByRole("button", { name: /Drill queued/ }).waitFor();
      await calls(page, drillPath, 3);
      const evidence = await page.evaluate(() => (window as any).commandFixture.calls.filter((call: any) => call.path === "incidentCommand.queueDrill")
        .map((call: any) => ({ owner: call.owner, input: call.input, method: call.method, credentials: call.credentials })));
      expect(evidence).toEqual(["A", "B"].map(owner => ({ owner, input: { drillName: "Synthetic next scenario" }, method: "POST", credentials: "include" })));
    });
  }, 20000
);

it("does not retain an offline queue action for reconnect, while a fresh online action works", async () => {
  await fixture(async page => {
    await page.getByText("A private saved run", { exact: true }).waitFor();
    await finishScenario(page);
    await page.evaluate(() => { (window as any).commandFixture.online = false; });
    await page.getByRole("button", { name: /Queue simulation/ }).click();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await calls(page, queuePath, 0);
    expect(await page.getByRole("button", { name: /Drill queued/ }).count()).toBe(0);
    await page.evaluate(() => {
      (window as any).commandFixture.online = true;
      window.dispatchEvent(new Event("online"));
    });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await calls(page, queuePath, 0);
    await page.getByRole("button", { name: /Queue simulation/ }).click();
    await calls(page, queuePath, 1);
    await page.getByRole("button", { name: /Drill queued/ }).waitFor();
    expect(await page.evaluate(() => (window as any).commandFixture.calls.find((call: any) => call.path === "incidentCommand.queueDrill").owner)).toBe("A");
  });
}, 20000);

it.each([false, true].flatMap(persisted => [false, true].map(reject => ({ persisted, reject }))))(
  "does not apply A's delayed review or refetch after retirement, while B can finish the preserved scenario (persisted=$persisted, reject=$reject)",
  async ({ persisted, reject }) => {
    await fixture(async page => {
      await page.getByText("A private saved run", { exact: true }).waitFor();
      await page.evaluate(() => (window as any).commandFixture.holds.add("incidentCommand.debrief"));
      await finishScenario(page, false);
      await calls(page, "incidentCommand.debrief", 1);
      await page.evaluate(() => (window as any).commandFixture.holds.add("access.auditMyEntitlements"));
      const immediate = await retire(page, persisted);
      expect(immediate).toContain("Plant consequence");
      expect(immediate).not.toContain("After-action review");
      await calls(page, identityPath, 2);
      await settle(page, identityPath, "B");
      await calls(page, drillPath, 2);
      const before = await page.evaluate(() => (window as any).commandFixture.calls.length);
      await settle(page, "incidentCommand.debrief", "A", reject);
      expect(await page.getByRole("heading", { name: "After-action review", exact: true }).count()).toBe(0);
      expect(await page.locator("#root").textContent()).not.toContain("Synthetic record-grounded review");
      expect(await page.evaluate(() => (window as any).commandFixture.calls.length)).toBe(before);
      await page.getByRole("button", { name: /Generate after-action review/ }).click();
      await calls(page, "incidentCommand.debrief", 2);
      await settle(page, "incidentCommand.debrief", "B");
      await page.getByRole("heading", { name: "After-action review", exact: true }).waitFor();
      expect(await page.locator("#root").textContent()).toContain("Synthetic record-grounded review");
    });
  }, 20000
);

it.each([false, true])("keeps an anonymous in-progress scenario and decision on identity retirement (persisted=%s)", async persisted => {
  await fixture(async page => {
    await page.getByText("Sign in to track", { exact: false }).waitFor();
    await page.getByRole("button", { name: /Cedar Ridge Storm Response/ }).click();
    const first = await page.evaluate(() => (window as any).commandSteps[0].label);
    await page.getByRole("button", { name: first, exact: false }).click();
    expect(await page.getByText("Plant consequence", { exact: true }).count()).toBe(1);
    const immediate = await retire(page, persisted, "guest");
    expect(immediate).toContain("Incident active");
    expect(immediate).toContain("Plant consequence");
    expect(immediate).toContain(first);
    await calls(page, identityPath, 2);
    expect(await page.getByRole("button", { name: /Advance incident/ }).isEnabled()).toBe(true);
    expect(await page.evaluate(() => (window as any).commandFixture.calls.some((call: any) =>
      ["incidentCommand.getMyHistory", "incidentCommand.getQueuedDrill"].includes(call.path)))).toBe(false);
  }, true);
}, 20000);

for (const persisted of [false, true]) {
  for (const action of ["queueDrill", "debrief", "submitFeedback", "captureEmail"] as const) {
    it(`blocks retired ${action} after the actual batch loader queues it but before HTTP dispatch (persisted=${persisted})`, async () => {
      await fixture(async page => {
        await page.getByText("A private saved run", { exact: true }).waitFor();
        const path = "incidentCommand." + action;
        if (action === "debrief") {
          await holdBatch(page, path);
          await finishScenario(page, false);
        } else {
          await finishScenario(page);
          await holdBatch(page, path);
          if (action === "queueDrill") await page.getByRole("button", { name: /Queue simulation/ }).click();
          else await submitPrivatePanel(page, action === "submitFeedback" ? "feedback" : "email", "A");
        }
        const queued = await queuedBatch(page, path);
        expect(queued.some((operation: any) => operation.path === path)).toBe(true);
        await calls(page, path, 0);
        await retire(page, persisted);
        await releaseBatch(page, path);
        await calls(page, path, 0);
        await expect.poll(() => page.evaluate(() => (window as any).commandFixture.calls.filter((call: any) =>
          call.path === "access.auditMyEntitlements" && call.owner === "B").length)).toBe(1);
        if (action === "debrief") {
          await page.getByRole("button", { name: /Generate after-action review/ }).click();
          await page.getByRole("heading", { name: "After-action review", exact: true }).waitFor();
        } else if (action === "queueDrill") {
          await page.getByRole("button", { name: /Queue simulation/ }).click();
          await page.getByRole("button", { name: /Drill queued/ }).waitFor();
        } else {
          await submitPrivatePanel(page, action === "submitFeedback" ? "feedback" : "email", "B");
        }
        await calls(page, path, 1);
        const evidence = await page.evaluate(path => (window as any).commandFixture.calls.filter((call: any) => call.path === path)
          .map((call: any) => ({ owner: call.owner, input: call.input })), path);
        expect(evidence[0].owner).toBe("B");
        expect(JSON.stringify(evidence)).not.toMatch(/A private feedback marker|a-private@example\.test/);
      });
    }, 30000);
  }
}

it("does not mark a replacement browser session subscribed when A's already-dispatched email result completes", async () => {
  await fixture(async page => {
    await page.getByText("A private saved run", { exact: true }).waitFor();
    await finishScenario(page);
    await page.evaluate(() => (window as any).commandFixture.holds.add("incidentCommand.captureEmail"));
    await submitPrivatePanel(page, "email", "A");
    await calls(page, "incidentCommand.captureEmail", 1);
    await retire(page, false);
    await settle(page, "incidentCommand.captureEmail", "A");
    expect(await page.evaluate(() => localStorage.getItem("echelon_command_subscribed"))).toBeNull();
    await submitPrivatePanel(page, "email", "B");
    await calls(page, "incidentCommand.captureEmail", 2);
    await settle(page, "incidentCommand.captureEmail", "B");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_command_subscribed"))).toBe("true");
  });
}, 30000);

it("establishes a fresh guarded client under StrictMode and permanently retires queued work on ordinary unmount", async () => {
  await fixture(async page => {
    await page.getByText("A private saved run", { exact: true }).waitFor();
    await finishScenario(page);
    await holdBatch(page, queuePath);
    await page.getByRole("button", { name: /Queue simulation/ }).click();
    await queuedBatch(page, queuePath);
    await page.evaluate(() => (window as any).unmountCommand());
    await releaseBatch(page, queuePath);
    await calls(page, queuePath, 0);
    await page.evaluate(() => (window as any).mountCommand());
    await page.getByText("A private saved run", { exact: true }).waitFor();
  }, false, true);
}, 30000);
