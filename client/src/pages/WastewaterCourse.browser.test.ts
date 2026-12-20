import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import type { TrpcContext } from "../../../server/_core/context";
import { wastewaterCourseRouter } from "../../../server/routers/wastewaterCourseRouter";
import { banks } from "../../../server/wastewaterCourses/banks";
import { wastewaterPaths, wastewaterReviewRoot, wastewaterStudyHref, wastewaterStreams } from "@shared/wastewaterPaths";

let browser: Browser, script: string, css: string;
let grants: string[] = [];

vi.mock("../../../server/_core/accessService", async original => ({
  ...await original<typeof import("../../../server/_core/accessService")>(),
  getEntitlementsForIdentity: async () => ({ purchasedProductKeys: grants, unlockedExamTypes: grants }),
}));

// Use real lesson sources and the server grader. The browser gets a synthetic
// identity and a private RPC bridge, never a copy of the graded question bank.
beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", "synthetic-course-browser-test-secret-2026");
  const result = await build({
    write: false, bundle: true, outfile: "course.js", format: "iife", jsx: "automatic",
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from "react-dom/client";
      import Course from "./client/src/pages/WastewaterCourse";
      createRoot(document.getElementById("root")).render(<Course/>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "course-test", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "review" }));
      builder.onLoad({ filter: /.*/, namespace: "review" }, args => ({
        resolveDir: process.cwd(), contents: args.path.endsWith("useAuth")
          ? "export const useAuth=()=>({user:location.pathname.startsWith('/admin/') ? {role:'admin',id:17} : null,loading:false})"
          : `import {TRPCClientError} from '@trpc/client';
             const names=['identity','open','practiceAnswer','start','resume','finish','review','tutor'];
             const wastewaterCourse=Object.fromEntries(names.map(method=>[method,{mutate:async input=>{
               const value=await window.reviewRpc(method,input);
               if (value?.failure) throw Object.assign(new TRPCClientError('Unavailable'), {data:{code:value.failure}});
               return value;
             }}]));
             const client={wastewaterCourse};
             const stripe={getCommercialAvailability:{useQuery:()=>({data:{products:window.paused ? [] :
               [{ key:"us-ww-collection",questionCount:354 }, { key:"us-ww-treatment",questionCount:370 }]}})}};
             export const trpc={nyGrade:{status:{useQuery:()=>({data:{enabled:false}})}},useUtils:()=>({client}),stripe};`,
      }));
    }}],
  });
  script = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => { await browser?.close(); vi.unstubAllEnvs(); });

