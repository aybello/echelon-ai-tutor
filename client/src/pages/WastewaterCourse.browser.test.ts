import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import type { TrpcContext } from "../../../server/_core/context";
import { wastewaterCourseRouter } from "../../../server/routers/wastewaterCourseRouter";
import { banks } from "../../../server/wastewaterCourses/banks";
import { billingStudyReturn, billingStudySuffix, editionStudyLinks, otpSuccessDestination } from "./accountAccess";
import { nyExamProfile, nyMockVersion } from "@shared/nyExamPrep";
import { sdMockProfile, sdMockVersion } from "@shared/sdWastewaterMock";
import { treatmentMockVersion } from "@shared/treatmentGradeMock";
import { outlineMockProfile } from "@shared/outlineGradeMock";
import { wastewaterPaths, wastewaterReviewRoot, wastewaterStudyHref, wastewaterStreams } from "@shared/wastewaterPaths";

let browser: Browser, script: string, css: string;
let grants: string[] = [];
const transfer = vi.hoisted(() => ({ enabled: false }));

vi.mock("../../../server/signedMockHandoff", async original => {
  const actual = await original<typeof import("../../../server/signedMockHandoff")>();
  const { memorySignedStore } = await import("../../../server/testHelpers/signedHandoffStore");
  const { store } = memorySignedStore();
  store.available = async () => transfer.enabled;
  return { ...actual, signedHandoff: (issuer: string, version: string) => actual.signedHandoff(issuer, version, store) };
});

vi.mock("../../../server/_core/accessService", async original => ({
  ...await original<typeof import("../../../server/_core/accessService")>(),
  getEntitlementsForIdentity: async () => ({ purchasedProductKeys: grants, unlockedExamTypes: grants }),
}));

async function openMoreOnPhone(page: Page) {
  if (page.viewportSize()!.width <= 720) {
    const more = page.getByRole("button", { name: "More study tools" });
    await more.click();
    expect(await more.getAttribute("aria-expanded")).toBe("true");
  }
}
async function openSecondaryTool(page: Page, name: "Games" | "Notes") {
  await openMoreOnPhone(page);
  await page.getByRole("button", { name, exact: true }).click();
}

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
             const names=['identity','open','practiceAnswer','start','saveTransfer','claimTransfer','resume','finish','review','tutor'];
             const wastewaterCourse=Object.fromEntries(names.map(method=>[method,{mutate:async input=>{
               const value=await window.reviewRpc(method,input);
               if (value?.failure) throw Object.assign(new TRPCClientError('Unavailable'), {data:{code:value.failure}});
               return value;
             }}]));
             const client={wastewaterCourse};
             const stripe={getCommercialAvailability:{useQuery:()=>({data:{products:window.paused ? [] :
               [{ key:"us-ww-collection",questionCount:617 }, { key:"us-ww-treatment",questionCount:572 }]}})}};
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
      await page.goto(preview + "/" + key + (stream === "collection" ? "?grade=III" : ""));
      await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + css });
      await page.addScriptTag({ content: script });
    };
    try {
      await load();
      await page.getByTestId("ww-course-notes").waitFor();
      await openMoreOnPhone(page);
      expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href")).toBe(
        `/us/courses?state=${code.toUpperCase()}&stream=wastewater-${stream}${code === "ma" ? "&grade=III" : ""}`
      );
      if (width <= 720) await page.keyboard.press("Escape");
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
      await openSecondaryTool(page, "Games");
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
      await openSecondaryTool(page, "Notes");
      await page.getByText("1 / 500 practice questions answered.", { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 35000);
}

type Caller = ReturnType<typeof wastewaterCourseRouter.createCaller>;
type Attempt = Awaited<ReturnType<Caller["start"]>>;
type Report = Awaited<ReturnType<Caller["review"]>>;
type LearnerState = {
  studentEmail: string | null; calls: string[]; offline: boolean;
  practiceReply?: Promise<void | "offline">;
  attempts: Attempt[]; reports: Report[]; answers?: (number | null)[];
  tutor?: Parameters<Caller["tutor"]>[0];
  oldRelease?: boolean; missingLessons?: boolean; startAt?: number; resumeAt?: number;
};

