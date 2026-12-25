import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { loadStudyPaths, pathHref } from "@/lib/usStudyPaths";

let html: string;
let browser: Browser;

beforeAll(async () => {
  const fixtures: Record<string, string> = {
    "./SiteNav": "export default ()=>null;",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
    "@/hooks/useQcAccess": "export const getStoredAccessToken=()=>undefined;",
    "@/hooks/useQuestionBank": `
      export function useQuestionBank() {
        window.bankRead = true;
        return {questions:[], modules:[]};
      }
      export const useMockExamMetadata=()=>({modules:["Source water and water quality","Distribution system components and hydraulics"],dbUnavailable:localStorage.offline==="1"});
    `,
    "@/hooks/useQuizSession": "export function useQuizSession(){return {quizSettings:{}};}",
    "@/components/QuizShell": "export default ({headerExtra,mockExamHref})=><section>Practice{headerExtra}<a href={mockExamHref}>Selected mock</a></section>;",
    "@/lib/trpc": `export const trpc={stripe:{checkAccess:{useQuery:()=>({
      data:{hasAccess:localStorage.access==="paid"}, error:localStorage.access==="failed"
    })}}};`,
  };
  for (const name of ["QuizGate", "QuizModeBar", "QuizSkeleton", "QuizSettingsDrawer", "AITutor", "NYWaterFocus"]) {
    fixtures["@/components/" + name] = "export default ()=>null;";
  }
  const result = await build({
    bundle: true, write: false, format: "iife", outfile: "fixture.js", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from 'react-dom/client';
      import { Route } from 'wouter';
      import '@/styles/LearningRedesign.css';
      import UsBankQuiz from '@/pages/UsBankQuiz';
      createRoot(document.getElementById('root')).render(
        <Route path="/us/practice/:courseKey">{({courseKey})=><UsBankQuiz courseKey={courseKey}/>}</Route>
      );
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "study-fixtures", setup(b) {
      b.onResolve({ filter: /.*/ }, a => Object.hasOwn(fixtures, a.path) ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ contents: fixtures[a.path], loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  const js = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  const css = result.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0}*{box-sizing:border-box}${css}</style><div id="root"></div>
    <script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 20000);
afterAll(async () => browser?.close());

const base = "https://study.example.test";
async function fixture(run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 320, height: 780 } });
  const errors: string[] = [];
  try {
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: html }));
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() =>
  document.documentElement.scrollWidth <= window.innerWidth &&
  [...document.querySelectorAll(".practice-content,.us-plan,.us-plan-lesson")].every(el=>el.scrollWidth <= el.clientWidth + 1)
)).toBe(true);

it("opens free lessons without fetching a question set and resets the solution on each step", async () => fixture(async page => {
  await page.goto(base + pathHref("nc-water-treatment"));
  const cards = page.locator(".us-plan-choices a");
  await cards.first().waitFor();
  expect(await cards.count()).toBe(7);
  await noOverflow(page);
  await cards.filter({ hasText: "C-Surface" }).click();
  await page.getByRole("link", { name: "Open practice quiz" }).waitFor();
  expect(await page.locator('a[href*="module="]').count()).toBe(0);
  const solution = page.locator("details p");
  expect(await solution.isVisible()).toBe(false);
  await page.locator("summary").click();
  expect(await solution.innerText()).toContain("36 NTU");
  await noOverflow(page);
  await page.getByRole("link", { name: "Next lesson" }).click();
  await page.getByText("Lesson 2 of 3").waitFor();
  expect(await page.locator("details[open]").count()).toBe(0);
  expect(await page.locator('[aria-current="step"]').count()).toBe(1);
  expect(await page.evaluate(()=>document.activeElement?.id)).toBe("course-page-heading");
  await page.getByRole("link", { name: "Next lesson" }).click();
  const mock = page.getByRole("link", { name: /Mock options/ });
  expect(await mock.getAttribute("href")).toBe("/us/mock/nc-water-treatment?country=US&state=NC&grade=C-Surface");
  expect(await page.evaluate(() => "bankRead" in window)).toBe(false);
}), 15000);

