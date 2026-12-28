import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { existsSync, readFileSync } from "node:fs";

const code = "a".repeat(32);
let browser: Browser;
let script: string;
const styles = readFileSync(new URL("./ReferralOffer.css", import.meta.url), "utf8");

// Browser-level checks with no network, messages, purchase or identity changes.
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
      import {captureReferral} from "@/lib/referralOffer";
      import {SiteLanguageProvider} from "@/lib/siteLanguage";
      import {ReferralOffer} from "@/components/adoption/ReferralOffer";
      import UsCoursePurchase from "@/components/UsCoursePurchase";
      import QcCoursePurchase from "@/components/QcCoursePurchase";
      const query = new URLSearchParams(location.search);
      window.key = query.get("usProduct") ?? "us-ww-treatment";
      captureReferral();
      createRoot(document.getElementById("root")).render(
        <QueryClientProvider client={new QueryClient()}><SiteLanguageProvider initial={window.fr?"fr":"en"}>
          <ReferralOffer>
            {window.fr ? <QcCoursePurchase courseKey="qc-opa"/> : <UsCoursePurchase courseKey={window.key} stateCode={query.get("state") ?? "NY"}/>}
          </ReferralOffer>
        </SiteLanguageProvider></QueryClientProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "mock-offer", setup(b) {
      b.onResolve({filter: /^@\/_core\/hooks\/useAuth$/}, a => ({path:a.path,namespace:"auth-fixture"}));
      b.onLoad({filter: /.*/,namespace:"auth-fixture"},()=>({loader:"js",contents:'export const useAuth=()=>({user:null,loading:false});'}));
      b.onResolve({filter: /^@\/lib\/trpc$/}, a => ({path:a.path, namespace:"mock"}));
      b.onLoad({filter: /.*/,namespace:"mock"}, () => ({loader:"js", contents: `
        const method = mutate => ({useMutation: () => ({mutate})});
        window.events=[];
        const client={stripe:{checkAccess:{query:async()=>({hasAccess:false})}}};
        export const trpc = {
          useUtils:()=>({client}),
          referral: {
            check: method((input,handler) => {window.events.push(['check',input]); handler.onSuccess({status:window.offer});}),
            requestCode: method((input,handler) => {window.events.push(['request',input.locale]);handler.onSuccess({sent:true});}),
            verifyCode: method((input,handler) => {
              if(input.otp!=='000123')return handler.onError({data:{code:'UNAUTHORIZED'}});
              if (!window.blockProof) window.offer='available';handler.onSuccess({verified:true});
            }),
            dismiss: method(() => window.events.push(['dismiss'])),
          },
          stripe:{
            getCommercialAvailability:{useQuery:()=>({data:{products:[{key:window.fr?'qc-opa':window.key}]}})},
            checkAccess:{useQuery:()=>({data:{hasAccess:false},refetch:()=>{window.rechecks=(window.rechecks||0)+1;}})},
            createCheckoutSession:{useMutation: opts=>({isPending:false,mutate:input=>{
              window.events.push(['checkout',input]);
              if (window.conflict) opts.onError({data:{code:"CONFLICT"}},input);
            }})},
          }
        };`}));
    }}],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined});
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function mount(path: string, offer: string, fr = false, storage = true) {
  const page = await browser.newPage({ viewport: { width: 320, height: 760 } });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({contentType:"text/html",body:'<!doctype html><style>*{box-sizing:border-box}</style><div id="root"></div>'}) : route.abort());
  await page.goto((fr ? "https://echeloninstitute.ca" : "https://echelonpass.com") + path);
  await page.evaluate(({offer, fr, storage}) => {
    Object.assign(window, {offer, fr});
    if (!storage) Object.defineProperty(window, "sessionStorage", {get(){ throw new Error("unavailable"); }});
  }, {offer, fr, storage});
  await page.addStyleTag({ content: styles });
  await page.addScriptTag({ content: script });
  return page;
}
const events = (page: Page) => page.evaluate(() => (window as any).events);
const ny = "/us/courses?country=US&state=NY";
const link = "#ref=" + code;
const standard = {productKey:"us-ww-treatment",studyState:"NY",utmSource:"us-course-catalogue"};

