import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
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
      b.onResolve({ filter: /^(wouter|@\/hooks\/(useQuestionBank|usePageMeta)|\.\/PurchaseGate|\.\/SiteNav)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
        loader: "js", resolveDir: process.cwd(),
        contents: {
          // The shared header has its own tests. Here it only records the address it
          // was given and takes the room the real one takes: 168px on a phone, 134px on desktop.
          "./SiteNav": 'import {createElement} from "react";export default ({currentPath})=>{window.navPath=currentPath;return createElement("div",{"data-site-nav":"",style:{height:innerWidth<800?168:134}})}',
          "wouter": 'export const useSearch=()=>window.search, useLocation=()=>[location.pathname,()=>{}], Link="a";',
          "./PurchaseGate": 'export default ({examType, productKey, backPath, children})=>{window.gate={examType,productKey,backPath};return children}',
          "@/hooks/usePageMeta": 'export const usePageMeta=()=>{};',
          "@/hooks/useQuestionBank": 'export const useQuestionBank=(...args)=>{window.request=args;return window.bank};',
        }[args.path],
      }));
    }}],
  });
  js = bundle.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  css = bundle.outputFiles.find(f => f.path.endsWith(".css"))!.text;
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
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>');
  await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + css });
  await page.evaluate(input => { Object.assign(window, input); }, { courseKey, search, bank });
  await page.addScriptTag({ content: js });
  await page.locator("main").waitFor();
  return page;
}

it.each([
  ["pa-class-e-water-distribution", "?country=US&state=PA", 320],
  ["limited-surface-water", "?province=ON", 390],
  ["tx-wastewater-d", "", 1440],
] as const)("gives %s the shared course header and the same lettered choices in practice and timed games", async (key, context, width) => {
  const course = getCourseByKey(key)!;
  const page = await mount(key, context + (context ? "&" : "?") + "panel=notes&unrelated=1", width, { questions: [sample] });
  try {
    const backPath = course.quizPath + context;
    expect(await page.evaluate(() => (window as any).gate)).toEqual({ examType: key, productKey: course.productKey, backPath });
    expect(await page.evaluate(() => (window as any).request)).toEqual([course.questionBankKey, "full", "practice"]);
    // One header for every study tool: the course tabs come from the shared header, which
    // marks Games from this address and keeps the learner's state or province itself.
    expect(await page.evaluate(() => (window as any).navPath))
      .toBe(key === "limited-surface-water" ? "/limited-surface-water-games" : `/us/games/${key}`);
    expect(await page.locator("[data-site-nav]").count()).toBe(1);
    expect(await page.getByRole("navigation", { name: "Study navigation" }).count()).toBe(0);
    expect(await page.getByRole("heading", { level: 1, name: course.displayName, exact: true }).count()).toBe(1);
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

it.each([false, true])("keeps the course header when a game bank is empty or unavailable (error %s)", async error => {
  const page = await mount("limited-surface-water", "province=ON", 320, { questions: [], dbUnavailable: true, error });
  try {
    expect(await page.evaluate(() => (window as any).navPath)).toBe("/limited-surface-water-games");
    expect(await page.evaluate(() => (window as any).gate.backPath)).toBe("/limited-surface-water?province=ON");
    expect(await page.getByRole(error ? "alert" : "status").innerText()).toContain(error ? "couldn’t load" : "No questions");
    expect(await page.getByRole("button", { name: "Try again" }).count()).toBe(error ? 1 : 0);
    expect(await page.locator(".interactive-drill").count()).toBe(0);
  } finally { await page.close(); }
}, 10000);
