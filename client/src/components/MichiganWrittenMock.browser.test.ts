import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { michiganWrittenBank } from "../../../server/michiganWrittenBank";

// Real US route, shared selector, workspace CSS and written exam. The database,
// owner check and API transport are isolated. Only review can return model text.
let browser: Browser;
let html: string;
const origin = "https://mock.echelon.test";
const url = (grade: string) => origin + "/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=" + grade;
const modules: Record<string, string> = {
  ...Object.fromEntries(["SiteNav", "QuizGate", "NextStepCard", "ScoreHistory", "ReportErrorModal",
    "FeedbackModal", "QuestionBankGames", "QuizSkeleton", "FlashcardShell", "FlashcardErrorBoundary"]
    .map(name => ["@/components/" + name, "export default ()=>null;"])),
  "./UsBankQuiz": "export default ()=>null;",
  "@/components/PurchaseGate": "export default ({children})=>children;",
  "@/hooks/useQuestionBank": "export const useQuestionBank=()=>({}),useMockExamMetadata=()=>({totalQuestions:250});",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false;",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "export const useAssessmentActivity=()=>({observe:()=>{},retry:async()=>{}});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:{id:1},loading:false});",
  "@/lib/trpc": `
    import {useQuery, useMutation} from '@tanstack/react-query';
    export const trpc={
      useUtils:()=>({client:{}}),
      stripe:{checkAccess:{useQuery:()=>({data:{hasAccess:true}})}},
      exam:{startMock:{useMutation:()=>({})},submitMock:{useMutation:()=>({})}},
      tutor:{chat:{useMutation:()=>({})}},
      dedicatedWaterOral:{
        access:{useQuery:(input,opts)=>useQuery({...opts,queryKey:['oral'],queryFn:()=>window.verify(input)})},
        start:{useMutation:()=>useMutation({mutationFn:()=>window.oralStart()})},
        resume:{useMutation:()=>useMutation({mutationFn:input=>window.oralResume(input)})},
        finish:{useMutation:()=>useMutation({mutationFn:input=>window.oralFinish(input,Date.now())})},
      },
      michiganWritten:{
        access:{useQuery:(input,opts)=>useQuery({...opts,queryKey:['verified'],queryFn:()=>window.verify(input)})},
        start:{useMutation:()=>({mutateAsync:input=>window.start(input,Date.now())})},
        submit:{useMutation:()=>({mutateAsync:input=>window.submit(input,Date.now())})},
      },
    };`,
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "written.js",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Route} from 'wouter';
      import UsBankStudyRoute from '@/pages/UsBankStudyRoute';
      import '@/styles/LearningRedesign.css';
      import '@/styles/StudyDesign.css';
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}>
        <Route path="/us/mock/:courseKey"><UsBankStudyRoute tool="mock"/></Route>
      </QueryClientProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "isolated-michigan", setup(b) {
      b.onResolve({ filter: /^(?:@\/|\.\/UsBankQuiz$)/ }, a => a.path in modules ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "tsx", contents: modules[a.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0}*{box-sizing:border-box}${css}</style><div id="root"></div>
    <script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

type Issued = { grade: "A" | "B"; part: 1 | 2; accessToken?: string };
type State = {
  owner: string; denied: boolean; submissions: string[][]; starts: Issued[];
  reject: boolean; incorrectGrade: boolean;
};
async function fixture(run: (page: Page, state: State, now: number) => Promise<void>, scoring = false) {
  const state: State = { owner: "first", denied: false, submissions: [], starts: [], reject: false, incorrectGrade: false };
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const errors: string[] = [];
  page.setDefaultTimeout(4500);
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  const forms = new Map<string, Issued & { deadline: number }>();
  const items = ({grade, part}: Issued) => scoring ? [part === 1 ? 40 : 30, ...(part === 1 ? [] : [30])].map((points, i) => ({
    id: grade + part + "-" + i, area: "Operations", kind: "short", prompt: "Explain the control decision.",
    points, model: "Example answer", rubric: Array.from({ length: points }, (_, j) => "Criterion " + (j + 1)),
  })) : michiganWrittenBank(grade, part);
  try {
    const now = Date.now();
    await page.clock.setFixedTime(new Date(now));
    await page.addInitScript(() => localStorage.setItem("echelon_access_token", "test-only-pass"));
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.exposeFunction("verify", () => {
      if (state.denied) throw new Error("No entitlement");
      return { owner: state.owner };
    });
    await page.exposeFunction("start", (input: Issued, startedAt: number) => {
      const token = "signed-session-" + state.starts.push(input);
      const { grade, part } = input;
      const deadline = startedAt + (part === 1 ? 150 : 300) * 60_000;
      forms.set(token, { grade, part, deadline });
      return { grade, part, token, startedAt, deadline,
        questions: items(input).map(({ id, prompt, area, kind, points }) => ({ id, prompt, area, kind, points })) };
    });
    await page.exposeFunction("submit", ({ token, answers }: { token: string; answers: string[] }, sent: number) => {
      const issued = forms.get(token)!;
      state.submissions.push(answers);
      if (state.reject) throw new Error("Connection interrupted");
      return { grade: state.incorrectGrade ? "B" : issued.grade, part: issued.part, expired: sent > issued.deadline,
        review: items(issued).map(({ id, model, rubric }) => ({ id, model, rubric })) };
    });
    await run(page, state, now);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const answer = (p: Page) => p.getByLabel("Your answer", { exact: true });
async function checkLayout(p: Page) {
  for (const width of [320, 390, 1440]) {
    await p.setViewportSize({ width, height: 840 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
}

it("selects a written grade in the shared shell, keeps each draft and its original deadline across reload and grade changes", async () => {
  await fixture(async (p, state, now) => {
    await p.goto(url("C"));
    await p.getByLabel("Michigan practice exam").selectOption("A");
    await button(p, "Start part 1").waitFor();
    await checkLayout(p);
    await button(p, "Start part 1").click();
    await answer(p).waitFor();
    expect(await p.getByRole("timer").innerText()).toContain("2:30:00");
    expect(await p.locator("body").innerText()).not.toContain(michiganWrittenBank("A", 1)[0].model);
    await answer(p).fill("First shift report");
    await answer(p).evaluate(element => {
      const data = new DataTransfer();
      data.setData("text/plain", "x".repeat(6001));
      element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
    });
    await p.getByText(/Paste canceled/).waitFor();
    expect(await answer(p).inputValue()).toBe("First shift report");
    expect(await answer(p).evaluate(el => el.getBoundingClientRect().top - el.previousElementSibling!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(8);
    await button(p, "Flag").press("Enter");
    await button(p, "Next").click();
    await button(p, "Question 1, answered, flagged").click();
    expect(await answer(p).inputValue()).toBe("First shift report");
    expect(await p.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("test-only-pass");
    await checkLayout(p);
    await p.clock.setFixedTime(new Date(now + 120000));
    await p.reload();
    await p.getByText("2:28:00").waitFor();
    expect(await answer(p).inputValue()).toBe("First shift report");
    await button(p, "Parts").click();
    expect(await button(p, "Start part 2").isDisabled()).toBe(true);
    await p.getByLabel("Michigan practice exam").selectOption("B");
    await button(p, "Start part 2").click();
    await p.getByText("5:00:00").waitFor();
    expect(await answer(p).inputValue()).toBe("");
    await answer(p).fill("Second shift report");
    await p.goto(url("A"));
    await button(p, "Resume part 1").click();
    expect(await answer(p).inputValue()).toBe("First shift report");
    expect(state.starts).toEqual([{ grade: "A", part: 1, accessToken: "test-only-pass" }, { grade: "B", part: 2, accessToken: "test-only-pass" }]);
  });
}, 25000);

it("rejects a mismatched review and retries with the exact submitted text, including after automatic expiry", async () => {
  await fixture(async (p, state, now) => {
    await p.goto(url("A"));
    await button(p, "Start part 1").click();
    await answer(p).fill("Calculation with units");
    state.incorrectGrade = true;
    await button(p, "Submit part 1").click();
    await button(p, "Retry submission").waitFor();
    expect(await answer(p).inputValue()).toBe("Calculation with units");
    expect(await p.getByText("Model answer", { exact: true }).count()).toBe(0);
    await answer(p).fill("Revised result");
    state.incorrectGrade = false;
    state.reject = true;
    await p.clock.setFixedTime(new Date(now + 150 * 60000 + 1));
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await p.getByText(/Time expired. Your answers/).waitFor();
    await button(p, "Retry submission").waitFor();
    expect(await answer(p).getAttribute("readonly")).not.toBeNull();
    state.reject = false;
    await button(p, "Retry submission").click();
    await p.getByText("Model answer", { exact: true }).waitFor();
    expect(await p.locator(".miw-review").innerText()).toContain("Submitted after time expired");
    expect(state.submissions.map(s => s[0])).toEqual(["Calculation with units", "Revised result", "Revised result"]);
    await checkLayout(p);
    const criterion = p.getByRole("checkbox").first();
    await criterion.press("Space");
    await p.reload();
    expect(await p.getByRole("checkbox").first().isChecked()).toBe(true);
    await button(p, "Save and next").click();
    expect(await p.getByRole("checkbox").first().isDisabled()).toBe(true);
  });
}, 20000);

it("rechecks access before restoring a signed owner's work, including after a same-tab identity change", async () => {
  await fixture(async (p, state) => {
    await p.goto(url("B"));
    await button(p, "Start part 1").click();
    await answer(p).fill("Private draft");
    state.owner = "second";
    await p.evaluate(() => window.dispatchEvent(new StorageEvent("storage", {
      key: "echelon.identity-change.event", newValue: "1".repeat(32),
    })));
    await button(p, "Start part 1").waitFor();
    expect(await p.locator("body").innerText()).not.toContain("Private draft");
    await button(p, "Start part 1").click();
    await answer(p).fill("Second operator");
    state.denied = true;
    await p.evaluate(() => window.dispatchEvent(new StorageEvent("storage", {
      key: "echelon.identity-change.event", newValue: "2".repeat(32),
    })));
    await p.getByText("Check your course access").waitFor();
    expect(await answer(p).count()).toBe(0);
    state.denied = false;
    state.owner = "first";
    await button(p, "Try again").click();
    expect(await answer(p).inputValue()).toBe("Private draft");
  });
}, 20000);

it("keeps written responses usable when a tab cannot store its draft", async () => {
  await fixture(async p => {
    await p.addInitScript(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("echelon.mi-written.")) throw new DOMException("Storage unavailable", "QuotaExceededError");
        return save.call(this, key, value);
      };
    });
    await p.goto(url("B"));
    await button(p, "Start part 1").click();
    await p.getByText(/can’t save this draft/).waitFor();
    await answer(p).fill("Use the facility response plan");
    await button(p, "Next").click();
    await button(p, "Previous").click();
    expect(await answer(p).inputValue()).toBe("Use the facility response plan");
    await button(p, "Submit part 1").click();
    await p.getByText("Model answer", { exact: true }).waitFor();
  });
}, 16000);

it("requires both self-marked parts, applies the 70-point boundary, and replaces only the part being retaken", async () => {
  await fixture(async p => {
    await p.goto(url("A"));
    for (const part of [1, 2]) {
      await button(p, "Start part " + part).click();
      await answer(p).fill("Submitted response");
      await button(p, "Submit part " + part).click();
      await p.getByText("Model answer", { exact: true }).waitFor();
      await p.getByRole("checkbox").evaluateAll(nodes => {
        for (const checkbox of nodes as HTMLInputElement[]) checkbox.click();
      });
      if (part === 2) {
        await button(p, "Save and next").click();
        await p.getByText("Unanswered · 0 points").waitFor();
      }
      await button(p, "Finish review").click();
    }
    await p.getByText("Your self-assessment · 70/100").waitFor();
    await p.getByText(/You met the 70-point/).waitFor();
    await button(p, "Review part 1").click();
    await p.getByRole("checkbox").first().uncheck();
    await button(p, "Finish review").click();
    await p.getByText("Your self-assessment · 69/100").waitFor();
    await p.getByText(/below the 70-point/).waitFor();
    await button(p, "Retake part 2").click();
    await answer(p).waitFor();
    await button(p, "Parts").click();
    await p.getByText("Self-assessed 39/40").waitFor();
    expect(await p.getByText(/Your self-assessment ·/).count()).toBe(0);
  }, true);
}, 22000);

it("opens the T5 oral route, resumes the original clock and unlocks the checklist after rehearsal", async () => {
  await fixture(async (p, state, now) => {
    const questions = Array.from({ length: 6 }, (_, i) => ({ area: "Operations", prompt: "Discuss scenario " + (i + 1) }));
    const form = { token: "t5-session", deadline: now + 1800000, questions };
    await p.exposeFunction("oralStart", () => form);
    await p.exposeFunction("oralResume", ({ token }: { token: string }) => token === form.token ? form : null);
    await p.exposeFunction("oralFinish", (_: unknown, time: number) => ({
      expired: time >= form.deadline, review: questions.map(() => ["Check the safety decision."]),
    }));
    const href = origin + "/us/mock/ca-water-treatment-t5?country=US&state=CA";
    await p.goto(href);
    await p.getByLabel("California practice exam").selectOption("T5");
    await button(p, "Start oral rehearsal").waitFor();
    await checkLayout(p);
    await button(p, "Start oral rehearsal").click();
    await p.getByText("Discuss scenario 1").waitFor();
    expect(await p.getByRole("timer").innerText()).toContain("30:00");
    await button(p, "Next question").click();
    await p.getByText("Discuss scenario 2").waitFor();
    await p.clock.setFixedTime(new Date(now + 120000));
    await p.reload();
    await button(p, "Resume rehearsal").click();
    await p.getByText("Discuss scenario 2").waitFor();
    expect(await p.getByRole("timer").innerText()).toContain("28:00");
    expect(await p.getByText("Check the safety decision.").count()).toBe(0);
    for (let q = 3; q <= 6; q++) await button(p, "Next question").click();
    await button(p, "Finish and review").click();
    await p.getByText("Check the safety decision.").waitFor();
    await p.getByText("Discuss scenario 1").waitFor();
    await checkLayout(p);
    await p.reload();
    await button(p, "Start oral rehearsal").click();
    await p.getByText("Discuss scenario 1").waitFor();
    await p.clock.setFixedTime(new Date(form.deadline + 100));
    await button(p, "Review all six questions").click();
    await p.getByText("Submitted after time expired.").waitFor();
    state.denied = true;
    await p.reload();
    await p.getByText("Check your course access").waitFor();
    expect(await p.getByText("Discuss scenario 1").count()).toBe(0);
  });
}, 30000);