async function learnerFixture(run: (p: Page, open: (url: string) => Promise<void>, state: LearnerState) => Promise<void>) {
  grants = [];
  const state: LearnerState = { studentEmail: null, calls: [], offline: false, attempts: [], reports: [] };
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.exposeFunction("reviewRpc", async (method: string, input: unknown) => {
    state.calls.push(method);
    if (state.offline) throw new Error("test offline");
    // Verify which signed review is sent, without invoking a tutor provider.
    if (method === "tutor") {
      state.tutor = input as Parameters<Caller["tutor"]>[0];
      return { reply: "Practice review received." };
    }
    if (!["identity", "open", "practiceAnswer", "start", "saveTransfer", "claimTransfer", "resume", "finish", "review"].includes(method)) throw new Error("Unexpected service");
    const rpc = wastewaterCourseRouter.createCaller({ studentEmail: state.studentEmail, res: { setHeader() {} } } as unknown as TrpcContext);
    const rpcTime = method === "resume" ? state.resumeAt : method === "start" ? state.startAt : undefined;
    if (rpcTime !== undefined) vi.useFakeTimers({ toFake: ["Date"], now: rpcTime });
    try {
      // Keep a test-side record of the real packets crossing the RPC bridge.
      // The page receives only the reply authorized for the current operation.
      const reply = await (rpc[method as keyof typeof rpc] as (arg: unknown) => Promise<unknown>)(input);
      if (method === "practiceAnswer" && await state.practiceReply === "offline") return { failure: "INTERNAL_SERVER_ERROR" };
      if (method === "open" && state.missingLessons) return { ...(reply as object), lessons: [] };
      if (method === "open" && state.oldRelease) return { ...(reply as object), treatmentMockVersion: undefined, sdMockVersion: undefined, outlineMockVersion: undefined, nyMockVersion: undefined };
      if (method === "start" || method === "resume") state.attempts.push(reply as Attempt);
      if (method === "claimTransfer") state.attempts.push((reply as { active: Attempt }).active);
      if (method === "finish") state.answers = (input as Parameters<Caller["finish"]>[0]).answers;
      if (method === "finish" || method === "review") state.reports.push(reply as Report);
      return reply;
    } catch (error) { return { failure: (error as { code?: string }).code }; }
    finally { if (rpcTime !== undefined) vi.useRealTimers(); }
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
    expect(await page.getByRole("main").count()).toBe(1);
    expect(await page.locator("main").getByRole("link", { name: "Sign in", exact: true }).count()).toBe(1);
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
    const progress = (n: number) => page.getByText(n + " / 500 practice questions answered.", { exact: true });
    const hint = () => page.evaluate(() => window.dispatchEvent(new StorageEvent("storage", {
      key: "echelon.identity-change.event", newValue: crypto.randomUUID().replaceAll("-", ""),
    })));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(ny + "&grade=2a");
    const bar = page.locator(".suite-tools");
    expect(await bar.locator(".echelon-course-copy small").innerText()).toMatch(/New York · Grade 2A/i);
    expect(await bar.locator(".echelon-course-copy span").innerText()).toBe("Wastewater Treatment");
    expect(await bar.locator('[aria-current="page"]:visible').getAttribute("value")).toBe("practice");
    expect(await page.locator(".practice-exam-context").textContent()).toBe("500 questions · New York Wastewater Treatment");
    expect(await page.locator(".practice-level").getAttribute("data-level")).toMatch(/^(easy|medium|hard)$/);
    expect(await page.locator("body").innerText()).not.toContain("Independent study");
    await button("Explore New York study notes").click();
    await progress(0).waitFor();
    await page.locator(".section-notes-card").first().click();
    const local = page.getByRole("complementary", { name: "Local guidance" });
    expect(await local.innerText()).toContain("New York exam requirements");
    expect(await local.innerText()).toContain("published requirements always take priority");
    await local.getByText("Check New York sources").click();
    expect(await local.getByRole("link").count()).toBeGreaterThan(0);
    await button("Practice Quiz").click();
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, nofollow");
    expect(await page.getByRole("link", { name: "Free guide" }).count()).toBe(0);
    await openMoreOnPhone(page);
    expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href"))
      .toBe("/us/courses?state=NY&stream=wastewater-treatment&grade=2A#free-study");
    await page.keyboard.press("Escape");
    expect(await page.getByRole("button", { name: "More study tools" }).getAttribute("aria-expanded")).toBe("false");
    await page.getByRole("radio").first().check();
    await button("Confirm Answer").click();
    await button("AI Tutor").waitFor();
    await button("Flashcards").click();
    await button("Reveal answer").click();
    await button("Review again").click();
    await openSecondaryTool(page, "Games");
    await page.getByTestId("ww-course-match-game").waitFor();
    await openSecondaryTool(page, "Notes");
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
    await openSecondaryTool(page, "Notes");
    await openMoreOnPhone(page);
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
      const identity = page.locator(`.suite-tools .echelon-course-identity[title="${edition.title}"]`);
      await identity.waitFor();
      expect(await identity.locator("small").textContent()).toBe(edition.state);
      expect(await identity.locator(".echelon-course-copy span").textContent()).toBe(edition.title.split(" · ")[1]);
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

it("links Indiana and Michigan collection field cases to their own practice chapters on mobile", async () => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-collection"];
    const cases = [
      ["IN", "Indiana", "inspection", "605 unique feet", "rehabilitation", "eighth by location", "indianawea.org"],
      ["MI", "Michigan", "wetweather", "28,000 extra gallons", "local", "C2 planning band", "www.michigan.gov"],
    ] as const;
    for (const [code, name, first, firstAnswer, second, secondAnswer, authority] of cases) {
      const key = `us-ww-${code.toLowerCase()}-collection`;
      for (const [index, chapter, answer] of [[0, first, firstAnswer], [1, second, secondAnswer]] as const) {
        await open(wastewaterStudyHref("collection", code) + "&tab=notes");
        await page.locator(".section-notes-card").first().click();
        const panel = page.getByRole("region", { name: name + " collection field cases" });
        await panel.waitFor();
        expect(await panel.getByRole("article").count()).toBe(2);
        const card = panel.getByRole("article").nth(index);
        expect(await card.getByRole("button").count()).toBe(0);
        await card.locator("summary").press("Enter");
        expect(await card.innerText()).toContain(answer);
        if (index === 1) expect(new URL((await card.getByRole("link").getAttribute("href"))!).hostname).toBe(authority);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await card.getByRole("button", { name: /^Practise / }).click();
        const question = banks[key]!.practice.find(q => q.id === `${key}.${chapter}.practice.1`)!;
        await page.getByText(question.stem, { exact: false }).first().waitFor();
        expect(await page.locator("select[aria-label=Module]").inputValue()).toBe(question.area);
        expect(new URL(page.url()).searchParams.get("state")).toBe(code);
        expect(new URL(page.url()).searchParams.get("tab")).toBe("practice");
      }
    }
    await open(wastewaterStudyHref("collection", "MA") + "&tab=notes");
    await page.locator(".section-notes-card").first().click();
    await page.getByRole("complementary", { name: "Local guidance" }).waitFor();
    expect(await page.locator(".ww-field-cases").count()).toBe(0);
    expect(state.calls).not.toContain("start");
    expect(state.calls).not.toContain("practiceAnswer");
  });
}, 30000);

const jumpTo = (page: Page) => page.getByRole("navigation", { name: "Question navigation" })
  .getByRole("combobox", { name: "Jump to item" });

async function checkActive(page: Page, state: LearnerState, profile: { questions: number }, answered = 0) {
  const jump = jumpTo(page);
  await jump.waitFor();
  expect(await page.locator(".mes-intro-card, .practice-level").count()).toBe(0);
  expect(await page.locator(".mes-question-card").count()).toBe(1);
  expect(await page.locator(".mes-question-card .mes-option-btn").count()).toBe(4);
  expect(await page.evaluate(() => {
    const question = document.querySelector(".mes-question-card")!;
    const settings = document.querySelector(".ww-mock-settings");
    const answers = question.querySelector(".machinist-options")!;
    return (!settings || question.getBoundingClientRect().bottom <= settings.getBoundingClientRect().top)
      && answers.getBoundingClientRect().bottom <= question.querySelector(".signed-mock-navigation")!.getBoundingClientRect().top;
  })).toBe(true);
  const active = state.attempts.at(-1)!;
  expect(active.status).toBe("active");
  expect(active.deadline - active.issuedAt).toBe(3 * 60 * 60 * 1000);
  expect(active.items).toHaveLength(profile.questions);
  expect(new Set(active.items.map(q => q.id)).size).toBe(profile.questions);
  expect(active.items.every(q => !("unscored" in q || "key" in q || "explanation" in q))).toBe(true);
  const labels = await jump.locator("option").allTextContents();
  expect(labels).toHaveLength(profile.questions);
  expect(labels.join(" ")).not.toMatch(/unscored|correct/i);
  expect(await page.getByText("Unscored question", { exact: true }).count()).toBe(0);
  expect(await page.getByText(/^Time remaining:/).innerText()).toContain(answered + " / " + profile.questions + " answered");
  return active;
}

async function checkReview(page: Page, state: LearnerState, profile: {
  questions: number; unscored: number; topics: readonly { area: string; count: number }[];
}, started: Attempt) {
  const results = page.getByRole("list", { name: "Correct by section" });
  await results.waitFor();
  const report = state.reports.at(-1)!;
  expect(report.status).toBe("submitted");
  expect(report.items.map(q => q.id)).toEqual(started.items.map(q => q.id));
  expect(report.items.map(q => q.selected)).toEqual(state.answers);
  const scored = report.items.filter(q => !("unscored" in q));
  const total = profile.questions - profile.unscored;
  expect(scored).toHaveLength(total);
  expect(report.total).toBe(total);
  expect(report.correct).toBe(scored.filter(q => q.selected === q.key).length);
  expect(report.unanswered).toBe(scored.filter(q => q.selected === null).length);
  expect(await results.getByRole("listitem").allTextContents()).toEqual(profile.topics.map(({ area, count }) => {
    const correct = scored.filter(q => q.area === area && q.selected === q.key).length;
    return area + ": " + correct + "/" + count;
  }));
  await page.getByText(report.correct + " / " + total + " · Below pass threshold", { exact: true }).waitFor();

  const jump = jumpTo(page);
  const labels = await jump.locator("option").allTextContents();
  expect(labels).toHaveLength(profile.questions);
  const marked = labels.flatMap((label, index) => label.includes(". Unscored · ") ? [index] : []);
  expect(marked).toHaveLength(profile.unscored);
  expect(marked).toEqual(report.items.flatMap((q, i) => "unscored" in q && q.unscored === true ? [i] : []));
  const badge = page.getByText("Unscored question", { exact: true });
  if (profile.unscored) {
    await page.getByText(report.unanswered + " unanswered among the 100 scored questions.", { exact: true }).waitFor();
    await page.getByText("10 unscored questions are marked in the review.", { exact: true }).waitFor();
    await jump.selectOption(String(marked[0]));
    await badge.waitFor();
    await page.getByText(/This question did not affect your score/).waitFor();
    await jump.selectOption(String(report.items.indexOf(scored[0])));
  }
  expect(await badge.count()).toBe(0);
  expect(await page.getByRole("radio").first().isDisabled()).toBe(true);
  expect(await page.getByText(/^Time remaining:/).count()).toBe(0);
  return report;
}

