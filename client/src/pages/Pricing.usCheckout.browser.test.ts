import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

let browser: Browser;
let script: string;

// Exercise the real routing, pricing picker and checkout button. No remote
// resources, live Stripe session, or real access checks enter this fixture.
beforeAll(async () => {
  const fixture: Record<string, string> = {
    "@/components/LandingNav": "export default () => null",
    "@/components/SiteFooter": "export default () => null",
    "@/components/CheckoutContactModal": "export default () => null",
    "@/components/NotifyModal": "export default () => null",
    "@/_core/hooks/useAuth": "export const useAuth=()=>({isAuthenticated:false})",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{}",
    "@/lib/marketingAnalytics": "export const getMarketingAttribution=()=>({source:'direct',device:'mobile'})",
    "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=>undefined",
    "@/lib/trpc": `
      import {useState} from "react";
      const empty={useQuery:()=>({})};
      const mutateNothing={useMutation:()=>({mutate(){}})};
      export const trpc={funnelAnalytics:{track:mutateNothing},stripe:{
        getMySubscriptions:empty,getMySubscriptionsForEmailSession:empty,
        createSubscriptionCheckout:mutateNothing,
        getCommercialAvailability:{useQuery:()=>{
          const cached=window.statusFlag==="inventory-cached-error";
          const [failed,setFailed]=useState(cached || window.statusFlag==="inventory-error");
          const empty=window.statusFlag==="inventory-empty";
          return {
            data:failed && !cached?undefined:{products:empty?[]:["us-class1-water","us-class1-water-dist","us-texas-class-d-water","wpi-class1-water","wpi-class1-water-dist","wpi-class2-water-dist","wpi-class3-water"].map(key=>({key,questionCount:200}))},
            isError:failed, isLoading:false, isFetching:false, refetch:()=>{window.retries=(window.retries||0)+1;setFailed(false);}
          };
        }},
        checkAccess:{useQuery:({examType})=>{
          const [failed,retry]=useState(window.statusFlag==="access-error");
          return {isError:failed, refetch:()=>retry(false),data:{hasAccess:examType===window.owned}};
        }},
        createCheckoutSession:{useMutation:opts=>({mutate:input=>{
          window.calls.push(input);
          window.fail=()=>opts.onError(new Error("fixture"));
        }})}
      }};`,
  };
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: {".css": "empty"},
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import Pricing from "./client/src/pages/Pricing";
      import {SiteLanguageProvider} from "@/lib/siteLanguage";
      createRoot(document.getElementById("root")).render(<SiteLanguageProvider><Pricing /></SiteLanguageProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-pricing", setup(builder) {
      builder.onResolve({filter: /^@\//}, args => args.path in fixture ? {path: args.path, namespace: "fixture"} : undefined);
      builder.onLoad({filter: /.*/, namespace: "fixture"}, args => ({loader: "js", contents: fixture[args.path], resolveDir: process.cwd()}));
    }}],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined});
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function mount(page: Page, url: string, statusFlag = "", owned = "") {
  page.setDefaultTimeout(4000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({contentType: "text/html", body: '<!doctype html><style>*{box-sizing:border-box}</style><div id="root"></div>'})
    : route.abort());
  await page.goto(url);
  await page.evaluate(({ statusFlag, owned }) => {
    localStorage.setItem("echelon_province", "ns");
    Object.assign(window, { statusFlag, owned, calls: [] });
  }, { statusFlag, owned });
  await page.addScriptTag({content: script});
  await page.locator("#individual-course-picker").waitFor();
}

const calls = (page: Page) => page.evaluate(() => (window as any).calls);

