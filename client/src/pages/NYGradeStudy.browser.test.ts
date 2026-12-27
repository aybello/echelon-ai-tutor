import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { safeCurrentDestination } from "@shared/funnelNavigation";
import { nyWaterChapters } from "@/components/NYWaterFocus";
import activated from "@/lib/nyPrep/activated";
import nonactivated from "@/lib/nyPrep/nonactivated";
import collection from "@/lib/nyPrep/collection";
import treatment from "@/lib/nyPrep/treatment";
import distribution from "@/lib/nyPrep/distribution";

const origin = "https://echelonpass.com";
const route = (stream: string, grade: string) => `${origin}/us/courses?state=NY&stream=${stream}&grade=${grade}`;
let browser: Browser;
let html: string;

beforeAll(async () => {
  const bundle = await build({
    loader: { ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "ny-prep.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import USCourses from "./client/src/pages/USCourses";
      import NYWaterFocus from "./client/src/components/NYWaterFocus";
      import { useState } from "react";
      function QuizOptions(){
        const [current, onModuleChange] = useState(null);
        return <NYWaterFocus stream="water-treatment" modules={["Filtration", "Disinfection and CT"]}
          unlocked={!location.search.includes("preview")} current={current} onModuleChange={onModuleChange} />;
      }
      createRoot(document.getElementById("root")).render(location.pathname.startsWith("/us/practice/") ? <QuizOptions /> : <USCourses />);
    ` },
    plugins: [{ name: "offline-ny-study", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|hooks\/usePageMeta)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        const empty = {useQuery: () => ({data: null})};
        const products = ["ny-water-treatment", "ny-water-distribution"].map(key => ({ key, questionCount: 250 }));
        if (window.listWastewater) products.push({ key: 'us-ww-treatment', questionCount: 572 }, { key: 'us-ww-collection', questionCount: 617 });
        export const useAuth = () => ({user: null, isAuthenticated: false});
        export const usePageMeta = () => {};
        const utils = { client: { nyGrade: {} } };
        export const trpc = { useUtils: () => utils, quiz: { getMissedQuestions: empty, logAttempt: {useMutation: () => ({})} },
          dashboard: {toggleBookmark: {useMutation: () => ({})}},
          nyGrade: {status: {useQuery: () => ({ data: {enabled: false} })}},
          dashboardAuth: {me: empty}, auth: {me: empty}, stripe: {
          getCommercialAvailability: {useQuery: () => ({data: {products}})},
          checkAccess: {useQuery: () => ({data: {hasAccess: false}})},
          createCheckoutSession: {useMutation: () => ({mutate: () => { throw Error("Unexpected checkout"); }})}
        }};
      ` }));
    } }],
  });
  const base = readFileSync("client/src/index.css", "utf8").replace(/^@import.*$/gm, "");
  const script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const styles = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}${base}\n${styles}</style><div id="root"></div><script>${script}</script>`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

function offlinePage(stream: string, grade: string, listWastewater = false) {
  return offlineRoute(route(stream, grade), listWastewater);
}

async function offlineRoute(url: string, listWastewater = false) {
  const page = await browser.newPage({ viewport: { width: 360, height: 820 }, reducedMotion: "reduce" });
  if (listWastewater) await page.addInitScript(() => Object.assign(window, { listWastewater: true }));
  page.on("pageerror", e => console.error(e.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*", request => request.request().resourceType() === "document"
    ? request.fulfill({ contentType: "text/html", body: html }) : request.abort());
  await page.goto(url);
  return page;
}

async function checkWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url()).toBe(true);
}

const programs = [
  { stream: "water-treatment", guides: treatment, count: 5 },
  { stream: "water-distribution", guides: distribution, count: 2 },
  { stream: "wastewater-treatment", guides: [...nonactivated, ...activated], count: 8 },
  { stream: "wastewater-collection", guides: collection, count: 4 },
];

it.each([
  ["treatment", "3A", 110], ["treatment", "4A", 100], ["collection", "4", 110],
] as const)("shows mobile grade and purchase details for the listed %s Grade %s mock", async (stream, grade, total) => {
  const page = await offlinePage("wastewater-" + stream, grade, true);
  try {
    const offer = page.locator(".ny-pass-link");
    expect(await offer.innerText()).toContain(`Grade ${grade} mock exam with ${total} Echelon questions`);
    expect(await offer.innerText()).toContain(total === 110 ? "10 unscored questions at random" : "All 100 questions count toward your score");
    expect(await offer.getByRole("link", { name: `Open Grade ${grade} mock` }).getAttribute("href")).toContain(`tab=mock&grade=${grade}`);
    expect(await page.locator("[data-us-purchase]").innerText()).toContain("Three-hour grade mocks scored out of 100");
    await checkWidth(page);
  } finally { await page.close(); }
});

it.each(programs)("loads each $stream grade by URL on mobile with only the two NY water products listed", async ({ stream, guides, count }) => {
  expect(new Set(guides.map(g => g.grade)).size).toBe(count);
  const page = await offlinePage(stream, guides[0].grade);
  try {
    for (const guide of guides) {
      const url = route(stream, guide.grade);
      if (page.url() !== url) await page.evaluate(href => history.replaceState({}, "", href), url);
      const plan = page.locator(`[data-grade-plan="${guide.grade}"]`);
      expect(await plan.locator("h2").textContent()).toBe(guide.title);
      expect(await plan.getByRole("navigation", { name: "Study topics" }).getByRole("link").count()).toBe(guide.sections.length);
      expect(await plan.locator(".ny-topics a").first().textContent()).toContain(guide.sections[0].title);
      expect(await plan.locator("footer").textContent()).toContain(guide.eligibility);
      expect(await plan.locator("footer details a").count()).toBe(guide.sources.length);
      expect(await page.locator("[data-grade-plan]").count()).toBe(1);
      if (stream.startsWith("wastewater-")) {
        expect(await page.locator('[data-us-purchase], [data-wastewater-offer], a[href*="tab=mock"]').count()).toBe(0);
        expect(await page.locator("[data-ny-grade]").getAttribute("data-ny-grade")).toBe(guide.grade);
      } else {
        expect(await page.locator("[data-course-key]").getAttribute("data-course-key")).toBe("ny-" + stream);
        const quizHref = "/us/practice/ny-" + stream + "?country=US&state=NY&grade=" + guide.grade;
        expect(await plan.getByRole("link", { name: /Open water .* quiz/ }).getAttribute("href")).toBe(quizHref);
        expect(safeCurrentDestination(quizHref + "&token=private")).toBe(quizHref);
        expect(safeCurrentDestination(quizHref + "&grade=C")).not.toContain("grade=");
      }
      await checkWidth(page);
    }
  } finally { await page.close(); }
}, 25000);

it("works through Grade 3A, recommends the highest-weight missed topic, retries all misses and clears progress when the grade changes", async () => {
  const page = await offlinePage("wastewater-treatment", "3A");
  try {
    const source = activated.find(g => g.grade === "3A")!;
    const plan = page.locator('[data-grade-plan="3A"]');
    const activity = (name: string) => plan.getByRole("group", { name: "Study activity" }).getByRole("link", { name, exact: true }).click();
    const overview = () => page.getByRole("link", { name: "Grade overview", exact: true }).click();
    await activity("Worked case");
    expect(await plan.locator("article").textContent()).toContain(source.worked.problem);
    expect(await plan.locator("article li").count()).toBe(source.worked.steps.length);
    await checkWidth(page);
    await overview();
    await activity("Equipment");
    const figure = plan.getByRole("figure");
    expect(await figure.locator("figcaption").textContent()).toContain("nitrogen");
    await figure.getByRole("button", { name: "Next diagram label" }).click();
    expect(await figure.locator('[aria-live="polite"]').textContent()).toContain("Anoxic Zone");
    await checkWidth(page);
    await overview();
    await activity("Practice");
    const quiz = page.locator(".practice-screen");
    await quiz.locator(".qs-option").first().waitFor();
    expect(page.url()).toBe(route("wastewater-treatment", "3A") + "&practice=sample");
    expect(await plan.count()).toBe(0);
    const action = quiz.locator(".practice-action-buttons button").last();
    for (const question of source.questions) {
      expect(await quiz.textContent()).toContain(question.prompt);
      await quiz.locator(".qs-option").filter({ hasText: question.choices[(question.correct + 1) % 4] }).first().click();
      await action.click();
      expect(await quiz.locator('[data-correct="false"]').textContent()).toContain(question.explanation);
      await action.click();
    }
    const report = page.locator(".practice-results");
    expect(await report.locator(".practice-result-ring").textContent()).toContain("0%");
    await checkWidth(page);
    // Process control is 40 of 100 in the linked Grade 3A outline.
    const topic = source.sections[1];
    const review = await report.getByRole("link", { name: "Review " + topic.title }).getAttribute("href");
    expect(review).toContain("practice=plan&section=1");
    await report.getByRole("button", { name: "Retry missed questions (12)" }).click();
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(await quiz.textContent()).toContain(source.questions[0].prompt);
    await quiz.locator(".qs-option").filter({ hasText: source.questions[0].choices[source.questions[0].correct] }).click();
    await action.click();
    await quiz.locator('[data-correct="true"]').waitFor();
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    await page.goto(origin + review);
    expect(await plan.locator("article h3").textContent()).toBe(topic.title);
    await overview();
    await page.getByRole("button", { name: "Grade 2A", exact: true }).click();
    await page.locator('[data-grade-plan="2A"]').waitFor();
    expect(new URL(page.url()).searchParams.get("grade")).toBe("2A");
    await page.getByRole("button", { name: "Grade 3A", exact: true }).click();
    await activity("Practice");
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(await quiz.locator("[data-correct], input:checked").count()).toBe(0);
  } finally { await page.close(); }
}, 30000);

it("does not substitute a grade for an activated-sludge selection on the collection route", async () => {
  const page = await offlinePage("wastewater-collection", "3A");
  try {
    await page.getByRole("alert").waitFor();
    expect(await page.locator("[data-grade-plan], [data-ny-grade], [data-us-purchase]").count()).toBe(0);
    await page.getByRole("button", { name: "Grade 3", exact: true }).click();
    await page.locator('[data-grade-plan="3"]').waitFor();
    expect(new URL(page.url()).searchParams.get("grade")).toBe("3");
    expect(await page.getByRole("alert").count()).toBe(0);
  } finally { await page.close(); }
}, 15000);

it("keeps chapter shortcuts inside the stream and outside the water correction set", () => {
  const edits = JSON.parse(readFileSync("content/ny-operator-review-2026-12/corrections.json", "utf8")) as {bankKey: string; questionNum: number}[];
  for (const [stream, chapters] of Object.entries(nyWaterChapters)) {
    const key = "ny-" + stream;
    const bank = JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8")) as {questionNum: number; module: string}[];
    for (const group of Object.values(chapters)) {
      expect(new Set(group).size).toBe(4);
      for (const name of group) {
        const rows = bank.filter(q => q.module === name);
        expect(rows.length).toBeGreaterThan(0);
        expect(edits.some(e => e.bankKey === key && rows.some(q => q.questionNum === e.questionNum))).toBe(false);
      }
    }
  }
});

const waterPractice = origin + "/us/practice/ny-water-treatment";

it("keeps the active chapter and review while changing grade without forwarding other hints", async () => {
  const page = await offlineRoute(waterPractice + "?country=US&state=NY&grade=IA&mode=missed&token=ignored&email=discard");
  try {
    const filtration = page.getByRole("button", { name: "Filtration" });
    await filtration.click();
    const grade = page.getByRole("combobox", { name: "New York study grade" });
    await grade.selectOption("IIA");
    expect(await filtration.getAttribute("aria-pressed")).toBe("true");
    expect(new URL(page.url()).searchParams.get("mode")).toBe("missed");
    expect(new URL(page.url()).searchParams.get("grade")).toBe("IIA");
    expect(page.url()).not.toMatch(/token|email/);
    expect(await page.getByRole("link").getAttribute("href")).toBe("/us/courses?state=NY&stream=water-treatment&grade=IIA#free-study");
  } finally { await page.close(); }
});

it("keeps the equipment return and topic when changing the New York study grade", async () => {
  const page = await offlineRoute(waterPractice + "?fromLab=centrifugal-pump&topic=Pumping&country=US&state=NY");
  try {
    const grade = page.getByRole("combobox", { name: "New York study grade" });
    await grade.selectOption("C");
    const returnLink = new URL(page.url()).searchParams;
    expect(returnLink.get("fromLab")).toBe("1");
    expect(returnLink.get("topic")).toBe("Pumping");
    expect(returnLink.get("grade")).toBe("C");
  } finally { await page.close(); }
});

it("drops unknown study options and oversized topics on a grade change", async () => {
  const page = await offlineRoute(waterPractice + "?country=US&state=NY&panel=invalid&mode=x&revision=x&skill=x&calcOnly=x&preview=x&topic=" + "x".repeat(256));
  try {
    const grade = page.getByRole("combobox", { name: "New York study grade" });
    await grade.selectOption("IIA");
    expect(page.url()).toBe(waterPractice + "?country=US&state=NY&grade=IIA");
  } finally { await page.close(); }
});

it("leaves a Canadian address unchanged when switching the study filter", async () => {
  const page = await offlineRoute(waterPractice + "?country=CA&province=ON");
  try {
    const grade = page.getByRole("combobox", { name: "New York study grade" });
    await grade.selectOption("C");
    expect(page.url()).toBe(waterPractice + "?country=CA&province=ON");
    expect(await grade.inputValue()).toBe("C");
  } finally { await page.close(); }
});

it("suggests only available water modules and protects the fixed preview", async () => {
  const url = waterPractice + "?country=US&state=NY&grade=IA";
  const page = await offlineRoute(url);
  try {
    const grade = page.getByRole("combobox", { name: "New York study grade" });
    const filtration = page.getByRole("button", { name: "Filtration" });
    expect(await grade.inputValue()).toBe("IA");
    expect(await page.getByRole("button").count()).toBe(2);
    await filtration.click();
    expect(await filtration.getAttribute("aria-pressed")).toBe("true");
    await filtration.click();
    expect(await filtration.getAttribute("aria-pressed")).toBe("false");
    await grade.selectOption("C");
    expect(page.url()).toBe(url.replace("grade=IA", "grade=C"));
    await page.reload();
    expect(await grade.inputValue()).toBe("C");
    await grade.selectOption("");
    expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
    expect(await grade.inputValue()).toBe("");
    await grade.selectOption("C");
    expect(await filtration.count()).toBe(0);
    await checkWidth(page);
    await page.goto(url + "&preview=true");
    await page.getByText(/fixed sample/).waitFor();
    expect(await page.getByRole("button").count()).toBe(0);
    expect(await page.getByRole("link").getAttribute("href")).toBe("/us/courses?state=NY&stream=water-treatment&grade=IA#free-study");
    await page.goto(url + "&grade=C");
    expect(await grade.inputValue()).toBe("");
  } finally { await page.close(); }
}, 15000);
