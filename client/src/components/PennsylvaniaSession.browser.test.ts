import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { paCourses } from "@shared/pennsylvaniaSession";

let html: string;
let browser: Browser;
beforeAll(async () => {
  const fixtures: Record<string, string> = {
    "./SiteNav": "export default ()=>null;",
    "@/components/SiteNav": "export default ()=>null;",
    "@/components/PurchaseGate": "export default ({children})=>children;",
    "@/components/MockExamShell": "export default ()=> <div>Original practice set</div>;",
    "@/hooks/useQuestionBank": "export const useMockExamMetadata=()=>({}),useQuestionBank=()=>({});",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
    "@/hooks/useQcAccess": "export const getStoredAccessToken=()=>localStorage.getItem('token') || undefined;",
    "@/_core/hooks/useAuth": "export const useAuth=()=>({user:null,loading:false});",
    "@/lib/trpc": `
      import {paForms} from '@shared/pennsylvaniaSession';
      function form(tests) {
        return {token:'fixture',deadline:Number(sessionStorage.getItem('deadline')),serverTime:Date.now(),
          sections:tests.map(test=>({test,questions:Array.from({length:paForms[test].count},
            (_,i)=>({question:test+' scenario '+(i+1),options:['Alpha','Bravo','Charlie','Delta']}))}))};
      }
      const available = course => Object.keys(paForms).filter(key => paForms[key].course === course ||
        (key === 'distribution' && sessionStorage.getItem('distributionPass') === 'active'));
      const client={pennsylvaniaSession:{
        available:{mutate:async ({accessToken,course}) => ({owner:accessToken||'first', tests:available(course)})},
        start:{mutate:async ({course,tests}) => {
          if (tests.some(test => !available(course).includes(test))) throw new Error('Check your access to each selected course.');
          sessionStorage.setItem('deadline',String(Date.now()+14400000));
          sessionStorage.setItem('issued',JSON.stringify(tests));
          return form(tests);
        }},
        resume:{mutate:async ()=>form(JSON.parse(sessionStorage.getItem('issued')))},
        submit:{mutate:async ({answers})=> {
          const tests=JSON.parse(sessionStorage.getItem('issued'));
          sessionStorage.setItem('answerCopy',JSON.stringify(answers));
          return tests.map((test,i)=>({test,score:i?30:20,passed:!i,review:answers[i].map(()=>({correctIndex:1,explanation:"Review available"}))}));
        }},
      }};
      export const trpc={useUtils:()=>({client})};`,
  };
  for (const name of ["QuestionBankGames", "FlashcardShell", "FlashcardErrorBoundary", "QuizSkeleton"]) {
    fixtures["@/components/" + name] = "export default ()=>null;";
  }
  fixtures["./UsBankQuiz"] = "export default ({courseKey})=><p>Practice for {courseKey}</p>;";
  const result = await build({
    bundle: true, write: false, format: "iife", outfile: "fixture.js", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from 'react-dom/client';
      import { Route } from 'wouter';
      import '@/styles/LearningRedesign.css';
      import UsBankStudyRoute from '@/pages/UsBankStudyRoute';
      createRoot(document.getElementById('root')).render(<>
        <Route path="/us/mock/:courseKey"><UsBankStudyRoute tool="mock"/></Route>
        <Route path="/us/practice/:courseKey"><UsBankStudyRoute tool="practice"/></Route>
      </>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "pa-fixtures", setup(b) {
      b.onResolve({ filter: /^(@\/|\.\/(UsBankQuiz|SiteNav)$)/ }, a => a.path in fixtures ? { path: a.path, namespace: "fixture" } : undefined);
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

async function fixture(run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 320, height: 780 } });
  try {
    page.setDefaultTimeout(5000);
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: html }));
    await run(page);
  } finally { await page.close(); }
}
const path = (index: number) => "https://pa.example.test/us/mock/" + paCourses[index] + "?country=US&state=PA";

