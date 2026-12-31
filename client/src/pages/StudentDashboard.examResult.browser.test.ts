import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { examResultUrl } from "../../../server/jobs/examFollowupEmail";

let browser: Browser;
let script: string;
const origin = "https://exam.fixture.invalid";

beforeAll(async () => {
  // Use the real Account, OTP and Dashboard pages. Neither OTP nor results leave the fixture.
  const mocks: Record<string, string> = {
    "@/_core/hooks/useAuth": "export const useAuth=()=>({loading:false,isAuthenticated:false});",
    "@/_core/hooks/useLogout": "export const useLogout=()=>({isPending:false});",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
    "@/lib/trpc": `
      import {useQuery} from "@tanstack/react-query";
      const email = "learner@example.test";
      const queries = {
        "dashboardAuth.me": sessionStorage.verified ? {email} : null,
        "dashboard.studyFocus": {courseKey:"oit"},
        "quick10.courses": JSON.parse(sessionStorage.courses || "null"),
        "dashboard.dailyActivity": [], "dashboard.recentSessions": [], "dashboard.aiSessionHistory": [],
        "dashboard.difficultyBreakdown": [], "dashboard.courseBreakdown": [],
        "dashboard.pendingExamResult": JSON.parse(sessionStorage.pending || "null"),
        "dashboard.myExamOutcome": JSON.parse(sessionStorage.saved || "null"),
        "dashboard.readinessScore": JSON.parse(sessionStorage.readiness || "null"),
      };
      const branch = path => new Proxy({}, {get: (_,key) => {
        if (key === "useUtils") return () => branch("");
        if (key === "invalidate") return () => {};
        if (key === "useQuery" && path === "examDate.get") return (input, options) => useQuery({
          ...options, queryKey:[path,input], queryFn:() => {
            sessionStorage.lookups = JSON.stringify([...JSON.parse(sessionStorage.lookups || "[]"), input]);
            return JSON.parse(sessionStorage.booking || "null");
          }
        });
        if (key === "useQuery") return () => ({data:queries[path],isLoading:false});
        if (key === "useMutation") return options => ({isPending:false, mutate(input) {
          if (path === "emailOtp.requestOtp") return options.onSuccess({sent:true});
          if (path === "emailOtp.verifyOtp") {
            sessionStorage.verified = "yes";
            return options.onSuccess({valid:true, email, examTypes:["class1-water"]});
          }
          if (path !== "dashboard.reportExamOutcome") throw new Error("Unexpected mutation "+path);
          sessionStorage.saves = JSON.stringify([...JSON.parse(sessionStorage.saves || "[]"),input]);
          options.onSuccess({success:true},input);
        }});
        return branch(path ? path+"."+key : key);
      }});
      export const trpc = branch("");
    `,
  };
  for (const name of ["SiteNav", "LandingNav", "GamesCard", "GamesPassButton", "ExamDateTracker"]) {
    mocks["@/components/" + name] = "export default ()=>null;";
  }
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
      import {AccountContent} from "./client/src/pages/Account";
      const Account = () => <AccountContent isCurrent={() => true} returning={false} />;
      import OtpLogin from "./client/src/pages/OtpLogin";
      import StudentDashboard from "./client/src/pages/StudentDashboard";
      import {paidPracticeAddress,practiceResumeScope,writePracticeResume} from "./client/src/lib/practiceResume";
      async function seedPracticePosition() {
        if (!sessionStorage.resumeOIT) return;
        delete sessionStorage.resumeOIT;
        const actor = JSON.stringify({identity:"learner@example.test",courseKey:"oit"});
        const scope = await practiceResumeScope(paidPracticeAddress("oit",actor,false),true);
        const item = {signature:"aabbccdd",confidence:null};
        writePracticeResume(scope, {
          history:[{...item,id:1,confirmed:true,selected:0}],
          current:{...item,id:2,confirmed:false,selected:null},forward:[],
          selection:{sessionSize:15,difficulty:"all",module:null,calcOnly:false},
        });
      };
      const Page = location.pathname === "/account" ? Account : location.pathname === "/login/otp" ? OtpLogin : StudentDashboard;
      seedPracticePosition().then(() =>
        createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><Page/></QueryClientProvider>)
      );
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "offline-dashboard", setup(builder) {
      builder.onResolve({filter:/^@\//}, args => args.path in mocks ? {path:args.path, namespace:"mock"} : undefined);
      builder.onLoad({filter:/.*/, namespace:"mock"}, args => ({loader:"js", resolveDir:process.cwd(), contents:mocks[args.path]}));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless:true, executablePath:existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function fixture(run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport:{width:390, height:844}, serviceWorkers:"block" });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/fixture.js") return route.fulfill({ contentType:"application/javascript", body:script });
    if (!route.request().isNavigationRequest()) return route.abort();
    return route.fulfill({ contentType:"text/html", body:'<!doctype html><div id="root"></div><script src="/fixture.js"></script>' });
  });
  try { await run(page); } finally { await page.close(); }
}

