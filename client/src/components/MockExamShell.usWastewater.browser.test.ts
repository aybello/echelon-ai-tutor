import { texasAnswers } from "../../../shared/texasPractice";
import { existsSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// Use the real route components, wouter URL handling, registry, study outlines,
// mock shell and recovery. The browser receives synthetic signed-session replies.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  ...Object.fromEntries(["SiteNav", "QuizGate", "NextStepCard", "ScoreHistory", "ReportErrorModal",
    "FeedbackModal", "QuestionBankGames", "QuizSkeleton", "FlashcardShell", "FlashcardErrorBoundary"]
    .map(name => ["@/components/" + name, "export default ()=>null;"])),
  "./UsBankQuiz": "export default ()=>null;",
  "@/components/PurchaseGate": "export default ({children})=>children;",
  "@/hooks/useQuestionBank": `export const useQuestionBank=()=>({}),useMockExamMetadata=bank=>({totalQuestions:250,...JSON.parse(localStorage.getItem("fixture-meta-"+bank)||"{}")});`,
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false;",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,retry});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:localStorage.getItem('fixture-auth')==='otp'?null:{id:1,email:localStorage.getItem('fixture-email')||'learner@example.test'},loading:false});",
  "@/lib/trpc": `
    const reset=()=>{};
    export const trpc={
      useUtils:()=>({client:{exam:{transferMock:{mutate:input=>window.transfer(input)},recoverMock:{query:async input=>{await window.pauseRecovery?.();return window.recover(input)}}},stripe:{checkAccess:{query:async()=>({hasAccess:true,recoveryOwner:'a'.repeat(64)})}},pennsylvaniaSession:{available:{mutate:async()=>({owner:'a'.repeat(64),tests:['water','filtration']})}}}}),
      stripe:{checkAccess:{useQuery:()=>({data:{hasAccess:true}})}},
      exam:{
        startMock:{useMutation:()=>({reset,mutateAsync:input=>window.start(input,Date.now())})},
        submitMock:{useMutation:opts=>({reset,mutate:async input=>opts.onSuccess(await window.submit(input),input)})},
      },
      tutor:{chat:{useMutation:()=>({})}},
    };`,
};
beforeAll(async () => {
  const pages = [1, 2, 3, 4].flatMap(level => [
    { page: "WpiClass" + level + "WaterMockExam", path: "/wpi-class" + level + "-water-mock" },
    { page: "WpiClass" + level + "WaterDistMockExam", path: "/wpi-class" + level + "-water-dist-mock" },
    { page: "WpiClass" + level + "WastewaterMockExam", path: "/wpi-class" + level + "-wastewater-mock" },
    { page: "WpiClass" + level + "WaterCollMockExam", path: "/wpi-class" + level + "-water-coll-mock" },
  ]);
  pages.push(
    { page: "UsClass1WaterMockExam", path: "/us-class1-water-mock" },
    { page: "UsClass1WaterDistMockExam", path: "/us-class1-water-dist-mock" },
    { page: "UsTexasClassDMockExam", path: "/us-texas-class-d-water-mock" },
  );
  // Send the production bundle to each fresh browser context without
  // transferring several extra megabytes before every navigation.
  const bundle = await build({
    minify: true,
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {Toaster} from 'sonner';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Route,Switch} from 'wouter';
      import UsBankStudyRoute from '@/pages/UsBankStudyRoute';
      ${pages.map(({ page }) => `import ${page} from '@/pages/${page}';`).join("\n")}
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}>
        {localStorage.getItem("fixture-toasts") && <Toaster/>}
        <Switch>
          ${pages.map(({ page, path }) => `<Route path="${path}" component={${page}}/>`).join("\n")}
          <Route path="/us/mock/:courseKey"><UsBankStudyRoute tool="mock"/></Route>
        </Switch>
      </QueryClientProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "isolated-us-mocks", setup(b) {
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

type Start = { courseKey: string; usPractice?: true; studyState?: string; municipalGrade?: string; extendedPractice?: boolean };
type Submit = { bankKey: string; sessionToken: string; answers: { questionNum: number; selectedIndex: number | null }[] };
const trials = [1, 7, 17, 29, 38, 55, 70, 82, 99, 110];
const origin = "https://mock.echelon.test";
const usBankScope = (key: string) =>
  key.startsWith("wpi-class") && !["wpi-class1-water", "wpi-class1-water-dist"].includes(key)
    ? { usPractice: true } : {};
const standalone = (key: string) => key.startsWith("wpi-") || key.startsWith("us-");
const url = (key: string, state?: string) => origin + (standalone(key) ? "/" + key + "-mock" : "/us/mock/" + key)
  + (state ? "?country=US&state=" + state : "");

// Expectations are independent of the production format resolver. Only 110-item
// forms in this matrix include trial questions.
const format = (count: number, hours = 3, percent = 70) => ({ count, hours, percent, scored: count === 110 ? 100 : count });
type Format = ReturnType<typeof format> & {
  uses2025Blueprint?: boolean;
  california?: { mathCount: number; minMath: number; statements: number; mathPoints: number; minimum: number; points: number };
};
type RecoveryReceipt = { owner: string | null; sessionId: string; examType: string; courseKey: string;
  municipalGrade?: string; region?: string; extended?: boolean; deadline: number; preview?: boolean;
  wisconsinThreshold?: 0.75; delawareThreshold?: 0.75;
  questionNums: number[]; questions?: unknown[] | null };
async function fixture(settings: (input: Start) => Format, run: (p: Page, starts: Start[], submits: Submit[], receipts: Map<string, RecoveryReceipt>, sessions: Map<string, Format>) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const errors: string[] = [], starts: Start[] = [], submits: Submit[] = [];
  const sessions = new Map<string, Format>();
  const receipts = new Map<string, RecoveryReceipt>();
  let saved: {selected:(number|null)[]; flagged:number[]; currentIdx:number} | undefined;
  let transferable: unknown;
  page.setDefaultTimeout(4000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  try {
    await page.clock.setFixedTime(new Date());
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.exposeFunction("recover", async (input: { sessionToken: string; courseKey: string; legacyAnonymous?: true }) => {
      const receipt = receipts.get(input.sessionToken);
      const email = await page.evaluate(() => localStorage.getItem("fixture-email") || "learner@example.test");
      if (!receipt || receipt.courseKey !== input.courseKey || (receipt.owner && receipt.owner !== email)) throw new Error("Invalid owner");
      if (!receipt.owner && !input.legacyAnonymous) return { mode: "anonymous" };
      return { ...receipt, mode: receipt.owner ? "owned" : "anonymous", extended: receipt.extended === true,
        preview: receipt.preview === true, questions: receipt.questions ?? null };
    });
    await page.exposeFunction("transfer",(input:{action:string; progress:typeof saved; device?:string})=>{
      if(input.action==="save") {saved=input.progress; return {action:"saved"};}
      if(!input.device || !saved || !transferable) throw new Error("Missing transfer");
      return {...transferable as object,action:"resumed",progress:saved};
    });
    await page.exposeFunction("start", async (input: Start, now: number) => {
      const id = starts.push(input);
      const spec = settings(input);
      const duration = spec.hours * 3600;
      const token = "ticket-" + id;
      const mixed = input.municipalGrade === "TX-MIX";
      const questionId = (index: number) => mixed && index < 3 ? 89001 + index : 7001 + index;
      sessions.set(token, spec);
      receipts.set(token, { owner: await page.evaluate(() => localStorage.getItem("fixture-email") || "learner@example.test"),
        sessionId: "mock-" + id, examType: input.courseKey, courseKey: input.courseKey, municipalGrade: input.municipalGrade,
        wisconsinThreshold: spec.percent === 75 && input.courseKey.startsWith("wi-") ? 0.75 : undefined,
        delawareThreshold: spec.percent === 75 && input.courseKey.startsWith("de-") ? 0.75 : undefined,
        region: input.studyState, extended: input.extendedPractice, deadline: now + duration * 1000,
        questionNums: Array.from({ length: spec.count }, (_, i) => questionId(i)) });
      return transferable = { transferable:true, sessionId: "mock-" + id, token, examType: input.courseKey, preview: false, uses2025Blueprint: spec.uses2025Blueprint,
        municipalGrade: input.municipalGrade,
        duration, deadline: now + duration * 1000,
        questions: Array.from({ length: spec.count }, (_, i) => ({
          id: questionId(i), module: "Operations", question: "Practice item " + (i + 1),
          options: mixed && i < 3 ? texasAnswers(["Alpha", "Bravo", "Charlie", "Delta"]) : i < (spec.california?.statements ?? 0) ? ["True", "False"] : ["Alpha", "Bravo", "Charlie", "Delta"],
        })) };
    });
    await page.exposeFunction("submit", (input: Submit) => {
      submits.push(input);
      const spec = sessions.get(input.sessionToken)!;
      const review = input.answers.map(({ questionNum }) => ({
        questionNum, correctIndex: questionNum >= 89001 ? 5 : 0, explanation: "Explanation for " + questionNum,
        scored: spec.count === spec.scored || !trials.includes(questionNum - 7000),
      }));
      const ca = spec.california;
      const weight = (index: number) => ca
        ? (index < ca.statements ? 1 : index >= spec.count - ca.mathCount ? ca.mathPoints : 2)
        : spec.count === 75 && index >= 50 ? 2 : 1;
      const total = review.reduce((sum, item, i) => sum + (item.scored ? weight(i) : 0), 0);
      const score = review.reduce((sum, item, i) => sum +
        (item.scored && item.correctIndex === input.answers[i].selectedIndex ? weight(i) : 0), 0);
      const passed = ca ? score >= ca.minimum && input.answers.slice(-ca.mathCount).filter(a => a.selectedIndex === 0).length >= ca.minMath
        : score / total >= spec.percent / 100;
      return { score, total, pct: Math.round(score / total * 100), passed, persisted: true,
        unavailableCount: 0, moduleBreakdown: { Operations: { correct: score, total } }, reviewToken: "receipt", review };
    });
    await run(page, starts, submits, receipts, sessions);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

async function start(page: Page, { count, hours, percent, scored, california }: Format) {
  const button = page.getByRole("button", { name: /Start Exam/ });
  await button.waitFor();
  const intro = await page.locator(".mes-intro-card").innerText();
  if (count === 110 && new URL(page.url()).searchParams.get("state") === "AZ")
    expect(intro).toMatch(/up to 110\b/i);
  if (california) {
    if (california.statements) expect(intro).toContain(california.statements + " true or false");
    else expect(intro).toContain((count - 25 - california.mathCount) + " case-based multiple choice");
    expect(intro).toContain(Math.floor(hours) + (hours % 1 ? " h 30 min" : " h"));
    expect(intro).toContain(california.minimum + "/" + california.points + " + " + california.minMath + "/" + california.mathCount + " math");
    if (count === 61) expect(intro).toContain("6 case-based multiple choice");
  } else {
    expect(intro).toContain(count + (page.url().includes("/us/mock/de-wastewater-treatment") || page.url().includes("TX-MIX") ? " items" : " MCQ"));
    expect(intro).toContain(hours + " Hours");
    if (count === 75) expect(intro).toContain("70/100 points");
    else expect(intro).toContain(percent + "% (" + Math.ceil(scored * percent / 100) + "/" + scored + ")");
    if (hours !== 3) expect(intro).not.toMatch(/(?:three|3)[ -]hours?/i);
  }
  if (percent !== 70) expect(intro).not.toContain("70%");
  if (count === 110) {
    expect(intro).toContain("100 scored questions");
    expect(intro).toContain("10 unscored questions");
  } else if (await page.getByLabel("Practice length").count()) {
    // The other option mentions trial items. The selected form scores all 100.
    expect(await page.getByLabel("Practice length").inputValue()).toBe("100");
    expect(await page.locator(".mes-scoring-note").count()).toBe(0);
    expect(intro).not.toMatch(/110 MCQ|up to 110/i);
  } else expect(intro).not.toMatch(/unscored|110 MCQ|up to 110/i);
  await button.click();
  await page.getByText("Practice item 1", { exact: true }).waitFor();
  expect(await page.locator(".mes-active-header").innerText()).toContain("Q1 / " + count);
  expect(await page.locator(".mes-active-header-right").innerText()).toContain(Math.floor(hours) + (hours % 1 ? ":30:00" : ":00:00"));
  const labels = await page.locator(".mes-navigator > div > button").evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
  expect(labels).toEqual(Array.from({ length: count }, (_, i) => "Question " + (i + 1) + ", unanswered"));
  expect(await page.locator("body").innerText()).not.toMatch(/unscored|excluded from|explanation for/i);
}

it.each([
  ["province=AB", "province=AB"],
  ["country=CA", "country=CA"],
  ["country=US&state=AZ&province=NS", "province=NS"],
  ["country=US&state=AZ", "country=US&state=AZ"],
])("retains only the selected market on shared collection mock return links for %s", async (search, expected) => {
  const key = "wpi-class2-water-coll";
  const spec = format(expected.includes("state=AZ") ? 110 : 100);
  await fixture(() => spec, async (page, starts) => {
    await page.goto(url(key) + "?" + search + "&token=drop");
    const target = "/" + key + "?" + expected;
    expect(await page.locator('a[href^="/wpi-class2-water-coll"]').last().getAttribute("href")).toBe(target);
    await start(page, spec);
    expect(starts).toEqual([{ courseKey: key, ...(spec.count === 110 && { studyState: "AZ", usPractice: true }) }]);
    // The fixture bundles the mock routes only. Capture the real outbound
    // navigation without booting the entire mock bundle on the practice page.
    await page.route(origin + target, route => route.fulfill({ contentType: "text/html", body: "<main>Practice</main>" }));
    await page.locator(".mes-active-bar button").first().click();
    await page.waitForURL(origin + target);
  });
});

const wpi = (grade: number, course: string) => "wpi-class" + grade + "-" + course;
it.each([
  ["FL", "fl-wastewater-treatment", "D", 2, "Florida"],
  ["IN", "in-wastewater-treatment", "I-SP", 3, "Indiana"],
] as const)("keeps %s municipal drafts and deadlines separate on both grade forms", async (state, key, grade, hours, name) => {
  await fixture(input => input.municipalGrade === grade ? format(50, hours) : format(100), async (page, starts) => {
    const now = Date.now();
    await page.clock.setFixedTime(new Date(now));
    await page.goto(url(key, state));
    const picker = page.getByLabel(name + " practice exam");
    await picker.selectOption(grade);
    await page.getByText("70% (35/50)", { exact: true }).waitFor();
    expect(new URL(page.url()).searchParams.get("grade")).toBe(grade);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const space = await picker.evaluate(select => select.getBoundingClientRect().top - select.previousElementSibling!.getBoundingClientRect().bottom);
      expect(space).toBeGreaterThanOrEqual(8);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await start(page, format(50, hours));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(now + 60_000));
    if (state === "IN") await page.getByLabel("Switch practice exam").selectOption("");
    else await page.getByRole("link", { name: /Switch to Classes/ }).click();
    await start(page, format(100));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.clock.setFixedTime(new Date(now + 120_000));
    if (state === "IN") await page.getByLabel("Switch practice exam").selectOption(grade);
    else await page.getByRole("link", { name: "Switch to Class " + grade, exact: true }).click();
    for (const [path, answer, time] of [
      [url(key, state) + "&grade=" + grade, /Alpha/, (hours - 1) + ":58:00"],
      [url(key, state), /Bravo/, "2:59:00"],
    ] as const) {
      await page.goto(path);
      await page.getByText("Practice item 1", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: answer }).getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-active-header-right").innerText()).toContain(time);
    }
    expect(starts).toEqual([{ courseKey: key, municipalGrade: grade }, { courseKey: key }]);
  });
}, 25000);

it("never starts an ambiguous or foreign municipal grade", async () => {
  await fixture(() => format(100), async (page, starts) => {
    for (const search of ["grade=D&grade=D", "state=IN&grade=D", "grade=I-SP", "grade=A-SO"]) {
      await page.goto(url("fl-wastewater-treatment") + "?" + search);
      await page.getByRole("link", { name: "Choose a grade" }).waitFor();
      expect(await page.locator(".mes-start-button").count()).toBe(0);
    }
    expect(starts).toHaveLength(0);
  });
}, 15000);

it.each([
  ["GA", "wpi-class4-wastewater", 2025, "Treatment Process Evaluation & Adjustment: 42", false],
  ["NV", "wpi-class4-water-coll", 2025, "Lift Station Operation & Maintenance: 16", true],
  ["NV", "wpi-class4-wastewater", 2, "Treatment processes: 35", true],
  ["NV", "wpi-class4-water-coll", 2, "Lift stations: 15", false],
] as const)("Class IV intro uses metadata and respects the issued form in %s for %s version %i", async (state, key, version, expected, strict) => {
  await fixture(() => ({ ...format(110), uses2025Blueprint: strict }), async (page, starts) => {
    await page.addInitScript(({ bank, blueprintVersion }) => {
      const moduleTargets = bank.endsWith("-coll")
        ? { "Equipment Operation, Evaluation & Maintenance": 23, "Collection System O&M & Restoration": 23,
          "Lift Station Operation & Maintenance": 16, "Collection System Monitoring, Evaluation & Adjustment": 20,
          "Security, Safety & Administrative Procedures": 18 }
        : { "Equipment Evaluation, Maintenance & Operation": 28, "Treatment Process Evaluation & Adjustment": 42,
          "Laboratory Analysis": 15, "Security, Safety & Administrative Procedures": 15 };
      localStorage.setItem("fixture-meta-" + bank, JSON.stringify({ blueprintVersion, moduleTargets }));
      localStorage.setItem("fixture-toasts", "1");
    }, { bank: key.replace("-water-coll", "-wastewater-coll"), blueprintVersion: version });
    await page.goto(url(key, state));
    const intro = await page.locator(".mes-intro-card").innerText();
    expect(intro).toContain(expected);
    expect(intro.includes("This mock uses the 2025 WPI outline")).toBe(version === 2025);
    await start(page, format(110));
    expect(starts).toEqual([{ courseKey: key, studyState: state, ...usBankScope(key) }]);
    if (strict) await page.getByText(/This Class IV mock uses the 2025 WPI mix/).waitFor();
    else if (version === 2025) await page.getByText(/This mock follows the topic mix/).waitFor();
    else expect(await page.getByText(/This Class IV mock uses the 2025 WPI mix/).count()).toBe(0);
  });
}, 15000);

const formats: [state: string | undefined, key: string, count: number, forwarded?: string, hours?: number, percent?: number][] = [
  ...[1, 2, 3, 4].flatMap<[string, string, number, string | undefined]>(level => [
    ["AZ", level === 1 ? "us-class1-water" : wpi(level, "water"), 110, "AZ"],
    ["AZ", level === 1 ? "us-class1-water-dist" : wpi(level, "water-dist"), 110, "AZ"],
    ["AZ", wpi(level, "wastewater"), 110, "AZ"],
    ["AZ", wpi(level, "water-coll"), 110, "AZ"],
    ["OR", wpi(level, "water-coll"), 110, "OR"],
    ["NV", wpi(level, "water-coll"), 110, "NV"],
    ["OR", wpi(level, "wastewater"), 110, "OR"],
    ["NV", wpi(level, "wastewater"), level === 1 ? 100 : 110, level === 1 ? undefined : "NV"],
  ]),
  [undefined, "ut-wastewater-treatment", 110, undefined],
  [undefined, "ut-wastewater-collection", 110, undefined],
  [undefined, "ut-water-treatment", 100, undefined],
  [undefined, "ky-wastewater-treatment", 100, undefined],
  // Arizona uses the dedicated US Class I pages for water treatment and distribution.
  ["AZ", "wpi-class1-water", 100],
  ["AZ", "wpi-class1-water-dist", 100],
  ["OH", "us-class1-water", 110, "OH"],
  ["OH", "us-class1-water-dist", 110, "OH"],
  ["OH", "wpi-class2-water", 110, "OH"],
  ["OH", "wpi-class3-water", 110, "OH"],
  ["OH", "wpi-class2-water-dist", 110, "OH"],
  ["OH", "wpi-class4-water", 100],
  ["OH", "wpi-class3-water-dist", 100],
  ["ID", "us-class1-water-dist", 100],
  ["AK", "wpi-class3-water", 100, "AK"],
  ["CT", "wpi-class2-water-dist", 100, "CT"],
  ["MT", "wpi-class2-wastewater", 100, "MT"],
  ["AL", "wpi-class1-water-coll", 100, "AL"],
  ["TN", "wpi-class2-water-coll", 100, "TN"],
  ["AK", "wpi-class2-water-coll", 100, "AK"],
  ["GA", "wpi-class3-wastewater", 100, "GA"],
  ["SD", "us-class1-water", 110, "SD"],
  ["SD", "us-class1-water-dist", 110, "SD"],
  ["HI", "us-class1-water", 110, "HI"],
  ["HI", "us-class1-water-dist", 110, "HI"],
  ["SC", "wpi-class4-water", 100, "SC", 4],
  ["SC", "wpi-class4-water-dist", 100, "SC", 4],
  ["SC", "wpi-class4-wastewater", 110, "SC", 4],
  ["WI", "wi-water-treatment", 80, undefined, 3, 75],
  ["WI", "wi-water-distribution", 40, undefined, 3, 75],
  ["WI", "wi-wastewater-general", 50, undefined, 3, 75],
  ["WI", "wi-wastewater-ss-basic", 50, undefined, 3, 75],
  ["FL", "fl-water-distribution-l3", 50, undefined, 2],
  ["TX", "tx-water-a", 100, undefined, 6],
  ["TX", "tx-wastewater-a", 100, undefined, 6],
  ["TX", "us-texas-class-d-water", 60],
];
it.each(formats)("starts %s / %s with %i questions and the matching state context", async (state, key, count, forwarded, hours, percent) => {
  const spec = format(count, hours, percent);
  await fixture(() => spec, async (page, starts) => {
    await page.goto(url(key, state));
    await start(page, spec);
    expect(starts).toEqual([{ courseKey: key, ...usBankScope(key), ...(forwarded ? { studyState: forwarded } : {}) }]);
  });
}, 15000);

// Missouri changes at midnight Central. Keep the expected local credentials
// separate from the app's lookup, especially the one-level distribution offset.
const missouriSwitch = Date.parse("2027-01-01T00:00:00-06:00");
it.each([
  ["us-class1-water", "Drinking Water D"],
  ["wpi-class2-water", "Drinking Water C"],
  ["wpi-class3-water", "Drinking Water B"],
  ["wpi-class4-water", "Drinking Water A"],
  ["wpi-class2-water-dist", "Distribution System 1"],
  ["wpi-class3-water-dist", "Distribution System 2"],
  ["wpi-class4-water-dist", "Distribution System 3"],
  ["wpi-class1-wastewater", "Wastewater D"],
  ["wpi-class2-wastewater", "Wastewater C"],
  ["wpi-class3-wastewater", "Wastewater B"],
  ["wpi-class4-wastewater", "Wastewater A"],
] as const)("opens %s as Missouri %s from midnight Central", async (key, grade) => {
  await fixture(() => format(110), async (page, starts) => {
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.goto(url(key, "MO"));
    const intro = page.locator(".mes-intro-card");
    expect(await intro.getByRole("heading").innerText()).toContain("Missouri " + grade);
    expect(await intro.innerText()).not.toMatch(/Canad(?:a|ian)|provinc(?:e|ial)/i);
    const topics = await intro.locator("span").filter({ hasText: /: \d+$/ }).allTextContents();
    expect(topics.reduce((sum, label) => sum + Number(label.split(": ").pop()), 0)).toBe(100);
    await start(page, format(110));
    expect(starts).toEqual([{ courseKey: key, studyState: "MO", ...usBankScope(key) }]);
  });
}, 15000);

it.each(["us-class1-water-dist", "wpi-class1-water-coll"])(
  "leaves %s outside Missouri's new grade list", async key => {
    await fixture(() => format(100), async (page, starts) => {
      await page.clock.setFixedTime(new Date(missouriSwitch));
      await page.goto(url(key, "MO"));
      await start(page, format(100));
      expect(starts).toEqual([{ courseKey: key, ...usBankScope(key) }]);
    });
  }, 15000);

it.each(["focus", "pageshow"])("updates the open Missouri mock setup on %s before issuing a new form", async event => {
  const key = "us-class1-water";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts) => {
    await page.clock.setFixedTime(new Date(missouriSwitch - 60000));
    await page.goto(url(key, "MO"));
    const intro = page.locator(".mes-intro-card");
    expect(await intro.innerText()).toContain("100 MCQ");
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.evaluate(name => window.dispatchEvent(new Event(name)), event);
    await intro.getByRole("heading", { name: /Missouri Drinking Water D/ }).waitFor();
    expect(starts).toHaveLength(0);
    await start(page, format(110));
    expect(starts).toEqual([{ courseKey: key, studyState: "MO" }]);
  });
});

it("does not issue a second mock while checking a saved Hawaii attempt", async () => {
  await fixture(() => format(110), async (page, starts) => {
    await page.goto(url("us-class1-water", "HI"));
    await start(page, format(110));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.addInitScript(() => {
      const win = window as Window & { pauseRecovery?: () => Promise<void>; allowRecovery?: () => void };
      win.pauseRecovery = () => new Promise<void>(resolve => { win.allowRecovery = resolve; });
    });
    await page.reload();
    await page.waitForFunction(() => "allowRecovery" in window);
    expect(await page.locator(".mes-start-button").isDisabled()).toBe(true);
    await page.evaluate(() => {
      const resume = (window as Window & { allowRecovery?: () => void }).allowRecovery;
      if (!resume) throw new Error("Recovery did not start");
      resume();
    });
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    expect(starts).toHaveLength(1);
  });
});

it.each([
  [390, "offline"],
  [1280, "server"],
] as const)("protects the original draft at %i px when recovery fails (%s)", async (width, failure) => {
  await fixture(() => format(110), async (page, starts, submits) => {
    await page.setViewportSize({ width, height: 844 });
    const now = Date.now();
    await page.clock.setFixedTime(new Date(now));
    await page.goto(url("us-class1-water", "HI"));
    await start(page, format(110));
    await page.getByRole("button", { name: /Bravo/ }).click();
    const draft = () => page.evaluate(() => sessionStorage.getItem(
      Object.keys(sessionStorage).find(k => k.startsWith("echelon.mock.v1:"))!,
    ));
    const original = await draft();
    expect(original).toBeTruthy();
    await page.addInitScript(kind => {
      const win = window as Window & { pauseRecovery?: () => Promise<void> };
      win.pauseRecovery = async () => {
        delete win.pauseRecovery;
        if (kind === "offline") throw new TypeError("Failed to fetch");
        throw Object.assign(new Error("Temporary service failure"), { data: { code: "INTERNAL_SERVER_ERROR" } });
      };
    }, failure);
    await page.clock.setFixedTime(new Date(now + 60_000));
    await page.reload();
    const retry = page.getByRole("button", { name: "Retry recovery" });
    await page.locator(".mes-start-button:enabled").waitFor();
    expect(await retry.isVisible()).toBe(true);
    expect(await page.getByRole("alert").innerText()).toContain("timer");
    expect(await page.getByText("Practice item 1", { exact: true }).count()).toBe(0);
    page.removeAllListeners("dialog");
    const warnings: string[] = [];
    page.on("dialog", async dialog => { warnings.push(dialog.message()); await dialog.dismiss(); });
    await page.locator(".mes-start-button").click();
    await page.getByRole("button", { name: "Resume a transferred exam" }).click();
    expect(warnings).toHaveLength(2);
    expect(await draft()).toBe(original);
    await retry.click();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("2:59:00");
    expect(starts).toHaveLength(1);
    expect(submits).toHaveLength(0);
  });
});

it("prevents a recovery retry during a transfer and keeps it available if the transfer fails", async () => {
  await fixture(() => format(110), async (page, starts) => {
    await page.goto(url("us-class1-water", "HI"));
    await start(page, format(110));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.addInitScript(() => {
      const win = window as Window & { pauseRecovery?: () => Promise<void>; failMove?: () => void; transfer?: () => Promise<void> };
      win.pauseRecovery = async () => { delete win.pauseRecovery; throw new TypeError("Failed to fetch"); };
      win.transfer = () => new Promise<void>((_, reject) => { win.failMove = () => reject(new Error("Transfer unavailable")); });
    });
    await page.reload();
    const retry = page.getByRole("button", { name: "Retry recovery" });
    await retry.waitFor();
    await page.getByRole("button", { name: "Resume a transferred exam" }).click();
    await page.waitForFunction(() => "failMove" in window);
    expect(await retry.isDisabled()).toBe(true);
    await page.evaluate(() => (window as Window & { failMove?: () => void }).failMove?.());
    await page.getByText(/Could not resume/).waitFor();
    await retry.click();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    expect(starts).toHaveLength(1);
  });
});

it("skips an invalid receipt and still verifies the next saved attempt", async () => {
  await fixture(() => format(110), async (page, starts) => {
    await page.goto(url("us-class1-water", "HI"));
    await start(page, format(110));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.evaluate(() => {
      const key = Object.keys(sessionStorage).find(k => k.startsWith("echelon.mock.v1:"))!;
      const saved = sessionStorage.getItem(key)!;
      sessionStorage.setItem(key.replace("learner@example.test", "guest"), saved);
      sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(saved), sessionToken: "invalid" }));
    });
    await page.addInitScript(() => {
      const win = window as Window & { pauseRecovery?: () => Promise<void> };
      win.pauseRecovery = async () => {
        delete win.pauseRecovery;
        throw Object.assign(new Error("Invalid owner"), { data: { code: "BAD_REQUEST" } });
      };
    });
    await page.reload();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
    expect(starts).toHaveLength(1);
  });
});

