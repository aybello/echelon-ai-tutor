import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real page components, session hooks, query cache and client transport. Keep
// unrelated widgets outside this fixture. Every request is synthetic and local.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  "@/const": 'export const getLoginUrl = () => "/login/otp";',
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/siteLanguage": "export const useT=()=>english=>english;",
  "@/lib/googleAds": "export const adsMeasurement=()=>({recordPurchase:event=>window.events.push(event)});",
  "@/lib/learnerActivityPreference": 'export const learnerActivityPreference=()=> "off";',
  "@/components/AccountCoursePasses": "export const AccountCoursePasses=({children})=>children;",
  "@/components/OperatorReceipts": "export const OperatorReceipts=()=>null; export const ReceiptDownload=({purchaseId})=><p>Receipt {purchaseId}</p>;",
  "@/components/PurchaseExamDatePrompt": "export default ()=><p>Set your exam date</p>;",
  "@/components/MyCertificates": "export const MyCertificates=()=>null;",
  "@/components/adoption/EmployerProfile": "export const EmployerProfile=()=>null;",
  "@/components/adoption/ManagerDraft": "export const ManagerDraft=()=>null;",
};
for (const name of ["SiteNav", "LandingNav", "ExamDateTracker", "GamesPassButton"]) {
  modules["@/components/" + name] = "export default ()=>null";
}

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "billing.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import CoursePassClaim from '@/pages/CoursePassClaim';
      import Account from '@/pages/Account';
      import PurchaseSuccess from '@/pages/PurchaseSuccess';
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
      cache.setQueryData(getQueryKey(trpc.dashboardAuth.me, undefined, 'query'),{email:'stale@example.test'});
      cache.setQueryData(getQueryKey(trpc.access.auditMyEntitlements,undefined,'query'),{
        email:'stale@example.test', accessibleCourses:[{courseKey:'class1-water'}],purchasedProductKeys:['class1-water'],
      });
      if (window.seedOldPass) cache.setQueryData(getQueryKey(trpc.teamFlex.myLicences,undefined,'query'),[
        {id:7,courseName:'Stale course',status:'assigned',termMonths:6},
      ]);
      const Page = location.pathname === '/course-pass/claim' ? CoursePassClaim :
        location.pathname === '/account' ? Account : PurchaseSuccess;
      createRoot(document.getElementById("root")).render(
        <trpc.Provider queryClient={cache} client={client}>
          <QueryClientProvider client={cache}><Page /></QueryClientProvider>
        </trpc.Provider>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "billing-fixture", setup(b) {
      b.onResolve({ filter: /^@\// }, args => Object.hasOwn(modules,args.path) ? {path:args.path,namespace:"fixture"} : undefined);
      b.onLoad({ filter: /.*/, namespace:"fixture" }, args => ({loader:"tsx",contents:modules[args.path], resolveDir:process.cwd()}));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi,"<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({executablePath});
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(path: string, scenario: "loaded" | "hold" | "offline" | "mismatch" | "claim" | "edition" | "distribution", run: (page: Page) => Promise<void>, beforeVisit?: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5500);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(scenario => {
      const w = window as any;
      w.owner = "a";
      w.seedOldPass = scenario === "hold";
      w.events = [];
      w.licenceStatus = scenario === "claim" ? "invited" : "assigned";
      w.fetch = async (url: string) => {
        const paths = decodeURIComponent(new URL(url,location.href).pathname.split("/").pop()!).split(",");
        const owner = w.owner;
        const email = owner + "@example.test";
        const productKey = owner !== "a" ? "us-texas-class-d-water" : scenario === "edition" ? "abc-water-distribution"
          : scenario === "distribution" ? "wpi-class2-water-dist" : "us-class1-water";
        const responses = await Promise.all(paths.map(async path => {
          if (path === "teamFlex.myLicences" && scenario === "hold" && owner === "a") {
            await new Promise(resolve => { w.release = resolve; });
          }
          if (path === "access.auditMyEntitlements" && scenario === "offline") throw new Error("offline");
          if (scenario === "hold" && owner === "a" && (path === "access.auditMyEntitlements" || path === "stripe.verifySession")) {
            await new Promise(resolve => { w.release = resolve; });
          }
          if (path === "teamFlex.claimInvitation" || path === "teamFlex.activateLicence") {
            w.events.push(path);
            w.licenceStatus = path === "teamFlex.claimInvitation" ? "assigned" : "active";
            return {result:{data:{json:{licenceId:1}}}};
          }
          const json =
            path === "teamFlex.getInvitation" ? {licenceId:1, courseName:"First operator pass", termMonths:6} :
            path === "teamFlex.myLicences" ? [{
              id: owner === "a" ? 1 : 2, courseName: owner === "a" ? "First operator pass" : "Second operator pass",
              status: w.licenceStatus, courseKey: productKey, mockExamPath: "/" + productKey + "-mock",
              termMonths: 6, activationDeadline: "2099-01-01T00:00:00Z",
            }] :
            path === "auth.me" ? null :
            path === "dashboardAuth.me" ? { email } :
            path === "access.auditMyEntitlements" ? {
              email: scenario === "mismatch" ? "different@example.test" : email,
              accessibleCourses: [{courseKey: productKey}], purchasedProductKeys: [productKey], isManager: false,
            } :
            path === "stripe.verifySession" ? {
              paid: true, email: owner === "a" ? email : "", productKey: "us-class1-water", requiresSignIn: owner !== "a",
              purchaseCurrent: owner === "a" ? true : null, receiptPurchaseId: owner === "a" ? 17 : undefined,
              fulfillmentPending: false, adsConversion: owner,
            } : path.includes("Subscriptions") ? {subscriptions: [],unlockedExamTypes: []} : {};
          return {result:{data:{json}}};
        }));
        return new Response(JSON.stringify(responses), { headers: { "content-type": "application/json" } });
      };
    }, scenario);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({body:html,contentType:"text/html"}) : route.abort());
    await beforeVisit?.(page);
    await page.goto("https://echelonpass.com" + path);
    await run(page);
  } finally {
    await page.close();
    expect(errors).toEqual([]);
  }
}
async function switchUser(page: Page, persisted: boolean) {
  const immediate = await page.evaluate(persisted => {
    (window as any).owner = "b";
    localStorage.removeItem("echelon_trial_email");
    window.dispatchEvent(persisted ? new PageTransitionEvent("pageshow", {persisted:true}) :
      new StorageEvent("storage", {key:"echelon.identity-change.event", newValue:"a".repeat(32)}));
    return document.body.innerText;
  }, persisted);
  expect(immediate).not.toMatch(/a@example.test|stale@example.test|Receipt 17|Class I Water Treatment Practice Pass/);
}

it("claims the invited Course Pass and waits for explicit activation before showing study links", async () => {
  await fixture("/course-pass/claim?token=" + "a".repeat(64), "claim", async page => {
    await page.getByRole("button", {name: "Claim Course Pass"}).click();
    const activate = page.getByRole("button", {name: "Activate Course"});
    await activate.waitFor();
    expect(await page.getByRole("link", {name: "Take a Mock Exam"}).count()).toBe(0);
    expect(await page.evaluate(() => (window as any).events)).toEqual(["teamFlex.claimInvitation"]);
    await activate.click();
    const mock = page.getByRole("link", {name: "Take a Mock Exam"});
    await mock.waitFor();
    expect(await mock.getAttribute("href")).toBe("/us-class1-water-mock");
    expect(await page.evaluate(() => (window as any).events)).toEqual(["teamFlex.claimInvitation", "teamFlex.activateLicence"]);
  });
}, 20000);

for (const scenario of ["loaded", "hold"] as const) {
  it(`retires Course Pass details and activation controls across session changes (${scenario})`, async () => {
    await fixture("/course-pass/claim", scenario, async page => {
      if (scenario === "hold") {
        await page.waitForFunction(() => !!(window as any).release || document.body.innerText.includes("Stale course"));
      } else await page.getByText("First operator pass", { exact:true }).waitFor();
      expect(await page.locator("body").innerText()).not.toContain("Stale course");
      const immediate = await page.evaluate(persisted => {
        (window as any).owner = "b";
        window.dispatchEvent(persisted ? new PageTransitionEvent("pageshow", {persisted:true}) :
          new StorageEvent("storage", {key:"echelon.identity-change.event",newValue:"b".repeat(32)}));
        return document.body.innerText;
      }, scenario === "hold");
      expect(immediate).not.toMatch(/First operator pass|Stale course|Activate Course/);
      await page.getByText("Second operator pass", {exact:true}).waitFor();
      await page.evaluate(() => (window as any).release?.());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.getByRole("button", {name:"Activate Course"}).waitFor();
      expect(await page.locator("body").innerText()).not.toMatch(/First operator pass|Stale course/);
    });
  }, 20000);
  it(`rechecks the current US pass before showing account details (${scenario})`, async () => {
    await fixture("/account", scenario, async page => {
      if (scenario === "hold") await page.waitForFunction(() => !!(window as any).release);
      else await page.getByText("US Class I Water Treatment Practice Pass", {exact:true}).waitFor();
      expect(await page.locator("body").innerText()).not.toContain("stale@example.test");
      await switchUser(page, scenario === "hold");
      await page.getByText("Texas Class D Water Practice Pass",{exact:true}).waitFor();
      await page.evaluate(() => (window as any).release?.());
      await page.waitForFunction(() => localStorage.getItem("echelon_trial_email") === "b@example.test");
      expect(await page.locator("body").innerText()).not.toMatch(/a@example.test|Class I Water Treatment Practice Pass/);
      expect(await page.locator('a[href^="/us-texas-class-d-water"]').count()).toBeGreaterThan(0);
    });
  }, 20000);
  it(`retires the checkout return including delayed Stripe confirmation (${scenario})`, async () => {
    await fixture("/purchase-success?session_id=cs_fixture", scenario, async page => {
      if (scenario === "hold") await page.waitForFunction(() => !!(window as any).release);
      else {
        await page.getByText("Receipt 17",{exact:true}).waitFor();
        expect(await page.locator("body").innerText()).toContain("Set your exam date");
        expect(await page.locator("body").innerText()).toContain("How did you hear about Echelon Institute?");
      }
      await switchUser(page, scenario === "loaded");
      await page.getByText("Sign in with your checkout email to get your receipt").waitFor();
      await page.evaluate(() => (window as any).release?.());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      expect(await page.locator("body").innerText()).not.toMatch(/a@example.test|Receipt 17|Set your exam date|How did you hear/);
      expect(await page.evaluate(() => localStorage.getItem("echelon_trial_email"))).toBeNull();
      if (scenario === "hold") expect(await page.evaluate(() => (window as any).events)).toEqual(["b"]);
    });
  }, 20000);
}
it.each(["offline","mismatch"] as const)("offers recovery instead of an empty account during %s", async scenario => {
  await fixture("/account", scenario, async page => {
    await page.getByRole("button",{name:"Check again"}).waitFor();
    expect(await page.locator("body").innerText()).not.toMatch(/No active passes|Browse Practice Passes|a@example.test|Class I Water Treatment Practice Pass/);
  });
}, 20000);

it("keeps receipt practice tools inside the card at tablet widths and clears them on account switch", async () => {
  await fixture("/account?billing=personal&country=US&state=NH&billingCourse=abc-water-distribution", "edition", async page => {
    const actions = page.locator(".pass-actions");
    await actions.getByRole("link", { name: /Formulas/ }).waitFor();
    const links = actions.getByRole("link");
    const guide = "/us/courses?state=NH&stream=water-distribution&lesson=abc-water-distribution";
    const scope = "abc-water-distribution?country=US&state=NH";
    const tools = [`/us/practice/${scope}`, `/us/mock/${scope}`, `/us/flashcards/${scope}`,
      `/us/formula/${scope}&course=abc-water-distribution`];
    expect(await links.count()).toBe(5);
    expect(await actions.getByRole("link", { name: "New Hampshire study guide" }).getAttribute("href")).toBe(guide);
    expect((await links.evaluateAll(items => items.map(item => item.getAttribute("href")))).sort())
      .toEqual([...tools, guide].sort());
    for (const width of [320, 601, 640, 675, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const clipped = await links.evaluateAll(items => items.filter(item => {
        const card = item.closest(".account-card")!.getBoundingClientRect();
        const link = item.getBoundingClientRect();
        return link.right > card.right + 1 || link.left < card.left - 1;
      }).map(item => item.textContent));
      expect(clipped, `clipped pass actions at ${width}px`).toEqual([]);
    }
    await switchUser(page, false);
    await page.locator('a[href="/us-texas-class-d-water"]').first().waitFor();
    expect(await actions.locator('a[href*="state=NH"]').count()).toBe(0);
  });
});

it.each([
  { key: "us-class1-water", path: "/account?country=US&state=MO", scenario: "loaded" },
  { key: "wpi-class2-water-dist", path: "/account?billing=personal&country=US&state=MO&billingCourse=wpi-class2-water-dist", scenario: "distribution" },
] as const)("refreshes $key study links on the open account at midnight Central", async ({ key, path, scenario }) => {
  await fixture(path, scenario, async page => {
    const actions = page.locator(".pass-actions");
    const links = actions.getByRole("link");
    const hrefs = () => links.evaluateAll(items => items.map(a => a.getAttribute("href")));
    await links.first().waitFor();
    const before = await hrefs();
    expect(before).toHaveLength(4);
    expect(before).toContain(`/${key}-mock${scenario === "loaded" ? "" : "?country=US"}`);
    for (const href of before) expect(href).not.toContain("state=MO");
    const card = await actions.elementHandle();
    await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const formula = scenario === "loaded" ? "formulas-us-class1" : "formulas-wpi-class2";
    const expected = [
      `/${key}?country=US&state=MO`, `/${key}-mock?country=US&state=MO`,
      `/${key}-flashcards?country=US&state=MO`, `/${formula}?course=${key}&country=US&state=MO`,
    ];
    await expect.poll(hrefs).toEqual(expected);
    expect(await card!.evaluate(node => node.isConnected)).toBe(true);
  }, page => page.clock.setFixedTime(new Date("2027-01-01T05:59:59Z")));
});
