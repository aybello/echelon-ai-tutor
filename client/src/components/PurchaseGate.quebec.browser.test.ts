import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const fixture: Record<string, string> = {
    "@/_core/hooks/useAuth": "export const useAuth=()=>({isAuthenticated:false,user:null,loading:false});",
    "@/hooks/useGeoRegion": "export const useGeoRegion=()=>({isUS:false});",
    "@/lib/previewMode": "export const isPreviewModeActive=()=>window.previewMode===true;",
    "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=>undefined;",
    "@/lib/marketingAnalytics": "export const getMarketingAttribution=()=>({});",
    "@/lib/trpc": `import {useMutation} from '@tanstack/react-query';
      import {useState} from 'react';
      export const trpc={useUtils:()=>({client:{stripe:{checkAccess:{query:async input=>{window.calls.push({input,options:{enabled:true}});if(window.pending)return new Promise(()=>{});if(window.incomplete)return {hasAccess:true};return {hasAccess:window.allowed,recoveryOwner:window.allowed?'a'.repeat(64):undefined};}}}}}),quiz:{getBankMeta:{useQuery:input=>{
        window.lastMeta=input;
        return window.metaPlaceholder ? {isPlaceholderData:true,data:{totalQuestions:1609}}
          : {data:{totalQuestions:input.usPractice?717:250}};
      }}},stripe:{createCheckoutSession:{useMutation:options=>useMutation({...options,mutationFn:input=>{window.checkouts.push(input);return new Promise((resolve,reject)=>{window.finishCheckout=()=>resolve({url:window.checkoutUrl||'https://checkout.echelon.test/synthetic'});window.failCheckout=()=>reject(Object.assign(new Error('synthetic'),{data:{code:'CONFLICT'}}));});}})},checkAccess:{useQuery:(input,options)=>{if(options.enabled)window.lastCheck=input;const [confirmed,confirm]=useState(false);if(window.confirmAfterConflict)return {data:{hasAccess:confirmed},refetch:()=>confirm(true)};return window.accessResult??{data:options.enabled?{hasAccess:window.allowed}:undefined,isLoading:window.pending};}}}};`,
  };
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React,{useCallback,useLayoutEffect,useMemo,useState} from 'react';import {createRoot} from 'react-dom/client';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import {ReferralContext} from './client/src/components/adoption/ReferralCheckout';import PurchaseGate from './client/src/components/PurchaseGate';const client=new QueryClient({defaultOptions:{mutations:{retry:false}}});const root=createRoot(document.getElementById('root'));window.unmountGate=()=>root.unmount();window.mutationStatuses=()=>client.getMutationCache().getAll().map(m=>m.state.status);function Fixture(){const [code,setCode]=useState(window.withReferral?'synthetic-referral':null);const [status,setStatus]=useState('available');const report=useCallback(status=>{window.referralReports.push(status);setStatus(status);},[]);const remove=useCallback(()=>setCode(null),[]);window.setReferralCode=code=>{setCode(code);setStatus('available');};useLayoutEffect(()=>{window.committedReferral={code,status};},[code,status]);const referral=useMemo(()=>code?{code,status,remove,verify:()=>{},retry:()=>{},report}:null,[code,status,remove,report]);return <ReferralContext.Provider value={referral}><PurchaseGate examType={window.course} productKey={window.course} freeAccess={window.freeAccess}><p>Contenu payé vérifié</p></PurchaseGate></ReferralContext.Provider>};root.render(<QueryClientProvider client={client}><Fixture/></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-paid-gate", setup(b) {
      b.onResolve({ filter: /^@\// }, a => a.path in fixture ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "js", resolveDir: process.cwd(), contents: fixture[a.path] }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });
describe("paid courses without a local email", () => {
  it.each([
    ["mi-wastewater-treatment", true, false],
    ["pa-water-treatment", false, false],
    ["nc-water-treatment", true, true],
    ["us-class1-water", false, true],
    ["class1-water", false, false],
    ["class1-water", false, true],
    ["oit", false, false],
    ["wpi-class2-water", false, false],
  ] as const)("checks server access for %s with no email hint", async (course, token, pending) => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/us");
      await page.evaluate(({ course, token, pending }) => {
        Object.assign(window, { course, allowed: true, pending, calls: [] });
        if (token) localStorage.setItem("echelon_access_token", "synthetic-signed-restore");
      }, { course, token, pending });
      await page.addScriptTag({ content: script });
      await page.getByText(pending ? "Checking your course access…" : "Contenu payé vérifié", { exact: true }).waitFor({ timeout: 4000 });
      expect(await page.getByText("Contenu payé vérifié", { exact: true }).count()).toBe(pending ? 0 : 1);
    } finally { await page.close(); }
  });
});

it.each([
  [{ fetchStatus: "paused", data: { hasAccess: false } }, "Checking your course access…"],
  [{ isFetching: true, data: { hasAccess: false } }, "Checking your course access…"],
  [{ data: {} }, "We couldn’t verify your course access."],
] as const)("keeps the US paywall closed until access is verified %j", async (accessResult, message) => {
  const page = await browser.newPage();
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  try {
    await page.goto("https://echelonpass.com/wpi-class3-water?country=US&state=WA");
    await page.evaluate(result => { Object.assign(window, { course: "wpi-class3-water", accessResult: result, checkouts: [] }); }, accessResult);
    await page.addScriptTag({ content: script });
    await page.locator("#root > *").first().waitFor({ state: "attached" });
    expect(await page.locator("#root").innerText()).toContain(message);
    expect(await page.getByText("Contenu payé vérifié", { exact: true }).count()).toBe(0);
    expect(await page.evaluate(() => (window as any).checkouts)).toEqual([]);
  } finally { await page.close(); }
});

it("rechecks the US paywall after a conflict before showing course content", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  try {
    await page.goto("https://echelonpass.com/wpi-class3-water?country=US&state=WA");
    await page.evaluate(() => { Object.assign(window, { course: "wpi-class3-water", confirmAfterConflict: true, checkouts: [] }); });
    await page.addScriptTag({ content: script });
    const buy = page.getByRole("button", { name: /Buy 12-Month Exam Pass/ });
    await buy.click();
    await page.waitForFunction(() => !!(window as any).failCheckout);
    await page.evaluate(() => (window as any).failCheckout());
    await buy.waitFor({ state: "detached" });
    await page.getByText("Contenu payé vérifié", { exact: true }).waitFor();
    expect(await buy.count()).toBe(0);
    expect(await page.evaluate(() => (window as any).checkouts)).toHaveLength(1);
  } finally { await page.close(); }
});