it("keeps an OTP learner's active Missouri form during access revalidation", async () => {
  const key = "us-class1-water";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts) => {
    await page.addInitScript(() => localStorage.setItem("fixture-auth", "otp"));
    await page.clock.setFixedTime(new Date(missouriSwitch - 60000));
    await page.goto(url(key, "MO"));
    await start(page, format(100));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.locator(".mes-active-header-right").getByText(/2:59:00/).first().waitFor({ timeout: 1800 });
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(100);
    expect(starts).toEqual([{ courseKey: key }]);
  });
});

it("keeps the original Missouri WPI attempt on a same-state query change after midnight", async () => {
  const key = "wpi-class2-water";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts) => {
    await page.clock.setFixedTime(new Date(missouriSwitch - 60000));
    await page.goto(url(key, "MO"));
    await start(page, format(100));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.evaluate(() => history.pushState(null, "", location.href + "&ref=study"));
    await page.locator(".mes-active-header-right").getByText(/2:59:00/).first().waitFor({ timeout: 1800 });
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(100);
    expect(starts).toEqual([{ courseKey: key, usPractice: true }]);
    await page.getByRole("button", { name: /Bravo/ }).click();
    const keys = await page.evaluate(() => Object.keys(sessionStorage).filter(k => k.startsWith("echelon.mock.v1:")));
    expect(keys).toHaveLength(1);
    expect(keys[0]).not.toContain(":MO:");
  });
});

