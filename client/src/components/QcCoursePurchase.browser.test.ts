import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client'; import {onlineManager,QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import Purchase from './client/src/components/QcCoursePurchase';
      function Harness(){React.useEffect(()=>{window.__rendered=true},[]);return <Purchase courseKey={window.__key} />;}
      const queryClient = new QueryClient();
      window.__pauseOwnership = () => {
        onlineManager.setOnline(false);
        return queryClient.refetchQueries({ type: "active" });
      };
      window.__reconnect = () => onlineManager.setOnline(true);
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-checkout", setup(builder) {
      builder.onResolve({ filter: /^@\/_core\/hooks\/useAuth$/ }, args => ({path:args.path,namespace:'auth-fixture'}));
      builder.onLoad({ filter: /.*/, namespace:'auth-fixture' },()=>({loader:'js',contents:'export const useAuth=()=>({user:null,loading:false});'}));
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        const client={stripe:{checkAccess:{query:async(input)=>{
          window.__accessCalls=(window.__accessCalls||[]).concat([input]);
          if(window.__accessPending)await new Promise(resolve=>{window.__resolveAccess=resolve});
          if(window.__accessError)throw new Error('offline');
          if('__accessResponse' in window) return window.__accessResponse;
          return {hasAccess:Boolean(window.__owned),...(window.__owned?{recoveryOwner:'a'.repeat(64)}:{})};
        }}}};
        export const trpc={useUtils:()=>({client}),stripe:{
          getCommercialAvailability:{useQuery:()=>({data:window.__availability,isLoading:window.__loading,isError:window.__error,refetch(){window.__refetches=(window.__refetches||0)+1}})},
          checkAccess:{useQuery:()=>({data:{hasAccess:Boolean(window.__owned)}})},
          createCheckoutSession:{useMutation:(options)=>({isPending:window.__pending,mutate:(input)=>{window.__calls.push(input);options.onError();}})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(width: number, key = "qc-opa", availability: unknown = { products: [{ key: "qc-opa" }] }, loading = false, error = false, pending = false, accessState: Record<string, unknown> = {}) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto("https://commerce.echelon.test/quebec");
  await page.evaluate(({ key, availability, loading, error, pending, accessState }) => { Object.assign(window, { __key: key, __availability: availability, __loading: loading, __error: error, __pending: pending, __calls: [], ...accessState }); if(typeof accessState.__token === "string") localStorage.setItem("echelon_access_token",accessState.__token); }, { key, availability, loading, error, pending, accessState });
  await page.addScriptTag({ content: script });
  await page.waitForFunction(() => Boolean((window as any).__rendered));
  return page;
}
describe("Quebec French purchase control", { timeout: 20000 }, () => {
  it.each([320, 390, 1280])("shows French CAD terms and starts only the selected product after a deliberate click at %ipx", async width => {
    const page = await mount(width);
    try {
      const buy = page.getByRole("button", { name: "Acheter le cours · CA$99" });
      await expect.poll(() => buy.count()).toBe(1);
      await expect.poll(() => buy.isEnabled()).toBe(true);
      expect(await page.locator("body").innerText()).toContain("Accès de 12 mois à ce cours");
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await buy.click();
      // French visitors get Stripe's page and the receipt in French; price and currency stay server-side.
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: "qc-opa", utmSource: "quebec-catalogue", locale: "fr" }]);
      expect(await page.getByRole("alert").innerText()).toContain("Veuillez réessayer");
    } finally { await page.close(); }
  });
  it.each([
    { data: undefined, loading: true, error: false },
    { data: { products: [] }, loading: false, error: false },
    { data: { products: [{ key: "qc-opa" }] }, loading: false, error: true },
  ])("fails closed for unavailable or loading inventory", async ({ data, loading, error }) => {
    const page = await mount(390, "qc-opa", data, loading, error);
    try { const buy = page.getByRole("button", { name: /Acheter le cours/ }); await buy.waitFor(); expect(await buy.isDisabled()).toBe(true); expect(await page.evaluate(() => (window as any).__calls)).toEqual([]); }
    finally { await page.close(); }
  });
  it.each([320, 360, 390, 1280])("waits for ownership before offering a second pass at %ipx", async width => {
    const page = await mount(width, "qc-ord", { products: [{ key: "qc-ord" }] }, false, false, false, {
      __accessPending: true, __owned: true,
    });
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await page.waitForFunction(() => typeof (window as any).__resolveAccess === "function");
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await buy.isDisabled()).toBe(true);
      expect(await page.getByRole("status").innerText()).toContain("Vérification de votre accès");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => { (window as any).__accessPending = false; (window as any).__resolveAccess(); });
      expect(await page.getByRole("link", { name: "Ouvrir le cours" }).getAttribute("href")).toBe("/quebec/pratique/qc-ord");
      expect(await buy.count()).toBe(0);
    } finally { await page.close(); }
  });

  it.each([390, 1280])("rechecks failed access separately from inventory and waits for a deliberate purchase at %ipx", async width => {
    const page = await mount(width, "qc-opa", undefined, false, false, false, { __accessError: true });
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      const alert = page.getByRole("alert");
      expect(await alert.innerText()).toContain("vérifier votre accès");
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await buy.isDisabled()).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => Object.assign(window, { __accessPending: true, __accessError: false }));
      await alert.getByRole("button", { name: "Vérifier mon accès" }).click();
      await page.waitForFunction(() => typeof (window as any).__resolveAccess === "function");
      await page.getByRole("status").waitFor();
      expect(await page.evaluate(() => (window as any).__accessCalls)).toEqual([{ examType: "qc-opa" }, { examType: "qc-opa" }]);
      expect(await page.evaluate(() => (window as any).__refetches ?? 0)).toBe(0);
      expect(await buy.isDisabled()).toBe(true);
      await page.evaluate(() => { (window as any).__accessPending = false; (window as any).__resolveAccess(); });
      await expect.poll(() => buy.isEnabled()).toBe(true);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: "qc-opa", utmSource: "quebec-catalogue", locale: "fr" }]);
    } finally { await page.close(); }
  });

  it("disables repeated submission while checkout is pending", async () => {
    const page = await mount(390, "qc-opa", { products: [{ key: "qc-opa" }] }, false, false, true);
    try { const buy = page.getByRole("button", { name: "Ouverture du paiement…" }); await buy.waitFor(); expect(await buy.isDisabled()).toBe(true); expect(await page.evaluate(() => (window as any).__calls)).toEqual([]); }
    finally { await page.close(); }
  });
  it("offers a retry that asks the server again when availability could not be checked", async () => {
    const page = await mount(390, "qc-opa", undefined, false, true);
    try {
      await page.getByRole("button", { name: "Réessayer" }).click();
      expect(await page.evaluate(() => (window as any).__refetches)).toBe(1);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });
  it("sends a learner who already has the course to it instead of offering it again", async () => {
    const owned = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      owned.setDefaultTimeout(2500);
      await owned.route("**/*", route => route.request().isNavigationRequest()
        ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
      await owned.goto("https://commerce.echelon.test/quebec");
      await owned.evaluate(() => Object.assign(window, { __key: "qc-opa", __availability: { products: [{ key: "qc-opa" }] }, __loading: false, __error: false, __pending: false, __calls: [], __owned: true }));
      await owned.addScriptTag({ content: script });
      await owned.waitForFunction(() => Boolean((window as any).__rendered));
      await expect.poll(() => owned.locator("body").innerText()).toContain("Vous avez déjà accès à ce cours.");
      expect(await owned.getByRole("button", { name: /Acheter le cours/ }).count()).toBe(0);
      expect(await owned.getByRole("link", { name: "Ouvrir le cours" }).getAttribute("href")).toBe("/quebec/pratique/qc-opa");
    } finally { await owned.close(); }
  });
  it("never renders a buy control for a held bank", async () => {
    const page = await mount(390, "future-qc-bank", { products: [{ key: "future-qc-bank" }] });
    try { await page.waitForFunction(() => Boolean((window as any).__rendered)); expect(await page.getByRole("button").count()).toBe(0); } finally { await page.close(); }
  });
});

