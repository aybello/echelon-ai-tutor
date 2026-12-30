import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";

/**
 * Two learners share one browser. The second signs in from another tab, so this
 * tab keeps the first learner's cached answers until it checks again. Nothing
 * about the first learner's passes may stay on screen beside the second's name.
 */
let browser: Browser;
let script: string;
const CANADA = "https://echeloninstitute.ca", US = "https://www.echelonpass.com";

/** Everything around the dashboard is drawn as nothing, under the names the page imports. */
const source = readFileSync("client/src/pages/StudentDashboard.tsx", "utf8");
function stub(path: string) {
  const names = [...source.matchAll(/import\s+([^;"]+?)\s+from\s+"([^"]+)"/g)].filter(match => match[2] === path)
    .flatMap(match => match[1].match(/\{([^}]*)\}/)?.[1].split(",") ?? []).map(name => name.trim().split(/\s+as\s+/)[0]).filter(name => name && !name.startsWith("type "));
  return `export default ()=>null;${names.map(name => `export const ${name}=()=>null;`).join("")}`;
}

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from 'react-dom/client';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { observable } from '@trpc/server/observable';
      import { trpc } from '@/lib/trpc';
      import StudentDashboard from './client/src/pages/StudentDashboard';
      // The app's own defaults: focus refetches, and nothing here is retried.
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const rpc = trpc.createClient({ links: [() => ({ op }) => observable(observer => {
        let active = true;
        fetch('/rpc/' + op.path, { method: 'POST' })
          .then(async response => { if (!response.ok) throw new Error('Synthetic failure'); return response.json(); })
          .then(data => { if (active) { observer.next({ result: { data } }); observer.complete(); } }, error => { if (active) observer.error(error); });
        return () => { active = false; };
      })] });
      createRoot(document.getElementById('root')).render(
        <trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}><StudentDashboard/></QueryClientProvider></trpc.Provider>);
    ` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "synthetic-dashboard", setup(builder) {
      builder.onResolve({ filter: /^wouter$|^react-chartjs-2$|^@\/lib\/trpc$|^@\/hooks\/usePageMeta$|^@\/components\// }, args =>
        args.path === "@/components/EndedPassList" ? undefined : { path: args.path, namespace: "fixture" });
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ resolveDir: process.cwd(), contents:
        args.path === "@/lib/trpc" ? `import {createTRPCReact} from '@trpc/react-query'; export const trpc=createTRPCReact();`
        : args.path === "wouter" ? `export const Redirect=()=>null; export const useSearch=()=>'course=class1-water'; export const useLocation=()=>['/dashboard',()=>{}];`
        : stub(args.path) }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });

type Pass = { productKey: string; endsAt: string | null; state: "active" | "ended" };
type Learner = { email: string; passes: Pass[]; openCourses: string[] };
const ENDED = { productKey: "oit", endsAt: "2026-06-15T12:00:00Z", state: "ended" } as const;
const first: Learner = { email: "first.learner@echelon.test", openCourses: ["class1-water"],
  passes: [{ productKey: "class1-water", endsAt: "2031-03-03T12:00:00Z", state: "active" }, ENDED] };
const second: Learner = { email: "second.learner@echelon.test", passes: [], openCourses: ["class1-water"] };

/** `learner` is whoever the browser's sign-in cookie belongs to right now. */
type Session = { learner: Learner; passesFor?: Learner; held: Set<string>; release: Map<string, () => void>; calls: string[] };

async function dashboard(run: (page: Page, session: Session) => Promise<void>, { width = 1280, height = 900, origin = CANADA } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  const session: Session = { learner: first, held: new Set(), release: new Map(), calls: [] };
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort("blockedbyclient");
    if (!url.pathname.startsWith("/rpc/")) return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' });
    const name = url.pathname.slice(5);
    session.calls.push(name);
    // The server answers from the cookie on the request, not from when it replies.
    const { email, passes, openCourses } = (name === "access.myPassTerms" && session.passesFor) || session.learner;
    if (session.held.has(name)) await new Promise<void>(resolve => session.release.set(name, resolve));
    const data = name === "dashboardAuth.me" ? { email }
      : name === "access.myPassTerms" ? { learner: `email:${email}`, passes, openCourses, sharedCourses: [] }
      : name === "access.auditMyEntitlements" ? { email, unlockedExamTypes: openCourses }
      : ["dailyActivity", "recentSessions", "courseBreakdown", "difficultyBreakdown", "aiSessionHistory", "revisionPlan"].some(part => name.endsWith(part)) ? []
      : null;
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(data) }).catch(() => undefined);
  });
  try {
    await page.goto(origin);
    await page.addScriptTag({ content: script });
    await run(page, session);
    expect(errors).toEqual([]);
  } catch (error) {
    // A page that crashed explains more than the timeout it caused.
    throw errors.length ? new Error(errors.join("\n"), { cause: error }) : error;
  } finally {
    session.release.forEach(release => release());
    await context.close();
  }
}

const greeting = (page: Page, name: string) => page.getByRole("heading", { level: 1, name: new RegExp(`Welcome back, ${name}`) });
const renewal = (page: Page) => page.getByText("ended on June 15, 2026", { exact: false });
const expiry = (page: Page) => page.getByText("access until March 3, 2031", { exact: false });
const returnToTab = (page: Page) => page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange", { bubbles: true })); });
const paint = (page: Page) => page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

describe("the dashboard after another learner signs in from a second tab", () => {
  it.each([
    ["Canada", "desktop", CANADA, 1280, 900, "oit", "CA$"], ["Canada", "phone", CANADA, 390, 844, "oit", "CA$"],
    ["the US", "desktop", US, 1280, 900, "wpi-class1-wastewater", "US$"], ["the US", "phone", US, 390, 844, "wpi-class1-wastewater", "US$"],
  ])("shows none of the first learner's passes in %s on %s", async (_, __, origin, width, height, productKey, currency) => {
    await dashboard(async (page, session) => {
      session.learner = { ...first, passes: [first.passes[0], { ...ENDED, productKey }] };
      await greeting(page, "first").waitFor();
      await renewal(page).waitFor();
      await expiry(page).waitFor();
      expect(await page.getByRole("link", { name: /^Renew for 12 months/ }).textContent()).toContain(currency);
      // No logout, and this tab never hears about the change.
      session.learner = second;
      await returnToTab(page);
      await greeting(page, "second").waitFor();
      await paint(page);
      expect(await renewal(page).count()).toBe(0);
      expect(await expiry(page).count()).toBe(0);
    }, { origin, width, height });
  });

  it("hides them while the new sign-in is still being confirmed", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      session.learner = second;
      session.held.add("dashboardAuth.me");
      await returnToTab(page);
      await expect.poll(() => session.release.has("dashboardAuth.me")).toBe(true);
      await expect.poll(() => renewal(page).count()).toBe(0);
      expect(await expiry(page).count()).toBe(0);
    });
  });

  it("hides them at once when another tab announces the change", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      session.learner = second;
      session.held.add("dashboardAuth.me");
      await page.evaluate(() => {
        const channel = new BroadcastChannel("echelon.identity-change.event");
        channel.postMessage("0123456789abcdef0123456789abcdef");
        channel.close();
      });
      await expect.poll(() => session.release.has("dashboardAuth.me")).toBe(true);
      await expect.poll(() => renewal(page).count()).toBe(0);
      session.held.clear();
      session.release.get("dashboardAuth.me")!();
      await greeting(page, "second").waitFor();
      await paint(page);
      expect(await renewal(page).count()).toBe(0);
    });
  });

  it("drops an answer for the first learner that arrives after the second is confirmed", async () => {
    await dashboard(async (page, session) => {
      session.held.add("access.myPassTerms");
      await greeting(page, "first").waitFor();
      await expect.poll(() => session.release.has("access.myPassTerms")).toBe(true);
      const late = session.release.get("access.myPassTerms")!;
      session.held.clear();
      session.learner = second;
      await returnToTab(page);
      await greeting(page, "second").waitFor();
      late();
      await page.waitForTimeout(150);
      expect(await renewal(page).count()).toBe(0);
      expect(await expiry(page).count()).toBe(0);
    });
  });

  it("asks again and then shows the second learner their own ended pass", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      session.learner = { ...second, passes: [{ productKey: "wqa", endsAt: "2026-08-20T12:00:00Z", state: "ended" }] };
      await returnToTab(page);
      await greeting(page, "second").waitFor();
      await page.getByText("ended on August 20, 2026", { exact: false }).waitFor();
      expect(await renewal(page).count()).toBe(0);
    });
  });

  it("shows nobody's passes when the answer belongs to someone other than the name on screen", async () => {
    await dashboard(async (page, session) => {
      // The sign-in changed between two requests: this page still greets the first learner.
      session.passesFor = { ...second, passes: [ENDED] };
      await greeting(page, "first").waitFor();
      await expect.poll(() => session.calls.filter(name => name === "access.myPassTerms").length).toBeGreaterThan(0);
      await page.waitForTimeout(200);
      expect(await page.getByText(/ended on/).count()).toBe(0);
      // One more try, then it waits for the next account check instead of asking forever.
      expect(session.calls.filter(name => name === "access.myPassTerms").length).toBeLessThanOrEqual(2);
    });
  });

  it("brings the same learner's passes back after an ordinary return to the tab", async () => {
    await dashboard(async page => {
      await renewal(page).waitFor();
      await returnToTab(page);
      await paint(page);
      await renewal(page).waitFor();
      await expiry(page).waitFor();
    });
  });
});