it.each(["treatment", "collection"] as const)("runs the South Dakota %s full exam and keeps its prior general draft", async stream => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref(stream, "SD") + "&tab=mock";
    const key = "us-ww-sd-" + stream;
    const choose = page.getByRole("combobox", { name: "South Dakota practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const route = root + "&grade=IV";
    await open(route + "&token=private");
    expect(await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(route));
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-" + stream];
    await open(root);
    expect(await choose.inputValue()).toBe("all");
    await page.getByText("110 questions · 100 scored · 10 unscored", { exact: true }).waitFor();
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, { questions: 110 });
    await page.getByRole("radio").first().check();
    await choose.selectOption("general");
    await button("Start three-hour mock now").click();
    const previous = await checkActive(page, state, { questions: 100 });
    await page.getByRole("radio").nth(2).check();
    await open(root);
    expect(await choose.inputValue()).toBe("general");
    await button("Resume existing attempt").click();
    expect((await checkActive(page, state, { questions: 100 }, 1)).ticket).toBe(previous.ticket);
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
    for (const grade of ["I", "II", "III", "IV"]) {
      await choose.selectOption(grade);
      await page.getByText("Pass with 70 correct out of 100").waitFor();
      if (stream === "treatment" && grade === "I") await page.getByText(/DANR lists two lengths/).waitFor();
      await button("Start three-hour mock now").waitFor();
      expect(new URL(page.url()).searchParams.get("grade")).toBe(grade);
    }
    await button("Start three-hour mock now").click();
    const gradeStart = await checkActive(page, state, { questions: 110 });
    expect(gradeStart.ticket).not.toBe(started.ticket);
    await choose.selectOption("all");
    await button("Resume existing attempt").click();
    const resumed = await checkActive(page, state, { questions: 110 }, 1);
    expect(resumed.ticket).toBe(started.ticket);
    expect(resumed.deadline).toBe(started.deadline);
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    const report = await checkReview(page, state, sdMockProfile(key, "all")!, started);
    await open(root + "&grade=all");
    await button("Open submitted review").click();
    expect(await checkReview(page, state, sdMockProfile(key, "all")!, started)).toEqual(report);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.getByRole("button", { name: /^Practice (?!Quiz$)/ }).first().click();
    const module = await page.locator('select[aria-label="Module"]').inputValue();
    const chapter = banks[key]!.practice.filter(q => q.area === module);
    expect([49, 50]).toContain(chapter.length);
    await page.getByRole("heading", { name: "Question 1 of " + chapter.length, exact: true }).waitFor();
    await button("Mock Exam").click();
    await button("Open submitted review").waitFor();
  });
}, 35000);

it("offers a separate pond-only South Dakota treatment mock with a 35/50 cutoff", async () => {
  await learnerFixture(async (page, open, state) => {
    const route = "/us/wastewater/treatment?state=SD&tab=mock&grade=SP";
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await open(route);
    expect(await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(route));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await page.setViewportSize({ width: 320, height: 800 });
    await button("Try again").click();
    const picker = page.getByRole("combobox", { name: "South Dakota practice exam" });
    expect(await picker.inputValue()).toBe("SP");
    await page.getByText("Pass with 35 correct out of 50").waitFor();
    await page.getByText(/Ponds only/).waitFor();
    await page.getByText("Timing and scored topics").click();
    expect(await page.locator(".ww-mock-settings li").count()).toBe(5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, { questions: 50 });
    expect(started.items.every(q => q.id.startsWith("sd.pond."))).toBe(true);
    await jumpTo(page).selectOption("49");
    await page.getByRole("radio").last().check();
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    const report = await checkReview(page, state, sdMockProfile("us-ww-sd-treatment", "SP")!, started);
    expect(report.unanswered).toBe(49);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await button("AI Tutor").click();
    const message = page.locator(".ai-tutor-composer input");
    await message.fill("How does this work in a pond?");
    await message.press("Enter");
    await page.getByText("Practice review received.").waitFor();
    expect(state.tutor).toMatchObject({ sdMock: { version: sdMockVersion, grade: "SP" },
      reference: { kind: "review", receipt: report.ticket } });
  });
}, 25000);

it("requires a fresh choice for a pond link in collection, duplicate grades or unavailable SD versions", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-collection"];
    state.studentEmail = "operator@example.test";
    for (const grade of ["SP", "I&grade=II", "II"]) {
      state.oldRelease = grade === "II";
      await open("/us/wastewater/collection?state=SD&tab=mock&grade=" + grade);
      await page.getByRole("alert").waitFor();
      expect(await page.getByRole("button", { name: /Start .*mock/ }).count()).toBe(0);
      expect(await page.getByRole("option", { name: /Stabilization Pond/ }).count()).toBe(0);
    }
    expect(state.calls).not.toContain("start");
  });
}, 25000);

it("keeps an incomplete South Dakota edition out of tab storage", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    state.missingLessons = true;
    await open("/us/wastewater/treatment?state=SD&tab=mock");
    await page.getByText(/Check your connection and try again/).waitFor();
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    expect(state.calls).toEqual(["identity", "open"]);
  });
}, 15000);

it("keeps the four Tennessee treatment grades separate from general practice", async () => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("treatment", "TN") + "&tab=mock";
    const picker = page.getByRole("combobox", { name: "Tennessee practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await open(root);
    expect(await picker.inputValue()).toBe("");
    await page.getByText(/Biological\/Natural System has a separate outline/).waitFor();
    await button("Start three-hour mock now").click();
    const original = await checkActive(page, state, { questions: 100 });
    for (const grade of ["I", "II", "III", "IV"]) {
      await picker.selectOption(grade);
      await page.getByText("Practice target 70 correct out of 100").waitFor();
      await page.getByText("110 questions · 100 scored · 10 unscored").waitFor();
      expect(new URL(page.url()).searchParams.get("grade")).toBe(grade);
    }
    const profile = outlineMockProfile("us-ww-tn-treatment", "IV")!;
    await page.getByText("See practice topic counts").click();
    expect(await page.getByRole("link", { name: /Grade IV outline/ }).getAttribute("href")).toBe(profile.outlineUrl);
    expect(await page.locator(".ww-mock-settings li").allInnerTexts()).toEqual(
      profile.topics.map(t => `${t.area} · ${t.count} (${t.math} calculations)`));
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, profile);
    await page.getByRole("radio").first().check();
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    await checkReview(page, state, profile, started);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await picker.selectOption("");
    await button("Resume existing attempt").click();
    expect((await checkActive(page, state, { questions: 100 })).ticket).toBe(original.ticket);
  });
}, 30000);

it.each(["treatment", "collection"] as const)("checks Wyoming %s grade choices and review", async stream => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref(stream, "WY") + "&tab=mock";
    const picker = page.getByRole("combobox", { name: "Wyoming practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-" + stream];
    const grade = stream === "treatment" ? "4" : "2";
    const profile = outlineMockProfile("us-ww-wy-" + stream, grade)!;
    await open(root + "&grade=" + grade);
    expect(await picker.inputValue()).toBe(grade);
    expect(await picker.locator("option").count()).toBe(Number(grade) + 1);
    await page.getByText("See practice topic counts").click();
    await page.getByText(`Includes ${profile.math} calculations in the 100 scored questions.`).waitFor();
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, profile);
    await page.getByRole("radio").first().check();
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    await checkReview(page, state, profile, started);
    state.oldRelease = true;
    await open(root + "&grade=1");
    await page.getByText(/Grade exams are unavailable/).waitFor();
    expect(await button("Start three-hour mock now").count()).toBe(0);
  });
}, 30000);