describe("Québec ownership readiness",()=>{
  it("blocks checkout while a cached denial is paused and confirms ownership on reconnect", async () => {
    const page = await mount(360);
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await expect.poll(() => buy.isEnabled()).toBe(true);
      await page.evaluate(() => (window as any).__pauseOwnership());
      await expect.poll(() => buy.isDisabled()).toBe(true);
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__accessCalls.length)).toBe(1);
      await page.evaluate(() => {
        (window as any).__owned = true;
        (window as any).__reconnect();
      });
      await page.getByRole("link", { name: "Ouvrir le cours" }).waitFor();
      expect(await buy.count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__accessCalls.length)).toBe(2);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });

  it("blocks pending ownership and restored-token owners",async()=>{
    const page=await mount(390,"qc-ost",{products:[{key:"qc-ost"}]},false,false,false,{__accessPending:true,__token:"fixture-restored",__owned:true});
    try {
      await page.waitForFunction(()=>typeof (window as any).__resolveAccess==='function');
      expect(await page.getByRole('button',{name:/Acheter le cours/}).isDisabled()).toBe(true);
      expect(await page.evaluate(()=>(window as any).__accessCalls[0])).toEqual({examType:'qc-ost',accessToken:'fixture-restored'});
      await page.evaluate(()=>{(window as any).__accessPending=false;(window as any).__resolveAccess();});
      await page.getByRole('link',{name:'Ouvrir le cours'}).waitFor();
      expect(await page.evaluate(()=>(window as any).__calls)).toEqual([]);
    } finally {await page.close();}
  });
  it("blocks failed ownership and allows a fresh retry",async()=>{
    const page=await mount(390,"qc-opa",{products:[{key:"qc-opa"}]},false,false,false,{__accessError:true});
    try {
      const retry=page.getByRole('button',{name:'Vérifier mon accès'});await retry.waitFor();
      const buy=page.getByRole('button',{name:/Acheter le cours/});expect(await buy.isDisabled()).toBe(true);
      await page.evaluate(()=>{(window as any).__accessError=false;});await retry.click();
      await expect.poll(()=>buy.isEnabled()).toBe(true);
    } finally {await page.close();}
  });
  it.each([
    { response: {}, owned: false },
    { response: { hasAccess: true }, owned: true },
    { response: { hasAccess: true, recoveryOwner: " " }, owned: true },
    { response: { hasAccess: true, recoveryOwner: "a".repeat(63) }, owned: true },
    { response: { hasAccess: true, recoveryOwner: "G".repeat(64) }, owned: true },
    { response: { hasAccess: false, recoveryOwner: "a".repeat(64) }, owned: false },
  ])("requires a clear ownership decision before checkout for $response", async ({ response, owned }) => {
    const page = await mount(390, "qc-opa", undefined, false, false, false, { __accessResponse: response });
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await page.getByText("Vérification de votre accès…").waitFor({ state: "hidden" });
      expect(await buy.isDisabled()).toBe(true);
      expect(await page.getByRole("link", { name: "Ouvrir le cours" }).count()).toBe(0);
      await page.evaluate(value => {
        delete (window as any).__accessResponse;
        (window as any).__owned = value;
      }, owned);
      await page.getByRole("button", { name: "Vérifier mon accès" }).click();
      if (owned) {
        await page.getByRole("link", { name: "Ouvrir le cours" }).waitFor();
        expect(await buy.count()).toBe(0);
      } else {
        await expect.poll(() => buy.isEnabled()).toBe(true);
      }
      expect(await page.evaluate(() => (window as any).__accessCalls.length)).toBeGreaterThan(1);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });
  it("fences a previously denied identity immediately when its token changes",async()=>{
    const page=await mount(390);
    try {
      const buy=page.getByRole('button',{name:/Acheter le cours/});await expect.poll(()=>buy.isEnabled()).toBe(true);
      await page.evaluate(()=>{localStorage.setItem('echelon_access_token','new-identity');(window as any).__accessPending=true;document.querySelector('button')?.click();});
      expect(await page.evaluate(()=>(window as any).__calls)).toEqual([]);
      await expect.poll(()=>buy.isDisabled()).toBe(true);
    } finally {await page.close();}
  });
});
