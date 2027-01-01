import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { TEXAS_ELECTRICIAN_PARTS } from "../../../shared/texasElectricianBlueprint";

// The real page, part chooser, mock shell and recovery. Only the server replies are synthetic.
let browser: Browser;
let html: string;
const origin = "https://mock.echelon.test";
const COURSE = "tx-journeyman-electrician";
const PATH = "/us/texas-electrician-mock";
const modules: Record<string, string> = {
  ...Object.fromEntries(["SiteNav", "NextStepCard", "ScoreHistory", "ReportErrorModal", "FeedbackModal", "QuizSkeleton"].map(name => ["@/components/" + name, "export default ()=>null;"])),
  "@/components/PurchaseGate": "export default ({children})=>children;",
  "@/hooks/useQuestionBank": "export const useMockExamMetadata=()=>({isLoading:false,dbUnavailable:false});",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false;",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,retry});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:{id:1,email:localStorage.getItem('fixture-email')||'learner@example.test'},loading:false});",
  "@/lib/trpc": `
    const reset=()=>{};
    export const trpc={
      useUtils:()=>({client:{exam:{transferMock:{mutate:async()=>{throw new Error("unused")}},recoverMock:{query:input=>window.recover(input)}},stripe:{checkAccess:{query:async()=>({hasAccess:true,recoveryOwner:'a'.repeat(64)})}}}}),
      dashboardAuth:{me:{useQuery:()=>({data:null,isLoading:false})}},
      stripe:{checkAccess:{useQuery:()=>({data:{hasAccess:true}})}},
      exam:{
        startMock:{useMutation:()=>({reset,mutateAsync:input=>window.start(input,Date.now())})},
        submitMock:{useMutation:opts=>({reset,mutate:async input=>{try{opts.onSuccess(await window.submit(input),input)}catch(error){opts.onError?.(error,input)}}})},
      },
      tutor:{chat:{useMutation:()=>({})}},
    };`,
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Route} from 'wouter';
      import Exam from '@/pages/TexasElectricianMockExam';
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><Route path="${PATH}" component={Exam}/></QueryClientProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "isolated-texas-mock", setup(b) {
      b.onResolve({ filter: /^(?:@\/|\.\/)/ }, a => {
        const path = a.path.startsWith("./") && a.importer.includes("/client/src/components/") ? "@/components/" + a.path.slice(2) : a.path;
        return path in modules ? { path, namespace: "fixture" } : undefined;
      });
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "tsx", contents: modules[a.path], resolveDir: process.cwd() }));
    } }],
  });
  const text = (ending: string) => bundle.outputFiles.find(file => file.path.endsWith(ending))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}*{box-sizing:border-box}${text(".css")}</style>
    <div id="root"></div><script>${text(".js").replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 60_000);
afterAll(async () => { await browser?.close(); });

type Start = { courseKey: string; municipalGrade?: string };
type Submit = { sessionId: string; sessionToken: string; answers: { questionNum: number; selectedIndex: number | null }[] };

async function visit(run: (page: Page, log: { starts: Start[]; submits: Submit[]; failNext: number; saved: Map<string, unknown> }) => Promise<void>, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  const errors: string[] = [];
  const log = { starts: [] as Start[], submits: [] as Submit[], failNext: 0, saved: new Map<string, unknown>() };
  const receipts = new Map<string, Record<string, unknown>>();
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => void dialog.accept());
  try {
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin)
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.exposeFunction("recover", ({ sessionToken, courseKey }: { sessionToken: string; courseKey: string }) => {
      const receipt = receipts.get(sessionToken);
      if (!receipt || receipt.courseKey !== courseKey) throw new Error("Invalid owner");
      return { ...receipt, mode: "owned", extended: false, preview: false, questions: null };
    });
    await page.exposeFunction("start", (input: Start, now: number) => {
      const id = log.starts.push(input);
      const part = Object.values(TEXAS_ELECTRICIAN_PARTS).find(item => item.grade === input.municipalGrade)!;
      const questions = Array.from({ length: part.questions }, (_, i) => ({
        id: (part.grade === "TX-NEC" ? 90_001 : 90_178) + i, module: "Feeders", question: `${part.name} item ${i + 1}`, options: ["Alpha", "Bravo", "Charlie", "Delta"],
      }));
      const session = { sessionId: `mock-${id}`, examType: COURSE, municipalGrade: input.municipalGrade, deadline: now + part.minutes * 60_000 };
      receipts.set(`ticket-${id}`, { ...session, owner: "learner@example.test", courseKey: COURSE, questionNums: questions.map(question => question.id) });
      return { ...session, transferable: true, token: `ticket-${id}`, preview: false, duration: part.minutes * 60, questions };
    });
    await page.exposeFunction("submit", (input: Submit) => {
      log.submits.push(input);
      // One durable result for one session, however often the same answers arrive.
      const calculations = input.answers.length === TEXAS_ELECTRICIAN_PARTS.calculations.questions;
      const total = calculations ? 24 : 56;
      const review = input.answers.map(({ questionNum }, i) => ({
        questionNum, scored: i < total, correctIndex: 0, explanation: `Explanation ${questionNum}`,
        steps: calculations ? [{ l: "Find the load", c: "2 x 50 = 100 A" }] : null,
      }));
      const score = review.filter((item, i) => item.scored && input.answers[i].selectedIndex === 0).length;
      log.saved.set(input.sessionId, score);
      if (log.failNext > 0) { log.failNext--; throw new Error("Synthetic lost response"); }
      return { score, total, pct: Math.round(score / total * 100), passed: score / total >= 0.7, persisted: true, unavailableCount: 0,
        moduleBreakdown: { Feeders: { correct: score, total } }, reviewToken: "receipt", review };
    });
    await run(page, log);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