const saves = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.saves || "[]"));
const lookups = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.lookups || "[]"));

it("returns a signed-out learner to their selected result and requires a date and explicit Save Result", async () => {
  await fixture(async page => {
    const link = new URL(examResultUrl("class1-water", "failed"));
    await page.goto(origin + link.pathname + link.search + link.hash);
    await page.getByPlaceholder("jane@example.com").fill("learner@example.test");
    expect(await lookups(page)).toEqual([]);
    await page.getByRole("button", {name:"Sign In with Code"}).click();
    await page.getByRole("button", {name:"Send Code"}).click();
    const digits = page.locator('input[inputmode="numeric"]');
    for (let i = 0; i < 6; i++) await digits.nth(i).fill("314159"[i]);
    await page.getByRole("link", {name:"Continue"}).click();
    await page.locator("#exam-result").waitFor();
    expect(new URL(page.url()).search).toBe(link.search);
    expect(await page.getByRole("combobox", {name:"Result", exact:true}).inputValue()).toBe("failed");
    // No pending result and no saved booking. A date must be entered manually.
    const date = page.getByLabel("Official exam date");
    const save = page.getByRole("button", {name:"Save Result"});
    expect(await date.inputValue()).toBe("");
    expect(await save.isDisabled()).toBe(true);
    await date.fill("2025-01-31");
    expect(await saves(page)).toEqual([]);
    await save.click();
    expect(await saves(page)).toEqual([{courseKey:"class1-water", result:"failed", examDate:"2025-01-31"}]);
    expect(await page.getByText("Share your success").count()).toBe(0);
  });
}, 20_000);

it("only preselects a result for its explicit course and never borrows another course's date", async () => {
  await fixture(async page => {
    await page.addInitScript(() => {
      sessionStorage.verified = "yes";
      sessionStorage.pending = JSON.stringify({courseKey:"oit", courseName:"OIT", examDate:"2025-02-01"});
    });
    await page.goto(origin + "/dashboard?examResult=failed");
    await page.getByRole("button", {name:"Study", exact:true}).waitFor();
    expect(await page.locator("#exam-result").count()).toBe(0);
    expect(await lookups(page)).toEqual([]);
    await page.goto(origin + "/dashboard?course=class1-water&examResult=passed");
    expect(await page.getByRole("combobox", {name:"Result", exact:true}).inputValue()).toBe("passed");
    const date = page.getByLabel("Official exam date");
    expect(await date.inputValue()).toBe("");
    await date.fill("2025-01-31");
    await page.getByRole("button", {name:"I passed", exact:true}).click();
    await expect.poll(() => date.inputValue()).toBe("2025-02-01");
    expect(await saves(page)).toEqual([]);
  });
}, 15_000);

it("prefills an older booking only on an explicit result link and respects the learner's edits", async () => {
  await fixture(async page => {
    await page.addInitScript(() => {
      sessionStorage.verified = "yes";
      sessionStorage.booking = JSON.stringify({productKey:"class1-water", examDate:"2025-01-31T12:00:00.000Z"});
    });
    await page.goto(origin + "/dashboard?course=class1-water");
    await page.getByRole("button", {name:"Study", exact:true}).waitFor();
    expect(await lookups(page)).toEqual([]);
    await page.goto(origin + "/dashboard?course=class1-water&examResult=passed&email=other%40example.test&examDate=2024-09-30");
    const date = page.getByLabel("Official exam date");
    const save = page.getByRole("button", {name:"Save Result"});
    await expect.poll(() => date.inputValue()).toBe("2025-01-31");
    expect(await lookups(page)).toEqual([{email:"learner@example.test", productKey:"class1-water"}]);
    await date.fill("");
    expect(await save.isDisabled()).toBe(true);
    await date.fill("2099-12-01");
    expect(await save.isDisabled()).toBe(true);
    await date.fill("2025-02-02");
    expect(await page.getByText("Share your success").count()).toBe(0);
    expect(await saves(page)).toEqual([]);
    await save.click();
    expect(await saves(page)).toEqual([{courseKey:"class1-water", result:"passed", examDate:"2025-02-02"}]);
    await page.getByText("Share your success").click();
    const mail = new URL((await page.getByRole("link", {name:"Email", exact:true}).getAttribute("href"))!);
    expect(mail.searchParams.get("body")).toBe("I passed my exam! If you’re studying for yours, here’s where I practised.\nhttps://echeloninstitute.ca/");
    expect(await saves(page)).toHaveLength(1);
  });
}, 15_000);