it("uses one clock for both water exams, restores flags and answers, and reports each test on expiry", async () => fixture(async page => {
  const now = Date.now();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const button = (name: RegExp) => page.getByRole("button", { name });
  await page.clock.setFixedTime(new Date(now));
  await page.goto(path(0));
  await page.getByText("2 tests · 87 questions · 4 hours").waitFor();
  expect(await fits()).toBe(true);
  await button(/Start timed session/).click();
  await page.getByText("water scenario 1", { exact: true }).waitFor();
  await button(/Bravo/).click();
  await button(/^Flag$/).click();
  expect(await fits()).toBe(true);
  await page.getByLabel("Jump to test").selectOption("1");
  await page.getByText("filtration scenario 1", { exact: true }).waitFor();
  await button(/Charlie/).click();
  expect(await page.getByText("Review available").count()).toBe(0);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("scenario");
  await page.clock.setFixedTime(new Date(now + 1200000));
  await page.reload();
  await page.getByText("3:40:00").waitFor();
  expect(await button(/Charlie/).getAttribute("aria-pressed")).toBe("true");
  await page.getByLabel("Jump to test").selectOption("0");
  expect(await button(/Bravo/).getAttribute("aria-pressed")).toBe("true");
  expect(await button(/^Flagged$/).getAttribute("aria-pressed")).toBe("true");
  await page.setViewportSize({ width: 1240, height: 920 });
  expect(await fits()).toBe(true);
  await page.clock.setFixedTime(new Date(now + 14400000));
  await page.getByText("Session complete").waitFor();
  expect(await page.locator(".pa-score strong:last-of-type").allTextContents()).toEqual(["Passed", "Keep practicing"]);
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("answerCopy")!));
  expect(saved.map((a: unknown[]) => a.length)).toEqual([34,53]);
  expect(saved.map((a: unknown[]) => a[0])).toEqual([1,2]);
  await button(/Review answers/).first().click();
  await page.getByText("Review available").waitFor();
}), 20000);

it("drops an expired pass on retry and keeps the learner's other choices", async () => fixture(async page => {
  await page.addInitScript(() => sessionStorage.setItem("distributionPass", "active"));
  await page.goto(path(0));
  const filtration = page.getByRole("checkbox", { name: /Conventional filtration/ });
  const distribution = page.getByRole("checkbox", { name: /Water distribution/ });
  const start = page.getByRole("button", { name: /Start timed session/ });
  await filtration.uncheck();
  await distribution.check();
  await page.getByText("2 tests · 83 questions · 4 hours").waitFor();
  await page.evaluate(() => sessionStorage.removeItem("distributionPass"));
  await start.click();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByText("1 test · 34 questions · 4 hours").waitFor();
  expect(await distribution.count()).toBe(0);
  expect(await filtration.isChecked()).toBe(false);
  await start.click();
  await page.getByText("water scenario 1", { exact: true }).waitFor();
  expect(await page.evaluate(() => sessionStorage.getItem("issued"))).toBe(JSON.stringify(["water"]));
}), 20000);

it("checks all four entry courses, account changes and the older independent practice route", async () => fixture(async page => {
  for (const [index, count] of [87, 49, 82, 78].entries()) {
    await page.goto(path(index));
    await page.getByText(new RegExp(count + " questions · 4 hours")).waitFor();
    expect(await page.getByRole("checkbox").count()).toBe(index === 0 ? 2 : 1);
  }
  await page.getByText("Start timed session").click();
  await page.getByText("collection scenario 1").waitFor();
  await page.evaluate(() => { localStorage.setItem("token", "second"); window.dispatchEvent(new Event("storage")); });
  await page.getByText("Start timed session").waitFor();
  expect(await page.getByText("collection scenario 1").count()).toBe(0);
  await page.getByText(/Open 100-question/).click();
  await page.getByText("Original practice set").waitFor();
}), 20000);

it("opens all three ungraded treatment guides without issuing a timed form", async () => fixture(async page => {
  await page.goto(path(2));
  await page.getByRole("link", { name: /Study the three Part II/ }).click();
  await page.getByRole("heading", { name: "Activated sludge" }).waitFor();
  const result = page.locator(".pa-tech output");
  await page.getByLabel(/Settled volume/).fill("1001");
  expect(await result.textContent()).toMatch(/cannot exceed/);
  await page.getByLabel(/Settled volume/).fill("300");
  expect(await result.textContent()).toBe("100 mL/g");
  await page.getByLabel(/MLSS/).fill("0");
  expect(await result.textContent()).toMatch(/positive/);
  await page.getByRole("button", { name: "Reset example" }).click();
  for (const [name, expected] of [["Activated sludge", "120 mL/g"], ["Fixed film", "120 gal/ft²/day"], ["Ponds and lagoons", "25 days"]]) {
    await page.getByRole("navigation", { name: "Treatment technology" }).getByRole("link", { name: new RegExp(name) }).click();
    await page.getByRole("heading", { name }).waitFor();
    expect(await result.textContent()).toBe(expected);
    expect(await page.locator(".pa-tech details").count()).toBe(4);
    await page.locator(".pa-tech summary").first().click();
    expect(await page.locator(".pa-tech details[open] p").isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.evaluate(() => sessionStorage.getItem("issued"))).toBeNull();
  }
  await page.getByRole("link", { name: "Back to Part I practice" }).click();
  await page.getByText("Practice for " + paCourses[2]).waitFor();
  const practice = path(3).replace("/mock/", "/practice/");
  await page.goto(practice + "&technology=ponds");
  await page.getByText("Practice for " + paCourses[3]).waitFor();
}), 20000);
