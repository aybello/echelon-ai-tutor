import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import Purchase from './client/src/components/QcCoursePurchase';
      function Harness(){React.useEffect(()=>{window.__rendered=true},[]);return <Purchase courseKey={window.__key} />;}
      createRoot(document.getElementById('root')).render(<Harness />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-checkout", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", resolveDir: process.cwd(), contents: `
        import {useState} from 'react';
        export const trpc={stripe:{
          getCommercialAvailability:{useQuery:()=>({data:window.__availability,isLoading:window.__loading,isError:window.__error,refetch(){window.__refetches=(window.__refetches||0)+1}})},
          checkAccess:{useQuery:()=>{
            const [result,setResult]=useState(window.__ownership ?? {data:{hasAccess:Boolean(window.__owned)}});
            window.__resolveOwnership=setResult;
            return {...result,refetch(){window.__retries++;setResult({isFetching:true});}};
          }},
          createCheckoutSession:{useMutation:(options)=>({isPending:window.__pending,mutate:(input)=>{window.__calls.push(input);options.onError();}})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(width: number, key = "qc-opa", availability: unknown = { products: [{ key: "qc-opa" }] }, loading = false, error = false, pending = false, ownership?: unknown) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto("https://commerce.echelon.test/quebec");
  await page.evaluate(({ key, availability, loading, error, pending, ownership }) => { Object.assign(window, { __key: key, __availability: availability, __loading: loading, __error: error, __pending: pending, __calls: [], __ownership: ownership, __retries: 0 }); }, { key, availability, loading, error, pending, ownership });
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
      expect(await buy.isEnabled()).toBe(true);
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
  it.each([
    { width: 320, ownership: { isLoading: true } },
    { width: 390, ownership: {} },
    { width: 1280, ownership: { data: { hasAccess: false }, isFetching: true } },
    { width: 360, ownership: { data: { hasAccess: false }, isPaused: true } },
  ])("waits for ownership before offering a second pass at $width px", async ({ width, ownership }) => {
    const page = await mount(width, "qc-ord", { products: [{ key: "qc-ord" }] }, false, false, false, ownership);
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await buy.isDisabled()).toBe(true);
      expect(await page.getByRole("status").innerText()).toContain("Vérification de votre accès");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => (window as any).__resolveOwnership({ data: { hasAccess: true } }));
      expect(await page.getByRole("link", { name: "Ouvrir le cours" }).getAttribute("href")).toBe("/quebec/pratique/qc-ord");
      expect(await buy.count()).toBe(0);
    } finally { await page.close(); }
  });

  it.each([390, 1280])("rechecks failed access separately from inventory and waits for a deliberate purchase at %ipx", async width => {
    const page = await mount(width, "qc-opa", undefined, false, false, false, {
      isError: true, data: width === 390 ? undefined : { hasAccess: false },
    });
    try {
      const buy = page.getByRole("button", { name: /Acheter le cours/ });
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await buy.isDisabled()).toBe(true);
      const alert = page.getByRole("alert");
      expect(await alert.innerText()).toContain("vérifier votre accès");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await alert.getByRole("button", { name: "Réessayer" }).click();
      await page.getByRole("status").waitFor();
      expect(await page.evaluate(() => (window as any).__retries)).toBe(1);
      expect(await buy.isDisabled()).toBe(true);
      await page.evaluate(() => (window as any).__resolveOwnership({ data: { hasAccess: false } }));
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
      expect(await owned.locator("body").innerText()).toContain("Vous avez déjà accès à ce cours.");
      expect(await owned.getByRole("button", { name: /Acheter le cours/ }).count()).toBe(0);
      expect(await owned.getByRole("link", { name: "Ouvrir le cours" }).getAttribute("href")).toBe("/quebec/pratique/qc-opa");
    } finally { await owned.close(); }
  });
  it("never renders a buy control for a held bank", async () => {
    const page = await mount(390, "future-qc-bank", { products: [{ key: "future-qc-bank" }] });
    try { await page.waitForFunction(() => Boolean((window as any).__rendered)); expect(await page.getByRole("button").count()).toBe(0); } finally { await page.close(); }
  });
});