it.each([390, 1280])("links Massachusetts collection lessons to the selected regional grade at %ipx", async width => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-collection"];
    state.studentEmail = "operator@example.test";
    await page.setViewportSize({ width, height: 840 });
    await open("/us/wastewater/collection?state=MA&tab=mock&grade=III&token=discard");
    const picker = page.getByRole("combobox", { name: "Massachusetts practice exam" });
    expect(await picker.inputValue()).toBe("III");
    const guidance = page.locator("#ww-treatment-guidance");
    expect(await guidance.innerText()).toContain("voluntary regional collection");
    expect(await guidance.innerText()).not.toContain("municipal treatment");
    await openSecondaryTool(page, "Notes");
    await page.locator(".section-notes-card").nth(4).click();
    const lab = await page.getByRole("link", { name: /Explore the 3D process lab/ }).getAttribute("href");
    expect(Object.fromEntries(new URL(lab!, page.url()).searchParams)).toEqual({
      country: "US", state: "MA", stream: "wastewater-collection", course: "us-ww-collection",
      editionGrade: "III", unit: "lift", plant: "sewer",
    });
    expect(state.attempts).toHaveLength(0);
  });
}, 30000);

it("explains the unallocated NEWEA Grade III percentage in collection", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-collection"];
    state.studentEmail = "operator@example.test";
    await open("/us/wastewater/collection?state=CT&tab=mock&grade=III");
    const picker = page.getByRole("combobox", { name: "Connecticut practice exam" });
    expect(await picker.inputValue()).toBe("III");
    await page.getByText(/NEWEA’s Grade III weights total 99%/).waitFor();
    await picker.selectOption("IV");
    await page.getByText(/NEWEA’s Grade III weights total 99%/).waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "Start three-hour mock now" }).click();
    await checkActive(page, state, { questions: 100 });
  });
}, 30000);

const treatmentCases = [
  ["MA", "1", "Municipal Grade 1", 50, 66, 33],
  ["MA", "2", "Municipal Grade 2", 50, 66, 33],
  ["MA", "3", "Municipal Grade 3", 100, 65, 65],
  ["MA", "4", "Municipal Grade 4", 100, 65, 65],
  ["MA", "5C", "Combined Grade 5C", 100, 65, 65],
  ["MA", "6C", "Combined Grade 6C", 100, 70, 70],
  ["MD", "5A", "Class 5A", 125, 69.5, 87],
] as const;

it.each(treatmentCases)("opens %s treatment grade %s with the correct scored form", async (code, grade, label, questions, percent, target) => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("treatment", code) + "&tab=mock";
    const route = root + "&grade=" + grade;
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const picker = page.getByRole("combobox", { name: /practice exam/ });
    await open(route + "&token=private");
    expect(await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(route));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await button("Try again").click();
    expect(await picker.inputValue()).toBe(grade);
    await openMoreOnPhone(page);
    expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href"))
      .toBe(`/us/courses?state=${code}&stream=wastewater-treatment&editionGrade=${grade}#free-study`);
    await page.keyboard.press("Escape");
    expect(await picker.locator("option:checked").innerText()).toContain(label);
    expect(await page.locator(".mes-intro-card .mes-stats-grid > div > div:last-child").allInnerTexts())
      .toEqual([String(questions), "3 hr", percent + "%", String(questions)]);
    await page.getByText("Pass mark " + percent + "% · At least " + target + " correct out of " + questions).waitFor();
    const start = (await button("Start three-hour mock now").boundingBox())!;
    const exit = (await button("Exit to overview").boundingBox())!;
    expect(exit.y - start.y - start.height).toBeGreaterThanOrEqual(10);
    await page.getByText("See practice topic counts").click();
    const topics = await page.locator(".ww-mock-settings li").allInnerTexts();
    if (code === "MD") expect(topics).toHaveLength(24);
    expect(topics.reduce((n, text) => n + Number(text.split(" · ").pop()), 0)).toBe(questions);
    expect(await picker.evaluate(select => {
      const label = select.closest("label")!;
      const range = document.createRange();
      range.selectNode(label.firstChild!);
      return select.getBoundingClientRect().top - range.getBoundingClientRect().bottom >= 5
        && document.documentElement.scrollWidth <= innerWidth + 1;
    })).toBe(true);
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, { questions });
    expect(await button("AI Tutor").count()).toBe(0);
    await jumpTo(page).selectOption(String(questions - 1));
    await page.getByRole("radio").nth(2).check();
    await button("Finish mock…").click();
    await button("Submit final answers").click();
    await button("AI Tutor").waitFor();
    const report = state.reports.at(-1)!;
    expect(report).toMatchObject({ total: questions, unanswered: questions - 1, passed: false });
    expect(report.items.map(q => q.id)).toEqual(started.items.map(q => q.id));
    expect(report.items.at(-1)?.selected).toBe(2);
    expect(report.breakdown.map(part => part.area + " · " + part.total)).toEqual(topics);
    await page.getByText(report.correct + " / " + questions + " · Below pass threshold", { exact: true }).waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (code === "MD") {
      await open(route);
      await button("Open submitted review").click();
      await button("AI Tutor").click();
      const message = page.locator(".ai-tutor-composer input");
      await message.fill("How should I approach this calculation?");
      await message.press("Enter");
      await page.getByText("Practice review received.").waitFor();
      expect(state.tutor).toMatchObject({
        treatmentMock: { version: treatmentMockVersion, grade },
        reference: { kind: "review", receipt: report.ticket, id: report.items[0].id },
      });
    }
  });
}, 25000);

it("keeps Massachusetts treatment drafts, deadlines and the original general mock separate", async () => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("treatment", "MA") + "&tab=mock";
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(root);
    const picker = page.getByRole("combobox", { name: "Massachusetts practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const forms = [["", 100], ["1", 50], ["2", 50], ["6C", 100]] as const;
    for (const [i, [grade, questions]] of forms.entries()) {
      if (grade) await picker.selectOption(grade);
      await button("Start three-hour mock now").click();
      await checkActive(page, state, { questions });
      expect(page.url()).toBe("https://course.example.test" + root + (grade ? "&grade=" + grade : ""));
      await page.getByRole("radio").nth(i).check();
    }
    await button("Exit to overview").click();
    await page.getByTestId("ww-course-notes").waitFor();
    await button("Mock Exam").click();
    expect(await picker.inputValue()).toBe("6C");
    for (const [i, [grade, questions]] of forms.entries()) {
      await picker.selectOption(grade);
      await button("Resume existing attempt").click();
      const resumed = await checkActive(page, state, { questions }, 1);
      expect(resumed.ticket).toBe(state.attempts[i].ticket);
      expect(resumed.deadline).toBe(state.attempts[i].deadline);
      expect(await page.getByRole("radio").nth(i).isChecked()).toBe(true);
    }
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/answers|attempt|ticket|explanation/);
  });
}, 35000);

it("requires an explicit choice for unsupported, ambiguous or stale treatment grade links", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    const root = wastewaterStudyHref("treatment", "MD");
    for (const grade of ["1", "5A&grade=5A", "", "5A"]) {
      state.oldRelease = grade === "5A";
      await open(root + "&grade=" + grade);
      await page.getByRole("alert").waitFor();
      expect(await page.getByRole("button", { name: /Start .*mock/ }).count()).toBe(0);
      expect(await page.locator(".practice-session-stats, .mes-stats-grid, .mes-start-button").count()).toBe(0);
    }
    await page.getByRole("combobox", { name: "Maryland practice exam" }).selectOption("");
    await page.getByRole("button", { name: "Start three-hour mock now" }).waitFor();
    expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
    expect(state.calls).not.toContain("start");
  });
}, 25000);