it("keeps an active Missouri attempt intact and checks the new format before a retake", async () => {
  const key = "us-class1-water";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts, submits) => {
    await page.clock.setFixedTime(new Date(missouriSwitch - 60000));
    await page.goto(url(key, "MO"));
    await start(page, format(100));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.locator(".mes-active-header-right").getByText(/2:59:00/).first().waitFor();
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    const nav = page.locator(".mes-navigator > div > button");
    expect(await nav.count()).toBe(100);
    await page.locator(".mes-active-header-right").getByRole("button", { name: "Submit ✓" }).click();
    await page.getByRole("button", { name: /Retake Exam/ }).click();
    expect(submits[0].answers).toHaveLength(100);
    expect(submits[0].answers[0].selectedIndex).toBe(0);
    await page.locator(".mes-intro-card").getByRole("heading", { name: /Missouri Drinking Water D/ }).waitFor();
    expect(starts).toEqual([{ courseKey: key }]);
    await start(page, format(110));
    expect(starts[1]).toEqual({ courseKey: key, studyState: "MO" });
  });
});

it.each([
  ["us-class1-water", 100, 390, -30_000],
  // The old Class IV form also had 110 items. The receipt, not the count,
  // distinguishes it from the new Missouri form.
  ["wpi-class4-wastewater", 110, 1280, 30_000],
] as const)("recovers a transferred %s mock started before the Missouri change at %i items", async (key, count, width, savedAt) => {
  await fixture(input => format(input.studyState === "MO" ? 110 : count), async (page, starts, submits) => {
    await page.setViewportSize({ width, height: 844 });
    const path = url(key, "MO");
    const original = url(key) + "?country=US";
    await page.clock.setFixedTime(new Date(missouriSwitch - 60_000));
    await page.goto(path);
    await start(page, format(count));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByRole("button", { name: /Flag/i }).first().click();
    await page.clock.setFixedTime(new Date(missouriSwitch + savedAt));
    await page.evaluate(() => {
      const win = window as Window & { transfer?: (input: { studyState?: string }) => Promise<unknown> };
      const transfer = win.transfer!;
      win.transfer = input => {
        if (input.studyState) throw new Error("The issued generic form must stay generic");
        return transfer(input);
      };
    });
    await page.getByRole("button", { name: "Save and switch device" }).click();
    await page.locator(".mes-start-button:enabled").waitFor();
    await page.evaluate(() => sessionStorage.clear());
    await page.clock.setFixedTime(new Date(missouriSwitch + 60_000));
    await page.goto(path);
    // The real handoff store looks up the exact form. A different state
    // receives NOT_FOUND even when a generic transfer is waiting.
    await page.evaluate(() => {
      const win = window as Window & { transfer?: (input: { studyState?: string }) => Promise<unknown> };
      const transfer = win.transfer!;
      win.transfer = async input => {
        if (input.studyState) throw Object.assign(new Error("No transfer for this form"), { data: { code: "NOT_FOUND" } });
        return transfer(input);
      };
    });
    const resume = page.getByRole("button", { name: "Resume a transferred exam" });
    const earlier = page.getByRole("link", { name: /before|earlier|prior|original|previous|pre-2027/i });
    expect(await earlier.count()).toBe(0);
    await resume.click();
    await earlier.waitFor();
    expect(await earlier.getAttribute("href")).toBe(new URL(original).pathname + "?country=US");
    expect(page.url()).toBe(path);
    await earlier.click();
    await page.waitForURL(original);
    await resume.waitFor();
    expect(await page.getByText("Practice item 2", { exact: true }).count()).toBe(0);
    await resume.click();
    await page.getByText("Practice item 2", { exact: true }).waitFor();
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("2:58:00");
    const nav = page.locator(".mes-navigator > div > button");
    expect(await nav.count()).toBe(count);
    expect(await nav.nth(1).getAttribute("aria-label")).toMatch(/flagged/i);
    if (!await nav.first().isVisible()) await page.locator(".mes-navigator summary").click();
    await nav.first().click();
    expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
    expect(starts).toHaveLength(1);
    expect(submits).toHaveLength(0);
  });
}, 20000);