it("keeps the same chapter bookmark after entering paid practice and reopening the plan", async () => fixture(async page => {
  await page.setViewportSize({width:1240,height:900});
  await page.addInitScript(() => { localStorage.access = "paid"; });
  const link = pathHref("oh-water-treatment","supply-a");
  await page.goto(base + link);
  await page.getByRole("link", {name:"Practice this chapter"}).waitFor();
  await page.locator("summary").click();
  await noOverflow(page);
  await page.getByRole("link", {name:"Practice this chapter"}).click();
  const exit = page.getByRole("link", { name: /Return to study plan/ });
  expect(await exit.getAttribute("href")).toBe(link);
  expect(await exit.getAttribute("target")).toBe("_blank");
  expect(await page.getByText("Selected mock").getAttribute("href")).toBe("/us/mock/oh-water-treatment?country=US&state=OH&grade=OH-A");
  expect(new URL(page.url()).searchParams.get("module")).toBe("Source water and water quality");
  await page.goBack();
  await page.getByRole("link", {name:"Practice this chapter"}).waitFor();
  await page.getByRole("link", {name:"Next lesson"}).click();
  await page.getByText("Chapter practice is currently unavailable.").waitFor();
  await page.getByRole("link", {name:"Next lesson"}).click();
  const mock = page.getByRole("link", { name: /Mock options · 50 questions/ });
  expect(await mock.getAttribute("href")).toBe("/us/mock/oh-water-treatment?country=US&state=OH&grade=OH-A");
}), 15000);

it.each([
  ["mn-water-supply", "class-e", "qualify for E"],
  ["mn-wastewater-collection", "s-d", "1,260"],
  ["ks-water-supply", "small", "no population ceiling"],
  ["ar-wastewater-treatment", "i", "40 hours"],
  ["ri-wastewater-treatment", "1", "one year"],
  ["newea-collection-grade-1", "grade-i", "nine qualifying months"],
  ["abc-water-distribution", "pressure", "12 psi"],
  ["abc-wastewater-treatment", "storm", "36,000 gallons"],
  ["de-water-distribution", "endorsement", "500 gpm at 20 psi"],
  ["de-water-distribution", "oversight", "no treatment plant operating responsibilities"],
  ["ne-water-operator-grade-iv", "grade-iv", "Filtration makes the second Class III"],
  ["wv-water-distribution", "wds", "960 hours count"],
  ["nm-water-distribution-ds1", "ds1", "501 to 5,000"],
  ["ut-water-distribution-d1", "d1", "D1 distribution outline"],
  ["ut-wastewater-collection", "grade-i", "pressurized flow"],
  ["ok-water-treatment", "class-d", "sodium and chloride"],
  ["pa-wastewater-treatment-part1-general", "d", "100,000 gallons per day"],
  ["ky-wastewater-treatment", "i", "50,000 gallons per day"],
  ["la-wastewater-collection", "class-1", "Section 7319"],
  ["co-water-distribution", "class-s", "3,300"],
  ["ia-water-distribution", "grade-a", "250"],
  ["mo-water-distribution", "system-1", "Class II"],
  ["ms-water-distribution", "class-e", "Class E"],
  ["vt-water-distribution", "class-d", "500 people"],
  ["nd-water-distribution", "grade-ia", "six-month Grade IA"],
] as const)("keeps %s guidance beside chapter practice without claiming exam equivalence", async (key,id,fact) => fixture(async page => {
  await page.goto(base + pathHref(key,id));
  await page.locator("summary").click();
  expect(await page.locator("details p").innerText()).toContain(fact);
  await noOverflow(page);
  const plan = (await loadStudyPaths(key)).find(path => path.id === id)!;
  await page.goto(base + pathHref(key,id,plan.steps.length));
  await page.getByRole("link", {name:"All plans"}).waitFor();
  expect(await page.locator('a[href*="/us/mock/"]').count()).toBe(0);
  expect(await page.evaluate(()=> "bankRead" in window)).toBe(false);
  await noOverflow(page);
}), 15000);

