import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import superjson from "superjson";

const origin = "https://dispatch-authority.practice.test";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, {useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {QueryClient,QueryClientProvider,onlineManager} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from './client/src/lib/trpc';
      import {createAppTrpcLinks} from './client/src/lib/trpcLinks';
      import {useAttemptLogger} from './client/src/components/QuizModeBar';
      import Status from './client/src/components/PracticeSaveStatus';
      import {useAssessmentActivity} from './client/src/hooks/useAssessmentActivity';
      import {listPendingPracticeSaves,practiceSaveInput} from './client/src/lib/practiceSaveOutbox';
      import {saveAssessmentActivityOutbox,loadAssessmentActivityOutbox} from './client/src/lib/assessmentActivityOutbox';
      const qc=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:Infinity,refetchOnWindowFocus:false},mutations:{retry:false}}});
      const auth=getQueryKey(trpc.auth.me,undefined,'query'),email=getQueryKey(trpc.dashboardAuth.me,undefined,'query');
      qc.setQueryData(auth,{id:101});qc.setQueryData(email,null);
      const rpc=trpc.createClient({links:createAppTrpcLinks()});
      window.outbox=()=>listPendingPracticeSaves(localStorage,{identity:'user:101',courseKey:'oit'});
      window.outboxInput=()=>window.outbox().map(x=>practiceSaveInput(x));
      window.setOnline=x=>onlineManager.setOnline(x);
      window.recheck=()=>{void qc.refetchQueries({queryKey:auth,exact:true})};
      window.authState=()=>qc.getQueryState(auth);
      window.retire=()=>{flushSync(()=>qc.setQueryData(auth,{id:202}))};
      const cap=n=>({tracking:true,sessionId:'550e8400-e29b-41d4-a716-'+String(n).padStart(12,'0'),capability:'cap-'+n,nextSequence:2,expiresAt:'2027-01-01T00:00:00.000Z',source:'observed'});
      let activityConfig={actor:'user:101',paused:true,tracking:cap(1)};
      const original={version:1,actorKey:'user:101',capability:cap(1),queue:Array.from({length:26},(_,i)=>({eventId:'550e8400-e29b-41d4-a716-'+String(i+101).padStart(12,'0'),action:'answer_submitted',itemId:'original-'+i,chosenAnswer:'2'}))};
      saveAssessmentActivityOutbox(sessionStorage,original);
      window.activityBox=()=>loadAssessmentActivityOutbox(sessionStorage,original).value;
      window.receipt='e30.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.synthetic';
      function App(){
        const [,render]=useState(0);
        const log=useAttemptLogger('oit');window.log=log;
        const originalAuthority=activityConfig.authority;
        const activity=useAssessmentActivity(activityConfig.tracking,activityConfig.actor,activityConfig.paused,originalAuthority);
        window.activity=activity;
        window.setActivity=(changes)=>flushSync(()=>{activityConfig={...activityConfig,...changes};render(x=>x+1)});
        return <><Status courseKey="oit"/><button id="answer" onClick={()=>{window.result=log({questionId:4,selectedIndex:2,attemptToken:window.receipt})}}>Answer</button></>;
      }
      createRoot(document.getElementById('root')).render(<trpc.Provider client={rpc} queryClient={qc}><QueryClientProvider client={qc}><App/></QueryClientProvider></trpc.Provider>);
    ` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "synthetic-observability-only", setup(builder) {
      builder.onResolve({ filter: /^sonner$|learnerActivityPreference$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: args.path === "sonner"
        ? "export const toast={error(){}};"
        : "export function learnerActivityPreference(){window.headerCalls=(window.headerCalls||0)+1;const hook=window.onHeaders;window.onHeaders=null;hook?.();if(new Error().stack.includes('headers')){const transport=window.onTransportHeaders;window.onTransportHeaders=null;transport?.()}return 'allowed'}" }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium" } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage"] });
}, 30_000);
afterAll(async () => { await browser?.close(); });

type Fixture = { attempts: any[]; records: any[]; resumes: any[]; errors: string[]; blocked: string[]; releaseAuth?: () => void; releaseAuths: (() => void)[]; releaseRecord?: () => void; holdRecord: boolean };
async function setup() {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage(); page.setDefaultTimeout(2_000);
  const f: Fixture = { attempts: [], records: [], resumes: [], errors: [], blocked: [], releaseAuths: [], holdRecord: false };
  page.on("pageerror", error => f.errors.push(error.message));
  await context.route("**/*", async route => {
    const request = route.request(); const url = new URL(request.url());
    if (url.origin !== origin) { f.blocked.push(url.origin); return route.abort("blockedbyclient"); }
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
    const names = url.pathname.replace("/api/trpc/", "").split(",");
    const raw = JSON.parse(request.postData() ?? url.searchParams.get("input") ?? "null");
    const batch = url.searchParams.has("batch");
    const results = await Promise.all(names.map(async (name, i) => {
      const input: any = superjson.deserialize(batch ? raw[i] : raw);
      let data: unknown;
      // Multiple identity rechecks can overlap while headers trigger another recheck.
      if (name === "auth.me") { await new Promise<void>(resolve => { f.releaseAuths.push(resolve); f.releaseAuth = resolve; }); data = { id: 101 }; }
      else if (name === "dashboardAuth.me") data = null;
      else if (name === "quiz.logAttempt") { f.attempts.push(input); data = { success: true }; }
      else if (name === "assessmentActivity.resume") {
        f.resumes.push(input); data = { tracking: true, sessionId: "550e8400-e29b-41d4-a716-000000000001", capability: input.capability, nextSequence: 2 };
      } else if (name === "assessmentActivity.record") {
        f.records.push(input);
        if (f.holdRecord) await new Promise<void>(resolve => { f.releaseRecord = resolve; });
        data = { tracking: true, recorded: true, nextSequence: Math.max(...input.events.map((e: any) => e.sequence)) + 1 };
      } else { f.errors.push("Unexpected procedure " + name); data = {}; }
      return { result: { data: superjson.serialize(data) } };
    }));
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(batch ? results : results[0]) });
  });
  await page.goto(origin); await page.addScriptTag({ content: script });
  await expect.poll(() => page.evaluate(() => typeof (window as any).log)).toBe("function");
  return { page, f };
}
const turn = (page: Page) => page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
async function ready(page: Page, f: Fixture) {
  await expect.poll(() => typeof f.releaseAuth).toBe("function");
  // Release every held identity check; an overwritten single resolver would
  // leave an earlier fetch pending and the query stuck on fetching.
  f.releaseAuths.splice(0).forEach(release => release());
  f.releaseAuth = undefined;
  await expect.poll(() => page.evaluate(() => (window as any).authState().fetchStatus)).toBe("idle");
  await turn(page);
}
async function cleanup(page: Page, f: Fixture) { f.releaseAuths.splice(0).forEach(release => release()); f.releaseAuth = undefined; f.releaseRecord?.(); await page.context().close(); expect(f.errors).toEqual([]); expect(f.blocked).toEqual([]); }

describe("production practice final dispatch identity guard", () => {
  it("blocks canonical send after async headers start recheck, retains exact UUID, and guards manual retry too", async () => {
    const { page, f } = await setup();
    try {
      await page.evaluate(() => { (window as any).onHeaders = () => (window as any).recheck(); });
      await page.locator("#answer").click();
      await expect.poll(() => page.evaluate(() => (window as any).outbox().length)).toBe(1);
      await expect.poll(() => page.evaluate(() => (window as any).authState().fetchStatus)).toBe("fetching");
      await page.evaluate(() => (window as any).result);
      expect(f.attempts).toEqual([]);
      const original = await page.evaluate(() => (window as any).outboxInput());
      expect(original[0].operationId).toMatch(/^[0-9a-f-]{36}$/);
      await ready(page, f); expect(f.attempts).toEqual([]);
      const retry = page.getByRole("button", { name: "Retry pending answer", exact: true });
      await retry.waitFor();
      await page.evaluate(() => { (window as any).onHeaders = () => (window as any).recheck(); });
      await retry.click();
      await expect.poll(() => page.evaluate(() => (window as any).authState().fetchStatus)).toBe("fetching");
      await turn(page); expect(f.attempts).toEqual([]);
      expect(await page.evaluate(() => (window as any).outboxInput())).toEqual(original);
      await ready(page, f); expect(f.attempts).toEqual([]);
      await retry.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
      await expect.poll(() => f.attempts.length).toBe(1);
      expect(f.attempts).toEqual(original);
      await expect.poll(() => page.evaluate(() => (window as any).outbox())).toEqual([]);
    } finally { await cleanup(page, f); }
  });

  it("does not create an offline paused canonical replay, or dispatch it with retired owner cookies", async () => {
    const { page, f } = await setup();
    try {
      await page.evaluate(() => {
        const w = window as any; w.setOnline(false);
        w.onHeaders = () => { w.retire(); };
        w.result = w.log({ questionId: 4, selectedIndex: 2, attemptToken: w.receipt });
      });
      await page.evaluate(() => (window as any).result);
      expect(f.attempts).toEqual([]);
      expect(await page.evaluate(() => (window as any).outbox())).toHaveLength(1);
      await page.evaluate(() => (window as any).setOnline(true)); await turn(page);
      expect(f.attempts).toEqual([]);
    } finally { await cleanup(page, f); }
  });

  it("blocks a queued supplemental record while pending, then resumes its original capability and event UUIDs", async () => {
    const { page, f } = await setup();
    try {
      await page.evaluate(() => {
        const w = window as any;
        const original=w.activityBox(); w.originalEvents=original.queue;
        w.onTransportHeaders=()=>queueMicrotask(()=>w.setActivity({paused:true,tracking:null}));
        w.setActivity({paused:false});
      });
      await turn(page);
      expect(f.records).toEqual([]); expect(f.resumes).toEqual([]);
      expect(await page.evaluate(() => (window as any).activityBox().queue)).toHaveLength(26);
      await page.evaluate(() => (window as any).setActivity({paused:false,tracking:null}));
      await expect.poll(() => f.records.length).toBe(2);
      expect(f.records.every(record => record.capability === "cap-1")).toBe(true);
      expect(f.records.flatMap(record => record.events.map((event: any) => event.eventId))).toEqual(await page.evaluate(() => (window as any).originalEvents.map((event: any) => event.eventId)));
      await expect.poll(() => page.evaluate(() => (window as any).activityBox())).toBeNull();
    } finally { await cleanup(page, f); }
  });

  it("retires queued supplemental sends before actual fetch and never adopts the later actor callback", async () => {
    const { page, f } = await setup();
    try {
      await page.evaluate(() => {
        const w = window as any;
        w.retainedActivity=w.activity;
        w.onTransportHeaders=()=>queueMicrotask(()=>w.setActivity({actor:'user:202',paused:true,tracking:null,authority:()=>true}));
        w.setActivity({paused:false,authority:()=>true});
      });
      await turn(page);
      expect(f.resumes).toEqual([]); expect(f.records).toEqual([]);
      expect(await page.evaluate(() => (window as any).activityBox())).toBeNull();
      await page.evaluate(async () => {
        const w=window as any;
        await w.retainedActivity.retry();
        w.setActivity({actor:'user:101',paused:false,tracking:null});
        await w.retainedActivity.retry();
      });
      await turn(page); expect(f.resumes).toEqual([]); expect(f.records).toEqual([]);
    } finally { await cleanup(page, f); }
  });

  it("captures a dispatch authority and rejects it even when a replacement callback would allow the send", async () => {
    const { page, f } = await setup();
    try {
      await page.evaluate(() => {
        const w=window as any; let allowed=true;
        w.onTransportHeaders=()=>queueMicrotask(()=>{allowed=false;w.setActivity({authority:()=>true})});
        w.setActivity({paused:false,authority:()=>allowed});
      });
      await turn(page); expect(f.resumes).toEqual([]); expect(f.records).toEqual([]);
      expect(await page.evaluate(() => (window as any).activityBox().queue)).toHaveLength(26);
      await page.evaluate(() => (window as any).activity.retry());
      await expect.poll(() => f.records.length).toBe(2);
      expect(f.records.every(record=>record.capability==='cap-1')).toBe(true);
    } finally { await cleanup(page, f); }
  });

  it("allows an already dispatched supplemental acknowledgement while pending but never a second batch", async () => {
    const { page, f } = await setup();
    try {
      f.holdRecord = true;
      await page.evaluate(() => (window as any).setActivity({paused:false}));
      await expect.poll(() => f.records.length).toBe(1);
      expect(f.records[0].events).toHaveLength(25);
      await page.evaluate(() => (window as any).setActivity({paused:true,tracking:null}));
      f.holdRecord = false; f.releaseRecord?.();
      await expect.poll(() => page.evaluate(() => (window as any).activityBox().queue.length)).toBe(1);
      expect(f.records).toHaveLength(1);
      await page.evaluate(() => (window as any).setActivity({paused:false,tracking:null}));
      await expect.poll(() => f.records.length).toBe(2);
      expect(f.records[1].events).toHaveLength(1);
      expect(f.records[1].capability).toBe("cap-1");
    } finally { await cleanup(page, f); }
  });
});