it("submits the original Missouri distribution transfer after restored-pass recovery near expiry", async () => {
  const key = "wpi-class2-water-dist";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts, submits) => {
    await page.addInitScript(() => {
      localStorage.setItem("fixture-auth", "otp");
      localStorage.setItem("echelon_access_token", "restored-pass");
    });
    const path = url(key, "MO");
    await page.clock.setFixedTime(new Date(missouriSwitch - 60_000));
    await page.goto(path);
    await start(page, format(100));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByRole("button", { name: /Flag/i }).first().click();
    await page.getByRole("button", { name: "Save and switch device" }).click();
    await page.getByText(/Saved. Open this same exam/).waitFor();
    await page.evaluate(() => sessionStorage.clear());

    // An active pass on the receiving device gets the new form first. Only
    // the old form can claim a transfer issued at 05:59 UTC (08:59 deadline).
    await page.clock.setFixedTime(new Date(missouriSwitch + 177 * 60_000));
    await page.goto(path);
    await page.locator(".mes-intro-card").getByRole("heading", { name: /Missouri Distribution System 1/ }).waitFor();
    await page.evaluate(() => {
      type Request = { studyState?: string; device: string; accessToken?: string };
      const win = window as unknown as { transfer: (input: Request) => Promise<unknown> };
      const original = win.transfer;
      win.transfer = async input => {
        if (input.accessToken !== "restored-pass") throw new Error("Missing pass");
        if (input.studyState === "MO") throw Object.assign(new Error("No state transfer"), { data: { code: "NOT_FOUND" } });
        if (input.studyState) throw new Error("Different state");
        sessionStorage.setItem("fixture-receiving-device", input.device);
        return original(input);
      };
    });
    const resume = page.getByRole("button", { name: "Resume a transferred exam" });
    await resume.click();
    await page.getByRole("link", { name: "Open earlier exam form" }).click();
    await page.waitForURL(url(key) + "?country=US");
    await resume.click();
    await page.getByText("Practice item 2", { exact: true }).waitFor();
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("02:00");
    const device = await page.evaluate(() => sessionStorage.getItem("fixture-receiving-device"));
    expect(device).toMatch(/^[0-9a-f-]{36}$/);

    await page.clock.setFixedTime(new Date(missouriSwitch + 178 * 60_000));
    await page.reload();
    await page.getByText("Practice item 2", { exact: true }).waitFor();
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("01:00");
    const nav = page.locator(".mes-navigator > div > button");
    expect(await nav.count()).toBe(100);
    expect(await nav.nth(1).getAttribute("aria-label")).toMatch(/flagged/i);
    await page.locator(".mes-active-header-right").getByRole("button", { name: "Submit ✓" }).click();
    await page.locator(".mes-results-hero").waitFor();
    expect(starts).toEqual([{ courseKey: key, usPractice: true, accessToken: "restored-pass" }]);
    expect(submits).toHaveLength(1);
    expect(submits[0]).toMatchObject({ sessionToken: "ticket-1", accessToken: "restored-pass", transferDevice: device });
    expect(submits[0].answers).toHaveLength(100);
    expect(submits[0].answers[0].selectedIndex).toBe(1);
  });
}, 20000);

it("retires the earlier Missouri transfer link when a suspended tab returns at the cutoff", async () => {
  await fixture(() => format(110), async (page, starts) => {
    const cutoff = missouriSwitch + 3 * 60 * 60_000;
    await page.clock.setFixedTime(new Date(cutoff - 60_000));
    await page.goto(url("us-class1-water", "MO"));
    await page.evaluate(() => {
      const win = window as Window & { transfer?: () => Promise<void> };
      win.transfer = async () => { throw Object.assign(new Error("Transfer unavailable"), { data: { code: "NOT_FOUND" } }); };
    });
    await page.getByRole("button", { name: "Resume a transferred exam" }).click();
    const earlier = page.getByRole("link", { name: "Open earlier exam form" });
    await earlier.waitFor();
    await page.clock.setFixedTime(new Date(cutoff));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await earlier.waitFor({ state: "detached" });
    expect(starts).toHaveLength(0);
  });
});

it.each([
  ["MO", 60_000, "FORBIDDEN"],
  ["MO", 60_000, "INTERNAL_SERVER_ERROR"],
  ["MO", 3 * 60 * 60_000, "NOT_FOUND"],
  ["AZ", 60_000, "NOT_FOUND"],
] as const)("keeps the Missouri transfer link off %s at +%i ms after %s", async (state, offset, code) => {
  await fixture(() => format(110), async (page, starts) => {
    await page.clock.setFixedTime(new Date(missouriSwitch + offset));
    await page.goto(url("us-class1-water", state));
    await page.evaluate(errorCode => {
      const win = window as Window & { transfer?: () => Promise<void> };
      win.transfer = async () => { throw Object.assign(new Error("Transfer unavailable"), { data: { code: errorCode } }); };
    }, code);
    await page.getByRole("button", { name: "Resume a transferred exam" }).click();
    await page.getByText(/Could not resume/).waitFor();
    expect(await page.locator('a[href="/us-class1-water-mock?country=US"]').count()).toBe(0);
    expect(starts).toHaveLength(0);
  });
});

it("keeps the old water draft separate from the Missouri form across midnight", async () => {
  const key = "us-class1-water";
  await fixture(input => format(input.studyState === "MO" ? 110 : 100), async (page, starts) => {
    await page.clock.setFixedTime(new Date(missouriSwitch - 60000));
    await page.goto(url(key, "MO"));
    await start(page, format(100));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.reload();
    await start(page, format(110));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.clock.setFixedTime(new Date(missouriSwitch + 60000));
    for (const [path, option, count, time] of [
      [url(key), /Alpha/, 100, "2:58:00"],
      [url(key, "MO"), /Bravo/, 110, "2:59:00"],
    ] as const) {
      await page.goto(path);
      await page.getByText("Practice item 1", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: option }).getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-active-header-right").innerText()).toContain(time);
      expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
    }
    expect(starts).toEqual([{ courseKey: key }, { courseKey: key, studyState: "MO" }]);
  });
}, 20000);

it.each(["state=AZ", "country=US&state=AZ&state=SD", "country=US&state=AZ&province=BC"])(
  "keeps ambiguous or incomplete state context off the water mock (%s)", async search => {
    const key = "us-class1-water";
    await fixture(() => format(100), async (page, starts) => {
      await page.goto(url(key) + "?" + search);
      await start(page, format(100));
      expect(starts).toEqual([{ courseKey: key }]);
    });
  }, 15000);

it.each([
  ["wpi-class2-wastewater", "OR", "NV", 110, "OR"],
  ["wpi-class4-wastewater", "OR", "NV", 110, "OR"],
  ["us-class1-water", "ID", "SD", 100, undefined],
  ["wpi-class2-water-coll", "AK", "OR", 100, "AK"],
] as const)("keeps separate drafts and deadlines for %s in Arizona, %s and %s", async (key, second, third, secondCount, forwarded) => {
  await fixture(input => format(input.studyState === forwarded ? secondCount : 110), async (page, starts) => {
    const instant = Date.now();
    const advanceTo = (minutes: number) => page.clock.setFixedTime(new Date(instant + minutes * 60000));
    const switchTo = (state: string) => page.evaluate(href => history.pushState(null, "", href), url(key, state));
    const choose = (text: string) => page.getByRole("button", { name: new RegExp(text) });
    const timer = page.locator(".mes-active-header-right");
    await advanceTo(0);
    await page.goto(url(key, "AZ"));
    await start(page, format(110));
    await choose("Alpha").click();
    await advanceTo(2);
    await switchTo(second);
    await start(page, format(secondCount));
    await page.getByRole("button", { name: "Next →" }).click();
    await choose("Bravo").click();
    expect(await timer.innerText()).toContain("3:00:00");
    await advanceTo(7);
    await switchTo(third);
    await start(page, format(110));
    await choose("Charlie").click();
    await advanceTo(12);
    await switchTo(second);
    await page.getByText("Practice item 2", { exact: true }).waitFor();
    expect(await choose("Bravo").getAttribute("aria-pressed")).toBe("true");
    expect(await timer.innerText()).toContain("2:50:00");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(secondCount);
    // Revisit the other two drafts via full navigations as well.
    await page.goto(url(key, third));
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await choose("Charlie").getAttribute("aria-pressed")).toBe("true");
    expect(await timer.innerText()).toContain("2:55:00");
    await page.goto(url(key, "AZ"));
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await choose("Alpha").getAttribute("aria-pressed")).toBe("true");
    expect(await timer.innerText()).toContain("2:48:00");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(110);
    expect(starts.map(s => s.studyState)).toEqual(["AZ", forwarded, third]);
  });
}, 20000);

it.each([
  ["SD", "us-class1-water", 110, 3, 100],
  ["HI", "us-class1-water-dist", 110, 3, 100],
  ["OH", "wpi-class3-water", 110, 3, 100],
  ["SC", "wpi-class4-water-dist", 100, 4, 100],
  ["SC", "wpi-class4-wastewater", 110, 4, 110],
] as const)("restores the %s draft and deadline independently of generic %s", async (state, key, count, hours, genericCount) => {
  const local = format(count, hours), generic = format(genericCount);
  await fixture(input => input.studyState === state ? local : generic, async (page, starts) => {
    const now = Date.now();
    await page.clock.setFixedTime(new Date(now));
    await page.goto(url(key, state));
    await start(page, local);
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(now + 300000));
    await page.evaluate(href => history.pushState(null, "", href), url(key));
    await start(page, generic);
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.clock.setFixedTime(new Date(now + 600000));
    await page.goto(url(key, state));
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Alpha/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-active-header-right").innerText()).toContain((hours - 1) + ":50:00");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
    expect(starts).toEqual([{ courseKey: key, studyState: state, ...usBankScope(key) }, { courseKey: key }]);
  });
}, 20000);