for (const [code, stream, width] of [["md", "treatment", 1280], ["ma", "collection", 390]] as const) {
  it(`studies, resumes and grades the ${code} course at ${width}px`, async () => {
    const key = `us-ww-${code}-${stream}`;
    expect(script).not.toContain(banks[key]!.mock[0]!.stem);
    const rpc = wastewaterCourseRouter.createCaller({ user: { id: 17, role: "admin" }, res: { setHeader() {} } } as unknown as TrpcContext);
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.exposeFunction("reviewRpc", (method: string, input: unknown) => {
      if (!["open", "practiceAnswer", "start", "resume", "finish", "review"].includes(method)) throw new Error("Unexpected service");
      return (rpc[method as keyof typeof rpc] as (arg: unknown) => Promise<unknown>)(input);
    });
    const preview = "https://course.example.test" + wastewaterReviewRoot;
    await page.route("**/*", r => r.request().isNavigationRequest() && r.request().url().startsWith(preview)
      ? r.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>' })
      : r.abort());
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const load = async () => {
      await page.goto(preview + "/" + key + "?grade=III");
      await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + css });
      await page.addScriptTag({ content: script });
    };
    try {
      await load();
      await page.getByTestId("ww-course-notes").waitFor();
      expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href")).toBe(
        `/us/courses?state=${code.toUpperCase()}&stream=wastewater-${stream}${code === "ma" ? "&grade=III" : ""}`
      );
      expect(await page.locator(".section-notes-card").count()).toBe(11);
      await page.locator(".section-notes-card").nth(4).click();
      const detail = page.locator(".ww-lesson-detail");
      const first = await detail.innerText();
      await button("Next diagram label").click();
      expect(await detail.innerText()).not.toBe(first);
      await button("All sections").click();
      await page.locator(".section-notes-card").first().click();
      await page.getByRole("button", { name: /Practise Section 1 / }).click();
      // Regress the 390px tab/stats collision in the real course frame.
      const practice = page.locator(".focused-practice");
      const progress = practice.getByRole("progressbar");
      await practice.getByRole("heading", { name: "Question 1 of 6" }).waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("0");
      expect(await page.evaluate(() => {
        const tabs = document.querySelector(".suite-tools")!.getBoundingClientRect();
        const stats = document.querySelector(".practice-session-stats")!.getBoundingClientRect();
        const options = document.querySelector(".practice-options")!.getBoundingClientRect();
        return tabs.bottom <= stats.top && tabs.bottom <= options.top
          && (stats.right <= options.left || stats.bottom <= options.top)
          && document.documentElement.scrollWidth <= window.innerWidth;
      })).toBe(true);
      expect(await practice.locator(".practice-choices .qs-option").count()).toBe(4);
      const firstItem = banks[key]!.practice[0]!;
      await practice.getByRole("radio").nth(firstItem.key).check();
      expect(await practice.locator("[data-result], .practice-explanation").count()).toBe(0);
      await button("Confirm Answer").click();
      await button("AI Tutor").waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-score").last().innerText()).toContain("100%");
      await button("Next Question").click();
      await practice.getByRole("heading", { name: "Question 2 of 6" }).waitFor();
      expect(await button("AI Tutor").count()).toBe(0);
      await practice.locator(".practice-action-buttons button").first().click();
      await practice.getByRole("radio").nth((firstItem.key + 1) % 4).check();
      await button("Confirm Answer").click();
      await button("AI Tutor").waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-score").first().innerText()).toMatch(/^0\s+correct/);
      await load();
      await practice.getByRole("heading", { name: "Question 1 of 6" }).waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-explanation, [data-result]").count()).toBe(0);
      await button("Flashcards").click();
      await button("Reveal answer").click();
      await button("Games").click();
      await page.getByTestId("ww-course-match-game").waitFor();
      await button("Mock Exam").click();
      await button("Start three-hour mock now").click();
      await page.getByRole("radio").first().check();
      expect(await button("AI Tutor").count()).toBe(0);
      await load();
      await button("Resume existing attempt").click();
      expect(await page.getByRole("radio").first().isChecked()).toBe(true);
      await button("Finish mock…").click();
      await button("Submit final answers").click();
      await button("AI Tutor").waitFor();
      await button("Notes").click();
      await page.getByText("1 / 156 practice questions answered.", { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 35000);
}

async function learnerFixture(run: (p: Page, open: (url: string) => Promise<void>, state: {
  studentEmail: string | null; calls: string[]; offline: boolean;
}) => Promise<void>) {
  grants = [];
  const state = { studentEmail: null as string | null, calls: [] as string[], offline: false };
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.exposeFunction("reviewRpc", async (method: string, input: unknown) => {
    state.calls.push(method);
    if (state.offline) throw new Error("test offline");
    if (!["identity", "open", "practiceAnswer", "start", "resume", "finish", "review"].includes(method)) throw new Error("Unexpected service");
    const rpc = wastewaterCourseRouter.createCaller({ studentEmail: state.studentEmail, res: { setHeader() {} } } as unknown as TrpcContext);
    try { return await (rpc[method as keyof typeof rpc] as (arg: unknown) => Promise<unknown>)(input); }
    catch (error) { return { failure: (error as { code?: string }).code }; }
  });
  const origin = "https://course.example.test";
  await page.route("**/*", r => r.request().isNavigationRequest() && r.request().url().startsWith(origin + "/us/wastewater/")
    ? r.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>' })
    : r.abort());
  const open = async (url: string) => {
    await page.goto(origin + url);
    await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + css });
    await page.addScriptTag({ content: script });
  };
  try {
    await run(page, open, state);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

it("offers exactly the 35 supported editions without opening any paid packet on the picker", async () => {
  await learnerFixture(async (page, open, state) => {
    for (const stream of wastewaterStreams) {
      const root = wastewaterStudyHref(stream);
      const editions = wastewaterPaths.filter(p => p.stream === stream).map(p => wastewaterStudyHref(stream, p.code));
      await open(root);
      await page.getByRole("heading", { name: "Choose your state" }).waitFor();
      const links = page.locator(".ww-editions a");
      expect(await links.evaluateAll(all => all.map(a => a.getAttribute("href")))).toEqual(editions);
      await page.getByRole("searchbox").fill("NY");
      expect(await links.count()).toBe(1);
      expect(await links.first().getAttribute("href")).toBe(root + "?state=NY");
      for (const bad of ["?state=CA", "?state=NY&state=NY"]) {
        await open(root + bad);
        await page.getByRole("alert").waitFor();
        expect(await links.count()).toBe(editions.length);
      }
    }
    expect(state.calls).toEqual([]);
  });
}, 20000);

it("returns OTP learners to their selected NY tool, rejects a different pass and removes revoked access", async () => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("collection");
    const retry = page.getByRole("button", { name: "Try again" });
    await open(root + "?tab=mock");
    await page.getByRole("link", { name: /New York/ }).click();
    const signIn = page.getByRole("link", { name: "Sign in", exact: true });
    expect(await signIn.getAttribute("href")).toBe("/account?next=" + encodeURIComponent(root + "?state=NY&tab=mock"));
    expect(await page.getByRole("link", { name: "View pass options" }).getAttribute("href"))
      .toBe("/us/courses?state=NY&stream=wastewater-collection&usProduct=us-ww-collection#course-prices");
    expect(state.calls).toEqual(["identity"]);
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await retry.click();
    await page.getByRole("heading", { name: "Check your Study Pass" }).waitFor();
    expect(await page.locator(".suite-tools").count()).toBe(0);
    state.offline = true;
    await retry.click();
    await page.getByText(/Check your connection/).waitFor();
    expect(await signIn.count()).toBe(0);
    state.offline = false;
    grants = ["us-ww-collection"];
    await retry.click();
    const start = page.getByRole("button", { name: "Start three-hour mock now" });
    await start.waitFor();
    expect(state.calls).not.toContain("start");
    expect(await page.locator("body").innerText()).not.toMatch(/Private review|Administrator|exam pass/i);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    grants = [];
    await page.evaluate(() => { Object.assign(window, { paused: true }); });
    await start.click();
    await page.getByRole("heading", { name: "Check your Study Pass" }).waitFor();
    expect(await page.getByRole("link", { name: "View pass options" }).count()).toBe(0);
    expect(await page.locator(".suite-tools").count()).toBe(0);
  });
}, 20000);

