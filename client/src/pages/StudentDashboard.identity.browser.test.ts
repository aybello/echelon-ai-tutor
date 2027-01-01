import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { IDENTITY_CHANGE_EVENT_KEY, publishIdentityChange } from "../../../shared/identityChange";

/**
 * Two learners share one browser. The second signs in from another tab, so this
 * tab keeps the first learner's cached answers until it checks again. Nothing
 * about the first learner's passes or history may appear beside the second's name.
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
    bundle: true, minifyWhitespace: true, minifyIdentifiers: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from 'react-dom/client';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { observable } from '@trpc/server/observable';
      import { trpc } from '@/lib/trpc';
      import { watchOtherTabLogout } from '@/lib/logout';
      import StudentDashboard from './client/src/pages/StudentDashboard';
      // The app's own defaults: focus refetches, and nothing here is retried.
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      watchOtherTabLogout(client);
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
      builder.onResolve({ filter: /^react-chartjs-2$|^@\/lib\/trpc$|^@\/hooks\/usePageMeta$|^@\/components\// }, args =>
        ["@/components/EndedPassList", "@/components/FeatureSuggestion", "@/components/PracticeIdentityVerification", "@/components/ui/button", "@/components/ui/dialog"].includes(args.path) ? undefined : { path: args.path, namespace: "fixture" });
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ resolveDir: process.cwd(), contents:
        args.path === "@/lib/trpc" ? `import {createTRPCReact} from '@trpc/react-query'; export const trpc=createTRPCReact();`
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
const historyReads = ["dashboard.myExamOutcome", "dashboard.aiSessionHistory"];
const firstHistory = { id: 17, date: "2026-02-12", summary: "First learner synthetic tutor summary" };
const secondHistory = { id: 23, date: "2026-03-22", summary: "Second learner synthetic tutor summary" };

/** `learner` is whoever the browser's sign-in cookie belongs to right now. */
type Session = { learner: Learner; failIdentity?: boolean; failOAuth?: boolean; oauthUser?: { id: number; email: string; name: string }; passesFor?: Learner; held: Set<string>; release: Map<string, () => void>; calls: string[] };