it.each([
  ["AZ", "wpi-class3-water", 70, "PASSED", format(110)],
  ["AZ", "wpi-class2-wastewater", 69, "NOT YET", format(110)],
  ["MO", "wpi-class2-water-dist", 70, "PASSED", format(110)],
  ["OR", "wpi-class3-wastewater", 70, "PASSED", format(110)],
  [undefined, "ut-wastewater-collection", 69, "NOT YET", format(110)],
  ["SD", "us-class1-water-dist", 70, "PASSED", format(110)],
  ["HI", "us-class1-water", 69, "NOT YET", format(110)],
  ["WI", "wi-water-distribution", 29, "NOT YET", format(40, 3, 75)],
  ["WI", "wi-water-distribution", 30, "PASSED", format(40, 3, 75)],
  ["WI", "wi-wastewater-general", 37, "NOT YET", format(50, 3, 75)],
  ["WI", "wi-wastewater-ss-basic", 38, "PASSED", format(50, 3, 75)],
] as const)("reviews %s / %s with %i correct at the local pass threshold", async (state, key, score, verdict, spec) => {
  await reviewThreshold(state, key, score, verdict, spec);
}, 25000);

it.each([
  ["OH", "oh-water-treatment", 35, "PASSED", format(50, 2), "OH-A"],
  ["FL", "fl-wastewater-treatment", 35, "PASSED", format(50, 2), "D"],
  ["IN", "in-wastewater-treatment", 34, "NOT YET", format(50), "I-SP"],
] as const)("reviews the %s municipal grade with a 50-question denominator", async (state, key, score, verdict, spec, grade) => {
  await reviewThreshold(state, key, score, verdict, spec, grade);
}, 25000);

it.each([
  ["OH-I", 69, "NOT YET"], ["OH-III", 70, "PASSED"],
] as const)("scores Ohio reclamation %s on 100 questions and shows the unscored ten only in review", async (grade, correct, verdict) => {
  await reviewThreshold("OH", "oh-wastewater-treatment", correct, verdict, format(110), grade);
}, 25000);

it.each([
  ["C", 60, "PASSED"], ["D", 59, "NOT YET"],
] as const)("distinguishes Michigan %s question totals from points through review", async (grade, correct, verdict) => {
  await reviewThreshold("MI", "mi-wastewater-treatment", correct, verdict, format(75, 5), grade);
}, 25000);

it.each([
  ["A-Surface", 49, 70], ["D-Well", 32, 45],
] as const)("reviews North Carolina %s with the correct denominator", async (grade, correct, count) => {
  await reviewThreshold("NC", "nc-water-treatment", correct, "PASSED", format(count), grade);
}, 25000);

it("presents all seven North Carolina choices and restores the right draft", async () => {
  await fixture(input => format(input.municipalGrade?.startsWith("A-") ? 70 : 45), async (page, starts) => {
    const key = "nc-water-treatment";
    const href = url(key, "NC");
    await page.goto(href);
    const picker = page.getByLabel("North Carolina practice exam");
    await picker.waitFor();
    expect(await picker.locator("option").evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value)))
      .toEqual(["", "A-Surface", "B-Surface", "C-Surface", "A-Well", "B-Well", "C-Well", "D-Well"]);
    await picker.selectOption("B-Well");
    await start(page, format(45));
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.getByLabel("Switch practice exam").selectOption("A-Surface");
    await start(page, format(70));
    await page.goto(href + "&grade=B-Well");
    const selected = page.getByRole("button", { name: /Alpha/ });
    await selected.waitFor();
    expect(await selected.getAttribute("aria-pressed")).toBe("true");
    expect(starts).toEqual([{ courseKey: key, municipalGrade: "B-Well" }, { courseKey: key, municipalGrade: "A-Surface" }]);
  });
}, 20000);

async function reviewThreshold(state: string | undefined, key: string, score: number, verdict: string, spec: Format, grade?: string, extendedPractice = false) {
  const { count, scored, percent } = spec;
  const unscored = count > scored ? trials : [];
  await fixture(() => spec, async (page, _, submits) => {
    if (state === "MO") await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.goto(url(key, state) + (grade ? "&grade=" + grade : "") + (extendedPractice ? "&mode=extended" : ""));
    await start(page, spec);
    // Mix one correct, one wrong and eight skipped unscored answers among
    // scored answers just at/below the threshold. IDs are not display numbers.
    let scoredIndex = 0;
    const answers = Array.from({ length: count }, (_, i) => {
      if (unscored.includes(i + 1)) return i === 0 ? 0 : i === count - 1 ? 1 : null;
      scoredIndex++;
      return scoredIndex <= score ? 0 : scoredIndex === score + 1 ? 1 : null;
    });
    // Exercise real buttons in the page without a browser round trip per click.
    await page.evaluate(async choices => {
      for (const [i, answer] of choices.entries()) {
        const card = document.querySelector<HTMLElement>(".mes-question-card")!;
        if (!card.innerText.includes("Practice item " + (i + 1)) || /unscored|explanation for|excluded from/i.test(card.innerText))
          throw new Error("Unexpected active prompt at " + (i + 1));
        const buttons = Array.from(card.querySelectorAll("button"));
        if (answer !== null) buttons.find(b => b.textContent?.includes(answer === 0 ? "Alpha" : "Bravo"))!.click();
        if (i + 1 < choices.length) buttons.find(b => b.textContent === "Next →")!.click();
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    }, answers);
    expect(await page.locator(".mes-active-header").innerText()).toContain("Q" + count + " / " + count);
    await page.locator(".mes-question-card").getByRole("button", { name: "Submit Exam ✓", exact: true }).click();
    const hero = page.locator(".mes-results-hero");
    await hero.waitFor();
    expect(submits).toHaveLength(1);
    expect(submits[0]).toMatchObject({ bankKey: key, sessionToken: "ticket-1" });
    expect(submits[0]).not.toHaveProperty("timeTakenSeconds");
    expect(submits[0].answers).toEqual(answers.map((selectedIndex, i) => ({ questionNum: 7001 + i, selectedIndex })));
    expect(await hero.getByText(verdict, { exact: true }).isVisible()).toBe(true);
    const detail = verdict === "PASSED" ? "You met the " + percent + "% pass threshold" : percent + "% required to pass";
    const points = count === 75 ? score + (score - 50) : score;
    const possible = count === 75 ? 100 : scored;
    expect(await hero.innerText()).toContain(count === 75
      ? points + " / 100 points · 70 points to pass"
      : score + " / " + scored + " scored questions correct · " + detail);
    if (unscored.length) expect(await hero.innerText()).toContain("10 unscored practice items are excluded from your result and readiness history.");
    else expect(await hero.innerText()).not.toContain("unscored");
    expect(await page.locator(".mes-stats-4 > div").allTextContents()).toEqual([
      score + "Correct", "1Incorrect", (scored - 1 - score) + "Skipped", "0Flagged",
    ]);
    const moduleScore = points + "/" + possible + " (" + Math.round(points / possible * 100) + "%)";
    expect(await page.getByText(moduleScore, { exact: true }).isVisible()).toBe(true);
    const practice = (standalone(key) ? "/" : "/us/practice/") + key;
    expect(await hero.getByRole("link").getAttribute("href")).toBe(practice + (state ? "?country=US&state=" + state : ""));
    await page.getByRole("button", { name: "Review Answers", exact: true }).click();
    await page.getByText("Question Review", { exact: true }).waitFor();
    if (count === 75) {
      expect(await page.getByText("1 point", { exact: true }).count()).toBe(50);
      expect(await page.getByText("2 points", { exact: true }).count()).toBe(25);
    }
    expect(await page.getByText(/^Q\d+\. Practice item \d+$/).count()).toBe(count);
    const notes = page.getByText("Unscored practice item — excluded from your score and readiness.", { exact: true });
    expect(await notes.evaluateAll(nodes => nodes.map(n =>
      Number(n.parentElement!.innerText.match(/Q(\d+)\. Practice item/)?.[1])))).toEqual(unscored);
    if (extendedPractice) {
      await page.getByRole("link", { name: "Switch to 100 questions" }).click();
      await page.getByRole("button", { name: /Start Exam/ }).waitFor();
      expect(page.url()).toBe(url(key, state));
      expect(await page.getByLabel("Practice length").inputValue()).toBe("100");
    }
  });
}

it.each([
  ["OR", "wpi-class2-wastewater", 100],
  ["CT", "wpi-class2-water-dist", 100],
  ["MT", "wpi-class2-wastewater", 100],
  ["NV", "wpi-class3-wastewater", 100],
  ["AZ", "us-class1-water", 100],
  ["SD", "us-class1-water-dist", 100],
  ["HI", "us-class1-water", 100],
  ["HI", "us-class1-water-dist", 100],
  ["SC", "wpi-class4-water", 100],
  ["SC", "wpi-class4-wastewater", 110],
] as const)("explicitly recovers the released %s / %s draft without replacing its %i-item attempt", async (state, key, count) => {
  await fixture(() => format(110), async (page, starts, _submits, receipts) => {
    const instant = Date.now();
    const oldKey = "echelon.mock.v1:" + key + ":learner@example.test";
    const regionalKey = "echelon.mock.v1:" + key + ":" + state + ":learner@example.test";
    receipts.set("original-signed-token", { owner: "learner@example.test", sessionId: "released-original",
      examType: key, courseKey: key, deadline: instant + 600000,
      questionNums: Array.from({ length: count }, (_, i) => 9001 + i) });
    await page.clock.setFixedTime(new Date(instant));
    await page.goto(url(key, state));
    await page.evaluate(({ oldKey, count, instant, key }) => {
      sessionStorage.setItem(oldKey, JSON.stringify({
        version: 2, updatedAt: instant, sessionId: "released-original", sessionToken: "original-signed-token",
        sessionExamType: key, previewSession: false, trackingActorKey: "user:1",
        questions: Array.from({ length: count }, (_, i) => ({ id: 9001 + i, module: "Operations",
          question: "Released item " + (i + 1), options: ["Alpha", "Bravo", "Charlie", "Delta"] })),
        answers: Array.from({ length: count }, (_, i) => ({ questionIndex: i, selected: i === 1 ? 1 : null })),
        currentIdx: 1, flagged: [1], examState: "active", deadline: instant + 600000, timeLeft: 600,
      }));
    }, { oldKey, count, instant, key });
    await page.reload();
    const recovery = page.getByRole("link", { name: "Recover previous attempt" });
    await recovery.waitFor();
    expect(starts).toEqual([]);
    expect(await page.evaluate(k => sessionStorage.getItem(k), regionalKey)).toBeNull();
    await recovery.click();
    await page.getByText("Released item 2", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("10:00");
    expect(new URL(page.url()).searchParams.has("state")).toBe(false);
    expect(starts).toEqual([]);
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!), oldKey)).toMatchObject({
      sessionId: "released-original", sessionToken: "original-signed-token", deadline: instant + 600000,
    });
    await page.goto(url(key, state));
    await page.getByRole("button", { name: /Start Exam/ }).click();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(starts).toEqual([{ courseKey: key, studyState: state, ...usBankScope(key) }]);
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!).sessionToken, oldKey)).toBe("original-signed-token");
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!).sessionToken, regionalKey)).toBe("ticket-1");
  });
}, 20000);

