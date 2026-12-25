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
      import Account from '@/pages/Account';
      import PurchaseSuccess from '@/pages/PurchaseSuccess';
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
      cache.setQueryData(getQueryKey(trpc.dashboardAuth.me, undefined, 'query'),{email:'stale@example.test'});
      cache.setQueryData(getQueryKey(trpc.access.auditMyEntitlements,undefined,'query'),{
        email:'stale@example.test', accessibleCourses:[{courseKey:'class1-water'}],purchasedProductKeys:['class1-water'],
      });
      const Page = location.pathname === '/account' ? Account : PurchaseSuccess;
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

async function fixture(path: string, scenario: "loaded" | "hold" | "offline" | "mismatch", run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5500);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(scenario => {
      const w = window as any;
      w.owner = "a";
      w.events = [];
      w.fetch = async (url: string) => {
        const paths = decodeURIComponent(new URL(url,location.href).pathname.split("/").pop()!).split(",");
        const owner = w.owner;
        const email = owner + "@example.test";
        const productKey = owner === "a" ? "us-class1-water" : "us-texas-class-d-water";
        const responses = await Promise.all(paths.map(async path => {
          if (path === "access.auditMyEntitlements" && scenario === "offline") throw new Error("offline");
          if (scenario === "hold" && owner === "a" && (path === "access.auditMyEntitlements" || path === "stripe.verifySession")) {
            await new Promise(resolve => { w.release = resolve; });
          }
          const json =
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

for (const scenario of ["loaded", "hold"] as const) {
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
