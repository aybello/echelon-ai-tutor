import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";

let browser: Browser, js: string, css: string;

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, outfile: "games.js", format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(), loader: "tsx", contents: `
        import {createRoot} from "react-dom/client";
        import Games from "./client/src/components/QuestionBankGames";
        import {getCourseByKey} from "./shared/courseRegistry";
        createRoot(document.getElementById("root")).render(<Games course={getCourseByKey(window.courseKey)} />);
      `,
    },
    plugins: [{ name: "synthetic-bank", setup(b) {
      b.onResolve({ filter: /^(wouter|@\/hooks\/(useQuestionBank|usePageMeta)|\.\/PurchaseGate|@\/_core\/hooks\/useAuth|@\/lib\/trpc)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
        loader: "js",
        contents: {
          "wouter": 'export const useSearch=()=>window.search, useLocation=()=>[window.gamePath], Link="a";',
          "@/_core/hooks/useAuth": 'export const useAuth=()=>({isAuthenticated:true});',
          "@/lib/trpc": 'export const trpc={dashboardAuth:{me:{useQuery:()=>({data:null})}}};',
          "./PurchaseGate": 'export default ({examType, productKey, backPath, children})=>{window.gate={examType,productKey,backPath};return window.bank.checking ? "Checking access" : children}',
          "@/hooks/usePageMeta": 'export const usePageMeta=()=>{};',
          "@/hooks/useQuestionBank": 'export const useQuestionBank=(...args)=>{window.request=args;return window.bank};',
        }[args.path],
      }));
    }}],
  });
  js = bundle.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  const base = (await readFile("client/src/index.css", "utf8")).replace(/^@import.*$/gm, "");
  css = [
    base, await readFile("client/src/styles/FullSiteRedesign.css", "utf8"), await readFile("client/src/mobile-layout-repairs.css", "utf8"),
    bundle.outputFiles.find(f => f.path.endsWith(".css"))!.text,
  ].join("\n");
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

const sample = {
  question: "Which object belongs in the fictional red box?",
  options: ["A grey metal disc", "A painted wooden cube", "A woven green mat", "A glass sphere"],
  correctIndex: 1,
  explanation: "The red box stores painted wooden cubes.",
};

async function mount(courseKey: string, search: string, width: number, bank: object) {
  const page = await browser.newPage({ viewport: { width, height: 860 }, offline: true, serviceWorkers: "block" });
  page.setDefaultTimeout(4000);
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><div id="root" class="echelon-system-shell"></div>');
  await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}button{padding:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}" + css });
  const gamePath = courseKey === "limited-surface-water" ? "/limited-surface-water-games" : `/us/games/${courseKey}`;
  await page.evaluate(input => { Object.assign(window, input); }, { courseKey, search, bank, gamePath });
  await page.addScriptTag({ content: js });
  await page.getByRole("navigation", { name: /study tools$/ }).waitFor();
  return page;
}

