import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
let browser: Browser;
let script: string;
const modules: Record<string, string> = {
  "@/components/SiteNav": "export default ()=>null;",
  "@/hooks/useGeoRegion": "export const useGeoRegion=()=>({isUS:false});",
  "@/lib/previewMode": "export const isPreviewModeActive=()=>false;",
  "@/components/QuizGate": "export default ()=>null;",
  "@/components/NextStepCard": "export default ()=>null;",
  "@/components/ScoreHistory": "export default ()=>null;",
  "@/components/ReportErrorModal": "export default ()=>null;",
  "@/components/FeedbackModal": "export default ()=>null;",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false;",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,retry,saveError:null});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:null,loading:false});",
  "@/lib/trpc": `
    import {useState,useCallback} from 'react';
    export const trpc={useUtils:()=>({client:{exam:{recoverMock:{query:async input=>{
      if(input.sessionToken!=='signed-'+input.accessToken)throw Error('Wrong owner');
      const saved=JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(key=>key.startsWith('echelon.mock.v1:'))));
      return {mode:'owned',sessionId:saved.sessionId,examType:window.course,courseKey:window.course,region:window.course==='us-class1-water'?'HI':undefined,extended:false,
        deadline:saved.deadline,preview:false,questionNums:[71],questions:null};
    }}},stripe:{checkAccess:{query:async input=>{const token=input.accessToken;const allowed=token==='restore-a'||token==='restore-b';window.accessCalls.push({input});
      if(window.incomplete && window.accessCalls.length===1)return {hasAccess:true};
      return {hasAccess:allowed,recoveryOwner:allowed?(token==='restore-a'?'a'.repeat(64):'b'.repeat(64)):undefined};}}}}}),quiz:{getBankMeta:{useQuery:()=>({data:{totalQuestions:250}})}},
      stripe:{createCheckoutSession:{useMutation:()=>({mutate:()=>{throw Error('Unexpected checkout')},isPending:false})},checkAccess:{useQuery:(input,options)=>{
      const token=input.accessToken;const allowed=options.enabled&&(token==='restore-a'||token==='restore-b');

      return {data:options.enabled?{hasAccess:allowed,recoveryOwner:allowed?(token==='restore-a'?'a'.repeat(64):'b'.repeat(64)):null}:undefined,isLoading:false,isFetching:false,isSuccess:!!options.enabled,isError:false,refetch:async()=>{}};
    }}},exam:{startMock:{useMutation:()=>({isPending:false,reset:()=>{},mutateAsync:async input=>{window.startCalls.push(input);return {sessionId:'exam-'+input.accessToken,token:'signed-'+input.accessToken,examType:window.course,preview:false,duration:10800,deadline:Date.now()+10800000,questions:[{id:71,module:'Sécurité',question:'Question privée '+input.accessToken,options:['Alpha','Bravo','Charlie','Delta']}]};}})},
      submitMock:{useMutation:()=>({isPending:false,reset:()=>{},mutate:()=>{}})}},tutor:{chat:{useMutation:()=>({isPending:false,mutate:()=>{}})}}};`,
};
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';import MockExamShell from './client/src/components/MockExamShell';window.accessCalls=[];window.startCalls=[];createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><MockExamShell title='Simulation Québec' badge='OPA' examQuestions={50} examDuration={10800} passThreshold={0.6} moduleTargets={{}} moduleColors={{}} productKey={window.course} practicePath={'/quebec/pratique/'+window.course} practiceLabel='Pratique' currentPath={'/quebec/examen/'+window.course}/></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-mock-owner", setup(b) {
      b.onResolve({ filter: /^@\// }, a => a.path in modules ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "tsx", contents: modules[a.path], resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });
async function mount(course: string, incomplete = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(4500);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(values => { Object.assign(window, values); }, { course, incomplete });
  await page.route("**/*", route => route.request().isNavigationRequest() ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto(`https://mock-owner.echelon.test/quebec/examen/${course}`);
  await page.evaluate(() => localStorage.setItem("echelon_access_token", "restore-a"));
  await page.addScriptTag({ content: script });
  return { page, errors };
}
async function start(page: Page) {
  const button = page.getByRole("button", { name: /Commencer|Démarrer|Start Exam/ }).first();
  await button.click();
  await page.getByText("Question privée restore-a", { exact: true }).waitFor();
}
describe("Verified-owner paid mock draft recovery", { timeout: 15000 }, () => {
  it.each([
    ["us-class1-water", "HI"],
    ["us-texas-class-d-water", "TX"],
    ["mn-water-supply", "MN"],
    ["abc-water-distribution", "NH"],
    ["il-water-supply", "IL"],
    ["ks-water-supply", "KS"],
  ])("keeps a restored %s pass separate from anonymous drafts and other owners", async (course, state) => {
    const { page, errors } = await mount(course);
    try {
      await page.goto(`https://mock-owner.echelon.test/${course}-mock?country=US&state=${state}`);
      await page.addScriptTag({ content: script });
      await start(page);
      const prefix = course + (state === "HI" ? ":HI:" : ":");
      await page.waitForFunction(key => !!sessionStorage.getItem(key), "echelon.mock.v1:" + prefix + "a".repeat(64));
      expect(await page.evaluate(() => Object.keys(sessionStorage).some(key => key.endsWith(":guest")))).toBe(false);
      await page.reload();
      await page.addScriptTag({ content: script });
      await page.getByText("Question privée restore-a", { exact: true }).waitFor();
      await page.evaluate(() => localStorage.setItem("echelon_access_token", "restore-b"));
      await expect.poll(() => page.getByText("Question privée restore-a", { exact: true }).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });

  it("shares a single French access retry across the gate, start and recovery", async () => {
    const { page, errors } = await mount("qc-opa", true);
    try {
      const retry = page.getByRole("button", { name: "Vérifier mon accès" });
      const calls = () => page.evaluate(() => (window as any).accessCalls.length);
      const retryOnce = async () => {
        await retry.waitFor();
        expect(await calls()).toBe(1);
        expect(await page.getByRole("button", { name: /Acheter le cours/ }).count()).toBe(0);
        expect(await page.evaluate(() => (window as any).startCalls)).toEqual([]);
        await retry.click();
      };
      await retryOnce();
      await expect.poll(() => page.getByRole("button", { name: "Reprendre un examen transféré" }).isEnabled()).toBe(true);
      await start(page);
      expect(await calls()).toBe(2);
      await page.waitForFunction(() => Object.keys(sessionStorage).some(k => k.endsWith("a".repeat(64))));
      await page.reload();
      await page.addScriptTag({ content: script });
      await retryOnce();
      await page.getByText("Question privée restore-a", { exact: true }).waitFor();
      expect(await calls()).toBe(2);
      expect(await page.evaluate(() => (window as any).startCalls)).toEqual([]);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });
  it.each(["qc-opa", "qc-ord"])("restores %s only for the same verified token owner across refresh", async course => {
    const { page, errors } = await mount(course);
    try {
      await start(page);
      await page.waitForFunction(() => Object.keys(sessionStorage).some(k => k.includes('a'.repeat(64))));
      await page.reload();
      await page.addScriptTag({ content: script });
      await page.getByText("Question privée restore-a", { exact: true }).waitFor();
      expect(await page.evaluate(() => (window as any).startCalls.length)).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });
  it.each(["restore-b", null])("hides the previous owner's active draft after same-tab credential change to %s", async token => {
    const { page, errors } = await mount("qc-opa");
    try {
      await start(page);
      await page.evaluate(token => token === null ? localStorage.removeItem("echelon_access_token") : localStorage.setItem("echelon_access_token", token), token);
      await expect.poll(() => page.getByText("Question privée restore-a", { exact: true }).count()).toBe(0);
      expect(await page.locator("body").innerText()).not.toContain("signed-restore-a");
      await page.reload();
      await page.addScriptTag({ content: script });
      await page.waitForFunction(() => (window as any).accessCalls.length > 0);
      expect(await page.getByText("Question privée restore-a", { exact: true }).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });
  it("does not hydrate a paid legacy guest draft or accept an unverified email namespace", async () => {
    const { page, errors } = await mount("qc-ord");
    try {
      await start(page);
      const draft = await page.evaluate(() => {
        const key = Object.keys(sessionStorage).find(k => k.startsWith("echelon.mock.v1:"))!;
        return sessionStorage.getItem(key)!;
      });
      await page.evaluate(draft => {
        localStorage.removeItem("echelon_access_token");
        localStorage.setItem("echelon_subscription_email", "a@example.test");
        sessionStorage.clear();
        const saved = JSON.parse(draft);delete saved.trackingActorKey;
        for (const identity of ["guest", "a@example.test"]) sessionStorage.setItem("echelon.mock.v1:qc-ord:"+identity, JSON.stringify(saved));
      }, draft);
      await page.reload();
      await page.addScriptTag({ content: script });
      await page.waitForFunction(() => (window as any).accessCalls.length > 0);
      expect(await page.getByText("Question privée restore-a", { exact: true }).count()).toBe(0);
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  });
});