it.each([[true, false], [false, false], [true, true]] as const)(
  "scopes token and question counts at checkout (US: %s, placeholder inventory: %s)", async (us, metaPlaceholder) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  try {
    await page.goto(us ? "https://echelonpass.com/wpi-class3-water?country=US&state=WA" : "https://echeloninstitute.ca/wpi-class3-water?province=BC");
    await page.evaluate(metaPlaceholder => {
      Object.assign(window, { course: "wpi-class3-water", allowed: false, checkouts: [], metaPlaceholder });
      localStorage.setItem("echelon_access_token", "synthetic-saved");
    }, metaPlaceholder);
    await page.addScriptTag({ content: script });
    await page.getByRole("button", { name: /Buy 12-Month Exam Pass/ }).click();
    await page.waitForFunction(() => (window as any).checkouts.length === 1);
    expect(await page.evaluate(() => (window as any).lastCheck.accessToken)).toBe("synthetic-saved");
    expect(await page.evaluate(() => (window as any).lastMeta)).toEqual({
      bankKey: "wpi-class3-water", ...(us ? { usPractice: true } : {}),
    });
    const copy = await page.locator("body").innerText();
    expect(copy).not.toContain("1,609");
    if (!metaPlaceholder) expect(copy).toContain(us ? "717 " : "250 ");
    expect(copy).not.toContain(us ? "250 " : "717 ");
    const [checkout] = await page.evaluate(() => (window as any).checkouts);
    expect(checkout.accessToken).toBe(us ? "synthetic-saved" : undefined);
    expect(JSON.stringify(checkout.analyticsContext)).not.toContain("synthetic-saved");
    expect(await page.locator('a[href*="synthetic-saved"]').count()).toBe(0);
  } finally { await page.close(); }
});

