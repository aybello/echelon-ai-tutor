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
    "@/hooks/useAssessmentActivity": "export const useAssessmentActivity=()=>({observe(){},retry(){},saveError:false});",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
    "@/lib/trpc": `
      import {useQuery} from "@tanstack/react-query";
      const email = "learner@example.test";
      const queries = {
        "dashboardAuth.me": sessionStorage.verified ? {email} : null,
        "dashboard.studyFocus": {courseKey:"oit"},
        "dashboard.studyPlan": JSON.parse(sessionStorage.plan || "null"),
        "activation.status": JSON.parse(sessionStorage.activation || "null"),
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
  for (const name of ["SiteNav", "LandingNav", "StudyHomeCard", "Quick10Button", "GamesCard", "GamesPassButton", "ExamDateTracker"]) {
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
      import LearnerActivation from "./client/src/pages/LearnerActivation";
      import {Route} from "wouter";
      const Setup = () => <Route path="/activate/:courseKey" component={LearnerActivation}/>;
      const Page = location.pathname.startsWith("/activate/") ? Setup : location.pathname === "/account" ? Account : location.pathname === "/login/otp" ? OtpLogin : StudentDashboard;
      createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><Page/></QueryClientProvider>);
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

async function fixture(run: (page: Page) => Promise<void>, site = origin) {
  const page = await browser.newPage({ viewport:{width:390, height:844}, serviceWorkers:"block" });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== site) return route.abort();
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
    const date = page.getByLabel("Official exam date");
    expect(await date.inputValue()).toBe("");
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

it.each(["dashboard", "diagnostic"])("updates open Missouri %s links at midnight Central without reloading", async view => {
  const usSite = "https://echelonpass.com";
  await fixture(async page => {
    const key = "wpi-class2-water-dist";
    const dashboard = view === "dashboard";
    await page.addInitScript(({ key, dashboard }) => {
      sessionStorage.verified = "yes";
      sessionStorage.plan = JSON.stringify({ examType: key, hasData: false, totalMissed: 0, recommendations: [] });
      sessionStorage.activation = JSON.stringify({
        status: dashboard ? "not_started" : "completed",
        course: { courseKey: key, displayName: "Fixture", quizPath: "/" + key },
        diagnostic: dashboard ? undefined : {
          score: 50, label: "Sample", weakTopics: ["Water quality"], strongTopics: ["Safety"], calibrationNote: "Practice only",
        },
      });
    }, { key, dashboard });
    await page.clock.setFixedTime(new Date("2027-01-01T05:59:59Z"));
    const source = dashboard ? "/dashboard?course=" + key + "&" : "/activate/" + key + "?";
    await page.goto(usSite + source + "country=US&state=MO");
    const links = dashboard ? [
      page.locator(".study-loop-details a[href^='/activate/']"),
      page.locator(".study-loop-details a[href^='/wpi-class2-water-dist-mock']"),
    ] : [
      page.getByRole("link", { name: "Continue studying" }),
      page.getByRole("link", { name: "Open My Study Plan" }),
    ];
    const paths = async () => Promise.all(links.map(link => link.getAttribute("href")));
    const before = dashboard ? ["/activate/" + key, "/" + key + "-mock"]
      : ["/" + key + "?topic=Water%20quality", "/dashboard?course=" + key];
    expect(await paths()).toEqual(before);
    const originalDocument = await page.evaluateHandle(() => document);
    await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    const after = before.map(path => {
      const url = new URL(path, usSite);
      url.searchParams.set("country", "US");
      url.searchParams.set("state", "MO");
      return url.pathname + url.search;
    });
    await expect.poll(paths).toEqual(after);
    expect(await originalDocument.evaluate(original => original === document)).toBe(true);
    await originalDocument.dispose();
  }, usSite);
});

it.each([
  ["https://echelonpass.com", "country=CA&province=AB", "province=AB", 390],
  ["https://echelonpass.com", "country=US&state=MO&province=NS", "province=NS", 1280],
  ["https://echeloninstitute.ca", "country=US&state=MO", "country=US&state=MO", 390],
] as const)("keeps the shared practice pool through setup at %s for %s", async (site, search, expected, width) => {
  await fixture(async page => {
    const key = "wpi-class2-water-dist";
    await page.setViewportSize({width, height: 844});
    await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
    await page.addInitScript(key => {
      const dashboard = location.pathname === "/dashboard";
      sessionStorage.verified = "yes";
      sessionStorage.plan = JSON.stringify({ examType: key, hasData: false, totalMissed: 0, recommendations: [] });
      sessionStorage.activation = JSON.stringify({
        status: dashboard ? "not_started" : "completed",
        course: { courseKey: key, displayName: "Fixture", quizPath: "/" + key },
        diagnostic: dashboard ? undefined : {
          score: 50, label: "Sample", weakTopics: ["Water quality"], strongTopics: ["Safety"], calibrationNote: "Practice only",
        },
      });
    }, key);
    await page.goto(site + "/dashboard?course=" + key + "&" + search + "&token=drop&next=/other");
    const setup = page.locator(".study-loop-details a[href^='/activate/']");
    const href = await setup.getAttribute("href");
    expect(href).toBe("/activate/" + key + "?" + expected);
    await page.goto(site + href);
    for (const [label, path, field, value] of [
      ["Continue studying", "/" + key, "topic", "Water quality"],
      ["Open My Study Plan", "/dashboard", "course", key],
    ]) {
      const target = await page.getByRole("link", { name: label }).getAttribute("href");
      const url = new URL(target!, site);
      expect(url.origin + url.pathname).toBe(site + path);
      const params = new URLSearchParams(expected);
      params.set(field, value);
      expect([...url.searchParams].sort()).toEqual([...params].sort());
    }
  }, site);
});