describe("referral handoff", {timeout: 20_000}, () => {
  it("applies the shared course’s US discount and carries the selected state into referral checkout", async () => {
    const key = "wpi-class3-water-coll";
    const page = await mount("/us/courses?country=US&state=OR&usProduct=" + key + link, "available");
    try {
      await page.getByRole("button", {name:"Buy course pass · US$169"}).click();
      expect(await page.locator("body").innerText()).not.toContain("CA$");
      expect(await events(page)).toContainEqual(["checkout", { productKey: key, studyState: "OR", referralCode: code, utmSource: "us-course-catalogue" }]);
    } finally { await page.close(); }
  });

  it("strips the fragment before analytics, retains study context and verifies without starting a payment", async () => {
    const page = await mount(ny + link, "sign_in");
    try {
      await page.getByRole("button", {name:"Verify my email"}).click();
      expect(new URL(page.url()).search).toBe("?country=US&state=NY");
      expect(new URL(page.url()).hash).toBe("");
      expect(await events(page)).toEqual([["check",{code}]]);
      await page.getByLabel("Checkout email").fill("new.operator@example.test");
      await page.getByRole("button", {name:"Send code"}).click();
      await page.getByLabel("Six-digit code").fill("000000");
      await page.getByRole("button", {name:"Verify code"}).click();
      expect(await page.getByRole("alert").innerText()).toContain("invalid");
      await page.getByLabel("Six-digit code").fill("000123");
      await page.getByRole("button", {name:"Verify code"}).click();
      const buy = page.getByRole("button",{name:"Buy course pass · US$69"});
      await buy.waitFor();
      expect(await events(page)).toEqual([["check",{code}],["request","en"],["check",{code}]]);
      expect(await page.evaluate(() => Object.values(sessionStorage))).toEqual([code]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await buy.click();
      expect((await events(page)).at(-1)).toEqual(["checkout",{...standard,referralCode:code}]);
    } finally { await page.close(); }
  });

  it("retains the offer when opening the catalogue and explains a blocked verification cookie", async () => {
    const page = await mount("/" + link, "sign_in");
    try {
      await page.locator(".referral-banner").getByText(/first individual exam pass/).waitFor();
      await page.goto("https://echelonpass.com" + ny);
      await page.evaluate(() => Object.assign(window, {offer: "sign_in", blockProof: true}));
      await page.addScriptTag({ content: script });
      await page.getByRole("button", {name:"Verify my email"}).click();
      await page.getByLabel("Checkout email").fill("new.operator@example.test");
      await page.getByRole("button", {name:"Send code"}).click();
      await page.getByLabel("Six-digit code").fill("000123");
      await page.getByRole("button", {name:"Verify code"}).click();
      await page.getByText(/Allow cookies/).waitFor();
      expect(await events(page)).toEqual([["check",{code}],["request","en"],["check",{code}]]);
      await page.getByRole("button", { name:"Remove offer" }).click();
      await page.getByRole("button",{ name:"Buy course pass · US$79" }).click();
      expect((await events(page)).at(-1)).toEqual(["checkout",standard]);
    } finally { await page.close(); }
  });

  it("shows French Canadian pricing when session storage is unavailable", async () => {
    const page = await mount("/quebec" + link, "available", true, false);
    try {
      await page.getByRole("button", {name:"Acheter le cours · CA$89"}).click();
      expect((await events(page)).at(-1)).toEqual(["checkout",{
        productKey:"qc-opa",utmSource:"quebec-catalogue",locale:"fr",referralCode:code,
      }]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally { await page.close(); }
  });

  it("explains pending checkout and requires a new deliberate tap after removal", async () => {
    const page = await mount(ny + link, "available");
    try {
      await page.evaluate(() => { (window as any).conflict = true; });
      await page.getByRole("button", {name:"Buy course pass · US$69"}).click();
      await page.getByText(/checkout is already open/).waitFor();
      expect(await page.evaluate(() => (window as any).rechecks)).toBe(1);
      expect(await page.getByRole("button", {name:/Buy course pass/}).isDisabled()).toBe(true);
      await page.getByRole("button", {name:"Remove offer"}).click();
      expect((await events(page)).at(-1)).toEqual(["dismiss"]);
      expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
      await page.getByRole("button", {name:"Buy course pass · US$79"}).click();
      expect((await events(page)).at(-1)).toEqual(["checkout", standard]);
    } finally { await page.close(); }
  });

  it.each(["unavailable", "ineligible"])("keeps standard checkout usable when %s", async status => {
    const page = await mount(ny + link, status);
    try {
      await page.getByText(/Regular prices apply/).waitFor();
      await page.getByRole("button", {name:"Buy course pass · US$79"}).click();
      expect(await events(page)).toEqual([["check",{code}],["checkout", standard]]);
    } finally { await page.close(); }
  });

  it.each(["&ref=" + code, link + "&ref=" + code,"#crew=" + code])("leaves other links and ambiguous referrals out of checkout (%s)", async suffix => {
    const page = await mount(ny + suffix, "available");
    try {
      await page.getByRole("button",{name:"Buy course pass · US$79"}).click();
      expect(await events(page)).toEqual([["checkout",standard]]);
      if (suffix.startsWith("#crew")) expect(new URL(page.url()).hash).toBe(suffix);
    } finally { await page.close(); }
  });
});
