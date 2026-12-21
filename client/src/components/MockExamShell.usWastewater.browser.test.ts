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
  "@/hooks/useQuestionBank": `export const useQuestionBank=()=>({}),useMockExamMetadata=()=>({totalQuestions:250});`,
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false;",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,retry});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:{id:1,email:'learner@example.test'},loading:false});",
  "@/lib/trpc": `
    const reset=()=>{};
    export const trpc={
      useUtils:()=>({client:{}}),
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
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Route,Switch} from 'wouter';
      import UsBankStudyRoute from '@/pages/UsBankStudyRoute';
      ${pages.map(({ page }) => `import ${page} from '@/pages/${page}';`).join("\n")}
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}>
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

type Start = { courseKey: string; studyState?: string; municipalGrade?: string };
type Submit = { bankKey: string; sessionToken: string; answers: { questionNum: number; selectedIndex: number | null }[] };
const trials = [1, 7, 17, 29, 38, 55, 70, 82, 99, 110];
const origin = "https://mock.echelon.test";
const standalone = (key: string) => key.startsWith("wpi-") || key.startsWith("us-");
const url = (key: string, state?: string) => origin + (standalone(key) ? "/" + key + "-mock" : "/us/mock/" + key)
  + (state ? "?country=US&state=" + state : "");

// Expectations are independent of the production format resolver. Only 110-item
// forms in this matrix include trial questions.
const format = (count: number, hours = 3, percent = 70) => ({ count, hours, percent, scored: count === 110 ? 100 : count });
type Format = ReturnType<typeof format>;
async function fixture(settings: (input: Start) => Format, run: (p: Page, starts: Start[], submits: Submit[]) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const errors: string[] = [], starts: Start[] = [], submits: Submit[] = [];
  const sessions = new Map<string, Format>();
  page.setDefaultTimeout(4000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  try {
    await page.clock.setFixedTime(new Date());
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.exposeFunction("start", (input: Start, now: number) => {
      const id = starts.push(input);
      const spec = settings(input);
      const duration = spec.hours * 3600;
      const token = "ticket-" + id;
      sessions.set(token, spec);
      return { sessionId: "mock-" + id, token, examType: input.courseKey, preview: false,
        municipalGrade: input.municipalGrade,
        duration, deadline: now + duration * 1000,
        questions: Array.from({ length: spec.count }, (_, i) => ({
          id: 7001 + i, module: "Operations", question: "Practice item " + (i + 1),
          options: ["Alpha", "Bravo", "Charlie", "Delta"],
        })) };
    });
    await page.exposeFunction("submit", (input: Submit) => {
      submits.push(input);
      const spec = sessions.get(input.sessionToken)!;
      const review = input.answers.map(({ questionNum }) => ({
        questionNum, correctIndex: 0, explanation: "Explanation for " + questionNum,
        scored: spec.count === spec.scored || !trials.includes(questionNum - 7000),
      }));
      const weight = (index: number) => spec.count === 75 && index >= 50 ? 2 : 1;
      const total = review.reduce((sum, item, i) => sum + (item.scored ? weight(i) : 0), 0);
      const score = review.reduce((sum, item, i) => sum +
        (item.scored && item.correctIndex === input.answers[i].selectedIndex ? weight(i) : 0), 0);
      return { score, total, pct: Math.round(score / total * 100), passed: score / total >= spec.percent / 100, persisted: true,
        unavailableCount: 0, moduleBreakdown: { Operations: { correct: score, total } }, reviewToken: "receipt", review };
    });
    await run(page, starts, submits);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

async function start(page: Page, { count, hours, percent, scored }: Format) {
  const button = page.getByRole("button", { name: /Start Exam/ });
  await button.waitFor();
  const intro = await page.locator(".mes-intro-card").innerText();
  if (count === 110 && new URL(page.url()).searchParams.get("state") === "AZ")
    expect(intro).toMatch(/up to 110\b/i);
  expect(intro).toContain(count + " MCQ");
  expect(intro).toContain(hours + " Hours");
  if (count === 75) expect(intro).toContain("70/100 points");
  else expect(intro).toContain(percent + "% (" + Math.ceil(scored * percent / 100) + "/" + scored + ")");
  if (hours !== 3) expect(intro).not.toMatch(/(?:three|3)[ -]hours?/i);
  if (percent !== 70) expect(intro).not.toContain("70%");
  if (count === 110) {
    expect(intro).toContain("100 scored questions");
    expect(intro).toContain("10 unscored questions");
  } else expect(intro).not.toMatch(/unscored|110 MCQ|up to 110/i);
  await button.click();
  await page.getByText("Practice item 1", { exact: true }).waitFor();
  expect(await page.locator(".mes-active-header").innerText()).toContain("Q1 / " + count);
  expect(await page.locator(".mes-active-header-right").innerText()).toContain(hours + ":00:00");
  const labels = await page.locator(".mes-navigator > div > button").evaluateAll(nodes => nodes.map(n => n.getAttribute("aria-label")));
  expect(labels).toEqual(Array.from({ length: count }, (_, i) => "Question " + (i + 1) + ", unanswered"));
  expect(await page.locator("body").innerText()).not.toMatch(/unscored|excluded from|explanation for/i);
}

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
    await page.getByRole("link", { name: /Switch to Classes/ }).click();
    await start(page, format(100));
    await page.getByRole("button", { name: /Bravo/ }).click();
    await page.clock.setFixedTime(new Date(now + 120_000));
    await page.getByRole("link", { name: "Switch to Class " + grade, exact: true }).click();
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
  ["ID", "us-class1-water-dist", 100],
  ["AK", "wpi-class3-water", 100],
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
  ["WI", "wi-wastewater-general", 50],
  ["WI", "wi-wastewater-ss-basic", 50],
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
    expect(starts).toEqual([{ courseKey: key, ...(forwarded ? { studyState: forwarded } : {}) }]);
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
    expect(starts).toEqual([{ courseKey: key, studyState: "MO" }]);
  });
}, 15000);

it.each(["us-class1-water-dist", "wpi-class1-water-coll"])(
  "leaves %s outside Missouri's new grade list", async key => {
    await fixture(() => format(100), async (page, starts) => {
      await page.clock.setFixedTime(new Date(missouriSwitch));
      await page.goto(url(key, "MO"));
      await start(page, format(100));
      expect(starts).toEqual([{ courseKey: key }]);
    });
  }, 15000);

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
    expect(starts).toEqual([{ courseKey: key, studyState: state }, { courseKey: key }]);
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
] as const)("reviews %s / %s with %i correct at the local pass threshold", async (state, key, score, verdict, spec) => {
  await reviewThreshold(state, key, score, verdict, spec);
}, 25000);

it.each([
  ["FL", "fl-wastewater-treatment", 35, "PASSED", format(50, 2), "D"],
  ["IN", "in-wastewater-treatment", 34, "NOT YET", format(50), "I-SP"],
] as const)("reviews the %s municipal grade with a 50-question denominator", async (state, key, score, verdict, spec, grade) => {
  await reviewThreshold(state, key, score, verdict, spec, grade);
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

async function reviewThreshold(state: string | undefined, key: string, score: number, verdict: string, spec: Format, grade?: string) {
  const { count, scored, percent } = spec;
  const unscored = count > scored ? trials : [];
  await fixture(() => spec, async (page, _, submits) => {
    if (state === "MO") await page.clock.setFixedTime(new Date(missouriSwitch));
    await page.goto(url(key, state) + (grade ? "&grade=" + grade : ""));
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
  });
}

it.each([
  ["OR", "wpi-class2-wastewater", 100],
  ["NV", "wpi-class3-wastewater", 100],
  ["AZ", "us-class1-water", 100],
  ["SD", "us-class1-water-dist", 100],
  ["HI", "us-class1-water", 100],
  ["HI", "us-class1-water-dist", 100],
  ["SC", "wpi-class4-water", 100],
  ["SC", "wpi-class4-wastewater", 110],
] as const)("explicitly recovers the released %s / %s draft without replacing its %i-item attempt", async (state, key, count) => {
  await fixture(() => format(110), async (page, starts) => {
    const instant = Date.now();
    const oldKey = "echelon.mock.v1:" + key + ":learner@example.test";
    const regionalKey = "echelon.mock.v1:" + key + ":" + state + ":learner@example.test";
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
    expect(starts).toEqual([{ courseKey: key, studyState: state }]);
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!).sessionToken, oldKey)).toBe("original-signed-token");
    expect(await page.evaluate(k => JSON.parse(sessionStorage.getItem(k)!).sessionToken, regionalKey)).toBe("ticket-1");
  });
}, 20000);