it.each([
  ["GA", "AK", "wpi-class1-wastewater"],
  ["AK", "GA", "wpi-class1-water-coll"],
] as const)("transfers a legacy %s receipt recovered from the generic slot via %s", async (state, other, key) => {
  await fixture(() => format(100), async (page, starts) => {
    await page.goto(url(key, state));
    await start(page, format(100));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.getByRole("button", { name: "Next →" }).click();
    const slot = "echelon.mock.v1:" + key + ":learner@example.test";
    const regional = "echelon.mock.v1:" + key + ":" + state + ":learner@example.test";
    const transferForm = JSON.stringify([key, state, "", false]);
    const token = Buffer.from(JSON.stringify({ version: 3, sessionId: "mock-1", courseKey: key, transferForm }))
      .toString("base64url") + ".synthetic-signature";
    await page.evaluate(({ slot, regional, token }) => {
      const draft = JSON.parse(sessionStorage.getItem(regional)!);
      sessionStorage.setItem(slot, JSON.stringify({ ...draft, sessionToken: token }));
      sessionStorage.removeItem(regional);
    }, { slot, regional, token });
    await page.goto(url(key, other));
    await page.getByRole("link", { name: "Recover previous attempt" }).click();
    await page.getByText("Practice item 2", { exact: true }).waitFor();
    expect(new URL(page.url()).searchParams.has("state")).toBe(false);
    await page.evaluate(() => {
      const host = window as unknown as { transfer: (input: unknown) => Promise<unknown> };
      const original = host.transfer;
      host.transfer = input => {
        sessionStorage.setItem("legacy-save-request", JSON.stringify(input));
        return original(input);
      };
    });
    await page.getByRole("button", { name: "Save and switch device" }).click();
    await page.getByText("Saved. Open this exam with " + state + " selected", { exact: false }).waitFor();
    const request = await page.evaluate(() => JSON.parse(sessionStorage.getItem("legacy-save-request")!));
    expect(request).not.toHaveProperty("usPractice");
    expect(request).toMatchObject({ action: "save", courseKey: key, sessionToken: token, studyState: state });
    expect(JSON.stringify([request.courseKey, request.studyState, request.municipalGrade ?? "", request.extendedPractice ?? false])).toBe(transferForm);
    expect(request.progress.currentIdx).toBe(1);
    expect(request.progress.selected[0]).toBe(1);
    expect(await page.evaluate(k => sessionStorage.getItem(k), slot)).toBeNull();
    expect(starts).toEqual([{ courseKey: key, studyState: state, ...usBankScope(key) }]);
  });
}, 20000);

for (const passOnly of [false, true]) it.each([
  ["wi-wastewater-general", 70],
  ["wi-wastewater-ss-basic", 75],
] as const)("restores the issued %s target of %i%% on a 35/50 attempt" + (passOnly ? " via restored pass" : ""), async (key, issuedPercent) => {
  await fixture(() => format(50, 3, issuedPercent), async (page, starts, submits) => {
    if (passOnly) await page.addInitScript(() => {
      localStorage.setItem("fixture-auth", "otp");
      localStorage.setItem("echelon_access_token", "restored-pass");
    });
    await page.goto(url(key, "WI"));
    await start(page, format(50, 3, 75));
    const marker = await page.evaluate(({ key, issuedPercent, passOnly }) => {
      const storageKey = "echelon.mock.v1:" + key + ":" + (passOnly ? "a".repeat(64) : "learner@example.test");
      const saved = JSON.parse(sessionStorage.getItem(storageKey)!);
      const current = saved.wisconsinThreshold;
      // Earlier attempts have the same count and clock but no signed target.
      if (issuedPercent === 70 || passOnly) delete saved.wisconsinThreshold;
      saved.answers.forEach((answer: { selected: number }, i: number) => { answer.selected = i < 35 ? 0 : 1; });
      saved.currentIdx = 49;
      sessionStorage.setItem(storageKey, JSON.stringify(saved));
      return current;
    }, { key, issuedPercent, passOnly });
    expect(marker).toBe(0.75);
    await page.reload();
    await page.getByText("Practice item 50", { exact: true }).waitFor();
    await page.locator(".mes-question-card").getByRole("button", { name: "Submit Exam ✓", exact: true }).click();
    const hero = page.locator(".mes-results-hero");
    await hero.waitFor();
    expect(await hero.innerText()).toContain(issuedPercent === 70
      ? "You met the 70% pass threshold" : "75% required to pass");
    expect(starts).toHaveLength(1);
    expect(submits).toHaveLength(1);
  });
}, 15000);

for (const passOnly of [false, true]) it.each([
  ["de-wastewater-treatment", 70],
  ["de-water-treatment", 75],
  ["de-water-distribution", 75],
] as const)("restores the issued %s target of %i%% on a 70/100 attempt" + (passOnly ? " via restored pass" : ""), async (key, issuedPercent) => {
  await fixture(() => format(100, 3, issuedPercent), async (page, starts, submits) => {
    if (passOnly) await page.addInitScript(() => {
      localStorage.setItem("fixture-auth", "otp");
      localStorage.setItem("echelon_access_token", "restored-pass");
    });
    await page.goto(url(key, "DE"));
    await start(page, format(100, 3, 75));
    const marker = await page.evaluate(({ key, issuedPercent, passOnly }) => {
      const storageKey = "echelon.mock.v1:" + key + ":" + (passOnly ? "a".repeat(64) : "learner@example.test");
      const saved = JSON.parse(sessionStorage.getItem(storageKey)!);
      const current = saved.delawareThreshold;
      // Drafts from before the increase have no threshold marker.
      if (issuedPercent === 70 || passOnly) delete saved.delawareThreshold;
      saved.answers.forEach((answer: { selected: number }, i: number) => { answer.selected = i < 70 ? 0 : 1; });
      saved.currentIdx = 99;
      sessionStorage.setItem(storageKey, JSON.stringify(saved));
      return current;
    }, { key, issuedPercent, passOnly });
    expect(marker).toBe(0.75);
    await page.reload();
    await page.getByText("Practice item 100", { exact: true }).waitFor();
    await page.locator(".mes-question-card").getByRole("button", { name: "Submit Exam ✓", exact: true }).click();
    const hero = page.locator(".mes-results-hero");
    await hero.waitFor();
    expect(await hero.innerText()).toContain(issuedPercent === 70
      ? "You met the 70% pass threshold" : "75% required to pass");
    expect(starts).toHaveLength(1);
    expect(submits).toHaveLength(1);
  });
}, 15000);

const californiaForms = {
  I: { ...format(80, 2.5), california: { mathCount: 10, minMath: 5, statements: 45, mathPoints: 4, minimum: 94.5, points: 135 } },
  IV: { ...format(64, 4), california: { mathCount: 15, minMath: 8, statements: 0, mathPoints: 2, minimum: 90, points: 128 } },
  V: { ...format(70, 4), california: { mathCount: 16, minMath: 8, statements: 0, mathPoints: 2, minimum: 98, points: 140 } },
  II: { ...format(90, 2.5), california: { mathCount: 10, minMath: 5, statements: 50, mathPoints: 4, minimum: 105, points: 150 } },
  III: { ...format(61, 3.5), california: { mathCount: 10, minMath: 5, statements: 25, mathPoints: 2, minimum: 68, points: 97 } },
};

it.each([
  // Grade, correct statements, multiple choice, math, weighted score, verdict.
  ["I", 35, 20, 5, 95, "PASSED"],
  ["IV", 0, 38, 7, 90, "NOT YET"],
  ["V", 0, 41, 8, 98, "PASSED"],
  ["II", 45, 20, 5, 105, "PASSED"],
  ["II", 45, 22, 4, 105, "NOT YET"],
  ["II", 44, 20, 5, 104, "NOT YET"],
  ["III", 18, 20, 5, 68, "PASSED"],
  ["III", 18, 21, 4, 68, "NOT YET"],
  ["III", 17, 20, 5, 67, "NOT YET"],
] as const)("applies both California %s requirements with %i statements, %i choices and %i math correct", async (grade, tf, mc, math, score, verdict) => {
  const spec = californiaForms[grade];
  const { statements, points, minimum, mathCount, minMath } = spec.california;
  const courseKey = grade === "II" || grade === "III" ? "ca-wastewater-treatment" : "ca-wastewater-treatment-" + grade.toLowerCase();
  await fixture(() => spec, async (page, starts, submits) => {
    await page.goto(url(courseKey, "CA"));
    await page.getByLabel("California practice exam").selectOption(grade);
    await start(page, spec);
    expect(starts).toEqual([{ courseKey, municipalGrade: grade }]);
    // Exercise every displayed slot, including the switch to math at the end.
    await page.evaluate(async ({ count, statements, mathCount, mathPoints, tf, mc, math }) => {
      for (let i = 0; i < count; i++) {
        const card = document.querySelector<HTMLElement>(".mes-question-card")!;
        const choices = card.querySelectorAll<HTMLButtonElement>(".mes-option-btn");
        const binary = i < statements, calculation = i >= count - mathCount;
        const expected = binary ? ["True", "False"] : ["Alpha", "Bravo", "Charlie", "Delta"];
        if (choices.length !== expected.length || !expected.every((text, j) => choices[j].textContent?.includes(text)))
          throw new Error("Unexpected options at question " + (i + 1));
        if (!card.innerText.includes(binary ? "1 point" : (calculation ? mathPoints : 2) + " points"))
          throw new Error("Unexpected weight at question " + (i + 1));
        const correct = binary ? i < tf : calculation ? i < count - mathCount + math : i < statements + mc;
        choices[correct ? 0 : 1].click();
        if (i + 1 < count) Array.from(card.querySelectorAll("button")).find(b => b.textContent === "Next →")!.click();
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      }
    }, { count: spec.count, statements, mathCount, mathPoints: spec.california.mathPoints, tf, mc, math });
    await page.locator(".mes-question-card").getByRole("button", { name: "Submit Exam ✓", exact: true }).click();
    const hero = page.locator(".mes-results-hero");
    await hero.waitFor();
    expect(submits[0].answers).toHaveLength(spec.count);
    expect(await hero.getByText(verdict, { exact: true }).isVisible()).toBe(true);
    expect(await hero.innerText()).toContain(score + " / " + points + " points · " + minimum + " required");
    expect(await hero.innerText()).toContain("Math · " + math + " / " + mathCount + " correct · " + minMath + " required");
    expect(await page.locator(".mes-stats-4 > div").allTextContents()).toEqual([
      tf + mc + math + "Correct", spec.count - tf - mc - math + "Incorrect", "0Skipped", "0Flagged",
    ]);
    await page.getByRole("button", { name: "Review Answers", exact: true }).click();
    await page.getByText("Question Review", { exact: true }).waitFor();
    expect(await page.getByText("1 point", { exact: true }).count()).toBe(statements);
    expect(await page.getByText("2 points", { exact: true }).count()).toBe(spec.count - statements - (spec.california.mathPoints === 4 ? mathCount : 0));
    expect(await page.getByText("4 points", { exact: true }).count()).toBe(spec.california.mathPoints === 4 ? mathCount : 0);
  });
}, 30000);

it.each([[84, "PASSED"], [83, "NOT YET"]] as const)(
  "scores New Mexico WS3 at %i out of 120", async (correct, verdict) => {
    await reviewThreshold("NM", "nm-water-treatment", correct, verdict, format(120), "WS3");
  }, 30000,
);