async function dashboard(run: (page: Page, session: Session) => Promise<void>, {
  width = 1280, height = 900, origin = CANADA, history = false, holdInitialHistory = false,
  // Progress is URL-backed. Use the real router and an explicit course on initial load.
  search = "/dashboard?course=class1-water", failIdentity = false, oauthUser = undefined as Session["oauthUser"], holdOAuth = false,
  passesFor = undefined as Session["passesFor"],
} = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  const session: Session = { learner: first, failIdentity, oauthUser, passesFor, held: new Set([...holdInitialHistory ? historyReads : [], ...holdOAuth ? ["auth.me"] : []]), release: new Map(), calls: [] };
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort("blockedbyclient");
    if (!url.pathname.startsWith("/rpc/")) return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' });
    const name = url.pathname.slice(5);
    session.calls.push(name);
    if (session.failIdentity && name === "dashboardAuth.me") return route.fulfill({ status: 500, body: "synthetic failure" });
    if (session.failOAuth && name === "auth.me") return route.fulfill({ status: 500, body: "synthetic failure" });
    // The server answers from the cookie on the request, not from when it replies.
    const { email, passes, openCourses } = (name === "access.myPassTerms" && session.passesFor) || session.learner;
    if (session.held.has(name)) await new Promise<void>(resolve => {
      // A tab change and a return to the page can trigger overlapping reads.
      const previous = session.release.get(name);
      session.release.set(name, () => { previous?.(); resolve(); });
    });
    const { id, date, summary } = email === first.email ? firstHistory : secondHistory;
    const examDate = date + "T12:00:00Z";
    const sitting = { id, result: "failed", examDate, readinessScoreAtOutcome: null, recordedAt: examDate };
    const data = name === "auth.me" ? session.oauthUser ?? null
      : name === "dashboardAuth.me" ? { email }
      : history && name === "dashboard.myExamOutcome" ? { ...sitting, sittings: [sitting] }
      : history && name === "dashboard.aiSessionHistory" ? [{ id, examType: "class1-water", sessionStart: examDate, messageCount: 2, topicsCovered: "", summary }]
      : name === "access.myPassTerms" ? { learner: session.oauthUser ? `user:${session.oauthUser.id}` : `email:${email}`, passes, openCourses, sharedCourses: [] }
      : name === "access.auditMyEntitlements" ? { email, unlockedExamTypes: openCourses }
      : ["dailyActivity", "recentSessions", "courseBreakdown", "difficultyBreakdown", "aiSessionHistory", "revisionPlan"].some(part => name.endsWith(part)) ? []
      : null;
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(data) }).catch(() => undefined);
  });
  try {
    await page.goto(origin + search);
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

function historyRows(page: Page, learner: typeof firstHistory) {
  return [page.getByText("Did not pass · " + learner.date, { exact: true }), page.getByText(learner.summary, { exact: true })];
}

async function openHistory(page: Page, learner: typeof firstHistory) {
  await page.getByRole("button", { name: "Quiz progress and tutor history", exact: true }).click();
  for (const row of historyRows(page, learner)) await row.waitFor();
  expect(new URL(page.url()).searchParams.get("view")).toBe("progress");
}

async function expectFirstHistoryGone(page: Page) {
  for (const row of historyRows(page, firstHistory)) expect(await row.count()).toBe(0);
}

async function changeInAnotherTab(page: Page, session: Session) {
  const other = await page.context().newPage();
  await other.goto(page.url());
  session.learner = second;
  await other.evaluate(publishIdentityChange, IDENTITY_CHANGE_EVENT_KEY);
}

describe("the dashboard after another learner signs in from a second tab", () => {
  it("does not reuse a result link choice for a different verified learner", async () => {
    await dashboard(async (page, session) => {
      await greeting(page, "first").waitFor();
      const result = page.getByRole("combobox", { name: "Result", exact: true });
      await expect.poll(() => result.inputValue()).toBe("passed");
      await returnToTab(page);
      await greeting(page, "first").waitFor();
      expect(await result.inputValue()).toBe("passed");
      await page.reload();
      await page.addScriptTag({ content: script });
      await greeting(page, "first").waitFor();
      expect(await result.inputValue()).toBe("passed");
      await changeInAnotherTab(page, session);
      await greeting(page, "second").waitFor();
      await page.getByRole("button", { name: "Quiz progress and tutor history", exact: true }).click();
      expect(await result.inputValue()).toBe("");
      await page.getByLabel("Official exam date", { exact: true }).fill("2026-01-07");
      expect(await page.getByRole("button", { name: "Save Result", exact: true }).isDisabled()).toBe(true);
      expect(session.calls).not.toContain("dashboard.reportExamOutcome");
      await page.reload();
      await page.addScriptTag({ content: script });
      await greeting(page, "second").waitFor();
      if (!(await result.count())) await page.getByRole("button", { name: "Quiz progress and tutor history", exact: true }).click();
      expect(await result.inputValue()).toBe("");
    }, { search: "/dashboard?course=class1-water&examResult=passed" });
  }, 15000);

  it("keeps a verified OAuth learner's dashboard available if the separate email lookup fails", async () => {
    await dashboard(async page => {
      await greeting(page, "OAuth").waitFor();
      await expiry(page).waitFor();
      await renewal(page).waitFor();
      expect(await page.getByRole("button", { name: "Try again", exact: true }).count()).toBe(0);
    }, { failIdentity: true, oauthUser: { id: 17, email: "oauth@echelon.test", name: "OAuth Learner" } });
  });

  it("renders a verified OAuth learner when both identity lookups succeed", async () => {
    await dashboard(async page => {
      await greeting(page, "OAuth").waitFor();
    }, { oauthUser: { id: 17, email: "oauth@echelon.test", name: "OAuth Learner" } });
  });

  it("hides learner details while the higher-priority OAuth identity is pending", async () => {
    await dashboard(async (page, session) => {
      await expect.poll(() => session.release.has("auth.me")).toBe(true);
      expect(await greeting(page, "first").count()).toBe(0);
      expect(await renewal(page).count()).toBe(0);
      session.held.delete("auth.me");
      session.release.get("auth.me")!();
      await greeting(page, "OAuth").waitFor();
    }, { oauthUser: { id: 17, email: "oauth@echelon.test", name: "OAuth Learner" }, holdOAuth: true });
  });

  it("does not fall back to the email identity after an OAuth lookup fails", async () => {
    await dashboard(async (page, session) => {
      session.failOAuth = true;
      await returnToTab(page);
      await page.getByRole("button", { name: "Try again", exact: true }).waitFor();
      expect(await greeting(page, "first").count()).toBe(0);
      expect(await greeting(page, "OAuth").count()).toBe(0);
    }, { oauthUser: { id: 17, email: "oauth@echelon.test", name: "OAuth Learner" } });
  });

  it("keeps history hidden after a failed identity check and recovers on retry", async () => {
    await dashboard(async (page, session) => {
      await openHistory(page, firstHistory);
      session.failIdentity = true;
      await changeInAnotherTab(page, session);
      const retry = page.getByRole("button", { name: "Try again", exact: true });
      await retry.waitFor();
      await expectFirstHistoryGone(page);
      session.failIdentity = false;
      await retry.click();
      await greeting(page, "second").waitFor();
      await openHistory(page, secondHistory);
      await expectFirstHistoryGone(page);
    }, { history: true });
  });

  it("keeps the dashboard suggestion open for the current learner and clears it on a switch", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      const suggest = page.getByRole("button", { name: "Suggest an improvement" });
      await suggest.click();
      const field = page.getByLabel("What should we add or improve?");
      await field.fill("First learner draft");
      await paint(page);
      expect(await field.inputValue()).toBe("First learner draft");
      await changeInAnotherTab(page, session);
      await greeting(page, "second").waitFor();
      expect(await field.count()).toBe(0);
      await suggest.click();
      expect(await field.inputValue()).toBe("");
      expect(session.calls).not.toContain("featureRequests.submit");
    });
  });

  it("preserves an exam draft after rechecking the same learner and clears it for another learner", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      const progress = page.getByRole("button", { name: "Quiz progress and tutor history", exact: true });
      await progress.click();
      const date = page.getByLabel("Official exam date", { exact: true });
      await date.fill("2026-01-07");
      session.held.add("dashboardAuth.me");
      await returnToTab(page);
      await expect.poll(() => session.release.has("dashboardAuth.me")).toBe(true);
      await expect.poll(() => date.count()).toBe(0);
      session.held.clear();
      session.release.get("dashboardAuth.me")!();
      await greeting(page, "first").waitFor();
      expect(await date.inputValue()).toBe("2026-01-07");
      await changeInAnotherTab(page, session);
      await greeting(page, "second").waitFor();
      await progress.click();
      expect(await date.inputValue()).toBe("");
      expect(session.calls).not.toContain("dashboard.reportExamOutcome");
    });
  });

  it("hides history during identity checks and loads the new learner's history without a focus event", async () => {
    await dashboard(async (page, session) => {
      await renewal(page).waitFor();
      await openHistory(page, firstHistory);
      session.held.add("dashboardAuth.me");
      await changeInAnotherTab(page, session);
      await expect.poll(() => session.release.has("dashboardAuth.me")).toBe(true);
      await expect.poll(() => renewal(page).count()).toBe(0);
      await expectFirstHistoryGone(page);
      session.held.clear();
      session.release.get("dashboardAuth.me")!();
      await greeting(page, "second").waitFor();
      await openHistory(page, secondHistory);
      await expectFirstHistoryGone(page);
    }, { history: true });
  });

  it("does not show old history on return to a tab while the new learner's history is slow", async () => {
    await dashboard(async (page, session) => {
      await openHistory(page, firstHistory);
      for (const name of historyReads) session.held.add(name);
      await changeInAnotherTab(page, session);
      await page.bringToFront();
      await returnToTab(page);
      await greeting(page, "second").waitFor();
      await page.getByRole("button", { name: "Quiz progress and tutor history", exact: true }).click();
      await expect.poll(() => historyReads.every(name => session.release.has(name))).toBe(true);
      await expectFirstHistoryGone(page);
      session.held.clear();
      for (const name of historyReads) session.release.get(name)!();
      await openHistory(page, secondHistory);
      await expectFirstHistoryGone(page);
    }, { history: true, origin: US, width: 390, height: 844 });
  });

  it("ignores late exam and tutor history for the previous learner", async () => {
    await dashboard(async (page, session) => {
      await greeting(page, "first").waitFor();
      await expect.poll(() => historyReads.every(name => session.release.has(name))).toBe(true);
      session.held.clear();
      await changeInAnotherTab(page, session);
      await greeting(page, "second").waitFor();
      await openHistory(page, secondHistory);
      const late = historyReads.map(name => page.waitForResponse(response => response.url().endsWith("/rpc/" + name)).then(response => response.finished()));
      for (const name of historyReads) session.release.get(name)!();
      await Promise.all(late);
      await paint(page);
      await expectFirstHistoryGone(page);
      for (const row of historyRows(page, secondHistory)) expect(await row.isVisible()).toBe(true);
    }, { history: true, holdInitialHistory: true });
  });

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
      await greeting(page, "first").waitFor();
      await expect.poll(() => session.calls.filter(name => name === "access.myPassTerms").length).toBeGreaterThan(0);
      await page.waitForTimeout(200);
      expect(await page.getByText(/ended on/).count()).toBe(0);
      // One more try, then it waits for the next account check instead of asking forever.
      expect(session.calls.filter(name => name === "access.myPassTerms").length).toBeLessThanOrEqual(2);
    }, { passesFor: { ...second, passes: [ENDED] } });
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
