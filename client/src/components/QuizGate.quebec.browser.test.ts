import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import QuizGate from './client/src/components/QuizGate';
      createRoot(document.getElementById('root')).render(<QuizGate productKey={window.__key} examType={window.__key} questionsAnswered={15} history={Array.from({length:15},(_,i)=>({module:'Désinfection',correct:i<9}))} onUnlocked={()=>{}} />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-gate", setup(b) {
      b.onResolve({ filter: /^(@\/lib\/trpc|@\/lib\/anonymousAnalytics|@\/lib\/marketingAnalytics|@\/hooks\/useGeoRegion)$/ }, a => ({ path: a.path, namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "js", contents: a.path.endsWith('/trpc') ? `
        const mutation=()=>({mutate:()=>{},isPending:false});
        export const trpc={quiz:{getBankMeta:{useQuery:()=>({data:{totalQuestions:250}})}},stripe:{createCheckoutSession:{useMutation:mutation}},feedback:{trackDiagnostic:{useMutation:mutation}},trial:{studyPlan:{useMutation:mutation}}};`
        : a.path.endsWith('/useGeoRegion') ? `export const useGeoRegion=()=>({isUS:false});`
        : a.path.endsWith('/anonymousAnalytics') ? `export const getAnonymousAnalyticsId=()=>undefined;`
        : `export const getMarketingAttribution=()=>({});` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

describe("French completed-preview offer", () => {
  it.each(["qc-opa", "qc-ord"])("renders %s diagnostic and offer in French after fifteen answers", async key => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : r.abort());
    try {
      await page.goto("https://gate.echelon.test/quebec");
      await page.evaluate(key => { (window as any).__key = key; }, key);
      await page.addScriptTag({ content: script });
      await page.getByText("Début prometteur", { exact: true }).waitFor();
      const text = await page.locator("body").innerText();
      expect(text).toContain("60%");
      expect(text).toContain("250 questions de pratique avec explications");
      expect(text).toContain("Examen de simulation de 50 questions, 3 heures, seuil de 60 %");
      expect(text).toContain("Cartes mémoire et accès de 12 mois à ce cours");
      expect(text).toContain("Commencez par Désinfection");
      expect(text).not.toContain("Promising start");
      expect(text).not.toContain("Start with");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally { await page.close(); }
  });
});