it("restores a receipt-linked mock only for its learner, pass and state until the original deadline", async () => {
  await learnerFixture(async (page, open, state) => {
    const host = "echelonpass.com";
    const key = "us-ww-treatment";
    const owner = "operator@example.test";
    const receipt = "billing=personal" + billingStudySuffix(key, "NY", host) + "&session_id=private";
    const account = "billing=personal" + billingStudyReturn(receipt, host);
    const path = editionStudyLinks(key, host, account)!.mockPath;
    expect(path).toBe(wastewaterStudyHref("treatment", "NY") + "&tab=mock");
    expect(editionStudyLinks("us-ww-collection", host, account)).toBeUndefined();

    const start = page.getByRole("button", { name: "Start three-hour mock now" });
    const resume = page.getByRole("button", { name: "Resume existing attempt" });
    const choices = page.getByRole("radio");
    state.studentEmail = owner;
    grants = [key];
    await open(path);
    await start.click();
    const started = await checkActive(page, state, { questions: 100 });
    await choices.nth(2).check();

    // The pass lapses after the saved draft is displayed but before resume.
    await open(path);
    await resume.waitFor();
    grants = ["us-ww-collection"];
    await resume.click();
    await page.getByRole("heading", { name: "Check your Study Pass" }).waitFor();
    expect(await page.locator(".suite-tools").count()).toBe(0);
    expect(state.attempts.length).toBe(1);

    async function expectFreshMock(href: string, title: string) {
      await page.evaluate(url => history.pushState(null, "", url), href);
      const identity = page.locator(`.suite-tools .echelon-course-identity[title="${title}"]`);
      await identity.waitFor();
      const [region, course] = title.split(" · ");
      expect(await identity.locator("small").textContent()).toBe(region);
      expect(await identity.locator(".echelon-course-copy span").textContent()).toBe(course);
      await start.waitFor();
      expect(await resume.count()).toBe(0);
      expect(await choices.count()).toBe(0);
    }
    await expectFreshMock(wastewaterStudyHref("collection", "NY") + "&tab=mock", "New York · Wastewater Collection");
    grants = [key];
    await expectFreshMock(wastewaterStudyHref("treatment", "MD") + "&tab=mock", "Maryland · Wastewater Treatment");
    state.studentEmail = "other@example.test";
    await expectFreshMock(path, "New York · Wastewater Treatment");

    state.studentEmail = null;
    await open(path);
    const signIn = await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href");
    expect(signIn).toBe("/account?next=" + encodeURIComponent(path));
    const next = new URL(signIn!, page.url()).searchParams.get("next")!;
    state.studentEmail = owner;
    await open(otpSuccessDestination(next, false));
    await resume.click();
    const restored = await checkActive(page, state, { questions: 100 }, 1);
    expect(restored.ticket === started.ticket).toBe(true);
    expect(restored.deadline).toBe(started.deadline);
    expect(await choices.nth(2).isChecked()).toBe(true);

    // Advance the RPC clock only. Reopening the receipt never extends the timer.
    await open(path);
    await resume.waitFor();
    state.resumeAt = started.deadline;
    await resume.click();
    await page.getByText(/This attempt has no score or review/).waitFor();
    expect(await choices.count()).toBe(0);
    expect(await resume.count()).toBe(0);
    expect(state.calls.filter(method => method === "start" || method === "resume" || method === "finish"))
      .toEqual(["start", "resume", "resume", "resume"]);
  });
}, 30000);