it.each([
  ["pa-class-e-water-distribution", "?country=US&state=PA", 320],
  ["limited-surface-water", "?province=ON", 390],
  ["tx-wastewater-d", "", 1440],
] as const)("keeps %s study links and the same lettered choices in practice and timed games", async (key, context, width) => {
  const course = getCourseByKey(key)!;
  const page = await mount(key, context + (context ? "&" : "?") + "panel=notes&unrelated=1", width, { questions: [sample] });
  try {
    const backPath = course.quizPath + context;
    expect(await page.evaluate(() => (window as any).gate)).toEqual({ examType: key, productKey: course.productKey, backPath });
    expect(await page.evaluate(() => (window as any).request)).toEqual([course.questionBankKey, "full", "practice"]);
    expect(await page.getByRole("navigation", { name: "Global navigation" }).count()).toBe(1);
    const tools = page.getByRole("navigation", { name: /study tools$/ });
    expect(await tools.getByRole("link", { name: "Practice", exact: true }).getAttribute("href")).toBe(backPath);
    expect(await tools.getByRole("link", { name: "Mock Exam", exact: true }).getAttribute("href")).toBe(course.mockExamPath + context);
    expect(await tools.getByRole("link", { name: "Flashcards", exact: true }).getAttribute("href")).toBe(course.flashcardPath! + context);
    if (width <= 720) await tools.getByRole("button", { name: "More study tools" }).click();
    const games = tools.getByRole("link", { name: "Games", exact: true });
    expect(await games.getAttribute("aria-current")).toBe("page");
    expect(await games.getAttribute("href")).toBe((key === "limited-surface-water" ? "/limited-surface-water-games" : `/us/games/${key}`) + context);
    if (width <= 720) await tools.getByRole("button", { name: "More study tools" }).click();
    const options = page.getByRole("list", { name: "Question choices" });
    const labels = sample.options.map((option, i) => "ABCD"[i] + option);
    expect(await options.locator("li").allTextContents()).toEqual(labels);
    expect(await page.getByRole("heading", { name: sample.question, exact: true }).isVisible()).toBe(true);
    const letter = await options.locator("[data-candidate] span").innerText();
    await page.getByText(`Is option ${letter} the correct answer?`).waitFor();
    expect(await page.getByText(sample.explanation, { exact: false }).count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width >= 390) {
      expect(await page.getByRole("button", { name: "Yes", exact: true })
        .evaluate(button => button.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
    }
    await page.getByRole("button", { name: "Start 30-second round" }).click();
    expect(await options.locator("li").allTextContents()).toEqual(labels);
    await page.getByRole("button", { name: letter === "B" ? "Yes" : "No", exact: true }).click();
    await page.getByRole("button", { name: "End round" }).click();
    await page.getByText(/1 correct out of 1 answered/).waitFor();
    expect(await options.locator("li").allTextContents()).toEqual(labels);
    await page.getByText(sample.explanation, { exact: false }).first().waitFor();
    await page.getByRole("button", { name: "Back to practice" }).click();
    expect(await options.locator("li").allTextContents()).toEqual(labels);
  } finally { await page.close(); }
}, 15000);

it("keeps all available game modes in reach on a narrow phone", async () => {
  const page = await mount("limited-surface-water", "province=ON", 320, {
    questions: [
      sample,
      { ...sample, question: "Which statement is false?", options: ["Water can freeze", "Water cannot evaporate"] },
      { ...sample, question: "Which of the following is not a unit of volume?", options: ["Litre", "Kilopascal"] },
    ],
  });
  try {
    const modes = page.getByRole("navigation", { name: "Choose a practice mode" });
    expect(await modes.getByRole("button").count()).toBe(3);
    expect(await modes.evaluate(nav => nav.scrollWidth <= nav.clientWidth && [...nav.querySelectorAll("button")].every(button => {
      const box = button.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && box.height >= 44;
    }))).toBe(true);
    await modes.getByRole("button", { name: "Tap-the-Flaw" }).click();
    await page.getByRole("heading", { name: "Which statement is false?" }).waitFor();
  } finally { await page.close(); }
});

it("drops a mismatched state from all practice return links and keeps the bank selected by the path", async () => {
  const page = await mount("pa-class-e-water-distribution", "country=US&state=TX&course=tx-wastewater-d", 1440, { questions: [] });
  try {
    const path = "/us/practice/pa-class-e-water-distribution?country=US";
    expect(await page.getByRole("link", { name: "Practice", exact: true }).getAttribute("href")).toBe(path);
    expect(await page.getByRole("link", { name: "← Practice questions" }).getAttribute("href")).toBe(path);
    expect(await page.evaluate(() => (window as any).gate.backPath)).toBe(path);
  } finally { await page.close(); }
});

it("keeps the course tools available while access is checked without loading the bank", async () => {
  const page = await mount("limited-surface-water", "province=ON", 390, { checking: true });
  try {
    await page.getByText("Checking access").waitFor();
    expect(await page.getByRole("link", { name: "Practice", exact: true }).getAttribute("href")).toBe("/limited-surface-water?province=ON");
    expect(await page.evaluate(() => (window as any).request)).toBeUndefined();
  } finally { await page.close(); }
});

it.each([false, true])("keeps navigation when a game bank is empty or unavailable (error %s)", async error => {
  const page = await mount("limited-surface-water", "province=ON", 320, { questions: [], dbUnavailable: true, error });
  try {
    expect(await page.getByRole("link", { name: "← Practice questions" }).getAttribute("href")).toBe("/limited-surface-water?province=ON");
    expect(await page.getByRole(error ? "alert" : "status").innerText()).toContain(error ? "couldn’t load" : "No questions");
    expect(await page.getByRole("button", { name: "Try again" }).count()).toBe(error ? 1 : 0);
    expect(await page.locator(".interactive-drill").count()).toBe(0);
  } finally { await page.close(); }
}, 10000);