describe("Quebec token-only paid gate", () => {
  it("blocks unresolved checkout and retries with the verified token", async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, incomplete: true, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-signed-restore");
      });
      await page.addScriptTag({ content: script });
      await page.waitForFunction(() => (window as any).calls.length > 0);
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      expect(await buy.count()).toBe(0);
      await page.evaluate(() => { (window as any).incomplete = false; });
      await page.getByRole("button", { name: "Vérifier mon accès" }).click();
      await buy.click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      expect(await page.evaluate(() => (window as any).checkouts)).toEqual([expect.objectContaining({
        productKey: "qc-opa", locale: "fr", accessToken: "synthetic-signed-restore",
      })]);
      await page.evaluate(() => {
        localStorage.setItem("echelon_access_token", "changed");
        Array.from(document.querySelectorAll("button")).find(b => b.textContent?.includes("Acheter le cours"))?.click();
      });
      expect(await page.evaluate(() => (window as any).checkouts)).toHaveLength(1);
    } finally { await page.close(); }
  });
  it.each([false, true])("redirects only while the original checkout identity is current (changed: %s)", async changed => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => typeof (window as any).finishCheckout === "function");
      await page.evaluate(changed => {
        if (changed) localStorage.setItem("echelon_access_token", "synthetic-changed");
        (window as any).finishCheckout();
      }, changed);
      if (changed) {
        await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
        expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      } else {
        await page.waitForURL("https://checkout.echelon.test/synthetic");
      }
    } finally { await page.close(); }
  });
  it("revalidates on focus and permits a fresh checkout after stale success", async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      await page.getByRole("button", { name: "Ouverture du paiement…" }).waitFor();
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.waitForFunction(() => (window as any).calls.length >= 2);
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      const retryAlert = page.getByRole("alert");
      await retryAlert.waitFor({ state: "visible" });
      expect(await retryAlert.textContent()).toBe("Votre accès a changé ou doit être revérifié. Veuillez réessayer.");
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 2);
      expect(await page.evaluate(() => (window as any).checkouts[1])).toEqual(expect.objectContaining({
        productKey: "qc-opa", locale: "fr", accessToken: "synthetic-original",
      }));
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForURL("https://checkout.echelon.test/synthetic");
    } finally { await page.close(); }
  });

  it("starts only one checkout for two clicks in the same tick", async () => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await buy.waitFor();
      await buy.evaluate(button => { (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
      await page.waitForFunction(() => (window as any).checkouts.length > 0);
      await page.getByRole("button", { name: "Ouverture du paiement…" }).waitFor();
      expect(await page.evaluate(() => (window as any).checkouts)).toHaveLength(1);
      expect(await page.getByRole("button", { name: "Ouverture du paiement…" }).isDisabled()).toBe(true);
    } finally { await page.close(); }
  });

  it("does not navigate when checkout completes after unmount", async () => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      await page.evaluate(() => { (window as any).unmountGate(); (window as any).finishCheckout(); });
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
    } finally { await page.close(); }
  });

  it.each([false, true])("reports referral errors only for the current identity (changed: %s)", async changed => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [], withReferral: true, referralReports: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      expect(await page.evaluate(() => (window as any).checkouts[0].referralCode)).toBe("synthetic-referral");
      await page.evaluate(changed => {
        if (changed) localStorage.setItem("echelon_access_token", "synthetic-changed");
        (window as any).failCheckout();
      }, changed);
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("error"));
      expect(await page.evaluate(() => (window as any).referralReports)).toEqual(changed ? [] : ["pending"]);
    } finally { await page.close(); }
  });

  it.each(["synthetic-new-referral", null])("does not apply an old checkout error after changing the referral offer to %s", async newCode => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [], withReferral: true, referralReports: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      expect(await page.evaluate(() => (window as any).checkouts[0].referralCode)).toBe("synthetic-referral");
      await page.getByRole("button", { name: "Ouverture du paiement…" }).waitFor();
      await page.evaluate(code => (window as any).setReferralCode(code), newCode);
      await page.waitForFunction(code => (window as any).committedReferral?.code === code, newCode);
      if (newCode) await page.getByText("Rabais de parrainage appliqué.", { exact: false }).waitFor();
      else expect(await page.getByRole("button", { name: "Retirer l’offre" }).count()).toBe(0);
      await page.evaluate(() => (window as any).failCheckout());
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("error"));
      await page.getByRole("button", { name: /Acheter le cours/ }).waitFor();
      expect(await page.evaluate(() => (window as any).referralReports)).toEqual([]);
      expect(await page.evaluate(() => (window as any).committedReferral)).toEqual({ code: newCode, status: "available" });
      expect(await page.getByRole("alert").count()).toBe(0);
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 2);
      const retry = await page.evaluate(() => (window as any).checkouts[1]);
      if (newCode) expect(retry.referralCode).toBe(newCode);
      else expect(retry).not.toHaveProperty("referralCode");
    } finally { await page.close(); }
  });

  it.each([
    ["added", null, "synthetic-new-referral"],
    ["removed", "synthetic-referral", null],
    ["changed", "synthetic-referral", "synthetic-new-referral"],
  ])("rejects a checkout success after the referral is %s and allows recovery", async (_change, initialCode, newCode) => {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(initialCode => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [], withReferral: !!initialCode, referralReports: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      }, initialCode);
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      const first = await page.evaluate(() => (window as any).checkouts[0]);
      if (initialCode) expect(first.referralCode).toBe(initialCode);
      else expect(first).not.toHaveProperty("referralCode");
      await page.getByRole("button", { name: "Ouverture du paiement…" }).waitFor();
      await page.evaluate(code => (window as any).setReferralCode(code), newCode);
      await page.waitForFunction(code => (window as any).committedReferral?.code === code, newCode);
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      const alert = page.getByRole("alert");
      await alert.waitFor({ state: "visible" });
      expect(await alert.textContent()).toMatch(/réessayer/i);
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      expect(await buy.isEnabled()).toBe(true);
      await buy.click();
      await page.waitForFunction(() => (window as any).checkouts.length === 2);
      const retry = await page.evaluate(() => (window as any).checkouts[1]);
      if (newCode) expect(retry.referralCode).toBe(newCode);
      else expect(retry).not.toHaveProperty("referralCode");
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForURL("https://checkout.echelon.test/synthetic");
    } finally { await page.close(); }
  });

  it("restores a usable gate on persisted pageshow after an accepted checkout", async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [], checkoutUrl: "#synthetic-checkout" });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForURL("**/qc-opa#synthetic-checkout");
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      // A same-document synthetic checkout lets us model a BFCache pageshow without a real payment navigation.
      await page.evaluate(() => {
        history.replaceState(null, "", "/quebec/cartes/qc-opa");
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      await page.waitForFunction(() => (window as any).calls.length >= 2);
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await buy.waitFor({ state: "visible" });
      expect(await buy.isEnabled()).toBe(true);
      await buy.click();
      await page.waitForFunction(() => (window as any).checkouts.length === 2);
      expect(await page.evaluate(() => (window as any).checkouts[1])).toEqual(expect.objectContaining({
        productKey: "qc-opa", locale: "fr", accessToken: "synthetic-original",
      }));
    } finally { await page.close(); }
  });

  it("does not allow a duplicate mutation after persisted pageshow while checkout is unresolved", async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      await page.getByRole("button", { name: "Ouverture du paiement…" }).waitFor();
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
      await page.waitForFunction(() => (window as any).calls.length >= 2);
      const pending = page.getByRole("button", { name: "Ouverture du paiement…" });
      await pending.waitFor({ state: "visible" });
      expect(await pending.isDisabled()).toBe(true);
      await pending.evaluate(button => (button as HTMLButtonElement).click());
      expect(await page.evaluate(() => (window as any).checkouts)).toHaveLength(1);
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.getByRole("alert").waitFor({ state: "visible" });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 2);
    } finally { await page.close(); }
  });

  it("does not report a referral error after unmount", async () => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      await page.evaluate(() => {
        Object.assign(window, { course: "qc-opa", allowed: false, calls: [], checkouts: [], withReferral: true, referralReports: [] });
        localStorage.setItem("echelon_access_token", "synthetic-original");
      });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Acheter le cours/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      expect(await page.evaluate(() => (window as any).checkouts[0].referralCode)).toBe("synthetic-referral");
      await page.evaluate(() => { (window as any).unmountGate(); (window as any).failCheckout(); });
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("error"));
      expect(await page.evaluate(() => (window as any).referralReports)).toEqual([]);
    } finally { await page.close(); }
  });

  it("does not navigate when a non-Quebec checkout completes after unmount", async () => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/us");
      await page.evaluate(() => Object.assign(window, { course: "mi-wastewater-treatment", allowed: false, calls: [], checkouts: [] }));
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Buy 12-Month Exam Pass/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      await page.getByRole("button", { name: "Opening checkout…" }).waitFor();
      await page.evaluate(() => { (window as any).unmountGate(); (window as any).finishCheckout(); });
      await page.waitForFunction(() => (window as any).mutationStatuses().includes("success"));
      expect(page.url()).toBe("https://paid-gate.echelon.test/us");
    } finally { await page.close(); }
  });

  it("preserves non-Quebec checkout and redirect behavior", async () => {
    const page = await browser.newPage();
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
    try {
      await page.goto("https://paid-gate.echelon.test/us");
      await page.evaluate(() => Object.assign(window, { course: "mi-wastewater-treatment", allowed: false, calls: [], checkouts: [] }));
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Buy 12-Month Exam Pass/ }).click();
      await page.waitForFunction(() => (window as any).checkouts.length === 1);
      const input = await page.evaluate(() => (window as any).checkouts[0]);
      expect(input).toEqual(expect.objectContaining({ productKey: "mi-wastewater-treatment", locale: "en" }));
      expect(input).not.toHaveProperty("accessToken");
      await page.getByRole("button", { name: "Opening checkout…" }).waitFor();
      await page.evaluate(() => (window as any).finishCheckout());
      await page.waitForURL("https://checkout.echelon.test/synthetic");
    } finally { await page.close(); }
  });
  for (const course of ["qc-opa", "qc-ord"]) {
    it.each([
      [true, false, false, false], [false, false, false, false], [false, true, false, false],
      [false, false, true, false], [false, true, true, false],
      [false, false, false, true], [false, true, false, true],
      [false, false, true, true], [false, true, true, true],
    ])(`${course} grants only a settled server approval (%s, pending %s, preview %s, free %s)`, async (allowed, pending, previewMode, freeAccess) => {
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
      try {
        await page.goto("https://paid-gate.echelon.test/quebec");
        await page.evaluate(({ course, allowed, pending, previewMode, freeAccess }) => {
          Object.assign(window, { course, allowed, pending, previewMode, freeAccess, calls: [] });
          localStorage.setItem("echelon_access_token", "synthetic-signed-restore");
          localStorage.setItem("echelon_purchased_products", JSON.stringify([course]));
        }, { course, allowed, pending, previewMode, freeAccess });
        await page.addScriptTag({ content: script });
        await page.waitForFunction(() => (window as any).calls.length > 0);
        if (pending) {
          await page.getByText("Vérification de votre accès…").waitFor({ timeout: 2500 });
          expect(await page.getByRole("button", { name: /Acheter le cours/ }).count()).toBe(0);
        }
        if(allowed && !pending) await page.getByText("Contenu payé vérifié", { exact: true }).waitFor();
        const calls = await page.evaluate(() => (window as any).calls);
        expect(calls[0].input).toEqual({ examType: course, accessToken: "synthetic-signed-restore" });
        expect(calls[0].options.enabled).toBe(true);
        expect(await page.getByText("Contenu payé vérifié", { exact: true }).count()).toBe(allowed && !pending ? 1 : 0);
        expect(errors).toEqual([]);
      } finally { await page.close(); }
    });
  }
});