it.each([
  ["CA", "ca-wastewater-treatment", "II", californiaForms.II, "2:29:00"],
  ["CA", "ca-wastewater-treatment", "III", californiaForms.III, "3:29:00"],
  ["NM", "nm-water-treatment", "WS3", format(120), "2:59:00"],
  ["OH", "oh-wastewater-treatment", "OH-A", format(50, 2), "1:59:00"],
  ["OH", "oh-wastewater-collection", "OH-II", format(110), "2:59:00"],
] as const)("preserves the general %s / %s draft separately from %s", async (state, courseKey, grade, graded, remaining) => {
  const generic = format(100);
  await fixture(input => input.municipalGrade ? graded : generic, async (page, starts) => {
    const instant = Date.now();
    const href = url(courseKey, state);
    const gradedHref = href + "&grade=" + grade;
    await page.clock.setFixedTime(new Date(instant));
    await page.goto(href);
    await start(page, generic);
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(instant + 60000));
    await page.goto(gradedHref);
    await start(page, graded);
    const option = state === "CA" ? /False/ : /Bravo/;
    await page.getByRole("button", { name: option }).click();
    await page.clock.setFixedTime(new Date(instant + 120000));
    for (const [link, choice, timer, count] of [[href, /Alpha/, "2:58:00", 100], [gradedHref, option, remaining, graded.count]] as const) {
      await page.goto(link);
      const selected = page.getByRole("button", { name: choice });
      await selected.waitFor();
      expect(await selected.getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-active-header-right").innerText()).toContain(timer);
      expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
    }
    expect(starts).toEqual([{ courseKey }, { courseKey, municipalGrade: grade }]);
  });
}, 30000);

it.each([
  ["AK", "wpi-class3-wastewater"],
  ["CT", "wpi-class2-water-dist"],
  ["MA", "us-class1-water-dist"],
  ["VA", "wpi-class2-water"],
  ["WA", "wpi-class2-water-dist"],
  ["AL", "wpi-class1-water-coll"],
] as const)("keeps optional extended practice separate from the 100-question %s / %s attempt", async (state, courseKey) => {
  await fixture(input => format(input.extendedPractice ? 110 : 100), async (page, starts) => {
    const instant = Date.now();
    const standard = url(courseKey, state);
    const extended = standard + "&mode=extended";
    await page.clock.setFixedTime(new Date(instant));
    await page.goto(standard);
    const length = page.getByLabel("Practice length");
    expect(await length.inputValue()).toBe("100");
    await length.selectOption("110");
    expect(page.url()).toBe(extended);
    expect(await length.inputValue()).toBe("110");
    await length.selectOption("100");
    expect(page.url()).toBe(standard);
    await length.selectOption("110");
    await start(page, format(110));
    expect(starts).toEqual([{ courseKey, studyState: state, extendedPractice: true, ...usBankScope(courseKey) }]);
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.clock.setFixedTime(new Date(instant + 60000));
    await page.getByRole("link", { name: "Switch to 100 questions" }).click();
    expect(page.url()).toBe(standard);
    expect(await length.inputValue()).toBe("100");
    await start(page, format(100));
    expect(starts[1]).not.toHaveProperty("extendedPractice");
    await page.getByRole("button", { name: /Alpha/ }).click();
    await page.clock.setFixedTime(new Date(instant + 120000));
    for (const [href, choice, timer, count] of [[extended, /Bravo/, "2:58:00", 110], [standard, /Alpha/, "2:59:00", 100]] as const) {
      await page.getByRole("link", { name: "Switch to " + count + " questions" }).click();
      await page.waitForURL(href);
      if (count === 110) await page.reload();
      const selected = page.getByRole("button", { name: choice });
      await selected.waitFor();
      expect(await selected.getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-active-header-right").innerText()).toContain(timer);
      expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
    }
    expect(starts).toHaveLength(2);
  });
}, 30000);

it("scores optional extended practice on 100 items and offers the regular length after review", async () => {
  await reviewThreshold("VA", "wpi-class2-water", 70, "PASSED", format(110), undefined, true);
}, 30000);

it.each([
  ["wpi-class2-water", "country=CA&province=ON", 3],
  ["wpi-class2-water", "country=US&state=TX", 3],
  ["tx-water-a", "country=US&state=TX", 6],
] as const)("keeps optional extended practice off %s for %s", async (courseKey, query, hours) => {
  const standard = format(100, hours);
  await fixture(() => standard, async (page, starts) => {
    const href = url(courseKey) + "?" + query;
    await page.goto(href);
    await page.getByRole("button", { name: /Start Exam/ }).waitFor();
    expect(await page.getByLabel("Practice length").count()).toBe(0);
    await page.goto(href + "&mode=extended");
    await start(page, standard);
    expect(starts).toEqual([{ courseKey, ...(query.startsWith("country=US") && usBankScope(courseKey)) }]);
  });
}, 20000);

// Upgrade shape traced directly from exact main 77f39c480b554cf95af32e86920f04c88705096e:
// version 2, guest/email slot, local:<hint> actor, signed token and fixed deadline.
it.each([
  ["FL", "fl-wastewater-treatment", "D", 2],
  ["IN", "in-wastewater-treatment", "I-SP", 3],
] as const)("recovers %s short-form OTP→OAuth only for the same verified email", async (state, key, grade, hours) => {
  await fixture(() => format(50, hours), async (page, starts) => {
    const now = Date.now();
    const href = url(key, state) + "&grade=" + grade;
    await page.goto(href);
    await page.evaluate(() => {
      localStorage.setItem("fixture-auth", "otp");
      localStorage.setItem("echelon_trial_email", "learner@example.test");
    });
    await page.reload();
    await page.clock.setFixedTime(new Date(now));
    await start(page, format(50, hours));
    await page.getByRole("button", { name: /Bravo/ }).click();
    const before = await page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).map(key => [key, sessionStorage.getItem(key)])));
    await page.evaluate(() => {
      localStorage.setItem("fixture-auth", "oauth");
      localStorage.setItem("fixture-email", "other@example.test");
    });
    await page.reload();
    await page.getByRole("button", { name: /Start Exam/ }).waitFor();
    expect(await page.getByText("Practice item 1", { exact: true }).count()).toBe(0);
    expect(await page.getByRole("button", { name: "Continue legacy anonymous attempt" }).count()).toBe(0);
    await page.evaluate(() => localStorage.removeItem("fixture-email"));
    await page.clock.setFixedTime(new Date(now + 60000));
    await page.reload();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".mes-active-header-right").innerText()).toContain((hours - 1) + ":59:00");
    expect(starts).toHaveLength(1);
    const after = await page.evaluate(() => JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(key => key.endsWith(":learner@example.test"))!)!));
    const original = JSON.parse(Object.values(before)[0]!);
    expect(after).toMatchObject({ sessionId: original.sessionId, sessionToken: original.sessionToken, deadline: original.deadline });
    expect(after.activityTracking).toBeNull();
  });
}, 20000);

it.each([
  ["MI", "mi-wastewater-treatment", undefined],
  ["NC", "nc-water-treatment", undefined],
  ["HI", "us-class1-water", undefined],
  ["HI", "us-class1-water-dist", "HI"],
  ["PA", "pa-water-treatment", undefined],
  ["FL", "fl-wastewater-treatment", undefined],
  ["IN", "in-wastewater-treatment", undefined],
] as const)("upgrades exact-main %s generic/regional guest and hinted slots without regrading", async (state, key, oldRegion) => {
  for (const legacyOwner of ["otp-no-hint", "hinted", "guest"] as const) {
    await fixture(() => format(110), async (page, starts, _submits, receipts) => {
      const now = Date.now();
      const token = "main-signed-" + legacyOwner;
      const count = oldRegion ? 110 : 100;
      const deadline = now + 600000;
      const slot = "echelon.mock.v1:" + key + ":" + (oldRegion ? oldRegion + ":" : "")
        + (legacyOwner === "hinted" ? "learner@example.test" : "guest");
      receipts.set(token, { owner: legacyOwner === "guest" ? null : "learner@example.test", sessionId: "main-attempt",
        courseKey: key, examType: key, region: oldRegion, deadline,
        questionNums: Array.from({ length: count }, (_, i) => 9001 + i) });
      await page.goto(url(key));
      await page.evaluate(({ slot, token, now, deadline, key, count, legacyOwner }) => {
        if (legacyOwner === "hinted") localStorage.setItem("echelon_trial_email", "learner@example.test");
        else localStorage.removeItem("echelon_trial_email");
        sessionStorage.setItem(slot, JSON.stringify({ version: 2, updatedAt: now, sessionId: "main-attempt",
          sessionToken: token, sessionExamType: key, previewSession: false,
          trackingActorKey: "local:" + (legacyOwner === "hinted" ? "learner@example.test" : "guest"),
          questions: Array.from({ length: count }, (_, i) => ({ id: 9001 + i, module: "Operations",
            question: "Main item " + (i + 1), options: ["Alpha", "Bravo", "Charlie", "Delta"] })),
          answers: Array.from({ length: count }, (_, i) => ({ questionIndex: i, selected: i === 1 ? 1 : null })),
          currentIdx: 1, flagged: [1], examState: "active", deadline, timeLeft: 600 }));
      }, { slot, token, now, deadline, key, count, legacyOwner });
      await page.clock.setFixedTime(new Date(now + 60000));
      // Open a newly regional route first: a generic receipt must lead back
      // to its generic route, never silently become Hawaii's graded form.
      const regional = state === "HI";
      await page.goto(url(key, state));
      if (state === "PA") await page.getByRole("button", { name: "Open 100-question practice or resume an older mock" }).click();
      if (regional && !oldRegion) {
        await page.getByRole("link", { name: "Recover previous attempt" }).click();
        expect(new URL(page.url()).searchParams.has("state")).toBe(false);
      }
      if (legacyOwner === "guest") {
        const explicit = page.getByRole("button", { name: "Continue legacy anonymous attempt" });
        await explicit.waitFor();
        expect(await page.getByText("Main item 2", { exact: true }).count()).toBe(0);
        await explicit.click();
      }
      await page.getByText("Main item 2", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-active-header-right").innerText()).toContain("9:00");
      expect(await page.locator(".mes-navigator > div > button").count()).toBe(count);
      expect(starts).toHaveLength(0);
      const drafts = await page.evaluate(() => Object.keys(sessionStorage).map(key => JSON.parse(sessionStorage.getItem(key)!)));
      expect(drafts.some(saved => saved.sessionToken === token && saved.deadline === deadline && saved.legacyAnonymousSession === (legacyOwner === "guest"))).toBe(true);
    });
  }
}, 45000);

it("transfers question position, marks and remaining time to an empty browser session without starting twice", async () => {
  await fixture(()=>format(100),async(page,starts,submits)=>{
    const location=url(wpi(2,"water"));
    const startTime=Date.UTC(2027,0,5,12);
    await page.clock.setFixedTime(new Date(startTime));
    await page.goto(location);
    await start(page,format(100));
    await page.getByRole("button",{name:/Bravo/}).click();
    await page.getByRole("button",{name:"Next →"}).click();
    await page.getByRole("button",{name:/Flag/i}).first().click();
    await page.getByRole("button",{name:"Save and switch device"}).click();
    await page.getByText(/Saved. Open this same exam/).waitFor();
    await page.evaluate(()=>sessionStorage.clear());
    await page.clock.setFixedTime(new Date(startTime+60000));
    await page.goto(location);
    await page.getByRole("button",{name:"Resume a transferred exam"}).click();
    await page.getByText("Practice item 2",{exact:true}).waitFor();
    expect(await page.locator(".mes-active-header-right").innerText()).toContain("2:59:00");
    expect(await page.locator(".mes-navigator > div > button").nth(1).getAttribute("aria-label")).toMatch(/flagged/i);
    await page.reload();
    await page.getByText("Practice item 2",{exact:true}).waitFor();
    await page.locator(".mes-active-header-right button").last().click();
    await expect.poll(()=>submits.length).toBe(1);
    expect(starts).toHaveLength(1);
    expect(submits[0]).toMatchObject({transferDevice:expect.any(String),sessionToken:"ticket-1"});
    expect(submits[0].answers[0].selectedIndex).toBe(1);
  });
},20000);

it("keeps unsupported Ohio grades out of both the shared and local exams", async () => {
  await fixture(() => format(100), async (page, starts) => {
    const shared = url("wpi-class2-water", "OH");
    await page.goto(shared + "&grade=OH-IV");
    const link = page.getByRole("link", { name: "Return to the course exam" });
    await link.waitFor();
    expect(new URL(await link.getAttribute("href") ?? "", shared).toString()).toBe(shared);
    await page.goto(url("oh-water-distribution", "OH") + "&grade=OH-A");
    await page.getByRole("heading", { name: "Check your water exam selection" }).waitFor();
    expect(await page.locator(".mes-start-button").count()).toBe(0);
    expect(starts).toHaveLength(0);
  });
}, 15000);

it("separates Indiana municipal classes even when all four have the same timer and length", async () => {
  const key = "in-wastewater-treatment";
  const grades = ["IN-I", "IN-II", "IN-III", "IN-IV"];
  await fixture(() => format(100), async (page, starts) => {
    await page.goto(url(key, "IN"));
    const picker = page.getByLabel("Indiana practice exam");
    await picker.waitFor();
    expect(await picker.locator("option").evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value)))
      .toEqual(["", "I-SP", ...grades]);
    for (const [i, grade] of grades.entries()) {
      await (i === 0 ? picker : page.getByLabel("Switch practice exam")).selectOption(grade);
      await start(page, format(100));
      await page.getByRole("button", { name: i === 2 ? /Alpha/ : /Bravo/ }).click();
    }
    await page.getByLabel("Switch practice exam").selectOption("IN-III");
    const answer = page.getByRole("button", { name: /Alpha/ });
    await answer.waitFor();
    expect(await answer.getAttribute("aria-pressed")).toBe("true");
    expect(starts).toEqual(grades.map(municipalGrade => ({ courseKey:key, municipalGrade })));
  });
}, 30000);