it("keeps the exact New York grade through sign-in and isolates the timed forms and their results", async () => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref("treatment", "NY") + "&tab=mock";
    const grade = page.getByRole("combobox", { name: "New York practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const profile = nyExamProfile("wastewater-treatment", "3A")!;
    const other = nyExamProfile("wastewater-treatment", "3")!;
    expect(profile).toMatchObject({ questions: 110, unscored: 10, math: 14 });
    expect(profile.topics).toEqual(expect.arrayContaining([
      expect.objectContaining({ area: "Process control", count: 40 }),
      expect.objectContaining({ area: "Lab analysis", count: 15 }),
    ]));
    await open(root + "&grade=3a&token=private");
    expect(await page.getByRole("link", { name: "Sign in", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(root + "&grade=3A"));
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(root + "&grade=3A");
    expect(await grade.inputValue()).toBe("3A");
    await page.getByText("Grade 3A · 14 calculations in 100 scored questions").waitFor();
    expect(await page.locator(".mes-stats-grid > div > div:last-child").allInnerTexts()).toEqual(["110", "3 hr", "70%", "100"]);
    expect(await page.locator(".mes-start-button").count()).toBe(1);
    await page.getByText("110 questions · 100 scored · 10 unscored", { exact: true }).waitFor();
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, profile);
    await page.getByRole("radio").first().check();
    const jump = jumpTo(page);
    await jump.selectOption("109");
    await page.getByText("Item 110 of 110", { exact: true }).waitFor();
    await page.getByRole("radio").nth(2).check();
    expect(await page.getByRole("navigation", { name: "Question navigation" }).getByRole("button", { name: "Next" }).isDisabled()).toBe(true);
    await grade.selectOption("3");
    await page.getByText("Grade 3 · 15 calculations in 100 questions").waitFor();
    expect(await page.getByRole("radio").count()).toBe(0);
    await button("Start three-hour mock now").click();
    const otherStart = await checkActive(page, state, other);
    expect(otherStart.ticket).not.toBe(started.ticket);
    await page.getByRole("radio").last().check();
    await grade.selectOption("3A");
    await button("Resume existing attempt").click();
    const resumed = await checkActive(page, state, profile, 2);
    expect(resumed.ticket).toBe(started.ticket);
    expect(resumed.deadline).toBe(started.deadline);
    expect(resumed.items).toEqual(started.items);
    expect(await jump.inputValue()).toBe("109");
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
    await jump.selectOption("0");
    expect(await page.getByRole("radio").first().isChecked()).toBe(true);
    await button("Finish mock…").click();
    await page.getByText(/108 of 110 unanswered/).waitFor();
    await button("Submit final answers").click();
    const report = await checkReview(page, state, profile, started);
    expect(state.answers).toEqual([0, ...Array(108).fill(null), 2]);
    expect(report.ticket).not.toBe(started.ticket);
    const receipt = await page.evaluate(suffix => {
      const slot = Object.keys(sessionStorage).find(key => key.endsWith(suffix));
      return slot && JSON.parse(sessionStorage.getItem(slot)!).mock;
    }, ":" + nyMockVersion + ":3A");
    expect(receipt).toMatchObject({ kind: "submitted", attempt: started.ticket, ticket: report.ticket });
    expect(receipt).not.toHaveProperty("answers");
    expect(receipt).not.toHaveProperty("items");
    await button("Practice Process control").click();
    await page.locator(".practice-options summary").click();
    const focus = page.getByRole("combobox", { name: "Practice focus" });
    expect(await focus.locator("option:checked").textContent()).toContain("Process control");
    await button("Mock Exam").click();
    await button("Open submitted review").waitFor();
    // Reload the whole page so the review must come from the tab's receipt.
    await open(root + "&grade=3A");
    await button("Open submitted review").click();
    const reopened = await checkReview(page, state, profile, started);
    expect(reopened).toEqual(report);
    expect(state.calls.filter(method => method === "finish")).toHaveLength(1);
    expect(state.calls.filter(method => method === "review")).toHaveLength(1);
    await grade.selectOption("3");
    await button("Resume existing attempt").click();
    const otherResume = await checkActive(page, state, other, 1);
    expect(otherResume.deadline).toBe(otherStart.deadline);
    expect(otherResume.ticket).toBe(otherStart.ticket);
    expect(await page.getByRole("radio").last().isChecked()).toBe(true);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/answers|attempt|ticket|explanation/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}, 35000);

for (const [stream, grade, count] of [["collection", "4", 110], ["treatment", "4A", 100]] as const) {
  it(`uses ${count} items and exactly 100 scored results for NY ${stream} grade ${grade}`, async () => {
    await learnerFixture(async (page, open, state) => {
      state.studentEmail = "operator@example.test";
      grants = ["us-ww-" + stream];
      const profile = nyExamProfile("wastewater-" + stream, grade)!;
      expect(profile).toMatchObject({ questions: count, unscored: count - 100 });
      await open(wastewaterStudyHref(stream, "NY") + "&tab=mock&grade=" + grade);
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      await button("Start three-hour mock now").click();
      const started = await checkActive(page, state, profile);
      await jumpTo(page).selectOption(String(count - 1));
      await page.getByText("Item " + count + " of " + count, { exact: true }).waitFor();
      await page.getByRole("radio").last().check();
      await button("Finish mock…").click();
      await button("Submit final answers").click();
      await checkReview(page, state, profile, started);
      expect(state.answers).toEqual([...Array(count - 1).fill(null), 3]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
  }, 20000);
}

it.each([
  ["treatment", "3A", "2A"],
  ["collection", "3", "2"],
] as const)("ends a Quick 10 when changing NY %s grade within the same practice pool", async (stream, from, to) => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-" + stream];
    await open(wastewaterStudyHref(stream, "NY") + "&tab=practice&grade=" + from);
    const progress = page.locator(".suite-practice").getByRole("progressbar");
    const total = await progress.getAttribute("aria-valuemax");
    expect(Number(total)).toBeGreaterThan(10);
    await page.getByRole("button", { name: "Quick 10", exact: true }).click();
    expect(await progress.getAttribute("aria-valuemax")).toBe("10");
    let release!: () => void;
    state.practiceReply = new Promise<void>(resolve => { release = resolve; });
    const grade = page.getByRole("combobox", { name: "New York practice grade" });
    try {
      await page.getByRole("radio").first().check();
      await page.getByRole("button", { name: "Confirm Answer" }).click();
      await page.getByText("Contacting course service…").waitFor();
      await page.locator(".practice-options summary").click();
      expect(await grade.isDisabled()).toBe(true);
      expect(await page.getByRole("combobox", { name: "Practice focus" }).isDisabled()).toBe(true);
    } finally {
      release();
    }
    await page.getByRole("button", { name: "Next Question" }).waitFor();
    await grade.selectOption(to);
    expect(new URL(page.url()).searchParams.get("grade")).toBe(to);
    // The short round belongs to the original grade, but answered items
    // still count toward the learner's shared edition progress.
    expect(await progress.getAttribute("aria-valuemax")).toBe(total);
    expect(await progress.getAttribute("aria-valuenow")).toBe("1");
    expect(await page.getByRole("radio", { checked: true }).count()).toBe(0);
    expect(state.calls.filter(method => method === "practiceAnswer")).toHaveLength(1);
  });
});

it("allows a retry in the same NY grade after a delayed grading failure", async () => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await open(wastewaterStudyHref("treatment", "NY") + "&tab=practice&grade=3A");
    let fail!: () => void;
    state.practiceReply = new Promise(resolve => { fail = () => resolve("offline"); });
    const confirm = page.getByRole("button", { name: "Confirm Answer" });
    const grade = page.getByRole("combobox", { name: "New York practice grade" });
    const progress = page.locator(".suite-practice").getByRole("progressbar");
    try {
      await page.getByRole("radio").first().check();
      await confirm.click();
      await page.getByText("Contacting course service…").waitFor();
      await page.locator(".practice-options summary").click();
      expect(await grade.isDisabled()).toBe(true);
    } finally {
      fail();
    }
    await page.getByText(/Check the connection and retry/).waitFor();
    expect(await grade.isEnabled()).toBe(true);
    expect(await grade.inputValue()).toBe("3A");
    expect(await progress.getAttribute("aria-valuenow")).toBe("0");
    state.practiceReply = undefined;
    await confirm.click();
    await page.getByRole("button", { name: "Next Question" }).waitFor();
    expect(await progress.getAttribute("aria-valuenow")).toBe("1");
    expect(state.calls.filter(method => method === "practiceAnswer")).toHaveLength(2);
  });
});

it("filters verified practice by grade, topic and calculations without mixing in reserved items", async () => {
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await open(wastewaterStudyHref("treatment", "NY") + "&tab=practice&grade=3A");
    const settings = page.locator(".practice-options summary");
    const showSettings = async () => {
      if (!(await page.locator(".practice-options[open]").count())) await settings.click();
    };
    expect(await page.locator(".practice-options[open]").count()).toBe(0);
    await showSettings();
    const grade = page.getByRole("combobox", { name: "New York practice grade" });
    const focus = page.getByRole("combobox", { name: "Practice focus" });
    expect(await focus.locator("option").first().textContent()).toContain("(494)");
    await focus.selectOption("1");
    expect(await settings.innerText()).toContain("Process control");
    await showSettings();
    expect(await focus.locator("option:checked").textContent()).toContain("Process control");
    await focus.selectOption("math");
    expect(await settings.innerText()).toContain("Calculations only");
    // Returning from a calculator rechecks paid access and remounts the workspace.
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await showSettings();
    expect(await focus.inputValue()).toBe("math");
    expect(await grade.inputValue()).toBe("3A");
    const path = wastewaterStudyHref("treatment", "NY") + "&tab=practice&grade=";
    await openMoreOnPhone(page);
    expect(await page.getByRole("link", { name: "My account", exact: true }).getAttribute("href"))
      .toBe("/account?next=" + encodeURIComponent(path + "3A"));
    await open(path + "3");
    await showSettings();
    expect(await focus.inputValue()).toBe("all");
    state.studentEmail = "other@example.test";
    await open(path + "3A");
    await showSettings();
    expect(await focus.inputValue()).toBe("all");
    state.studentEmail = "operator@example.test";
    await open(path + "3A");
    await showSettings();
    expect(await focus.inputValue()).toBe("math");
    expect(await settings.innerText()).toContain("Calculations only");
    const pool = banks["us-ww-ny-treatment"]!.practice;
    const calculation = pool.find(q => q.calculation && q.area !== "1")!;
    await page.getByText(calculation.stem, { exact: false }).first().waitFor();
    await page.getByRole("radio").nth(calculation.key).check();
    await page.getByRole("button", { name: "Confirm Answer" }).click();
    await page.getByRole("button", { name: "AI Tutor" }).waitFor();
    await showSettings();
    await grade.selectOption("3");
    await showSettings();
    expect(await focus.inputValue()).toBe("all");
    expect(await focus.locator("option").first().textContent()).toContain("(434)");
    expect(await focus.locator("option").allTextContents()).toContain("Calculations only (114)");
    await focus.selectOption("chapters");
    expect(await page.locator("select[aria-label=Module]").count()).toBe(1);
    await showSettings();
    await grade.selectOption("");
    await showSettings();
    expect(await focus.count()).toBe(0);
    await page.locator(".practice-calculations input").check();
    await page.getByRole("heading", { name: "Question 1 of " + pool.filter(q => q.calculation).length, exact: true }).waitFor();
    expect(await page.locator(".practice-module svg.lucide-calculator").count()).toBe(1);
    await showSettings();
    await page.locator(".practice-calculations input").uncheck();
    await page.getByRole("heading", { name: "Question 1 of 500", exact: true }).waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}, 20000);

