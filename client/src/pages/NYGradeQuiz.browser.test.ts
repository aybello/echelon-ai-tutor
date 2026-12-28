import { nyStudyPageHref } from "@shared/nyStudyPages";
import { chromium, type Browser, type Page } from "@playwright/test";
import { TRPCError } from "@trpc/server";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { TrpcContext } from "../../../server/_core/context";
import { nyBank } from "../../../server/nyGrade/library";
import { nyGradeRouter } from "../../../server/routers/nyGradeRouter";
import { IDENTITY_CHANGE_EVENT_KEY } from "../../../shared/identityChange";
import { nyPracticeHref, nySelection } from "../../../shared/nyGradePractice";

vi.mock("../../../server/_core/env", () => ({ ENV: { get cookieSecret() { return process.env.JWT_SECRET; } } }));
vi.mock("../../../server/db", () => ({ getDb: () => { throw Error("Unexpected database access"); } }));

const path = nySelection("wastewater-treatment", "1A")!;
const origin = "https://practice.echelon.test";
let browser: Browser;
let script: string;

beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", "test-only-not-for-production");
  vi.stubEnv("NY_GRADE_PRACTICE_RELEASE", undefined);
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import NYGradeQuiz from "./client/src/pages/NYGradeQuiz";
      import { nyPracticeQuery } from "./shared/nyGradePractice";
      const props = nyPracticeQuery(new URLSearchParams(location.search));
      if (!props || props.sample) throw Error("Expected a course URL");
      createRoot(document.getElementById("root")).render(<NYGradeQuiz {...props} />);
    ` },
    plugins: [{ name: "ny-course-transport", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|components\/SiteNav|hooks\/usePageMeta)$/ },
        args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => {
        if (!args.path.endsWith("/trpc")) return { contents: "export const usePageMeta=()=>{}; export default ()=>null;" };
        return { resolveDir: process.cwd(), contents: `
          import { TRPCClientError } from "@trpc/client";
          const endpoint = method => ({mutate: async input => {
            const response = await window.requestGrade({method, input});
            if (response.error) throw new TRPCClientError(response.error, {
              result: { error: { message: response.error, data: {code: response.error} } }
            });
            return response.data;
          }});
          const utils = {client: {nyGrade: {
            open: endpoint("open"), page: endpoint("page"), review: endpoint("review"), answer: endpoint("answer"),
          }}};
          const empty = {useQuery: () => ({data: null})};
          const idle = {useMutation: () => ({isPending: false})};
          export const trpc = {
            nyGrade: { status: { useQuery: () => ({ data: { enabled: !!window.released } }) } },
            useUtils: () => utils, auth: {me: empty}, dashboardAuth: {me: empty},
            quiz: {getMissedQuestions: empty, logAttempt: idle},
            dashboard: {toggleBookmark: idle, nextStep: empty},
            productPulse: {submit: idle}, featureRequests: {submit: idle},
            funnelAnalytics: {track: idle}, trial: {studyPlan: idle},
            question: {reportError: idle}, feedback: {submit: idle},
          };
        ` };
      });
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => { await browser?.close(); vi.unstubAllEnvs(); });

type Caller = ReturnType<typeof nyGradeRouter.createCaller>;
type Book = Awaited<ReturnType<Caller["open"]>>;
type Batch = Awaited<ReturnType<Caller["page"]>>;
type Result = Awaited<ReturnType<Caller["answer"]>>;
type Method = "open" | "page" | "answer" | "review";
type Request = { [K in Method]: { method: K; input: Parameters<Caller[K]>[0] } }[Method];
const prompt = (page: Page) => page.getByTestId("practice-question");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });

async function options(page: Page) {
  const summary = page.locator("details.practice-options > summary");
  await summary.waitFor();
  if (!await page.locator("details.practice-options[open]").count()) await summary.click();
}

// The test admin can review the paid path with the public release flag off.
// Only the network hop is replaced. Grading, proof checks and banks are real.
async function course() {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  const session = {
    reviewer: 7 as number | null,
    books: [] as Book[], pages: [] as Batch[], results: [] as Result[], errors,
  };
  await page.exposeFunction("requestGrade", async ({ method, input }: Request) => {
    const id = session.reviewer;
    const ctx = {
      user: id === null ? null : { id, role: "admin", email: "reviewer@example.test" },
      studentEmail: null, res: { setHeader: vi.fn() },
    } as unknown as TrpcContext;
    const rpc = nyGradeRouter.createCaller(ctx);
    try {
      if (method === "open") {
        const data = await rpc.open(input);
        session.books.push(data);
        return { data };
      }
      if (method === "page") {
        const data = await rpc.page(input);
        session.pages.push(data);
        return { data };
      }
      if (method === "review") return { data: await rpc.review(input) };
      const data = await rpc.answer(input);
      session.results.push(data);
      return { data };
    } catch (error) {
      if (error instanceof TRPCError) return { error: error.code };
      throw error;
    }
  });
  await page.route("**/*", route => {
    if (route.request().url() === origin + "/course.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (route.request().resourceType() === "document") return route.fulfill({
      contentType: "text/html", body: '<!doctype html><div id="root"></div><script src="/course.js"></script>',
    });
    return route.abort();
  });
  await page.goto(origin + nyPracticeHref(path, "course"));
  await prompt(page).waitFor().catch(async error => {
    await page.close();
    throw new Error(errors.join("\n") || String(error));
  });
  return { page, session };
}

async function submit(page: Page, correct: boolean, uncertain = false) {
  const id = Number(await prompt(page).getAttribute("data-question-id"));
  const expected = nyBank(path).questions[id - 1];
  expect(await prompt(page).textContent()).toBe(expected.question);
  expect(await page.locator(".practice-explanation, .qs-option[data-result]").count()).toBe(0);
  const choice = correct ? expected.correctIndex : (expected.correctIndex + 1) % 4;
  await page.locator(".qs-option").nth(choice).click();
  if (uncertain) {
    await page.locator("details.practice-confidence > summary").click();
    await button(page, /Not Sure/).click();
  }
  await button(page, "Confirm Answer").click();
  const feedback = page.locator(".practice-explanation");
  expect(await feedback.getAttribute("data-correct")).toBe(String(correct));
  expect(await feedback.textContent()).toContain(expected.explanation.replaceAll("**", ""));
  expect(await page.locator(".qs-option").nth(expected.correctIndex).getAttribute("data-result")).toBe("correct");
  return id;
}

it("grades on the server, saves only marks and restores one-question review rounds across reloads", async () => {
  const { page, session } = await course();
  try {
    const [book] = session.books;
    const [batch] = session.pages;
    expect(book.index).toHaveLength(1000);
    expect(batch.items).toHaveLength(15);
    expect(book.index.some(row => "question" in row || "options" in row)).toBe(false);
    expect([...book.index, ...batch.items].some(row =>
      "correctIndex" in row || "correctAnswer" in row || "explanation" in row || "steps" in row,
    )).toBe(false);
    const id = await submit(page, false, true);
    expect(session.results).toHaveLength(1);
    expect(session.results[0].id).toBe(id);
    expect(session.results[0].feedback).toBeTruthy();
    await button(page, "Bookmark").click();
    await button(page, "Remove bookmark").waitFor();
    const key = ["echelon.study", path.id, book.version, book.owner].join(":");
    const stored = await page.evaluate(() => ({ ...localStorage }));
    expect(Object.keys(stored)).toEqual([key]);
    const firstAt = JSON.parse(stored[key])[id]?.revision?.firstAt;
    expect(firstAt).toEqual(expect.any(Number));
    const revision = { firstAt, firstRight: false, lastMissAt: firstAt };
    expect(JSON.parse(stored[key])).toEqual({ [id]: { correct: false, low: true, saved: true, revision } });
    await page.reload();
    await options(page);
    await page.getByText("1 of 1,000 answered on this browser").waitFor();
    for (const name of ["Bookmarks", "Low confidence", /Retry Mistakes/]) {
      await options(page);
      await button(page, name).click();
      expect(await prompt(page).getAttribute("data-question-id")).toBe(String(id));
      expect(session.pages.at(-1)?.items.map(q => q.id)).toEqual([id]);
    }
    await submit(page, true);
    await button(page, "Remove bookmark").click();
    await button(page, "See results").click();
    await page.getByText("Session Complete!").waitFor();
    expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key)).toEqual({
      [id]: { correct: true, low: false, saved: false, revision },
    });
    expect(session.errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it("adapts the paid round to size, difficulty, topic, calculations and Quick 10", async () => {
  const { page, session } = await course();
  try {
    await options(page);
    expect(await page.getByRole("link", { name: "Mock exam" }).getAttribute("href")).toContain("tab=mock&grade=1A");
    expect(await page.getByRole("link", { name: /Grade 1A study plan/ }).getAttribute("href")).toBe(nyStudyPageHref(path, "plan", { from: "course" }));
    await button(page, /Quiz Settings/).click();
    await button(page, "30 Qs").click();
    await page.getByRole("dialog").getByRole("button", { name: /Hard/ }).click();
    await button(page, /Apply Settings/).click();
    await options(page);
    const hard = session.pages.at(-1)!.items;
    expect(hard).toHaveLength(20);
    expect(hard.every(item => item.difficulty === "hard")).toBe(true);

    await button(page, /Quiz Settings/).click();
    await page.getByRole("dialog").getByRole("button", { name: /All/ }).click();
    await button(page, /Apply Settings/).click();
    await options(page);
    await page.locator("details.practice-options").getByRole("button", { name: /Quick 10/ }).click();
    await options(page);
    expect(session.pages.at(-1)?.items).toHaveLength(10);
    await page.getByRole("combobox", { name: "Module" }).selectOption("Process control");
    await options(page);
    await page.getByRole("checkbox", { name: "Calculations only" }).click();
    await prompt(page).waitFor();
    const batch = session.pages.at(-1)!.items;
    expect(batch).toHaveLength(10);
    expect(batch.every(item => item.isCalc && item.module === "Process control")).toBe(true);
    const id = await submit(page, true);
    await button(page, "Show worked solution").click();
    expect((await page.locator("#practice-worked-solution").textContent())?.trim()).toBeTruthy();
    await button(page, /Next Question/).click();
    expect(await prompt(page).getAttribute("data-question-id")).toBe(String(batch[1].id));
    expect(await page.locator(".practice-explanation").count()).toBe(0);
    await button(page, /Back to previous answer/).click();
    expect(await prompt(page).getAttribute("data-question-id")).toBe(String(id));
    expect(await page.locator(".practice-explanation").getAttribute("data-correct")).toBe("true");
    expect(session.results).toHaveLength(1);
    expect(session.errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it("hides feedback synchronously on account changes and fails closed when access ends", async () => {
  const { page, session } = await course();
  try {
    await submit(page, false, true);
    await button(page, "Bookmark").click();
    await button(page, "Remove bookmark").waitFor();
    session.reviewer = 8;
    const hidden = await page.evaluate(key => {
      window.dispatchEvent(new StorageEvent("storage", { key, newValue: "f".repeat(32) }));
      return !document.querySelector('[data-testid="practice-question"], .practice-explanation');
    }, IDENTITY_CHANGE_EVENT_KEY);
    expect(hidden).toBe(true);
    await options(page);
    expect(session.books).toHaveLength(2);
    expect(session.books[0].owner).not.toBe(session.books[1].owner);
    await page.getByText("0 of 1,000 answered on this browser").waitFor();
    await button(page, "Bookmarks").click();
    await page.getByText("No questions match these practice options yet.").waitFor();
    await button(page, "Practice all topics").click();
    await prompt(page).waitFor();

    // Revoke the session between page load and grading, with no identity hint.
    session.reviewer = null;
    await page.locator(".qs-option").first().click();
    await button(page, "Confirm Answer").click();
    expect(await page.getByRole("alert").textContent()).toContain("active pass");
    expect(await prompt(page).count()).toBe(0);
    expect(await page.locator(".practice-explanation, .qs-option").count()).toBe(0);
    expect(session.results).toHaveLength(1);
    expect(await page.getByRole("link", { name: "Free study plan" }).getAttribute("href")).toBe(nyStudyPageHref(path, "plan"));
    expect(await page.getByRole("link", { name: "Check stream pass" }).count()).toBe(0);
    await page.evaluate(() => { Object.assign(window, { released: true }); });
    await button(page, "Try again").click();
    expect(await page.getByRole("link", { name: "Check stream pass" }).getAttribute("href"))
      .toBe("/us/courses?state=NY&stream=wastewater-treatment&grade=1A&usProduct=us-ww-treatment#course-prices");
    expect(await page.getByRole("link", { name: "Sign in" }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(nyPracticeHref(path, "course")));
    expect(await prompt(page).count()).toBe(0);
    expect(session.errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it.each(["reload", "hide"])("recovery restores the same hard NY round on %s without replaying answers", async action => {
  const {page, session} = await course();
  try {
    await options(page);
    await button(page, /Quiz Settings/).click();
    await button(page, "30 Qs").click();
    await page.getByRole("dialog").getByRole("button", {name: /Hard/}).click();
    await button(page, /Apply Settings/).click();
    await options(page);
    const before = session.pages.at(-1)!.items;
    const first = await submit(page, true);
    await button(page, /Next Question/).click();
    await expect.poll(() => prompt(page).getAttribute("data-question-id")).toBe(String(before[1].id));
    const prior = session.books.length;
    if (action === "reload") await page.reload();
    else await page.evaluate(() => {
      Object.defineProperty(document,"hidden",{value:true,configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));
      Reflect.deleteProperty(document,"hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect.poll(() => session.books.length).toBeGreaterThan(prior);
    expect(await prompt(page).getAttribute("data-question-id")).toBe(String(before[1].id));
    expect(session.pages.at(-1)!.items).toEqual(before);
    await button(page, /Back to previous answer/).click();
    expect(await prompt(page).getAttribute("data-question-id")).toBe(String(first));
    expect(await page.locator(".practice-explanation").getAttribute("data-correct")).toBe("true");
    expect(session.results).toHaveLength(1);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toMatch(/correctIndex|explanation|feedback|options|token/);
    expect(session.errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it("removes the stale NY checkpoint and warns before a quota failure can restart the round", async () => {
  const { page, session } = await course();
  try {
    const [book] = session.books;
    const key = ["ny.round.v1", book.path, book.version, book.owner].join(":");
    const first = await submit(page, true);
    const checkpoint = await page.evaluate(target => {
      const previous = sessionStorage.getItem(target);
      sessionStorage.setItem("unrelated", "keep");
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (this === sessionStorage && key === target) throw new DOMException("Quota full", "QuotaExceededError");
        write.call(this, key, value);
      };
      return JSON.parse(previous!);
    }, key);
    expect(checkpoint).toMatchObject({ pos: 0, marks: [{ id: first }] });

    await button(page, /Next Question/).click();
    const warning = page.getByRole("alert").filter({ hasText: "may restart this round" });
    await warning.waitFor();
    expect(await prompt(page).getAttribute("data-question-id")).toBe(String(checkpoint.ids[1]));
    expect(await page.evaluate(target => sessionStorage.getItem(target), key)).toBeNull();
    expect(await page.evaluate(() => sessionStorage.getItem("unrelated"))).toBe("keep");

    await page.reload();
    await prompt(page).waitFor();
    expect(await page.locator(".practice-explanation").count()).toBe(0);
    expect(await warning.count()).toBe(0);
    expect(await page.evaluate(target => JSON.parse(sessionStorage.getItem(target)!).marks, key)).toEqual([]);
    await options(page);
    await page.getByText("1 of 1,000 answered on this browser").waitFor();
    expect(session.results).toHaveLength(1);
    expect(session.errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);
