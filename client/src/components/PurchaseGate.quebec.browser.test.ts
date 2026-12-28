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
    "@/lib/trpc": `export const trpc={useUtils:()=>({client:{stripe:{checkAccess:{query:async input=>{window.calls.push({input,options:{enabled:true}});if(window.pending)return new Promise(()=>{});if(window.incomplete)return {hasAccess:true};return {hasAccess:window.allowed,recoveryOwner:window.allowed?'a'.repeat(64):undefined};}}}}}),quiz:{getBankMeta:{useQuery:()=>({data:{totalQuestions:250}})}},stripe:{createCheckoutSession:{useMutation:()=>({mutate:(input,options)=>{window.checkouts.push(input);window.finishCheckout=()=>options?.onSuccess?.({url:'https://checkout.echelon.test/synthetic'});},isPending:false})},checkAccess:{useQuery:(input,options)=>{return {data:options.enabled?{hasAccess:window.allowed}:undefined,isLoading:window.pending};}}}};`,
  };
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import PurchaseGate from './client/src/components/PurchaseGate';createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><PurchaseGate examType={window.course} productKey={window.course} freeAccess={window.freeAccess}><p>Contenu payé vérifié</p></PurchaseGate></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-paid-gate", setup(b) {
      b.onResolve({ filter: /^@\// }, a => a.path in fixture ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "js", contents: fixture[a.path] }));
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
        await page.waitForTimeout(400);
        expect(page.url()).toBe("https://paid-gate.echelon.test/quebec/cartes/qc-opa");
      } else {
        await page.waitForURL("https://checkout.echelon.test/synthetic");
      }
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
