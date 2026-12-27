import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { waterLesson } from "@/lib/waterStudy";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";
import { waterPracticeHref, waterPracticeRoutes } from "@shared/usWaterPractice";
import { usCataloguePassHref } from "@/lib/usCoursePass";

let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";

beforeAll(async () => {
  const bundle = await build({
    loader: { ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "water-study.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import USCourses from "./client/src/pages/USCourses";
      createRoot(document.getElementById("root")).render(<USCourses />);
    ` },
    plugins: [{ name: "offline-water-study", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|hooks\/usePageMeta)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        const empty = {useQuery: () => ({data: null})};
        export const useAuth = () => ({user: null, isAuthenticated: false});
        export const usePageMeta = () => {};
        const utils = {client: {nyGrade: {}}};
        const readOnly = {useMutation: () => ({mutate: () => { throw Error("Unexpected write in free practice"); }})};
        export const trpc = {useUtils: () => utils, quiz: {getMissedQuestions: empty, logAttempt: readOnly},
          dashboard: {toggleBookmark: readOnly}, nyGrade: {status: empty}, dashboardAuth: {me: empty}, auth: {me: empty}, stripe: {
          getCommercialAvailability: {useQuery: () => ({data: {products: []}})},
          checkAccess: {useQuery: () => ({data: {hasAccess: false}})},
          createCheckoutSession: {useMutation: () => ({mutate: () => { throw Error("Unexpected checkout"); }})}
        }};
      ` }));
    } }],
  });
  const base = readFileSync("client/src/index.css", "utf8").replace(/^@import.*$/gm, "");
  const script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const styles = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial}${base}\n${styles}</style><div id="root"></div><script>${script}</script>`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function offlinePage(width: number) {
  const page = await browser.newPage({ viewport: { width, height: 880 }, reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  return { page, errors };
}

it.each(waterPracticeRoutes)("opens $state $stream practice and returns to the same catalogue choice", async route => {
  const { page, errors } = await offlinePage(route.stream === "water-treatment" ? 360 : 1280);
  try {
    const state = US_STATE_CONFIGS[route.state];
    const href = waterPracticeHref(route);
    await page.goto(origin + href);
    const guide = page.locator("[data-water-study]");
    const title = await page.locator(".quiz-reading-page header h1").innerText();
    expect(title).toContain(state.name);
    expect(title.toLowerCase()).toContain(route.stream.replace("-", " "));
    const units = guide.locator("details[data-water-unit]");
    const links = units.getByRole("link", { name: "Practice 4 questions", includeHidden: true });
    expect(await links.count()).toBe(4);
    expect(await guide.locator("[data-testid=practice-question]").count()).toBe(0);
    const range = guide.locator("input[type=range]");
    const output = guide.locator("output");
    await range.press("Home");
    const treatment = route.stream === "water-treatment";
    expect(await output.innerText()).toContain(treatment ? "119.7 min" : "36.4 psi");
    await range.press("End");
    expect(await output.innerText()).toContain(treatment ? "478.7 min" : "41.6 psi");

    const quiz = page.locator(".practice-screen:has([data-testid=practice-question])");
    const tools = page.locator(".echelon-course-bar");
    const practiceTab = tools.getByRole("link", { name: "Practice", exact: true });
    const guideTab = tools.getByRole("link", { name: "Study guide", exact: true });
    const { units: source } = waterLesson(route);
    for (const [i, unit] of source.entries()) {
      const section = units.nth(i);
      if (i) await section.locator("summary").first().click();
      const start = section.getByRole("link", { name: "Practice 4 questions" });
      const practiceHref = href + "&practice=guide-" + (i + 1);
      const returnHref = href + "#water-unit-" + (i + 1);
      expect(await start.getAttribute("href")).toBe(practiceHref);
      await start.click();
      await quiz.waitFor();
      expect(await guide.count()).toBe(0);
      expect(await practiceTab.getAttribute("aria-current")).toBe("page");
      expect(await guideTab.getAttribute("href")).toBe(returnHref);
      expect(await quiz.getByTestId("practice-question").textContent()).toBe(unit.questions[0].prompt);
      const progress = quiz.getByRole("progressbar");
      expect(await progress.getAttribute("aria-valuemax")).toBe("4");
      expect(await progress.getAttribute("aria-valuenow")).toBe("0");
      const choices = quiz.locator("button.qs-option");
      expect(await choices.count()).toBe(4);
      await choices.nth(unit.questions[0].correct).click();
      await quiz.getByRole("button", { name: "Confirm Answer" }).click();
      expect(await quiz.locator('[data-correct="true"]').textContent()).toContain(unit.questions[0].explanation);
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await quiz.getByRole("link", { name: "← Return to lesson" }).click();
      await section.locator("div.water-unit").waitFor();
      expect(page.url()).toBe(origin + returnHref);
      expect(await guideTab.getAttribute("aria-current")).toBe("page");
      expect(await practiceTab.getAttribute("href")).toBe(practiceHref);
      expect(await section.evaluate(el => (el as HTMLDetailsElement).open)).toBe(true);
      const signIn = await page.locator(".echelon-account-link").getAttribute("href");
      expect(signIn).toBe("/account?next=" + encodeURIComponent(returnHref));
    }
    const reference = guide.locator("#water-criteria");
    expect(await reference.getByRole("table").isVisible()).toBe(true);
    await reference.locator("summary").click();
    expect(await reference.locator('details a[href^="https://"]').first().isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    const pass = usCataloguePassHref(getCourseByKey(route.courseKey)!, state, route.stream);
    await guide.locator(`a[href="${pass}"]`).click();
    const card = page.locator(`[data-selected-course="${route.courseKey}"]`);
    await card.locator(`a[href="${href}"]`).waitFor();
    expect(page.url()).toBe(origin + pass);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it("rejects a Maryland treatment lesson with a Virginia state selection", async () => {
  const { page, errors } = await offlinePage(360);
  try {
    const md = waterPracticeRoutes.find(route => route.state === "MD")!;
    await page.goto(origin + waterPracticeHref(md).replace("state=MD", "state=VA"));
    await page.getByRole("alert").waitFor();
    expect(await page.locator("[data-water-study], [data-testid=practice-question], [data-us-purchase]").count()).toBe(0);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
});