it("retains only learner study progress across tabs, isolating owners, editions and signed mocks", async () => {
  await learnerFixture(async (page, open, state) => {
    const ny = wastewaterStudyHref("treatment", "NY");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const progress = (n: number) => page.getByText(n + " / 156 practice questions answered.", { exact: true });
    const hint = () => page.evaluate(() => window.dispatchEvent(new StorageEvent("storage", {
      key: "echelon.identity-change.event", newValue: crypto.randomUUID().replaceAll("-", ""),
    })));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(ny + "&grade=2a");
    await button("Explore New York study notes").click();
    await progress(0).waitFor();
    await page.locator(".section-notes-card").first().click();
    const local = page.getByRole("complementary", { name: "Local guidance" });
    expect(await local.innerText()).toContain("Independent exam guidance and field practice");
    expect(await local.innerText()).toContain("published requirements always take priority");
    await local.getByText("Check New York sources").click();
    expect(await local.getByRole("link").count()).toBeGreaterThan(0);
    await button("Practice Quiz").click();
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, nofollow");
    expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href"))
      .toBe("/us/courses?state=NY&stream=wastewater-treatment&grade=2A#free-study");
    await page.getByRole("radio").first().check();
    await button("Confirm Answer").click();
    await button("AI Tutor").waitFor();
    await button("Flashcards").click();
    await button("Reveal answer").click();
    await button("Review again").click();
    await button("Games").click();
    await page.getByTestId("ww-course-match-game").waitFor();
    await button("Notes").click();
    await progress(1).waitFor();
    await button("Mock Exam").click();
    await button("Start three-hour mock now").click();
    await page.getByRole("radio").first().check();
    const storage = await page.evaluate(() => JSON.stringify(localStorage));
    expect(storage).toContain("echelon.study:us-ww-ny-treatment:");
    expect(storage).not.toMatch(/email|@|explanation|ticket|answers|startOperation|tutorReceipt|mock/i);
    await page.evaluate(() => sessionStorage.clear());
    await open(ny + "&tab=notes");
    await progress(1).waitFor();
    await button("Mock Exam").click();
    await button("Start three-hour mock now").waitFor();
    expect(await button("Resume existing attempt").count()).toBe(0);
    await open(ny + "&tab=flashcards");
    await page.getByText(/Marked to review in this browser: 1 of/).waitFor();
    await open(ny + "&tab=games");
    await page.getByTestId("ww-course-match-game").waitFor();
    await button("Notes").click();
    await page.getByRole("link", { name: "Change state" }).click();
    await page.getByRole("link", { name: /Maryland/ }).click();
    await progress(0).waitFor();
    await open(ny + "&tab=notes");
    await progress(1).waitFor();
    state.studentEmail = "someone-else@example.test";
    await hint();
    await progress(0).waitFor();
    expect(await progress(1).count()).toBe(0);
    state.studentEmail = null;
    await hint();
    await page.getByRole("heading", { name: "Sign in to open your course" }).waitFor();
    expect(await page.locator(".suite-tools").count()).toBe(0);
  });
}, 30000);

