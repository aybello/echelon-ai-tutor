import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

import { RECRUITMENT_CONSENT_VERSION, type RecruitmentCandidateView } from "@shared/recruitmentAssessment";

// Mount the real page, observer and tRPC transport. All responses and writes
// are synthetic. Unexpected requests are aborted without a network fallback.
let browser: Browser;
let html: string;
const assignmentId = "11111111-1111-4111-8111-111111111111";
const url = "https://assessment.example.test/recruitment/" + assignmentId;
beforeAll(async () => {
  const modules: Record<string, string> = {
    "@/components/SiteNav": 'export const ECHELON_LOGO_URL = "";',
    "@/components/FeedbackModal": "export default () => null;",
    "@/hooks/usePageMeta": "export const usePageMeta = () => {};",
    "@/lib/learnerActivityPreference": 'export const learnerActivityPreference = () => "off";',
  };
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
      import {trpc} from "@/lib/trpc";
      import {createAppTrpcLinks} from "@/lib/trpcLinks";
      import RecruitmentAssessment from "@/pages/RecruitmentAssessment";
      const client = trpc.createClient({links: createAppTrpcLinks()});
      const cache = new QueryClient();
      createRoot(document.getElementById("root")).render(
        <trpc.Provider client={client} queryClient={cache}>
          <QueryClientProvider client={cache}><RecruitmentAssessment/></QueryClientProvider>
        </trpc.Provider>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "assessment-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => Object.hasOwn(modules, args.path)
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: modules[args.path] }));
    } }],
  });
  html = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>' +
    bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + "</script>";
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });

it.each([390, 1280])("restores the question after tab suspension at %ipx with one authorized read", async width => {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const start = Date.now();
  const paths: string[] = [];
  try {
    await page.route("**/*", route => {
      const request = route.request();
      if (request.url() === url) return route.fulfill({ contentType: "text/html", body: html });
      const path = new URL(request.url()).pathname;
      paths.push(path);
      if (path !== "/api/trpc/recruitment.candidateGet") return route.abort();
      if (paths.length === 2 && width === 390) return route.abort();
      const json = {
        assignmentId, title: "Synthetic fixture", orgName: "Example", courseLabel: "Class 2 Water",
        modules: ["Treatment"], questionCount: 2, timeLimitMinutes: 5, expiresAtMs: start + 900000,
        deadlineMs: start + 300000, serverNowMs: start + (paths.length > 1 ? 90000 : 0),
        startedAtMs: start, submittedAtMs: null, status: "active", revision: 7,
        notice: "Synthetic", answers: { q2: 1 },
        questions: [1, 2].map(n => ({
          id: "q" + n, module: "Treatment", prompt: "Synthetic prompt " + n, options: ["First", "Second"],
        })),
      };
      return route.fulfill({ json: [{ result: { data: { json } } }] });
    });
    await page.goto(url);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const prompt = page.getByRole("heading", { name: "Synthetic prompt 2" });
    await prompt.waitFor();
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await prompt.waitFor({ state: "detached" });
    expect(paths).toHaveLength(1);
    await page.evaluate(() => {
      Reflect.deleteProperty(document, "visibilityState");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    if (width === 390) {
      const retry = page.getByRole("button", { name: "Try again" });
      await retry.waitFor();
      expect(paths).toHaveLength(2);
      expect(await prompt.count()).toBe(0);
      await retry.click();
    }
    await prompt.waitFor();
    expect(await page.getByRole("radio", { name: "Second" }).isChecked()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/03:(?:30|2\d)/);
    expect(paths).toEqual(Array(width === 390 ? 3 : 2).fill("/api/trpc/recruitment.candidateGet"));
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}, 20000);

// Server time moves between responses, independent of the browser's wall clock.
const started = Date.UTC(2026, 10, 15, 12);
const deadline = started + 300_000;
const positionKey = "recruitment:cursor:v1:" + assignmentId;
function timedView(elapsed: number, saved = true): RecruitmentCandidateView {
  const active = elapsed >= 0 && started + elapsed < deadline;
  return {
    assignmentId, title: "Timed fixture", orgName: "Example", courseLabel: "Class 2 Water",
    modules: ["Treatment"], difficultyMode: "mixed", questionCount: 5, timeLimitMinutes: 5,
    expiresAtMs: started + 900_000, deadlineMs: elapsed < 0 ? started + 900_000 : deadline,
    serverNowMs: started + elapsed, startedAtMs: elapsed < 0 ? null : started,
    submittedAtMs: started + elapsed >= deadline ? deadline : null,
    status: elapsed < 0 ? "invited" : active ? "active" : "timed_out",
    revision: elapsed < 0 ? 0 : !active ? 3 : saved ? 2 : 1,
    notice: "Synthetic fixture", answers: active && saved ? { q2: 1 } : {},
    questions: active ? [1, 2, 3, 4, 5].map(n => ({
      id: "q" + n, module: "Treatment", prompt: "Timed question " + n, options: ["First", "Second"],
    })) : [],
  };
}

type Reply = RecruitmentCandidateView | "network" | "500" | "403";
const read = { method: "GET", path: "/api/trpc/recruitment.candidateGet", input: { assignmentId } };

const home = new URL("/", url).href;

async function timedJourney(replies: Reply[], run: (page: Page, requests: unknown[]) => Promise<void>, entry = url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  const requests: unknown[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.route("**/*", route => {
      const request = route.request();
      if (request.url() === url) return route.fulfill({ contentType: "text/html", body: html });
      if (request.url() === home && request.isNavigationRequest()) {
        return route.fulfill({ contentType: "text/html", body: `<a href="${url}">Open assessment</a>` });
      }
      const target = new URL(request.url());
      if (target.origin !== new URL(url).origin || !/^\/api\/trpc\/recruitment\.(candidateGet|start|saveAnswer)$/.test(target.pathname)) {
        errors.push(request.method() + " " + target.pathname);
        return route.abort();
      }
      const inputs = JSON.parse(target.searchParams.get("input") ?? request.postData() ?? "null");
      requests.push({ method: request.method(), path: target.pathname, input: inputs?.[0]?.json });
      const reply = replies[requests.length - 1];
      if (!reply || reply === "network") return route.abort("internetdisconnected");
      if (reply === "500" || reply === "403") {
        const denied = reply === "403";
        return route.fulfill({ status: Number(reply), json: [{ error: { json: {
          message: denied ? "Wrong account" : "Revalidation unavailable",
          code: denied ? -32003 : -32603,
          data: { code: denied ? "FORBIDDEN" : "INTERNAL_SERVER_ERROR", httpStatus: Number(reply) },
        } } }] });
      }
      return route.fulfill({ json: [{ result: { data: { json: reply } } }] });
    });
    await page.goto(entry);
    await run(page, requests);
    expect(errors).toEqual([]);
    expect(requests).toHaveLength(replies.length);
  } finally {
    await page.close();
  }
}

it("starts once with consent and restores the exact saved step on reload without resetting time", async () => {
  await timedJourney([
    timedView(-1000), timedView(0, false), timedView(15_000), timedView(90_000),
  ], async (page, requests) => {
    const start = page.getByRole("button", { name: "Start assessment" });
    await start.waitFor();
    expect(await start.isDisabled()).toBe(true);
    expect(await page.getByRole("radio").count()).toBe(0);
    await page.getByRole("checkbox").click();
    await start.click();
    const next = page.getByRole("button", { name: "Next", exact: true });
    await next.waitFor();
    expect(await page.getByRole("timer").textContent()).toMatch(/^(05:00|04:5[89])$/);
    await next.click();
    const second = page.getByRole("radio", { name: "Second" });
    await second.click();
    await page.getByText("Saved to server", { exact: true }).waitFor();
    expect(await second.isChecked()).toBe(true);
    expect(await page.evaluate(() => Object.entries(sessionStorage))).toEqual([[positionKey, "1"]]);
    await page.reload();
    await page.getByRole("heading", { name: "Timed question 2" }).waitFor();
    expect(await second.isChecked()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/^03:(30|2[89])$/);
    expect(await start.count()).toBe(0);
    expect(requests).toEqual([
      read,
      { method: "POST", path: "/api/trpc/recruitment.start",
        input: { assignmentId, acceptedNotice: true, consentVersion: RECRUITMENT_CONSENT_VERSION } },
      { method: "POST", path: "/api/trpc/recruitment.saveAnswer",
        input: { assignmentId, questionId: "q2", selectedIndex: 1, revision: 1 } },
      read,
    ]);
  });
}, 20000);

it.each(["network", "500"] as const)("gates an offline return after a %s failure and respects the original deadline", async failure => {
  await timedJourney([timedView(15_000), failure, timedView(240_000), timedView(300_000)], async (page, requests) => {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const question = page.getByRole("heading", { name: "Timed question 2" });
    const second = page.getByRole("radio", { name: "Second" });
    const review = page.getByRole("button", { name: "Review submission" });
    const offline = page.getByText(/You are offline/);
    await question.waitFor();
    expect(await second.isChecked()).toBe(true);
    await page.context().setOffline(true);
    await offline.waitFor();
    expect(await second.isDisabled()).toBe(true);
    expect(await review.isDisabled()).toBe(true);
    // A focus change while offline must evict private content and wait for a connection.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await question.waitFor({ state: "detached" });
    expect(requests).toEqual([read]);
    await page.context().setOffline(false);
    const retry = page.getByRole("button", { name: "Try again" });
    await retry.waitFor();
    expect(requests).toEqual([read, read]);
    if (failure === "500") expect(await page.getByRole("alert").innerText()).toContain("Revalidation unavailable");
    expect(await page.getByRole("radio").count()).toBe(0);
    expect(await review.count()).toBe(0);
    await retry.click();
    await question.waitFor();
    expect(await second.isChecked()).toBe(true);
    expect(await second.isEnabled()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/^(01:00|00:5[89])$/);
    expect(requests).toEqual([read, read, read]);

    // A disconnect without a focus change requires an explicit status read.
    // Only that server response may declare an assessment timed out.
    await page.context().setOffline(true);
    await offline.waitFor();
    await retry.waitFor();
    await page.context().setOffline(false);
    await offline.waitFor({ state: "detached" });
    expect(await second.isDisabled()).toBe(true);
    expect(await review.isDisabled()).toBe(true);
    await retry.click();
    await page.getByRole("heading", { name: "Assessment time has ended" }).waitFor();
    expect(await page.getByRole("timer").count()).toBe(0);
    expect(await page.getByRole("radio").count()).toBe(0);
    expect(await page.evaluate(key => sessionStorage.getItem(key), positionKey)).toBeNull();
    expect(requests).toEqual([read, read, read, read]);
  });
}, 20000);

it("never restores a private question on a denied reload and clears the cursor", async () => {
  await timedJourney([timedView(15_000), "403"], async (page, requests) => {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Timed question 2" }).waitFor();
    expect(await page.evaluate(key => sessionStorage.getItem(key), positionKey)).toBe("1");
    await page.reload();
    await page.getByRole("heading", { name: "This invitation is not available to this account" }).waitFor();
    expect(await page.getByRole("radio").count()).toBe(0);
    expect(await page.getByRole("timer").count()).toBe(0);
    expect(await page.evaluate(key => sessionStorage.getItem(key), positionKey)).toBeNull();
    expect(requests).toEqual([read, read]);
  });
}, 20000);

it("reauthorizes question two and follows newer server answers on browser Forward and Back", async () => {
  const changed = { answers: { q2: 0 }, revision: 3 };
  await timedJourney([
    timedView(15_000), { ...timedView(120_000), ...changed }, { ...timedView(210_000), ...changed },
  ], async (page, requests) => {
    const entry = page.getByRole("link", { name: "Open assessment" });
    const question = page.getByRole("heading", { name: "Timed question 2" });
    const first = page.getByRole("radio", { name: "First" });
    const second = page.getByRole("radio", { name: "Second" });
    await entry.click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await question.waitFor();
    expect(await second.isChecked()).toBe(true);
    await page.goBack();
    await entry.waitFor();
    expect(await page.getByRole("radio").count()).toBe(0);
    expect(requests).toEqual([read]);

    await page.goForward();
    await question.waitFor();
    expect(await first.isChecked()).toBe(true);
    expect(await second.isChecked()).toBe(false);
    expect(await page.getByRole("timer").textContent()).toMatch(/^(03:00|02:5[89])$/);
    expect(requests).toEqual([read, read]);

    await page.getByRole("banner").getByRole("link").click();
    await entry.waitFor();
    await page.goBack();
    await question.waitFor();
    expect(await first.isChecked()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/^01:(30|2[89])$/);
    expect(requests).toEqual([read, read, read]);
  }, home);
}, 20000);

it("sends one save on double click and reconciles a lost response with a read", async () => {
  // The write reaches the synthetic server, but its reply is lost. Only
  // candidateGet returns the accepted answer and incremented revision.
  await timedJourney([timedView(0, false), "network", timedView(90_000)], async (page, requests) => {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Timed question 2" }).waitFor();
    const second = page.getByRole("radio", { name: "Second" });
    const review = page.getByRole("button", { name: "Review submission" });
    expect(await second.isChecked()).toBe(false);
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/trpc/recruitment.saveAnswer*", async route => {
      await held;
      await route.fallback();
    }, { times: 1 });
    try {
      await second.dblclick();
      await page.getByText("Saving…", { exact: true }).waitFor();
      expect(await second.isDisabled()).toBe(true);
      expect(await review.isDisabled()).toBe(true);
    } finally {
      release();
    }
    await page.getByText("Last choice not confirmed saved", { exact: true }).waitFor();
    expect(await second.isChecked()).toBe(false);
    expect(await review.isDisabled()).toBe(true);
    expect(await page.getByText("Saved to server", { exact: true }).count()).toBe(0);
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByText(/Saved answers refreshed from the server/).waitFor();
    expect(await second.isChecked()).toBe(true);
    expect(await review.isEnabled()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/^03:(30|2[89])$/);
    expect(requests).toEqual([
      read,
      { method: "POST", path: "/api/trpc/recruitment.saveAnswer",
        input: { assignmentId, questionId: "q2", selectedIndex: 1, revision: 1 } },
      read,
    ]);
  });
}, 20000);

it.each([320, 390, 1280])("keeps the current prompt, clock and first choice visible after a jump on a %ipx screen", async width => {
  const view = timedView(5000);
  view.questions = Array.from({ length: 25 }, (_, i) => ({
    ...view.questions[0], id: "q" + (i + 1), prompt: "Timed question " + (i + 1),
  }));
  view.questionCount = 25;
  await timedJourney([view], async (page, requests) => {
    await page.setViewportSize({ width, height: 640 });
    // The fixture strips Tailwind. Force the same long mobile page and sticky
    // timer geometry here so a focus without scroll would fail.
    await page.addStyleTag({ content: `
      main > .sticky {position:sticky;top:0;background:white}
      [aria-labelledby=candidate-question-heading][role=radiogroup] {min-height:650px}
      #assessment-question-grid button {min-height:46px;min-width:44px}
    ` });
    for (const n of [20, 2]) {
      await page.getByRole("button", { name: "Questions", exact: true }).click();
      const jump = page.getByRole("button", { name: new RegExp("^Question " + n + ",") });
      if (n === 20) await jump.click();
      else await jump.press("Enter");
      await page.waitForFunction(id => document.activeElement?.id === id, "candidate-question-heading");
      const prompt = page.getByRole("heading", { name: "Timed question " + n, exact: true });
      const timer = (await page.getByRole("timer").boundingBox())!;
      const heading = (await prompt.boundingBox())!;
      const first = (await page.getByRole("radio", { name: "First" }).boundingBox())!;
      expect(timer.y).toBeGreaterThanOrEqual(0);
      expect(heading.y).toBeGreaterThanOrEqual(timer.y + timer.height);
      expect(first.y + first.height).toBeLessThanOrEqual(640);
    }
    expect(await page.getByRole("radio", { name: "Second" }).isChecked()).toBe(true);
    expect(requests).toEqual([read]);
  });
});