it.each([
  {productKey:"oit", examDate:"2025-01-31T12:00:00.000Z"},
  {productKey:"class1-water", examDate:"2037-12-31T12:00:00.000Z"},
])("ignores an unrelated or upcoming $productKey booking dated $examDate", async booking => {
  await fixture(async page => {
    await page.addInitScript(value => {
      sessionStorage.verified = "yes";
      sessionStorage.booking = JSON.stringify(value);
    }, booking);
    await page.goto(origin + "/dashboard?course=class1-water&examResult=failed");
    await page.waitForFunction(() => Boolean(sessionStorage.lookups));
    expect(await page.getByLabel("Official exam date").inputValue()).toBe("");
    expect(await page.getByRole("button", {name:"Save Result"}).isDisabled()).toBe(true);
    expect(await saves(page)).toEqual([]);
  });
}, 15_000);


it("lets a learner preview, copy or share a saved pass without sending anything on load", async () => {
  await fixture(async page => {
    await page.addInitScript(() => {
      sessionStorage.verified = "yes";
      sessionStorage.saved = JSON.stringify({result:"passed",examDate:"2025-01-31",readinessScoreAtOutcome:89});
      Object.defineProperty(navigator, "share", { value: async (data: ShareData) => { sessionStorage.nativeShare = JSON.stringify(data); } });
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } } });
      window.open = (...args) => { sessionStorage.external = JSON.stringify(args); return null; };
    });
    await page.goto(origin + "/dashboard?course=class1-water");
    await page.getByRole("button", {name:"Quiz progress and tutor history", exact:true}).click();
    await page.getByText("Share your success").click();
    expect(await page.evaluate(() => sessionStorage.nativeShare || sessionStorage.external)).toBeUndefined();
    await page.getByRole("button", {name:"QR code"}).click();
    const qr = page.getByRole("img", {name:"I passed my exam!"});
    expect(await qr.locator("path").count()).toBeGreaterThan(0);
    expect(await qr.locator("image").count()).toBe(0);
    await page.getByRole("button", {name:"Copy message"}).click();
    const body = "I passed my exam! If you’re studying for yours, here’s where I practised.\nhttps://echeloninstitute.ca/";
    expect(await page.getByRole("textbox", {name:"Copy message"}).inputValue()).toBe(body);
    await page.getByRole("button", {name:"Share",exact:true}).click();
    expect(await page.evaluate(() => JSON.parse(sessionStorage.nativeShare))).toEqual({
      title:"I passed my exam!", text:body.split("\n")[0], url:"https://echeloninstitute.ca/",
    });
    await page.getByRole("button", {name:"WhatsApp"}).click();
    const [href,target,features] = await page.evaluate(() => JSON.parse(sessionStorage.external));
    expect([new URL(href).origin,new URL(href).searchParams.get("text"),target,features]).toEqual(["https://wa.me",body,"_blank","noopener,noreferrer"]);
    await page.getByRole("button", {name:"Update",exact:true}).click();
    expect(await page.getByText("Share your success").count()).toBe(0);
    expect(await saves(page)).toEqual([]);
  });
}, 15_000);

