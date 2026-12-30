import { existsSync, readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real CoursePassClaim, PersonalBillingSession, query clients, identity watcher,
// tRPC batch loader and transport. No server, customer data or live requests.
let browser: Browser;
let html: string;
const origin = "https://course-pass-fixture.test";
const activatePath = "teamFlex.activateLicence";
const claimPath = "teamFlex.claimInvitation";
const extensionPath = "teamFlex.createRetakeExtensionCheckout";
const recoveryPath = "teamFlex.recoverRetakeExtensionCheckout";
type Scenario = "activate" | "claim" | "extension" | "newPair" | "resumePair";
const modules: Record<string, string> = {
  "@/components/LandingNav": "export default ()=>null;",
  "@/lib/learnerActivityPreference": "export const learnerActivityPreference=()=> 'off';",
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "claim-retirement.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Toaster} from 'sonner';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import CoursePassClaim from '@/pages/CoursePassClaim';
      const cache=new QueryClient();
      const client=trpc.createClient({links:createAppTrpcLinks()});
      createRoot(document.getElementById('root')).render(
        <trpc.Provider client={client} queryClient={cache}>
          <QueryClientProvider client={cache}><CoursePassClaim/><Toaster/></QueryClientProvider>
        </trpc.Provider>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "claim-retirement-fixture", setup(builder) {
      builder.onLoad({ filter: /[/\\]@trpc[/\\]client[/\\]dist[/\\]httpBatchLink-[^/\\]+\.mjs$/ }, args => {
        const source = readFileSync(args.path, "utf8");
        const dispatch = "setTimeout(dispatch)";
        if (source.split(dispatch).length !== 2) throw new Error("Installed tRPC batch-loader changed; update the precise fixture latch");
        // Same latch as IncidentCommand.identity.browser.test: delay only the
        // dispatch timer AFTER pendingItems.push, retaining real cancellation.
        return { loader: "js", contents: source.replace(dispatch,
          "window.claimFixture.scheduleBatch(dispatch, pendingItems)") };
      });
      builder.onResolve({ filter: /^@\// }, args => Object.hasOwn(modules, args.path)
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
  browser = await chromium.launch({ executablePath, timeout: 15000 });
}, 30000);
afterAll(async () => { await browser?.close(); }, 10000);

async function fixture(scenario: Scenario, run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(5000);
  const errors: string[] = [];
  const unexpectedNavigations: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const url = origin + "/course-pass/claim" + (scenario === "claim" ? "?token=" + "a".repeat(64) : "");
  try {
    await page.addInitScript(scenario => {
      const w = window as any;
      const state: any = w.claimFixture = {
        owner: "A", calls: [], batchHolds: new Set(), batches: [],
        status: { A: scenario === "claim" ? "invited" : scenario === "activate" ? "assigned" : "active", B: "assigned" },
        scheduleBatch(dispatch: () => void, items: any[]) {
          return setTimeout(() => {
            if (!items.some(item => state.batchHolds.has(item.key.path))) return dispatch();
            const batch = {
              operations: items.map(item => ({ path: item.key.path, input: item.key.input })),
              released: false,
              release() { batch.released = true; dispatch(); },
            };
            state.batches.push(batch);
          }, 0);
        },
      };
      // Isolated network namespaces may report offline; the synthetic transport
      // is online, so these tests exercise actual dispatch, not paused mutations.
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
      w.fetch = async (url: string, init: RequestInit = {}) => {
        const parsed = new URL(String(url), location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
        const owner = state.owner;
        const id = owner === "A" ? 11 : 22;
        const responses = await Promise.all(paths.map(async (path, index) => {
          const call: any = { path, owner, input: payload[index]?.json, method: init.method, credentials: init.credentials, settled: false };
          state.calls.push(call);
          let json: any;
          if (path === "dashboardAuth.me") json = { email: owner.toLowerCase() + "@example.test" };
          else if (path === "teamFlex.getInvitation") json = {
            licenceId: id, courseName: owner + " private operator pass", termMonths: 6,
          };
          else if (path === "teamFlex.myLicences") json = [{
            id, courseName: owner + " private operator pass", status: state.status[owner],
            courseKey: owner === "A" ? "us-class1-water" : "us-texas-class-d-water",
            mockExamPath: owner === "A" ? "/us-class1-water-mock" : "/us-texas-class-d-water-mock",
            termMonths: 6, activationDeadline: "2099-01-01T00:00:00Z", accessEndsAt: "2099-07-01T00:00:00Z",
          }];
          else if (path === "teamFlex.getRetakeExtensionEligibility") json = {
            eligible: owner === "A" && scenario !== "resumePair", priceCents: 4900, pendingCheckout: scenario === "resumePair",
          };
          else if (path === "teamFlex.activateLicence" || path === "teamFlex.claimInvitation") {
            state.status[owner] = path === "teamFlex.activateLicence" ? "active" : "assigned";
            json = { licenceId: id };
          } else if (path === "teamFlex.createRetakeExtensionCheckout" || path === "teamFlex.recoverRetakeExtensionCheckout") {
            // Deliberately ignore AbortSignal: already-dispatched success can
            // arrive after unmount. A finite watchdog prevents a hung fixture.
            json = await new Promise((resolve, reject) => {
              const timer = setTimeout(() => reject(new Error("Held extension response was not released")), 10000);
              call.release = (licenceId = id) => {
                clearTimeout(timer);
                const url = scenario === "extension" ? location.origin + "/old-checkout?session_id=cs_old_A" : "#open";
                resolve({ state: "open", licenceId, url });
              };
            });
          } else throw new Error("Unexpected synthetic RPC: " + path);
          if (path === "teamFlex.myLicences" && (scenario === "newPair" || scenario === "resumePair")) {
            json.push({ ...json[0], id: 33, status: "expired", courseName: "Second pass" });
          }
          call.settled = true;
          return { result: { data: { json } } };
        }));
        return new Response(JSON.stringify(responses), { headers: { "content-type": "application/json" } });
      };
    }, scenario);
    await page.route("**/*", route => {
      if (route.request().isNavigationRequest()) {
        if (route.request().url() === url) return route.fulfill({ body: html, contentType: "text/html" });
        unexpectedNavigations.push(route.request().url());
      }
      return route.abort();
    });
    await page.goto(url);
    await run(page);
    expect(page.url()).toBe(url);
    expect(unexpectedNavigations).toEqual([]);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

async function settleBrowser(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

async function changeAccount(page: Page) {
  const immediate = await page.evaluate(() => {
    (window as any).claimFixture.owner = "B";
    // Deliver the identity hint in this tab/task, not by navigating or remounting
    // the fixture root. The real watcher synchronously retires its generation.
    window.dispatchEvent(new StorageEvent("storage", {
      key: "echelon.identity-change.event", newValue: "b".repeat(32),
    }));
    return document.body.innerText;
  });
  expect(immediate).not.toMatch(/A private operator pass|a@example\.test|Claim Course Pass|Activate Course|Retake Extension/);
  await page.getByText("B private operator pass", { exact: true }).waitFor();
}

for (const scenario of ["activate", "claim"] as const) {
  it(`retires queued Course Pass ${scenario} before final transport dispatch on a same-tab identity hint`, async () => {
    await fixture(scenario, async page => {
      const path = scenario === "activate" ? activatePath : claimPath;
      await page.getByText("A private operator pass", { exact: true }).waitFor();
      await page.evaluate(path => (window as any).claimFixture.batchHolds.add(path), path);
      await page.getByRole("button", { name: scenario === "activate" ? "Activate Course" : "Claim Course Pass", exact: true }).click();
      await page.waitForFunction(path => (window as any).claimFixture.batches.some((batch: any) =>
        batch.operations.some((op: any) => op.path === path)), path);
      const queued = await page.evaluate(path => {
        const state = (window as any).claimFixture;
        return { operations: state.batches[0].operations, calls: state.calls.filter((call: any) => call.path === path) };
      }, path);
      expect(queued.operations).toEqual([{ path, input: scenario === "activate" ? { licenceId: 11 } : { token: "a".repeat(64) } }]);
      expect(queued.calls).toEqual([]);
      await changeAccount(page);
      await page.evaluate(path => {
        const state = (window as any).claimFixture;
        state.batchHolds.delete(path);
        state.batches[0].release();
      }, path);
      await settleBrowser(page);
      expect(await page.evaluate(path => (window as any).claimFixture.calls.filter((call: any) => call.path === path), path)).toEqual([]);
      expect(await page.locator("body").innerText()).not.toMatch(/A private operator pass|a@example\.test|Course Pass claimed|Course activated/);
      // Positive control: the new lifetime can dispatch only its own explicit action.
      await page.getByRole("button", { name: "Activate Course", exact: true }).click();
      await page.getByRole("link", { name: "Take a Mock Exam" }).waitFor();
      expect(await page.getByRole("link", { name: "Take a Mock Exam" }).getAttribute("href")).toBe("/us-texas-class-d-water-mock");
      expect(await page.evaluate(() => (window as any).claimFixture.calls
        .filter((call: any) => ["teamFlex.activateLicence", "teamFlex.claimInvitation"].includes(call.path))
        .map((call: any) => ({ path: call.path, owner: call.owner, input: call.input, method: call.method, credentials: call.credentials }))))
        .toEqual([{ path: activatePath, owner: "B", input: { licenceId: 22 }, method: "POST", credentials: "include" }]);
    });
  }, 20000);
}

it("ignores an already-dispatched extension success after account change without redirecting or restoring old pass state", async () => {
  await fixture("extension", async page => {
    await page.getByRole("button", { name: /Buy 90-day Retake Extension/ }).click();
    await page.waitForFunction(() => (window as any).claimFixture.calls.some((call: any) =>
      call.path === "teamFlex.createRetakeExtensionCheckout" && !!call.release));
    expect(await page.evaluate(() => (window as any).claimFixture.calls
      .filter((call: any) => call.path === "teamFlex.createRetakeExtensionCheckout")
      .map((call: any) => ({ owner: call.owner, input: call.input, method: call.method, settled: call.settled }))))
      .toEqual([{ owner: "A", input: { licenceId: 11 }, method: "POST", settled: false }]);
    await changeAccount(page);
    const readsBefore = await page.evaluate(() => (window as any).claimFixture.calls.filter((call: any) => call.path === "teamFlex.myLicences").length);
    await page.evaluate(() => (window as any).claimFixture.calls.find((call: any) =>
      call.path === "teamFlex.createRetakeExtensionCheckout").release());
    await page.waitForFunction(() => (window as any).claimFixture.calls.find((call: any) =>
      call.path === "teamFlex.createRetakeExtensionCheckout").settled);
    await settleBrowser(page);
    expect(await page.locator("body").innerText()).not.toMatch(/A private operator pass|a@example\.test|Retake Extension|Opening secure checkout|cs_old_A/);
    expect(await page.locator('a[href*="us-class1-water"], a[href*="cs_old_A"]').count()).toBe(0);
    expect(await page.getByText("B private operator pass", { exact: true }).count()).toBe(1);
    expect(await page.getByRole("button", { name: "Activate Course", exact: true }).isEnabled()).toBe(true);
    expect(await page.evaluate(() => (window as any).claimFixture.calls.filter((call: any) => call.path === "teamFlex.myLicences").length)).toBe(readsBefore);
    expect(await page.evaluate(path => (window as any).claimFixture.calls.filter((call: any) => call.path === path).length, extensionPath)).toBe(1);
    // fixture also asserts the original URL and zero attempted checkout navigations.
  });
}, 20000);

for (const scenario of ["newPair", "resumePair"] as const) {
  it(`locks the picker and checks the returned pass before navigating for ${scenario}`, async () => {
    await fixture(scenario, async page => {
      const path = scenario === "newPair" ? extensionPath : recoveryPath;
      const picker = page.getByLabel("Choose a Course Pass");
      const action = page.getByRole("button", { name: /Buy 90-day Retake Extension|Check and resume checkout/ });
      await picker.selectOption("11");
      for (const licenceId of [33, 11]) {
        await action.click();
        await page.waitForFunction(path => (window as any).claimFixture.calls.some((call: any) =>
          call.path === path && !call.settled && !!call.release), path);
        expect(await picker.isDisabled()).toBe(true);
        expect(await page.getByRole("button", { name: /Checking…|Opening secure checkout…/ }).isDisabled()).toBe(true);
        await page.evaluate(({ path, licenceId }) => (window as any).claimFixture.calls.find((call: any) =>
          call.path === path && !call.settled).release(licenceId), { path, licenceId });
        if (licenceId === 33) {
          await page.getByText(/Your Course Pass could not be confirmed/).waitFor();
          await action.waitFor();
          expect(await picker.inputValue()).toBe("11");
          expect(await picker.isEnabled()).toBe(true);
          expect(page.url()).toBe(origin + "/course-pass/claim");
        } else {
          await page.waitForURL(url => url.hash === "#open");
          await page.evaluate(() => history.replaceState(null, "", location.pathname));
        }
      }
    });
  }, 20000);
}