describe("US individual pricing checkout", {timeout: 20_000}, () => {
  it("offers the local study path beside the unmatched New York pass on mobile", async () => {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    try {
      await mount(page, "https://echelonpass.com/pricing?country=US&state=NY&product=wpi-class3-water");
      const fit = page.locator('[data-course-fit="unconfirmed"]');
      await fit.waitFor();
      expect(await fit.textContent()).toContain("No confirmed exam match for this pass in New York.");
      expect(await fit.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
      expect(await page.getByRole("button", { name: "Buy course pass · US$179" }).isEnabled()).toBe(true);
      expect(await calls(page)).toEqual([]);
      await page.getByRole("link", { name: "Check New York study options" }).click();
      await page.waitForURL("https://echelonpass.com/us/courses?state=NY&stream=water-treatment&usProduct=ny-water-treatment#course-prices");
    } finally { await page.close(); }
  });

  it.each([
    ["us-class1-water", ""],
    ["wpi-class2-water-dist", "&province=BC"],
  ])("keeps Missouri when reopening the %s pricing link after cancelling checkout", async (productKey, suffix) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
      await mount(page, `https://echelonpass.com/pricing?product=${productKey}&country=US&state=MO${suffix}`);
      expect(await page.evaluate(() => document.referrer)).toBe("");
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      expect(await calls(page)).toMatchObject([{ productKey, studyState: "MO" }]);
    } finally { await page.close(); }
  });

  it.each(["course", "product"])("shows the price and buy button first when a %s link names the course", async parameter => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await mount(page, `https://echeloninstitute.ca/pricing?${parameter}=wpi-class1-water&province=BC`);
      expect(await page.locator("#individual-course-picker").inputValue()).toBe("wpi-class1-water");
      const buy = page.getByRole("button", { name: /^Get .*Pass/ }).first();
      await buy.waitFor();
      expect(await buy.evaluate(el => { const box = el.getBoundingClientRect(); return box.top > 0 && box.bottom <= window.innerHeight; })).toBe(true);
    } finally { await page.close(); }
  });

  it("starts at the top of the page when no course was chosen", async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await mount(page, "https://echeloninstitute.ca/pricing?province=BC");
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    } finally { await page.close(); }
  });

  it("takes a bookmarked Canadian pass to the same product on the Canadian site only after a click", async () => {
    const page = await browser.newPage();
    try {
      await mount(page, "https://echelonpass.com/pricing?product=wpi-class1-water-dist&state=WA");
      const picker = page.locator("#individual-course-picker");
      expect(await picker.inputValue()).toBe("");
      expect(await picker.locator('option[value="wpi-class1-water-dist"]').count()).toBe(0);
      expect(await picker.locator('option[value="us-class1-water-dist"]').count()).toBe(1);
      expect(await calls(page)).toEqual([]);
      const recovery = page.getByRole("link", {name: "View this WPI pass on our Canadian site"});
      await recovery.click();
      await page.waitForURL("https://echeloninstitute.ca/pricing?product=wpi-class1-water-dist&province=BC");
      // Navigation is served by mount's offline route. Start the same fixture on the new origin.
      await page.evaluate(() => { Object.assign(window, {calls: []}); });
      await page.addScriptTag({content: script});
      expect(await picker.inputValue()).toBe("wpi-class1-water-dist");
      expect(await picker.locator("option:checked").innerText()).toContain("CA$149");
      expect(await recovery.count()).toBe(0);
      expect(await calls(page)).toEqual([]);
    } finally { await page.close(); }
  });

  it.each([
    ["https://echelonpass.com/pricing?state=TX", "us-texas-class-d-water", "US$129", "TX"],
    ["https://echelonpass.com/pricing?country=US&state=WA", "wpi-class3-water", "US$179", "WA"],
  ])("opens checkout only for the chosen course at %s", async (url, productKey, price, state) => {
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    try {
      await mount(page, url);
      const picker = page.locator("#individual-course-picker");
      await picker.selectOption(productKey);
      const buy = page.getByRole("button", {name: "Buy course pass · " + price});
      await buy.waitFor();
      expect(new URL(page.url()).searchParams.get("state")).toBe(state);
      expect(await calls(page)).toEqual([]);
      await buy.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
      const first = await calls(page);
      expect(first).toHaveLength(1);
      expect(first[0]).toMatchObject({productKey, analyticsContext: {province: "unknown"}});
      expect(first[0]).not.toHaveProperty("currency");
      expect(first[0].province).toBeUndefined();
      await page.evaluate(() => (window as any).fail());
      await page.getByRole("alert").waitFor();
      await buy.click();
      expect(await calls(page)).toHaveLength(2);
      await page.evaluate(() => (window as any).fail());
      await picker.selectOption("");
      await expect.poll(() => buy.count()).toBe(0);
      const query = new URL(page.url()).searchParams;
      expect(query.get("country")).toBe("US");
      expect(query.get("state")).toBe(state);
      expect(query.has("product")).toBe(false);
    } finally { await page.close(); }
  });

  it.each([
    ["https://echeloninstitute.ca/pricing?country=US&state=WA&product=wpi-class3-water", "https://echelonpass.com/pricing?product=wpi-class3-water&country=US&state=WA", "US$179"],
    ["https://echelonpass.com/pricing?province=AB&product=wpi-class3-water", "https://echeloninstitute.ca/pricing?product=wpi-class3-water&province=AB", "CA$249"],
    ["https://echeloninstitute.ca/pricing?country=US&state=TX&product=us-texas-class-d-water", "https://echelonpass.com/pricing?product=us-texas-class-d-water&country=US&state=TX", "US$129"],
  ])("uses a clean link when the selected offer belongs on another site at %s", async (url, expected, price) => {
    const page = await browser.newPage();
    try {
      await mount(page, url + "&token=private&next=private");
      expect(await page.locator("#individual-course-picker option:checked").innerText()).toContain(price);
      const link = page.getByRole("link", { name: /Continue on the .* site/ });
      expect(await link.getAttribute("href")).toBe(expected);
      expect(await page.getByRole("button", {name: /Buy course pass/}).count()).toBe(0);
      expect(await calls(page)).toEqual([]);
      await link.click();
      await page.waitForURL(expected);
    } finally { await page.close(); }
  });

  it.each([
    ["Canada", "https://echeloninstitute.ca/pricing?province=BC", 390, 844], ["Canada", "https://echeloninstitute.ca/pricing?province=BC", 1280, 900],
    ["the US", "https://echelonpass.com/pricing?country=US&state=WA", 390, 844], ["the US", "https://echelonpass.com/pricing?country=US&state=WA", 1280, 900],
  ] as const)("says beside the price list in %s that courses could not be checked, and recovers (%s, %i wide)", async (_, url, width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    try {
      await mount(page, url, "inventory-error");
      const list = page.getByRole("region", { name: /^Prices for/ });
      const alert = list.getByRole("alert");
      await alert.waitFor();
      expect(await alert.textContent()).toContain("We could not check which courses are open for purchase.");
      expect(await page.getByText("No course is currently open for purchase").count()).toBe(0);
      expect(await page.locator(".pricing-trust-caption").textContent()).toContain("Course availability could not be verified");
      // Prices stay readable. Nothing looks clickable that would do nothing you can see.
      const course = list.getByRole("button", { name: /Class (III|3)|Class III/ }).first();
      expect(await course.isDisabled()).toBe(true);
      const before = page.url();
      await course.click({ force: true });
      expect(page.url()).toBe(before);
      expect(await page.getByRole("button", { name: /Buy course pass|^Get .*Pass/ }).count()).toBe(0);

      await alert.getByRole("button", { name: "Try again" }).click();
      await alert.waitFor({ state: "detached" });
      expect(await page.evaluate(() => (window as any).retries)).toBe(1);
      expect(await course.isEnabled()).toBe(true);
      expect(await page.locator(".pricing-trust-caption").textContent()).toContain("verified questions across");
      await course.click();
      await page.waitForURL(/product=wpi-class3-water/);
      const buy = page.getByRole("button", { name: /Buy course pass|^Get .*Pass/ }).first();
      await buy.waitFor();
      expect(await calls(page)).toEqual([]);
    } finally { await page.close(); }
  });

  it.each([
    ["en-CA", "Course availability could not be verified", "No course is currently open for purchase", "verified questions across"],
    ["fr-CA", "La disponibilité des cours n’a pas pu être vérifiée", "Aucun cours n’est actuellement offert à l’achat", "questions validées dans"],
  ])("distinguishes a failed refresh with cached prices from a confirmed empty list in %s", async (locale, unavailable, empty, verified) => {
    const url = "https://echeloninstitute.ca/pricing?province=BC&product=wpi-class1-water";
    const page = await browser.newPage({ locale });
    try {
      await mount(page, url, "inventory-cached-error");
      const caption = page.locator(".pricing-trust-caption");
      const alert = page.locator(".pricing-price-alert");
      await alert.waitFor();
      expect(await caption.textContent()).toContain(unavailable);
      expect(await page.getByText(empty).count()).toBe(0);
      expect(await page.getByText(verified).count()).toBe(0);
      expect(await page.locator("#individual-course-picker").inputValue()).toBe("");
      await alert.getByRole("button").click();
      await alert.waitFor({ state: "detached" });
      expect(await caption.textContent()).toContain(verified);
      expect(await page.locator("#individual-course-picker").inputValue()).toBe("wpi-class1-water");
      expect(await calls(page)).toEqual([]);
    } finally { await page.close(); }

    const emptyPage = await browser.newPage({ locale });
    try {
      await mount(emptyPage, url, "inventory-empty");
      expect(await emptyPage.locator(".pricing-trust-caption").textContent()).toContain(empty);
      expect(await emptyPage.locator(".pricing-price-alert").count()).toBe(0);
      expect(await calls(emptyPage)).toEqual([]);
    } finally { await emptyPage.close(); }
  });

  it.each(["owned", "access-error", "inventory-error"])("blocks duplicate or unverified US checkout on %s", async flag => {
    const page = await browser.newPage();
    try {
      await mount(page, "https://echelonpass.com/pricing?product=us-class1-water&state=WA", flag, flag === "owned" ? "us-class1-water" : "");
      const buy = page.getByRole("button", {name: /Buy course pass/});
      expect(await buy.count()).toBe(0);
      if (flag === "owned") {
        expect(await page.getByRole("link", {name: /Open course/}).getAttribute("href")).toBe("/us-class1-water?country=US&state=WA");
      } else if (flag === "access-error") {
        await page.getByRole("button", {name: "Check access again"}).click();
        await buy.waitFor();
      } else {
        await page.getByText(/We could not check course availability/).waitFor();
      }
      expect(await calls(page)).toEqual([]);
    } finally { await page.close(); }
  });
});
