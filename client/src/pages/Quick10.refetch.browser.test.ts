import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, { useEffect } from "react";
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { getQueryKey } from "@trpc/react-query";
      import { observable } from "@trpc/server/observable";
      import { trpc } from "@/lib/trpc";
      import { useVerifiedPracticeSaveScope } from "@/components/PracticeSaveStatus";
      import Quick10 from "@/pages/Quick10";

      // Start with a settled sign-in. Leave the production focus policy enabled.
      const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } });
      const account = { email: "oit-fixture@example.test" };
      client.setQueryData(getQueryKey(trpc.auth.me, undefined, "query"), null);
      client.setQueryData(getQueryKey(trpc.dashboardAuth.me, undefined, "query"), account);
      window.starts = [];
      window.saved = [];
      const courseKey = new URLSearchParams(location.search).get("course");
      window.checks = 0;
      const rpc = trpc.createClient({ links: [() => ({ op }) => observable(observer => {
        const send = data => { observer.next({ result: { data } }); observer.complete(); };
        switch (op.path) {
          case "auth.me": send(null); break;
          case "dashboardAuth.me":
            window.checks++;
            window.release = mode => {
              window.release = null;
              if (mode === "error") observer.error(new Error("Synthetic verification failure"));
              else if (mode === "other") send({ email: "replacement@example.test" });
              else if (mode === "logout") send({ email: null });
              else send({ ...account });
            };
            break;
          case "quiz.getModuleOverviews":
            send({ Safety: { title: "Safety", intro: "Synthetic safety overview", examTips: [],
              keyPoints: Array.from({ length: 20 }, (_, i) => ({ heading: "Step " + i, body: "Review the readings." })) } });
            break;
          case "quick10.courses": {
            if (courseKey) send({ currentCourseKey: courseKey, courses: [{ courseKey, shortName: "OIT" }] });
            else if (!window.releaseList) window.releaseList = () => send({
              currentCourseKey: "class1-water", courses: [{ courseKey: "class1-water", shortName: "First account" }],
            });
            else send({ currentCourseKey: "oit-ww", courses: [
              { courseKey: "oit-ww", shortName: "Second account" }, { courseKey: "oit", shortName: "OIT" },
            ] });
            break;
          }
          case "quick10.start": {
            const { courseKey, resume } = op.input;
            window.starts.push({ courseKey, resume: !!resume });
            const matched = resume && window.saved.some(row => row.sessionId === resume.sessionId);
            const ids = matched ? resume.questionIds.slice(1) : Array.from({length:10}, (_, i) => i + 1);
            send({ courseKey, courseName: "OIT", locked: false, attemptToken: "synthetic-receipt",
              progress: matched ? { answered: 1, correct: 1 } : null,
              questions: ids.map(id => ({ id, module: "Safety", isCalc: false,
                question: "OIT prompt " + id, options: ["Synthetic correct", "Synthetic wrong"] })) });
            break;
          }
          case "quick10.answer":
            window.saved.push({ questionId: op.input.questionId, sessionId: op.input.sessionId, operationId: op.input.operationId });
            const confirm = () => send({ saved: true, correct: true, correctIndex: 0, explanation: "Synthetic explanation" });
            if (window.holdAnswer) window.releaseAnswer = confirm;
            else if (window.loseResponse && window.saved.length === 1) observer.error(new Error("Synthetic lost response"));
            else confirm();
            break;
          default: throw Error("Unexpected synthetic RPC: " + op.path);
        }
      })] });
      function Probe() {
        const scope = useVerifiedPracticeSaveScope(courseKey ?? "oit");
        useEffect(() => { window.verified = !!scope; }, [!!scope]);
        return null;
      }
      createRoot(document.getElementById("root")).render(
        <trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}>
          <Probe/><Quick10/>
        </QueryClientProvider></trpc.Provider>
      );
    ` },
    plugins: [{ name: "unrelated-ui", setup(builder) {
      builder.onResolve({ filter: /^@\/(components\/(AITutor|QuizGate|SiteNav)|hooks\/(useAssessmentActivity|usePageMeta))$/ },
        args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        export default () => null;
        export const usePageMeta = () => {};
        export const useAssessmentActivity = () => ({ observe() {}, retry() {}, saveError: null });
      ` }));
    }}],
  });
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  script = bundle.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(course: string, run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 390, height: 850 }, isMobile: true, hasTouch: true });
  try {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const url = "https://oit.synthetic.test/quick-10" + (course ? "?course=" + course : "");
    await page.route("**/*", route => route.request().url() === url
      ? route.fulfill({ contentType: "text/html", body: '<meta name="viewport" content="width=device-width"><div id="root"></div>' })
      : route.abort());
    await page.goto(url);
    await page.addScriptTag({ content: script });
    if (course) await page.getByText("OIT prompt 1", { exact: true }).waitFor();
    else await page.waitForFunction(() => !!(window as any).releaseList);
    await run(page);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

const calls = (page: Page) => page.evaluate(() => ({
  starts: (window as any).starts, savedIds: (window as any).saved.map((s: any) => s.questionId),
}));
const answer = async (page: Page) => page.getByRole("button", { name: /Synthetic correct/ }).click();
const next = async (page: Page) => page.getByRole("button", { name: "Next question" }).click();

// Simulate OS notifications without replacing TanStack Query's focus and
// reconnect listeners. Hold the response until the UI has actually paused.
async function interrupt(page: Page, reconnect = false) {
  if (reconnect) {
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
  } else {
    for (const state of ["hidden", "visible"]) await page.evaluate(value => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    }, state);
  }
  await page.waitForFunction(() => (window as any).verified === false && !!(window as any).release);
  await page.getByText("Checking your account…", { exact: true }).waitFor();
  expect(await page.getByRole("button").count()).toBe(0);
  expect(await page.locator("body").innerText()).not.toMatch(/OIT prompt|Synthetic explanation|Retry original/);
}