it("shows first-try accuracy, keeps a retake separate and edits only the selected sitting", async () => {
  await fixture(async page => {
    await page.addInitScript(() => {
      sessionStorage.verified = "yes";
      const sittings = [
        { id: 2, result: "passed", examDate: "2025-02-28" },
        { id: 1, result: "failed", examDate: "2025-01-31" },
      ];
      sessionStorage.saved = JSON.stringify({ ...sittings[0], sittings });
      sessionStorage.readiness = JSON.stringify({
        courseKey: "class1-water", score: 84, level: "exam_ready", label: "Estimated Ready",
        accuracyByAttempt: { first: { total: 10, correct: 4, percent: 40 }, repeat: { total: 40, correct: 40, percent: 100 } },
      });
    });
    await page.goto(origin + "/dashboard?course=class1-water&view=progress");
    await page.getByText("Check first attempts", { exact: true }).waitFor();
    expect(await page.getByText("40% · 4/10").count()).toBe(1);
    expect(await page.getByText("100% · 40/40").count()).toBe(1);
    expect(await page.getByRole("link", {name:/Try up to 10/}).getAttribute("href")).toBe("/quick-10?course=class1-water&questions=new");
    await page.getByRole("button", {name:"Record another sitting"}).click();
    // No result is chosen for the learner. A new sitting cannot be saved as "Passed" by default.
    const result = page.getByRole("combobox", {name:"Result", exact:true});
    expect(await result.inputValue()).toBe("");
    const date = page.getByLabel("Official exam date");
    expect(await date.inputValue()).toBe("");
    await date.fill("2024-12-01");
    expect(await page.getByRole("button", {name:"Save Result"}).isDisabled()).toBe(true);
    await result.selectOption("failed");
    expect(await page.getByRole("button", {name:"Save Result"}).isDisabled()).toBe(false);
    await date.fill("2025-01-31");
    expect(await page.getByRole("button", {name:"Save Result"}).isDisabled()).toBe(true);
    await page.getByRole("button", {name:"Back to results"}).click();
    await page.getByRole("button", {name:"Update", exact:true}).nth(1).click();
    expect(await date.inputValue()).toBe("2025-01-31");
    expect(await page.locator("select").filter({ has: page.locator('option[value="failed"]') }).inputValue()).toBe("failed");
    await date.fill("2025-01-30");
    await page.getByRole("button", {name:"Save Result"}).click();
    expect(await saves(page)).toEqual([{ courseKey:"class1-water", result:"failed", examDate:"2025-01-30", editId:1 }]);
  });
}, 15_000);

it("switches the entire study workspace and keeps Progress through reload, Back and Forward without a write", async () => {
  await fixture(async page => {
    await page.addInitScript(() => {
      sessionStorage.verified = "yes";
      sessionStorage.resumeOIT = "yes";
      sessionStorage.courses = JSON.stringify({
        currentCourseKey: "oit",
        courses: [{courseKey:"oit",displayName:"OIT Water"}, {courseKey:"class1-water",displayName:"Class 1 Water"}],
      });
    });
    await page.goto(origin + "/dashboard?course=oit&province=ON");
    const courses = page.getByRole("combobox", { name: "My course" });
    const quick = page.getByRole("link", { name: /Quick 10/ });
    const progress = page.getByRole("button", { name: /Progress/i });
    const study = page.getByRole("button", { name: "Study", exact:true });
    const href = async (locator: typeof quick) => new URL((await locator.getAttribute("href"))!, origin);
    expect((await href(quick)).searchParams.get("course")).toBe("oit");
    expect((await href(quick)).searchParams.get("province")).toBe("ON");
    const resume = page.getByRole("link", {name:"Resume question 2"});
    await resume.waitFor();
    expect((await href(resume)).searchParams.get("province")).toBe("ON");
    expect(await page.getByRole("progressbar", {name:"Practice position"}).getAttribute("max")).toBe("15");
    await courses.selectOption("class1-water");
    expect(await resume.count()).toBe(0);
    expect(await quick.count()).toBe(1);
    expect((await href(quick)).searchParams.get("course")).toBe("class1-water");
    expect((await href(page.getByRole("link", { name: /Continue studying/ }))).pathname).toBe("/class1-water");
    expect((await href(page.getByRole("link", { name: /Mock Exam/i }).first())).pathname).toBe("/class1-water-mock");
    expect(new URL(page.url()).searchParams.get("course")).toBe("class1-water");
    await progress.click();
    expect(new URL(page.url()).searchParams.get("view")).toBe("progress");
    await page.reload();
    await page.getByRole("region", {name:"Your progress"}).waitFor();
    expect(await progress.getAttribute("aria-pressed")).toBe("true");
    expect(await quick.count()).toBe(0);
    expect(await courses.inputValue()).toBe("class1-water");
    await page.goBack();
    await quick.waitFor();
    expect(await study.getAttribute("aria-pressed")).toBe("true");
    await page.goBack();
    await page.waitForFunction(() => document.querySelector("select")?.value === "oit");
    expect((await href(quick)).searchParams.get("course")).toBe("oit");
    await resume.waitFor();
    await page.goForward();
    await page.goForward();
    await page.getByRole("region", {name:"Your progress"}).waitFor();
    expect(await courses.inputValue()).toBe("class1-water");
    expect(await saves(page)).toEqual([]);
  });
});