it("transfers a paid NY exam between isolated browsers with its exact selections, grade, ordering and timer", async () => {
  transfer.enabled = true;
  const url = wastewaterStudyHref("treatment", "NY") + "&tab=mock&grade=";
  const profile = nyExamProfile("wastewater-treatment", "3A")!;
  let original!: Attempt;
  try {
    await learnerFixture(async (page, open, state) => {
      grants = ["us-ww-treatment"];
      state.studentEmail = "operator@example.test";
      await open(url + "3A");
      await page.getByRole("button", { name: "Start three-hour mock now" }).click();
      original = await checkActive(page, state, profile);
      await page.getByRole("radio").first().check();
      await jumpTo(page).selectOption("109");
      await page.getByRole("radio").nth(2).check();
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: "Save and switch device" }).click();
      await page.getByText(/Saved for transfer/).waitFor();
      expect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).not.toContain(original.ticket);
    });
    await learnerFixture(async (page, open, state) => {
      grants = ["us-ww-treatment"];
      state.studentEmail = "operator@example.test";
      const claim = page.getByRole("button", { name: "Resume a transferred exam" });
      await open(url + "3");
      await claim.click();
      await page.getByText(/No saved transfer/).waitFor();
      await open(url + "3A");
      await page.evaluate(() => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (this === sessionStorage && value.includes('"receiver":')) {
            Storage.prototype.setItem = write;
            throw new Error("blocked tab storage");
          }
          write.call(this, key, value);
        };
      });
      await claim.click();
      await page.getByText(/Enable tab storage/).waitFor();
      await claim.click();
      const received = await checkActive(page, state, profile, 2);
      expect(received).toEqual({ ...original, serverNow: received.serverNow });
      expect(await jumpTo(page).inputValue()).toBe("109");
      expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
      expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(original.ticket);
      await open(url + "3A");
      await page.getByRole("button", { name: "Resume existing attempt" }).click();
      await checkActive(page, state, profile, 2);
      await page.getByRole("button", { name: "Finish mock…" }).click();
      await page.getByRole("button", { name: "Submit final answers" }).click();
      await checkReview(page, state, profile, original);
      expect(state.answers).toEqual([0, ...Array(108).fill(null), 2]);
      expect(state.calls).not.toContain("start");
    });
  } finally { transfer.enabled = false; }
}, 30000);

it("keeps New Hampshire matching, math and essays separate from the signed treatment mock", async () => {
  const { nhWritten } = await import("../../../server/wastewaterCourses/newHampshireWritten");
  await learnerFixture(async (page, open, state) => {
    state.studentEmail = "operator@example.test";
    grants = ["us-ww-treatment"];
    await open(wastewaterStudyHref("treatment", "NH") + "&tab=mock");
    const toggle = page.getByText("New Hampshire · Practise the written questions", { exact: true });
    await toggle.click();
    const grade = page.getByLabel("Written practice grade");
    expect(nhWritten.map(x => x.grade)).toEqual(["I", "II", "III", "IV"]);
    for (const [i, set] of nhWritten.entries()) {
      await grade.selectOption(String(i));
      const exercise = page.locator(".ww-written:visible");
      expect(await exercise.locator("select").count()).toBe(4);
      expect(await exercise.locator("textarea").count()).toBe(i < 2 ? 0 : 1);
      for (const [index, pair] of set.pairs.entries()) {
        await exercise.locator("select").nth(index).selectOption(pair.term);
      }
      await exercise.getByRole("spinbutton").fill(String(set.math.answer));
      if (i > 1) await exercise.getByRole("textbox").fill("Local notes only");
      await exercise.getByRole("button", { name: "Check written practice" }).click();
      expect(await exercise.getByRole("status").innerText()).toContain("4 of 4 matches correct. Calculation correct.");
      if (i > 1) expect(await exercise.getByRole("listitem").count()).toBe(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(state.attempts).toHaveLength(0);
    expect(state.reports).toHaveLength(0);
    await page.getByRole("button", { name: "Start three-hour mock now" }).click();
    await checkActive(page, state, { questions: 100 });
    expect(await toggle.count()).toBe(0);
    expect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).not.toContain("Local notes only");
    await open(wastewaterStudyHref("treatment", "ME") + "&tab=mock");
    await page.getByRole("button", { name: "Start three-hour mock now" }).waitFor();
    expect(await toggle.count()).toBe(0);
  });
}, 30000);

it.each([390, 1280])("keeps New Hampshire responses through calculator switches only for the verified learner at %ipx", async width => {
  await learnerFixture(async (page, open, state) => {
    await page.setViewportSize({ width, height: 850 });
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(wastewaterStudyHref("treatment", "NH") + "&tab=mock");
    const toggle = page.getByText("New Hampshire · Practise the written questions", { exact: true });
    const grade = page.getByLabel("Written practice grade");
    const exercise = page.locator(".ww-written:visible");
    const match = exercise.locator("select").first();
    const math = exercise.getByRole("spinbutton");
    const essay = exercise.getByRole("textbox");
    const visibility = (hidden: boolean) => page.evaluate(value => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);

    await toggle.click();
    await grade.selectOption("2");
    const [term] = await match.selectOption({ index: 1 });
    await math.fill("1.234");
    await essay.fill("Synthetic Grade III draft");
    await exercise.getByRole("button", { name: "Check written practice" }).click();
    await grade.selectOption("3");
    await essay.fill("Synthetic Grade IV draft");
    const before = state.calls.length;
    await visibility(true);
    expect(await toggle.count()).toBe(0);
    await visibility(false);
    await grade.waitFor();
    expect(state.calls.slice(before)).toEqual(["identity", "open"]);
    expect(await grade.inputValue()).toBe("3");
    expect(await essay.inputValue()).toBe("Synthetic Grade IV draft");
    await grade.selectOption("2");
    expect(await match.inputValue()).toBe(term);
    expect(await math.inputValue()).toBe("1.234");
    expect(await essay.inputValue()).toBe("Synthetic Grade III draft");
    expect(await essay.isEditable()).toBe(false);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain("Synthetic Grade");
    expect(state.attempts).toHaveLength(0);
    expect(state.reports).toHaveLength(0);

    const refreshProfile = () => page.evaluate(() =>
      window.dispatchEvent(new StorageEvent("storage", { key: "manus-runtime-user-info", newValue: null })));
    const calls = state.calls.length;
    await refreshProfile();
    await toggle.waitFor();
    expect(state.calls.slice(calls)).toEqual(["identity", "open"]);
    expect(await grade.inputValue()).toBe("2");
    expect(await essay.inputValue()).toBe("Synthetic Grade III draft");

    state.studentEmail = "second@example.test";
    if (width === 390) await refreshProfile();
    else {
      await visibility(true);
      await visibility(false);
    }
    await toggle.click();
    expect(await grade.inputValue()).toBe("0");
    await grade.selectOption("2");
    expect(await match.inputValue()).toBe("");
    expect(await math.inputValue()).toBe("");
    expect(await essay.inputValue()).toBe("");
    await grade.selectOption("3");
    expect(await essay.inputValue()).toBe("");
  });
}, 30000);

it("clears New Hampshire responses after sign-out, failed checks, leaving the tab or starting a mock", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    await open(wastewaterStudyHref("treatment", "NH") + "&tab=mock");
    const toggle = page.getByText("New Hampshire · Practise the written questions", { exact: true });
    const grade = page.getByLabel("Written practice grade");
    const essay = page.locator(".ww-written:visible").getByRole("textbox");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    async function fresh() {
      await toggle.click();
      expect(await grade.inputValue()).toBe("0");
      await grade.selectOption("2");
      expect(await essay.inputValue()).toBe("");
      await essay.fill("Temporary draft");
    }
    for (const reason of ["Sign in to open your course", "Check your Study Pass", "We couldn’t open your course"]) {
      await fresh();
      if (reason.startsWith("Sign")) state.studentEmail = null;
      else if (reason.startsWith("Check")) grants = [];
      else state.missingLessons = true;
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await page.getByRole("heading", { name: reason }).waitFor();
      expect(await toggle.count()).toBe(0);
      state.studentEmail = "operator@example.test";
      grants = ["us-ww-treatment"];
      state.missingLessons = false;
      await button("Try again").click();
    }
    await fresh();
    await openSecondaryTool(page, "Notes");
    await button("Mock Exam").click();
    await fresh();
    await button("Start three-hour mock now").click();
    await checkActive(page, state, { questions: 100 });
    await button("Discard saved mock…").click();
    await button("Discard from tab").click();
    await fresh();
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain("Temporary draft");
  });
}, 30000);