it.each([
  ["ca-wastewater-treatment-i", 80, 2.5],
  ["ca-wastewater-treatment-iv", 64, 4],
  ["ca-wastewater-treatment-v", 70, 4],
] as const)("shows the California math warning before starting %s", async (key, count, hours) => {
  await fixture(() => format(count, hours), async (page, starts) => {
    await page.goto(url(key, "CA"));
    const intro = await page.locator(".mes-intro-card").innerText();
    expect(intro).toContain("Practice target");
    expect(intro).toContain("half the math points");
    expect(intro).toContain(count + " MCQ");
    expect(starts).toHaveLength(0);
  });
});

it.each([
  ["ca-wastewater-treatment-i", "I", "active"],
  ["ca-wastewater-treatment-i", "I", "results"],
  ["ca-wastewater-treatment-iv", "IV", "active"],
  ["ca-wastewater-treatment-iv", "IV", "results"],
  ["ca-wastewater-treatment-v", "V", "active"],
  ["ca-wastewater-treatment-v", "V", "results"],
] as const)("restores older California 100-question %s %s %s drafts by their issued authority", async (key, grade, state) => {
  await fixture(input => input.municipalGrade ? californiaForms[grade] : format(100), async (page, starts, submits, _receipts, sessions) => {
    const instant = Date.now(), deadline = instant + (state === "active" ? 600000 : -600000);
    const storageKey = "echelon.mock.v1:" + key + ":learner@example.test";
    sessions.set("original-signed-token", format(100));
    await page.clock.setFixedTime(new Date(instant));
    await page.goto(url(key));
    await page.evaluate(({ storageKey, instant, deadline, key, state }) => {
      sessionStorage.setItem(storageKey, JSON.stringify({
        version: 2, updatedAt: instant, sessionId: "released-original", sessionToken: "original-signed-token",
        sessionExamType: key, previewSession: false, trackingActorKey: "user:1", reviewToken: "original-review-receipt",
        questions: Array.from({ length: 100 }, (_, i) => ({ id: 9001 + i, module: "Operations",
          question: "Released item " + (i + 1), options: ["Alpha", "Bravo", "Charlie", "Delta"] })),
        answers: Array.from({ length: 100 }, (_, i) => ({ questionIndex: i, selected: i === 1 ? 1 : i < 71 ? 0 : null })),
        currentIdx: 1, flagged: [1], examState: state, deadline, timeLeft: 600,
      }));
    }, { storageKey, instant, deadline, key, state });
    await page.reload();
    if (state === "active") {
      await page.getByText("Released item 2", { exact: true }).waitFor();
      expect(await page.getByRole("button", { name: /Bravo/ }).getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".mes-navigator > div > button").count()).toBe(100);
      expect(await page.locator(".mes-active-header-right").innerText()).toContain("10:00");
      expect(submits).toEqual([]);
    } else {
      const hero = page.locator(".mes-results-hero");
      await hero.waitFor();
      await page.getByText("70 / 100 scored questions correct", { exact: false }).waitFor();
      expect(await hero.innerText()).toContain("70 / 100 scored questions correct");
      expect(await hero.getByText("PASSED", { exact: true }).isVisible()).toBe(true);
      expect(submits).toHaveLength(1);
      expect(submits[0]).toMatchObject({ bankKey: key, sessionToken: "original-signed-token" });
      expect(submits[0].answers).toHaveLength(100);
      await page.getByRole("button", { name: "Review Answers", exact: true }).click();
      expect(await page.getByText(/^Q\d+\. Released item \d+$/).count()).toBe(100);
    }
    expect(starts).toEqual([]);
    const original = await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!), storageKey);
    expect(original).toMatchObject({ sessionId: "released-original", sessionToken: "original-signed-token", deadline, flagged: [1] });
    expect(original.questions).toHaveLength(100);
    expect(original.answers[1]).toEqual({ questionIndex: 1, selected: 1 });
    expect(original.reviewToken).toBe(state === "active" ? "original-review-receipt" : "receipt");
    await page.goto(url(key, "CA") + "&grade=" + grade);
    await page.getByRole("button", { name: /Start Exam/ }).click();
    await page.getByText("Practice item 1", { exact: true }).waitFor();
    expect(starts).toEqual([{ courseKey: key, municipalGrade: grade }]);
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!).sessionToken, storageKey)).toBe("original-signed-token");
    await page.evaluate(k => {
      const saved = JSON.parse(sessionStorage.getItem(k)!); saved.trackingActorKey = "user:2";
      sessionStorage.setItem(k, JSON.stringify(saved));
    }, storageKey);
    await page.goto(url(key));
    await page.getByRole("button", { name: /Start Exam/ }).waitFor();
    expect(await page.getByText("Released item 2", { exact: true }).count()).toBe(0);
  });
}, 30000);

it.each([
  ["TX", "tx-wastewater-a", "select multiple answers"],
  ["TX", "tx-wastewater-collection-ii", "select multiple answers"],
  ["NC", "nc-wastewater-treatment", "WW1–WW4"],
  ["MO", "mo-water-treatment", "100 scored questions and 10 unscored questions"],
  ["MO", "mo-water-distribution", "100 scored questions and 10 unscored questions"],
  ["MO", "mo-wastewater-treatment", "100 scored questions and 10 unscored questions"],
  ["MO", "mo-wastewater-collection", "voluntary MWEA"],
  ["VT", "vt-wastewater-treatment", "Domestic Grades I–V"],
  ["NY", "ny-water-treatment", "oral or practical skills"],
  ["VT", "vt-water-treatment", "1A and 1B require registration only"],
  ["NY", "ny-water-distribution", "oral or practical skills"],
  ["VA", "abc-water-distribution", "Waterworks Classes 1–6"],
] as const)("explains the scope of %s %s before starting a mock", async (state, key, note) => {
  await fixture(() => format(100), async (page, starts) => {
    await page.goto(url(key, state));
    const intro = await page.locator(".mes-intro-card").innerText();
    expect(intro).toContain(note);
    if (state === "NY") expect(intro).toContain("combines grades");
    expect(intro).toContain("100 questions");
    expect(starts).toHaveLength(0);
    if (state === "VA") {
      await page.goto(url(key, "NY"));
      expect(await page.locator(".mes-intro-card").innerText()).not.toContain(note);
    }
  });
});

it.each([
  ["DE", "de-wastewater-treatment", "II", 75, "10 true or false"],
  ["IL", "il-wastewater-treatment", "IL-4", 70, "Lagoons and pond calculations"],
  ["VT", "vt-wastewater-collection", "VT-III", 70, "total 99%"],
  ["UT", "ut-water-treatment", "UT-T4", 70, "100"],
] as const)("issues the selected %s graded practice and keeps it separate from general practice", async (state, courseKey, grade, target, detail) => {
  const spec = format(100, 3, target);
  await fixture(() => spec, async (page, starts) => {
    await page.goto(url(courseKey, state) + "&grade=" + grade);
    const picker = page.locator("#mes-municipal-grade");
    expect(await picker.inputValue()).toBe(grade);
    expect(await page.locator(".mes-intro-card").innerText()).toContain(detail);
    await page.setViewportSize({ width: 320, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await start(page, spec);
    expect(starts).toEqual([{ courseKey, municipalGrade: grade }]);
    await page.goto(url(courseKey, state));
    expect(await picker.inputValue()).toBe("");
    expect(starts).toHaveLength(1);
  });
}, 20000);

it("does not silently start a generic exam from an unsupported US grade URL", async () => {
  await fixture(() => format(100), async (page, starts) => {
    for (const link of [url("ny-water-treatment", "NY") + "&grade=IA",
      url("il-wastewater-treatment", "IL") + "&grade=IL-1&mode=extended"]) {
      await page.goto(link);
      await page.getByRole("heading", { name: /Check your/ }).waitFor();
      expect(await page.locator(".mes-start-button").count()).toBe(0);
    }
    expect(starts).toHaveLength(0);
  });
}, 15000);

it("keeps Texas checkbox responses across reload and submits one exact subset", async () => {
  await fixture(() => format(100), async (page, starts, submits) => {
    await page.goto(url("tx-wastewater-d", "TX"));
    await page.getByLabel("Texas practice exam").selectOption("TX-MIX");
    await page.getByText(/Three of the 100/).waitFor();
    await start(page, format(100));
    const boxes = page.getByRole("checkbox");
    expect(await boxes.count()).toBe(4);
    await boxes.first().click();
    await boxes.first().click();
    expect(await page.getByLabel("Question 1, unanswered", { exact: true }).count()).toBe(1);
    await boxes.first().click();
    await boxes.nth(2).click();
    await page.waitForTimeout(400);
    await page.reload();
    await boxes.nth(2).waitFor();
    expect(await boxes.evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-checked")))).toEqual(["true", "false", "true", "false"]);
    if (!(await page.locator(".mes-navigator[open]").count())) await page.locator(".mes-navigator summary").click();
    await page.getByLabel("Question 100, unanswered", { exact: true }).click();
    expect(await boxes.count()).toBe(0);
    await page.locator(".mes-question-card").getByRole("button", { name: "Submit Exam ✓", exact: true }).click();
    await page.locator(".mes-results-hero").waitFor();
    expect(starts).toEqual([{ courseKey: "tx-wastewater-d", municipalGrade: "TX-MIX" }]);
    expect(submits[0].answers[0]).toEqual({ questionNum: 89001, selectedIndex: 5 });
  });
}, 20000);