it("rejects mismatched selections and keeps unsupported exams out of the lesson", async () => fixture(async page => {
  await page.goto(base + pathHref("il-water-supply","class-a",4) + "&state=OH");
  await page.getByText(/doesn’t match this course/).waitFor();
  expect(await page.locator(".us-plan-lesson").count()).toBe(0);
  for (const href of [pathHref("il-water-supply","class-a",4),pathHref("oh-water-treatment","supply-iv",3)]) {
    await page.goto(base + href);
    await page.getByRole("link", {name:"All plans"}).waitFor();
    expect(await page.locator('a[href*="/us/mock/"]').count()).toBe(0);
    await noOverflow(page);
  }
  await page.evaluate(() => { localStorage.access = "failed"; });
  await page.goto(base + pathHref("oh-water-treatment","supply-a"));
  await page.getByText(/couldn’t verify your pass/).waitFor();
  expect(await page.locator('a[href*="module="]').count()).toBe(0);
}), 15000);

it.each([
  ["mi-wastewater-treatment", "a", 4, "Written mock · 2 timed parts", "MI&grade=A"],
  ["mi-wastewater-treatment", "d", 3, "Mock options · 75 questions", "MI&grade=D"],
  ["in-wastewater-treatment", "i-sp", 3, "Mock options · 50 questions", "IN&grade=I-SP"],
  ["in-wastewater-treatment", "iv", 3, "Mock options · 100 questions", "IN&grade=IN-IV"],
  ["wi-wastewater-general", "basic-general", 6, "Mock options · 50 questions", "WI"],
] as const)("routes %s / %s to the right mock without starting an attempt", async (key,id,step,label,state) => fixture(async page => {
  await page.goto(base + pathHref(key,id,step));
  const mock = page.getByRole("link", {name:label});
  expect(await mock.getAttribute("href")).toBe("/us/mock/" + key + "?country=US&state=" + state);
  if (state === "WI") expect(await page.locator(".us-plan-exam").innerText()).toContain("38 of 50");
  expect(await page.evaluate(()=> "bankRead" in window)).toBe(false);
  await noOverflow(page);
}), 15000);

it.each([
  ["nm-water-treatment", "ws3", 4, "&grade=WS3", "120 questions", "84 of 120"],
  ["ok-water-distribution", "technician", 5, "", "50 questions", "Combined distribution and collection"],
  ["ok-wastewater-collection", "technician", 4, "", "50 questions", "Combined distribution and collection"],
] as const)("keeps %s timed practice attached to the right course", async (key, id, last, grade, count, detail) => fixture(async page => {
  await page.goto(base + pathHref(key, id, last));
  const link = page.locator('a[href*="/us/mock/"]');
  expect(await link.innerText()).toContain(count);
  expect(await link.getAttribute("href")).toBe("/us/mock/" + key + "?country=US&state=" + key.slice(0,2).toUpperCase() + grade);
  expect(await page.locator(".us-plan-exam").innerText()).toContain(detail);
  expect(await page.evaluate(()=> "bankRead" in window)).toBe(false);
  await noOverflow(page);
}), 15000);

it("retains Virginia through shared distribution study and paid practice", async () => fixture(async page => {
  await page.addInitScript(() => { localStorage.access = "paid"; });
  const key = "abc-water-distribution";
  const lesson = pathHref(key, "pressure", 1, "VA");
  await page.goto(base + pathHref(key, "choose", 1, "VA"));
  await page.locator(".us-plan-choices a").first().click();
  await page.getByRole("link", { name: "Practice this chapter" }).waitFor();
  expect(page.url()).toBe(base + lesson);
  expect(await page.evaluate(() => "bankRead" in window)).toBe(false);
  await page.getByRole("link", { name: "Practice this chapter" }).click();
  const back = page.getByRole("link", { name: /Return to study plan/ });
  expect(await back.getAttribute("href")).toBe(lesson);
  expect(new URL(page.url()).searchParams.get("state")).toBe("VA");
}), 15000);
