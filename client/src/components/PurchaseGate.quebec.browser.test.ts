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
    "@/lib/trpc": `export const trpc={useUtils:()=>({client:{stripe:{checkAccess:{query:async input=>{window.calls.push({input,options:{enabled:true}});if(window.pending)return new Promise(()=>{});return {hasAccess:window.allowed,recoveryOwner:window.allowed?'a'.repeat(64):undefined};}}}}}),quiz:{getBankMeta:{useQuery:()=>({data:{totalQuestions:250}})}},stripe:{createCheckoutSession:{useMutation:()=>({mutate:()=>{},isPending:false})},checkAccess:{useQuery:(input,options)=>{return {data:options.enabled?{hasAccess:window.allowed}:undefined,isLoading:window.pending};}}}};`,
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