async function release(page: Page, mode: "same" | "error" | "other" | "logout" = "same") {
  await page.evaluate(choice => (window as any).release(choice), mode);
  if (mode === "same" || mode === "other") await page.waitForFunction(() => (window as any).verified === true);
}

describe("Quick 10 account checks", () => {
  it("ignores a delayed course list from the previous learner on a bare Quick 10 entry", async () => {
    await fixture("", async page => {
      await interrupt(page);
      await release(page, "other");
      await page.getByText("OIT prompt 1", { exact: true }).waitFor();
      await page.evaluate(() => (window as any).releaseList());
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      expect(await calls(page)).toEqual({ starts: [{ courseKey: "oit-ww", resume: false }], savedIds: [] });
      expect(await page.getByRole("combobox").inputValue()).toBe("oit-ww");
      expect(await page.locator("option").allTextContents()).toEqual(["Second account", "OIT"]);
    });
  }, 20000);
  for (const course of ["oit", "oit-ww"]) {
    it(`keeps the current ${course} round after a same-account focus refetch and reconnect`, async () => {
      await fixture(course, async page => {
        await answer(page);
        await next(page);
        const prompt = page.getByText("OIT prompt 2", { exact: true });
        await prompt.waitFor();
        const before = await calls(page);
        expect(before).toEqual({ starts: [{ courseKey: course, resume: false }], savedIds: [1] });
        for (const reconnect of [false, true]) {
          await interrupt(page, reconnect);
          await release(page);
          await prompt.waitFor();
          expect(await calls(page)).toEqual(before);
          expect(await page.locator(".practice-position").innerText()).toBe("Question 2 of 10");
          expect(await page.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
        }
        expect(await page.evaluate(() => (window as any).checks)).toBe(2);
      });
    }, 20000);
  }

  it("hides notes while checking identity and returns to the same paragraph only for its owner", async () => {
    await fixture("oit", async page => {
      await page.addStyleTag({ content: ".quiz-notes-body {height: 200px; overflow:auto}" });
      await answer(page);
      await page.getByRole("button", { name: /Read topic notes/ }).click();
      const body = page.locator(".quiz-notes-body");
      await body.getByText("Step 19", { exact: true }).waitFor();
      await body.evaluate(el => { el.scrollTop = 345; el.dispatchEvent(new Event("scroll", { bubbles: true })); });
      await page.waitForFunction(() => document.querySelector(".quiz-notes-body")?.scrollTop === 345);
      const before = await calls(page);
      await interrupt(page);
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.locator("body").innerText()).not.toContain("Synthetic safety overview");
      await release(page);
      await page.getByRole("button", { name: "Back to question 1" }).waitFor();
      expect(await body.evaluate(el => el.scrollTop)).toBe(345);
      expect(await calls(page)).toEqual(before);
      await interrupt(page);
      await release(page, "other");
      await page.getByText("OIT prompt 1", { exact: true }).waitFor();
      expect(await page.locator(".quiz-notes-body").count()).toBe(0);
      expect((await calls(page)).savedIds).toEqual([1]);
    });
  });

  it("holds a delayed save and its confirmed explanation until the same learner returns", async () => {
    await fixture("oit", async page => {
      await page.evaluate(() => { (window as any).holdAnswer = true; });
      await answer(page);
      await page.waitForFunction(() => !!(window as any).releaseAnswer);
      await interrupt(page);
      await page.evaluate(() => (window as any).releaseAnswer());
      await release(page);
      const explanation = page.getByText("Synthetic explanation", { exact: true });
      await explanation.waitFor();
      await interrupt(page);
      await release(page);
      await explanation.waitFor();
      await next(page);
      await page.getByText("OIT prompt 2", { exact: true }).waitFor();
      expect(await calls(page)).toEqual({ starts: [{ courseKey: "oit", resume: false }], savedIds: [1] });
    });
  }, 20000);

  it("keeps an unconfirmed answer through failed verification and retries only the original operation", async () => {
    await fixture("oit-ww", async page => {
      await page.evaluate(() => { (window as any).loseResponse = true; });
      await answer(page);
      const retry = page.getByRole("button", { name: /Retry original answer/ });
      await retry.waitFor();
      await interrupt(page);
      await release(page, "error");
      const check = page.getByRole("button", { name: "Check account again" });
      await check.waitFor();
      expect(await retry.count()).toBe(0);
      expect((await calls(page)).savedIds).toEqual([1]);
      await check.click();
      await page.waitForFunction(() => !!(window as any).release);
      await release(page);
      await retry.click();
      await page.getByText("Synthetic explanation", { exact: true }).waitFor();
      const saved = await page.evaluate(() => (window as any).saved);
      expect(saved).toHaveLength(2);
      expect(saved[0].operationId).toBeTruthy();
      expect(saved[1]).toEqual(saved[0]);
      expect((await calls(page)).starts).toHaveLength(1);
    });
  }, 20000);

  for (const change of ["other", "logout"] as const) {
    it(`retires pending feedback on ${change} and starts a separate round`, async () => {
      await fixture("oit", async page => {
        await answer(page);
        await next(page);
        await page.evaluate(() => { (window as any).holdAnswer = true; });
        await answer(page);
        await page.waitForFunction(() => !!(window as any).releaseAnswer);
        await interrupt(page);
        await release(page, change);
        await page.getByText("OIT prompt 1", { exact: true }).waitFor();
        await page.evaluate(() => (window as any).releaseAnswer());
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        expect(await page.getByText("Synthetic explanation", { exact: true }).count()).toBe(0);
        expect(await page.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
        expect(await calls(page)).toEqual({ starts: Array(2).fill({ courseKey: "oit", resume: false }), savedIds: [1, 2] });
      });
    }, 20000);
  }
});