it("opens the correct paid lesson book and state references on mobile for every edition", async () => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    await open(wastewaterStudyHref("treatment"));
    await page.getByRole("heading", { name: "Choose your state" }).waitFor();
    for (const edition of wastewaterPaths) {
      grants = ["us-ww-" + edition.stream];
      const url = wastewaterStudyHref(edition.stream, edition.code) + "&tab=notes";
      await page.evaluate(href => history.pushState(null, "", href), url);
      await page.locator(".workspace-eyebrow").filter({ hasText: edition.title }).waitFor();
      const lessons = page.getByTestId("ww-course-notes").locator(".section-notes-card");
      expect(await lessons.count(), url).toBe(11);
      await lessons.first().click();
      const sources = page.getByRole("complementary", { name: "Local guidance" });
      await sources.getByText("Check " + edition.state + " sources").click();
      expect(await sources.getByRole("link").count(), url).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url).toBe(true);
    }
    expect(state.calls.filter(method => method === "open")).toHaveLength(35);
    expect(state.calls).not.toContain("start");
  });
}, 45000);

it("keeps the exact New York grade through sign-in and isolates the timed forms and their results", async () => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("treatment", "NY") + "&tab=mock";
    const grade = page.getByRole("combobox", { name: "New York practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await open(root + "&grade=3a&token=private");
    expect(await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(root + "&grade=3A"));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(root + "&grade=3A");
    expect(await grade.inputValue()).toBe("3A");
    await page.getByText("Grade 3A · 14 calculations in 100 questions").waitFor();
    await button("Start three-hour mock now").click();
    await page.getByRole("radio").first().check();
    await grade.selectOption("3");
    await page.getByText("Grade 3 · 15 calculations in 100 questions").waitFor();
    expect(await page.getByRole("radio").count()).toBe(0);
    await button("Start three-hour mock now").click();
    await page.getByRole("radio").last().check();
    await grade.selectOption("3A");
    await button("Resume existing attempt").click();
    expect(await page.getByRole("radio").first().isChecked()).toBe(true);
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    const results = page.getByRole("list", { name: "Correct by section" });
    expect(await results.innerText()).toMatch(/Process control: [01]\/40/);
    expect(await results.innerText()).toMatch(/Lab analysis: [01]\/15/);
    await button("Practice Process control").click();
    const focus = page.getByRole("combobox", { name: "Practice focus" });
    expect(await focus.locator("option:checked").textContent()).toContain("Process control");
    await button("Mock Exam").click();
    await button("Open submitted review").click();
    expect(await results.innerText()).toMatch(/Process control: [01]\/40/);
    await grade.selectOption("3");
    await button("Resume existing attempt").click();
    expect(await page.getByRole("radio").last().isChecked()).toBe(true);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/answers|attempt|ticket|explanation/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}, 25000);

it("filters verified practice by grade, topic and calculations without mixing in reserved items", async () => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await open(wastewaterStudyHref("treatment", "NY") + "&tab=practice&grade=3A");
    const grade = page.getByRole("combobox", { name: "New York practice grade" });
    const focus = page.getByRole("combobox", { name: "Practice focus" });
    expect(await focus.locator("option").first().textContent()).toContain("(150)");
    await focus.selectOption("1");
    expect(await focus.locator("option:checked").textContent()).toContain("Process control");
    await focus.selectOption("math");
    const pool = banks["us-ww-ny-treatment"]!.practice;
    const calculation = pool.find(q => q.calculation && q.area !== "1")!;
    await page.getByText(calculation.stem, { exact: false }).first().waitFor();
    await page.getByRole("radio").nth(calculation.key).check();
    await page.getByRole("button", { name: "Confirm Answer" }).click();
    await page.getByRole("button", { name: "AI Tutor" }).waitFor();
    await grade.selectOption("3");
    expect(await focus.inputValue()).toBe("all");
    expect(await focus.locator("option").first().textContent()).toContain("(140)");
    expect(await focus.locator("option").allTextContents()).toContain("Calculations only (42)");
    await focus.selectOption("chapters");
    expect(await page.locator("select[aria-label=Module]").count()).toBe(1);
    await grade.selectOption("");
    expect(await focus.count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}, 20000);