it.each(["treatment", "collection"] as const)("recovers the active South Dakota %s full mock after an expired general exam", async stream => {
  await learnerFixture(async (page, open, state) => {
    const root = wastewaterStudyHref(stream, "SD") + "&tab=mock";
    grants = [stream === "treatment" ? "us-ww-treatment" : "us-ww-collection"];
    state.studentEmail = "operator@example.test";
    const picker = page.getByRole("combobox", { name: "South Dakota practice exam" });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await open(root + "&grade=general");
    await button("Start three-hour mock now").click();
    const general = await checkActive(page, state, { questions: 100 });
    await page.getByRole("radio").first().check();
    await open(root);
    expect(await picker.inputValue()).toBe("general");
    await picker.selectOption("all");
    state.startAt = general.issuedAt + 5 * 60_000;
    await button("Start three-hour mock now").click();
    const full = await checkActive(page, state, { questions: 110 });
    expect(full.deadline - general.deadline).toBe(5 * 60_000);
    await page.getByRole("radio").nth(2).check();
    await open(root);
    expect(await picker.inputValue()).toBe("general");
    state.resumeAt = general.deadline;
    await button("Resume existing attempt").click();
    await page.getByText(/This attempt has no score or review/).waitFor();
    await open(root);
    expect(await picker.inputValue()).toBe("all");
    await button("Resume existing attempt").click();
    const resumed = await checkActive(page, state, { questions: 110 }, 1);
    expect(resumed.ticket === full.ticket).toBe(true);
    expect(resumed.deadline).toBe(full.deadline);
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
    await open(root + "&grade=general");
    expect(await picker.inputValue()).toBe("general");
    await page.getByText(/This attempt has no score or review/).waitFor();
    expect(await button("Resume existing attempt").count()).toBe(0);
    expect(state.calls.filter(x => x === "start")).toHaveLength(2);
    expect(state.reports).toHaveLength(0);
  });
}, 35000);

it.each([["treatment", "3A"], ["collection", "4"]] as const)(
  "keeps the New York %s grade on the signed-out study pass link", async (stream, grade) => {
    await learnerFixture(async (page, open, state) => {
      await open(wastewaterStudyHref(stream, "NY") + "&tab=practice&grade=" + grade.toLowerCase() + "&token=ignored");
      const pass = page.getByRole("link", { name: "View pass options" });
      expect(await pass.getAttribute("href")).toBe("/us/courses?state=NY&stream=wastewater-" + stream
        + "&usProduct=us-ww-" + stream + "&grade=" + grade + "#course-prices");
      expect(state.calls).toEqual(["identity"]);
    });
  },
);

it("keeps the Massachusetts collection outline on the signed-out pass link", async () => {
  await learnerFixture(async (page, open, state) => {
    await open(wastewaterStudyHref("collection", "MA") + "&tab=mock&grade=III&token=ignored");
    const pass = page.getByRole("link", { name: "View pass options" });
    expect(await pass.getAttribute("href")).toBe("/us/courses?state=MA&stream=wastewater-collection&usProduct=us-ww-collection&grade=III#course-prices");
    expect(state.calls).toEqual(["identity"]);
  });
});

it.each(["treatment", "collection"] as const)("waits for a valid New York %s choice before showing a timed mock", async stream => {
  await learnerFixture(async (page, open, state) => {
    await page.setViewportSize({ width: stream === "treatment" ? 390 : 1280, height: 840 });
    const root = wastewaterStudyHref(stream, "NY") + "&tab=mock";
    const valid = stream === "treatment" ? "3A" : "3";
    const stale = stream === "treatment" ? "5" : "3A";
    const picker = page.getByRole("combobox", { name: "New York practice exam" });
    const stats = page.locator(".mes-stats-grid > div > div:last-child");
    const start = page.getByRole("button", { name: "Start three-hour mock now" });
    grants = ["us-ww-" + stream];
    state.studentEmail = "operator@example.test";
    for (const grade of [stale, valid + "&grade=" + valid, "", valid]) {
      state.oldRelease = grade === valid;
      await open(root + "&grade=" + grade);
      await picker.waitFor();
      expect(await start.count()).toBe(0);
      expect(await stats.count()).toBe(0);
      expect(await picker.inputValue()).toBe("unavailable");
      expect(await picker.getAttribute("aria-invalid")).toBe("true");
      expect(await picker.locator('option[value="' + valid + '"]').count()).toBe(state.oldRelease ? 0 : 1);
      if (!state.oldRelease) {
        await picker.selectOption(valid);
        await start.waitFor();
        expect(await stats.allTextContents()).toEqual(["110", "3 hr", "70%", "100"]);
      }
      await picker.selectOption("");
      await start.waitFor();
      expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
      expect(await stats.allTextContents()).toEqual(["100", "3 hr", "70%", "100"]);
    }
    expect(state.attempts).toHaveLength(0);
    grants = [];
    state.studentEmail = null;
    await open(root + "&grade=" + stale);
    await page.getByText(/This grade link is unavailable/).waitFor();
  });
}, 25000);

it("distinguishes the length of the general mock from the size of its question pool", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    const root = wastewaterStudyHref("treatment", "NY") + "&tab=notes";
    const intro = page.locator(".section-notes-intro");
    await open(root);
    expect(await intro.innerText()).toContain("draws 100 questions from a separate pool of 104");
    await open(root + "&grade=2A");
    expect(await intro.innerText()).toContain("110 questions");
    await open(root + "&grade=5");
    expect(await intro.innerText()).toContain("Choose an available exam");
    expect(state.attempts).toHaveLength(0);
  });
}, 20000);

it("reopens a Maryland 5A attempt after returning to practice from the guide", async () => {
  await learnerFixture(async (page, open, state) => {
    grants = ["us-ww-treatment"];
    state.studentEmail = "operator@example.test";
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const root = wastewaterStudyHref("treatment", "MD");
    await open(root + "&tab=mock&grade=5A");
    await button("Start three-hour mock now").click();
    const started = await checkActive(page, state, { questions: 125 });
    await page.getByRole("radio").nth(1).check();
    await open(root + "&tab=practice&grade=5A");
    await button("Mock Exam").click();
    expect(await page.getByRole("combobox", { name: /practice exam/ }).inputValue()).toBe("5A");
    await button("Resume existing attempt").click();
    const resumed = await checkActive(page, state, { questions: 125 }, 1);
    expect(resumed.ticket).toBe(started.ticket);
    expect(resumed.deadline).toBe(started.deadline);
    expect(await page.getByRole("radio").nth(1).isChecked()).toBe(true);
    expect(state.calls.filter(method => method === "start")).toHaveLength(1);
  });
});