const open = (page: Page, grade: string) => page.goto(`${origin}${PATH}?country=US&state=TX&grade=${grade}`);
const answer = (page: Page, option = "Alpha") => page.getByRole("button", { name: new RegExp(`^[A-D]\\.?\\s*${option}$`) }).click();

describe("Texas electrician mock exam page", () => {
  it.each([390, 1280])("offers both parts and starts nothing until one is opened, at %ipx", async width => {
    await visit(async (page, log) => {
      await page.goto(origin + PATH);
      await page.getByRole("heading", { name: "Choose a mock exam" }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const text = await page.locator("main").innerText();
      for (const part of Object.values(TEXAS_ELECTRICIAN_PARTS)) for (const fact of [part.name, String(part.questions), `${part.minutes} min`]) expect(text).toContain(fact);
      await page.getByRole("link", { name: /Open Calculations/ }).click();
      await page.getByRole("button", { name: /Start Exam/ }).waitFor();
      const intro = await page.locator(".mes-intro-card").innerText();
      for (const fact of ["26 MCQ", "1 h 50 min", "70% (17/24)", "24 scored questions · 2 unscored questions"]) expect(intro).toContain(fact);
      expect(await page.getByLabel("Exam part").locator("option").allTextContents()).toEqual(["NEC Knowledge", "Calculations"]);
      expect(log.starts).toEqual([]);
    }, width);
  }, 20_000);

  it("keeps answers and place through a reload and a visit to the other part, then saves one result after a lost reply", async () => {
    await visit(async (page, log) => {
      await open(page, "TX-CALC");
      await page.getByRole("button", { name: /Start Exam/ }).click();
      await page.getByText("Calculations item 1", { exact: true }).waitFor();
      await answer(page);
      await page.getByRole("button", { name: /^Next/ }).first().click();
      await page.getByText("Calculations item 2", { exact: true }).waitFor();
      await answer(page, "Bravo");
      await page.waitForTimeout(400);

      await page.reload();
      await page.getByText("Calculations item 2", { exact: true }).waitFor();
      for (const label of ["Question 1, answered", "Question 2, answered", "Question 3, unanswered"]) expect(await page.locator(`[aria-label^="${label}"]`).count(), label).toBe(1);

      // The other part is a separate exam. Opening it neither starts nor changes anything.
      await open(page, "TX-NEC");
      await page.getByRole("button", { name: /Start Exam/ }).waitFor();
      expect(log.starts).toHaveLength(1);
      await open(page, "TX-CALC");
      await page.getByText("Calculations item 2", { exact: true }).waitFor();
      expect(log.starts).toEqual([expect.objectContaining({ courseKey: COURSE, municipalGrade: "TX-CALC" })]);

      log.failNext = 1;
      await page.getByRole("button", { name: /Submit/ }).first().click();
      const retry = page.getByRole("button", { name: /retry|try again/i }).first();
      await retry.waitFor();
      await retry.click();
      await page.getByText("1 / 24 scored questions correct", { exact: false }).waitFor();
      expect(log.submits).toHaveLength(2);
      expect(log.submits[1]).toEqual(log.submits[0]);
      expect([...log.saved]).toEqual([["mock-1", 1]]);
      expect(log.submits[0].answers.slice(0, 3).map(item => item.selectedIndex)).toEqual([0, 1, null]);

      await page.getByRole("button", { name: /Review Answers/ }).click();
      await page.getByText("Show explanation").first().click();
      expect(await page.locator(".mes-review-steps").first().innerText()).toContain("2 x 50 = 100 A");
      expect(await page.getByRole("link", { name: "Open NEC Knowledge" }).getAttribute("href")).toContain("grade=TX-NEC");
    });
  }, 30_000);

  it("explains a mixed-up link and starts no exam", async () => {
    await visit(async (page, log) => {
      await open(page, "TX-MIX");
      await page.getByRole("heading", { name: "Check your exam selection" }).waitFor();
      await page.getByRole("link", { name: "Choose a part" }).click();
      await page.getByRole("heading", { name: "Choose a mock exam" }).waitFor();
      expect(log.starts).toEqual([]);
    });
  }, 20_000);
});
