import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { QUEBEC_PRACTICE_BANKS } from "@shared/quebecBanks";

// Real route, bank hook, session, queue, QuizShell and QuizGate. Only RPCs,
// auth, telemetry and peripheral panels are synthetic. All network is blocked.
let browser: Browser;
let script: string;
let styles: string;
const fixtures: Record<string, string> = {
  "@/components/SiteNav": "export default ()=>null;",
  "@/components/AITutor": "export default ()=>null;",
  "@/components/MockExamShell": "export default ()=>null;",
  "@/components/FlashcardShell": "export default ()=>null;",
  "@/components/ScoreHistory": "export default ()=>null;",
  "@/components/NextStepCard": "export default ()=>null;",
  "@/components/FeedbackModal": "export default ()=>null;",
  "@/components/ProductPulse": "export default ()=>null;",
  "@/components/PreviewStudyPlanPrompt": "export default ()=>null;",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/hooks/useGeoRegion": "export const useGeoRegion=()=>({isUS:false});",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,observeFor:observe,retry,saveError:null});",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false,GOOGLE_REVIEW_URL='',markReviewPromptShown=()=>{},markAsReviewed=()=>{};",
  "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=>undefined;",
  "@/lib/marketingAnalytics": "export const getMarketingAttribution=()=>({}),paidCheckoutContext=()=>({});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:null,isAuthenticated:false,loading:false});",
  "@/lib/trpc": `
    const empty=[]; const missed={questions:empty,total:0}; const access={hasAccess:false};
    const questions=Array.from({length:15},(_,i)=>({id:i+1,module:'Sécurité',difficulty:'medium',question:'Question synthétique '+(i+1),options:['Alpha','Bravo','Charlie','Delta'],correctIndex:0,explanation:'Explication synthétique.',isCalc:false}));
    const inventory=window.inventory??250;const meta={totalQuestions:inventory,modules:['Sécurité'],moduleTargets:null,formulaLinks:null};
    function data(path,input){
      if(path==='quiz.getBankMeta'){window.metaKeys.push(input.bankKey);return input.bankKey===window.expectedBank?meta:null;}
      if(path==='quiz.getModuleOverviews')return window.notesFixture??null;
      if(path==='quiz.getQuestions')return {questions,locked:true,total:inventory};
      if(path==='stripe.checkAccess')return access;
      if(path==='quiz.getMissedQuestions')return missed;
      if(path==='auth.me'||path==='dashboardAuth.me')return null;
      return empty;
    }
    const utils={client:{stripe:{checkAccess:{query:async()=>window.incomplete?{}:access}},quiz:{getRandomQuestions:{query:async input=>{window.questionInputs.push(input);return {questions:questions.filter(q=>!input.excludeIds.includes(q.id)),locked:true,total:inventory,hasMore:false};}}}},dashboard:{bookmarkedQuestions:{fetch:async()=>empty,invalidate:async()=>{}}}};
    const proxy=(path='')=>new Proxy(()=>{}, {get:(_,key)=>{
      if(key==='useUtils')return ()=>utils;
      if(key==='useQuery')return input=>({data:data(path,input),isLoading:false,isFetching:false,isError:false,isSuccess:true,refetch:async()=>{}});
      if(key==='useMutation')return ()=>({mutate:()=>{},mutateAsync:async()=>({success:true}),isPending:false,reset:()=>{}});
      return proxy(path?path+'.'+key:String(key));
    }});export const trpc=proxy();`,
};
beforeAll(async () => {
  const result = await build({ bundle: true, minifyWhitespace: true, minifyIdentifiers: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';import {Route} from 'wouter';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import {Toaster} from 'sonner';
      import QcBankStudyRoute from './client/src/pages/QcBankStudyRoute';
      window.metaKeys=[];window.questionInputs=[];
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><Route path='/quebec/pratique/:courseKey'><QcBankStudyRoute tool='practice'/></Route><Toaster/></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-registered-qc-route", setup(b) {
      b.onResolve({ filter: /^@\// }, a => a.path in fixtures ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "tsx", contents: fixtures[a.path], resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  styles = result.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

describe("registered Quebec free practice routes", () => {
  it("returns from French topic notes to the same answered question on a short phone", async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
    page.setDefaultTimeout(4000);
    const url = "https://route.echelon.test/quebec/pratique/qc-opa";
    const fixtureUrl = new URL("/fixture.js", url).href;
    await page.route("**/*", route => {
      if (route.request().url() === fixtureUrl) return route.fulfill({ contentType: "text/javascript", body: script });
      if (route.request().url() === url) return route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="fr"><style>${styles}</style><div id="root"></div><script src="/fixture.js"></script></html>` });
      return route.abort();
    });
    try {
      await page.addInitScript(() => {
        const note = {
          intro: "Exemple de révision",
          formulaHint: "Débit = volume / durée",
          keyPoints: Array.from({ length: 16 }, (_, i) => ({ heading: "Étape " + (i + 1), body: "Vérifier le résultat." })),
          examTips: ["Vérifier les unités."],
        };
        Object.assign(window, { expectedBank: "qc-opa-aqueduc", notesFixture: { Sécurité: note, Filtration: note } });
      });
      await page.goto(url);
      const question = page.getByTestId("practice-question");
      const answer = async () => {
        await page.locator(".qs-option").first().click();
        await page.getByRole("button", { name: "Confirmer la réponse", exact: true }).click();
      };
      await answer();
      const first = await question.getAttribute("data-question-id");
      await page.getByRole("button", { name: /Question suivante/ }).click();
      await expect.poll(() => question.getAttribute("data-question-id")).not.toBe(first);
      await answer();
      const snapshot = () => page.evaluate(() => ({
        id: document.querySelector('[data-testid="practice-question"]')?.getAttribute("data-question-id"),
        stats: document.querySelector(".practice-session-stats")?.textContent,
        choices: [...document.querySelectorAll(".qs-option")].map(option => option.getAttribute("aria-pressed")),
        requests: (window as any).questionInputs.length,
      }));
      const before = await snapshot();
      const trigger = page.getByRole("button", { name: "Lire les notes du sujet" });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Notes d’étude" });
      await dialog.getByRole("button", { name: "Filtration" }).click();
      const overview = dialog.getByRole("button", { name: /Aperçu du module — Filtration/ });
      await Promise.all([
        dialog.locator(".quiz-notes-selection:focus").waitFor(),
        overview.getByText("Réduire l’aperçu").waitFor(),
        dialog.getByText("Formule clé", { exact: true }).waitFor(),
        dialog.getByText("Conseils pour l’examen", { exact: true }).waitFor(),
      ]);
      await overview.click();
      await overview.getByText(/Consultez les notions clés/).waitFor();
      await overview.click();
      expect(await dialog.innerText()).not.toMatch(/Module Overview|Click to collapse|Key Formula|Watch for on the exam/i);
      await dialog.locator(".quiz-notes-body").evaluate(node => { node.scrollTop = node.scrollHeight; });
      const back = dialog.getByRole("button", { name: "Retour à la question 2" });
      expect(await back.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
      })).toBe(true);
      await back.click();
      await dialog.waitFor({ state: "detached" });
      expect(await trigger.evaluate(node => document.activeElement === node)).toBe(true);
      expect(await snapshot()).toEqual(before);
      expect(page.url()).toBe(url);
    } finally { await page.close(); }
  });

  it("does not start a practice preview until a French retry confirms a denial", async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route("**/*", r => r.request().isNavigationRequest()
      ? r.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : r.abort());
    try {
      await page.goto("https://route.echelon.test/quebec/pratique/qc-opa");
      await page.evaluate(() => {
        (window as any).expectedBank = "qc-opa-aqueduc";
        (window as any).incomplete = true;
      });
      await page.addScriptTag({ content: script });
      const retry = page.getByRole("button", { name: "Vérifier mon accès" });
      await retry.waitFor();
      expect(await page.evaluate(() => (window as any).questionInputs)).toEqual([]);
      await page.evaluate(() => { (window as any).incomplete = false; });
      await retry.click();
      await page.getByTestId("practice-question").waitFor();
    } finally { await page.close(); }
  });
  const routes = [
    ["qc-opa", "qc-opa-aqueduc"],
    ["qc-ord", "qc-ord-distribution"],
    ...QUEBEC_PRACTICE_BANKS.filter(bank => bank.courseKey !== "qc-opa" && bank.courseKey !== "qc-ord")
      .map(bank => [bank.courseKey, bank.bankKey]),
  ];
  const inventories = routes.flatMap(([key, bankKey]) => [250, 500].map(count => [key, bankKey, count] as const));
  it.each(inventories)("reaches question 1 and the real 15-answer gate for %s (%s, %i)", async (key, bankKey, count) => {
    const page = await browser.newPage({ viewport: count === 250 ? { width: 390, height: 844 } : { width: 1280, height: 860 } });
    page.setDefaultTimeout(4000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : r.abort());
    try {
      await page.goto(`https://route.echelon.test/quebec/pratique/${key}`);
      await page.evaluate(data => { Object.assign(window, data); }, { expectedBank: bankKey, inventory: count });
      await page.addScriptTag({ content: script });
      const question = page.locator('[data-testid="practice-question"]');
      await question.waitFor();
      const ids: string[] = [];
      for (let i = 0; i < 15; i++) {
        ids.push((await question.getAttribute("data-question-id"))!);
        await page.locator(".qs-option").first().click();
        await page.getByRole("button", { name: "Confirmer la réponse", exact: true }).click();
        if (i === 12) {
          await page.getByText("Il reste 2 questions gratuites", { exact: true }).waitFor();
          await page.getByText("Un paiement unique donne accès à ce cours pendant 12 mois.", { exact: true }).waitFor();
          expect(await page.locator("[data-sonner-toast]").allTextContents()).not.toEqual(expect.arrayContaining([expect.stringMatching(/subscribe/i)]));
        }
        if (i < 14) {
          await page.getByRole("button", { name: /Next Question|Question suivante/ }).click();
          await page.waitForFunction(old => document.querySelector('[data-testid="practice-question"]')?.getAttribute("data-question-id") !== old, ids.at(-1));
        }
      }
      await page.getByText(`${count} questions de pratique avec explications`, { exact: true }).waitFor();
      expect(new Set(ids).size).toBe(15);
      const text = await page.locator("body").innerText();
      expect(text).toContain("12 mois");
      expect(text).toContain("50 questions");
      const requested = await page.evaluate(() => ({ meta: (window as any).metaKeys, pages: (window as any).questionInputs }));
      expect(requested.meta.length).toBeGreaterThan(0);
      expect(requested.meta.every((value: string) => value === bankKey)).toBe(true);
      expect(requested.pages.every((input: any) => input.bankKey === key)).toBe(true);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 25000);
});
