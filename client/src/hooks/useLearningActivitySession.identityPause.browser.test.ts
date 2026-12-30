import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import superjson from "superjson";
import type { StudyWrite } from "../lib/studyRecorder";

// Actual hook, recorder and tRPC HTTP link; only HTTP responses are synthetic.
// All browser requests are intercepted before navigation. No server/DB/provider.
const origin = "https://learning-identity.practice.test";
let browser: Browser;
let script: string;

beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    alias: { "@": `${process.cwd()}/client/src` },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, { useRef, useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { getQueryKey } from '@trpc/react-query';
        import { httpLink } from '@trpc/client';
        import superjson from 'superjson';
        import { trpc } from './client/src/lib/trpc';
        import { useLearningActivitySession } from './client/src/hooks/useLearningActivitySession';
        const client=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}});
        const authKey=getQueryKey(trpc.auth.me,undefined,'query');
        const emailKey=getQueryKey(trpc.dashboardAuth.me,undefined,'query');
        client.setQueryData(authKey,{id:101});
        client.setQueryData(emailKey,null);
        const rpc=trpc.createClient({links:[httpLink({url:'/api/trpc',transformer:superjson})]});
        window.refetchAuth=()=>client.refetchQueries({queryKey:authKey,exact:true,type:'all'});
        window.authCache=()=>({auth:client.getQueryState(authKey),email:client.getQueryState(emailKey),
          observers:client.getQueryCache().find({queryKey:authKey,exact:true})?.getObserversCount()});
        function Recording({owner,pending,enabled,permission}) {
          const state=useLearningActivitySession({courseKey:'oit',activityType:'quiz',
            identityKey:owner.key,pending,enabled,isCurrent:permission,
            authIdentity:owner.key,
            topic:'Synthetic topic',unitsCompleted:2,score:1,total:2});
          window.recording=state;
          return <p>{state.status}</p>;
        }
        function App(){
          const auth=trpc.auth.me.useQuery(undefined,{staleTime:Infinity,retry:false});
          const email=trpc.dashboardAuth.me.useQuery(undefined,{staleTime:Infinity,retry:false});
          const pending=auth.fetchStatus!=='idle'||!auth.isSuccess||email.fetchStatus!=='idle'||!email.isSuccess;
          const pendingRef=useRef(pending);pendingRef.current=pending;
          const identity='user:'+auth.data?.id;
          const owner=useRef({key:identity});
          if(!pending&&owner.current.key!==identity)owner.current={key:identity};
          const captured=owner.current;
          // Owner-only permission deliberately remains valid through rechecks and
          // ordinary component cleanup, but permanently rejects a replaced token.
          const permission=()=>owner.current===captured;
          const [enabled,setEnabled]=useState(true);
          const [mounted,setMounted]=useState(true);
          window.setEnabled=setEnabled;window.setMounted=setMounted;
          window.identity={key:captured.key,pending};
          return mounted?<Recording owner={captured} pending={()=>pendingRef.current} enabled={enabled} permission={permission}/>:<p>Closed</p>;
        }
        function Shell(){
          // This survivor owns only routing, never an identity observer/ref.
          const [mounted,setMounted]=useState(true);
          window.unmountParent=()=>setMounted(false);
          return mounted?<App/>:<p>Whole quiz route closed</p>;
        }
        const root=createRoot(document.getElementById('root'));
        window.unmount=()=>root.unmount();
        root.render(<trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}><Shell/></QueryClientProvider></trpc.Provider>);
      `,
    },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium" } : {}),
    args: ["--no-sandbox", "--disable-background-networking"],
  });
}, 30_000);

afterAll(async () => { await browser?.close(); });

type Call = { name: string; input: Record<string, unknown>; actor: number };
type Fixture = {
  holdAuth: boolean;
  releaseAuth?: () => void;
  holdStart: boolean;
  releaseStart?: () => void;
  failStart: boolean;
  failWrite: boolean;
  calls: Call[];
  sessions: Map<string, number>;
  recorded: Map<string, StudyWrite>;
  completed: Set<string>;
  blocked: string[];
  errors: string[];
};

async function setup() {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await context.addCookies([{ name: "fixture_actor", value: "101", url: origin, httpOnly: true }]);
  const page = await context.newPage();
  page.setDefaultTimeout(2_000);
  page.setDefaultNavigationTimeout(5_000);
  const fixture: Fixture = {
    holdAuth: false, holdStart: false,
    failStart: false, failWrite: false, calls: [], recorded: new Map(),
    sessions: new Map(),
    completed: new Set(), blocked: [], errors: [],
  };
  page.on("pageerror", error => fixture.errors.push(error.message));
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      fixture.blocked.push(url.origin);
      return route.abort("blockedbyclient");
    }
    if (url.pathname === "/") return route.fulfill({
      contentType: "text/html", body: '<!doctype html><div id="root"></div>',
    });
    const name = url.pathname.replace("/api/trpc/", "");
    const requestActor = () => Number(route.request().headers()["cookie"]?.match(/(?:^|;\s*)fixture_actor=(\d+)/)?.[1]);
    if (name === "auth.me" || name === "dashboardAuth.me") {
      if (fixture.holdAuth) await new Promise<void>(resolve => { fixture.releaseAuth = resolve; });
      // A held auth request models the recheck settling under the latest cookie.
      const actor = Number((await context.cookies(origin)).find(cookie => cookie.name === "fixture_actor")?.value);
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({
        result: { data: superjson.serialize(name === "auth.me" ? { id: actor } : null) },
      }) });
    }
    expect(["training.start", "training.heartbeat", "training.complete"]).toContain(name);
    const input = superjson.deserialize<Record<string, unknown>>(JSON.parse(route.request().postData() ?? "null"));
    const actor = requestActor();
    expect(Number.isFinite(actor)).toBe(true);
    fixture.calls.push({ name, input, actor });
    if (name === "training.start") {
      if (fixture.holdStart) await new Promise<void>(resolve => { fixture.releaseStart = resolve; });
      if (fixture.failStart) return route.abort("failed");
      fixture.sessions.set(String(input.sessionKey), actor);
    } else {
      const payload = input as StudyWrite;
      fixture.recorded.set(`${payload.sessionKey}:${payload.sequence}`, payload);
      if (name === "training.complete") fixture.completed.add(payload.sessionKey);
      // Simulate a stored heartbeat whose acknowledgement was lost.
      if (fixture.failWrite) return route.abort("failed");
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ result: { data: superjson.serialize(name === "training.complete" ? { completed: true } : { recorded: true }) } }),
    });
  });
  await page.goto(origin);
  const time = new Date("2026-12-01T12:00:00Z");
  await page.clock.install({ time });
  await page.clock.pauseAt(time);
  await page.addScriptTag({ content: script });
  await expect.poll(() => page.evaluate(() => (window as any).recording?.status), { timeout: 2_000 }).toBe("ready");
  return { page, fixture };
}

async function interact(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
}
async function holdIdentity(page: Page, fixture: Fixture) {
  fixture.holdAuth = true;
  await page.evaluate(() => { void (window as any).refetchAuth(); });
  await expect.poll(() => Boolean(fixture.releaseAuth), { timeout: 2_000 }).toBe(true);
  await expect.poll(async () => {
    await page.clock.runFor(1); // React Query's scheduled observer notification.
    return page.evaluate(() => (window as any).identity.pending);
  }, { timeout: 2_000 }).toBe(true);
}
async function resumeIdentity(page: Page, fixture: Fixture, user = 101) {
  await setCookieActor(page, user);
  fixture.holdAuth = false;
  fixture.releaseAuth?.();
  fixture.releaseAuth = undefined;
  await expect.poll(async () => {
    await page.clock.runFor(1);
    return page.evaluate(() => (window as any).identity);
  }, { timeout: 2_000 }).toEqual({ key: `user:${user}`, pending: false });
}
async function pendingTriggers(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.recording.retry();
    window.dispatchEvent(new Event("online"));
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  // Beyond the old cleanup's entire 60-second retry-drain lifetime.
  await page.clock.runFor(65_000);
}
async function close(page: Page, fixture: Fixture) {
  fixture.releaseAuth?.();
  fixture.releaseStart?.();
  await page.context().close();
  expect(fixture.blocked).toEqual([]);
  expect(fixture.errors).toEqual([]);
}
const writes = (f: Fixture) => f.calls.filter(call => call.name !== "training.start");
const total = (f: Fixture) => [...f.recorded.values()].reduce((sum, p) => sum + p.activeSeconds, 0);

describe("learning recorder identity pause and owner lifetime", () => {
  it("holds a failed initial start through auth recheck and resumes the same session without completing", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(1);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await holdIdentity(page, fixture);
      // Pending must also hold the recorder if another activity condition drops.
      await page.evaluate(() => (window as any).setEnabled(false));
      await pendingTriggers(page);
      expect(fixture.calls).toEqual([original]);
      expect(fixture.recorded.size).toBe(0);
      expect(fixture.completed.size).toBe(0);
      fixture.failStart = false;
      await page.evaluate(() => (window as any).setEnabled(true));
      await resumeIdentity(page, fixture);
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(3);
      expect(fixture.calls[1]).toEqual(original);
      expect(writes(fixture)).toHaveLength(1);
      expect(writes(fixture)[0]).toMatchObject({ name: "training.heartbeat", actor: 101, input: { sessionKey: original.input.sessionKey, sequence: 1, activeSeconds: 2 } });
      expect(total(fixture)).toBe(2);
      expect(fixture.completed.size).toBe(0);
      // No counted time or duplicate persistence from the 65-second auth hold.
      await page.evaluate(() => { (window as any).recording.retry(); (window as any).recording.retry(); });
      expect(fixture.calls).toHaveLength(3);
      await interact(page);
      await page.clock.runFor(1_000);
      await page.evaluate(() => (window as any).setEnabled(false));
      await expect.poll(() => fixture.completed.size, { timeout: 2_000 }).toBe(1);
      expect(total(fixture)).toBe(3);
      expect(fixture.calls.at(-1)).toMatchObject({ name: "training.complete", actor: 101, input: { sessionKey: original.input.sessionKey, sequence: 2, activeSeconds: 1 } });
    } finally { await close(page, fixture); }
  }, 15_000);

  it("holds a late start acknowledgement while auth is pending and resumes its original queue", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.holdStart = true;
      await interact(page);
      await expect.poll(() => Boolean(fixture.releaseStart), { timeout: 2_000 }).toBe(true);
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await holdIdentity(page, fixture);
      fixture.holdStart = false;
      fixture.releaseStart?.();
      fixture.releaseStart = undefined;
      await pendingTriggers(page);
      expect(fixture.calls).toEqual([original]);
      expect(fixture.completed.size).toBe(0);
      await resumeIdentity(page, fixture);
      await expect.poll(() => writes(fixture).length, { timeout: 2_000 }).toBe(1);
      expect(fixture.calls.filter(call => call.name === "training.start")).toEqual([original]);
      expect(writes(fixture)[0]).toMatchObject({ name: "training.heartbeat", actor: 101, input: { sessionKey: original.input.sessionKey, sequence: 1, activeSeconds: 2 } });
      expect(total(fixture)).toBe(2);
      expect(fixture.completed.size).toBe(0);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("retries a lost heartbeat acknowledgement with the exact payload only after the same actor resumes", async () => {
    const { page, fixture } = await setup();
    try {
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("recording");
      fixture.failWrite = true;
      await page.clock.runFor(2_000);
      await page.evaluate(() => (window as any).recording.retry());
      await expect.poll(() => writes(fixture).length, { timeout: 2_000 }).toBe(1);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      const original = writes(fixture)[0];
      await holdIdentity(page, fixture);
      await pendingTriggers(page);
      expect(writes(fixture)).toEqual([original]);
      fixture.failWrite = false;
      await resumeIdentity(page, fixture);
      await expect.poll(() => writes(fixture).length, { timeout: 2_000 }).toBe(2);
      expect(writes(fixture)).toEqual([original, original]);
      expect(fixture.recorded.size).toBe(1);
      expect(total(fixture)).toBe(2);
      expect(fixture.completed.size).toBe(0);
    } finally { await close(page, fixture); }
  }, 15_000);

  it.each([false, true])("retires learner-101 cleanup and delayed starts permanently on changed actor (outstanding=%s)", async outstanding => {
    const { page, fixture } = await setup();
    try {
      fixture.holdStart = outstanding;
      fixture.failStart = !outstanding;
      await interact(page);
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(1);
      if (!outstanding) await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await page.evaluate(() => { (window as any).oldRetry = (window as any).recording.retry; });
      await holdIdentity(page, fixture);
      await setCookieActor(page, 202);
      await pendingTriggers(page);
      expect(fixture.calls).toEqual([original]);
      await resumeIdentity(page, fixture, 202);
      fixture.holdStart = false;
      fixture.failStart = false;
      fixture.releaseStart?.();
      fixture.releaseStart = undefined;
      await page.evaluate(() => {
        (window as any).oldRetry();
        window.dispatchEvent(new Event("online"));
      });
      await page.clock.runFor(65_000);
      expect(fixture.calls).toEqual([original]);
      expect(fixture.recorded.size).toBe(0);
      expect(fixture.completed.size).toBe(0);
      await interact(page);
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      expect(fixture.calls[1].actor).toBe(202);
      expect(fixture.calls[1].input.sessionKey).not.toBe(original.input.sessionKey);
      await page.clock.runFor(1_000);
      await page.evaluate(() => (window as any).setEnabled(false));
      await expect.poll(() => fixture.completed.size, { timeout: 2_000 }).toBe(1);
      expect(writes(fixture).every(call => call.actor === 202 && call.input.sessionKey !== original.input.sessionKey)).toBe(true);
      expect(total(fixture)).toBe(1);
      // Returning to the same identity string cannot resurrect its old token.
      await resumeIdentityAfterRefetch(page, fixture, 101);
      await page.evaluate(() => (window as any).oldRetry());
      await page.clock.runFor(65_000);
      expect(fixture.calls.filter(call => call.input.sessionKey === original.input.sessionKey)).toEqual([original]);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("keeps an ordinary same-owner route cleanup drain retryable until its final acknowledgement", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await page.evaluate(() => (window as any).setMounted(false));
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      expect(fixture.calls[1]).toEqual(original);
      fixture.failStart = false;
      await page.clock.runFor(5_000);
      await expect.poll(() => fixture.completed.size, { timeout: 2_000 }).toBe(1);
      expect(fixture.calls[2]).toEqual(original);
      expect(writes(fixture)).toHaveLength(1);
      expect(writes(fixture)[0]).toMatchObject({ name: "training.complete", actor: 101, input: { sessionKey: original.input.sessionKey, sequence: 1, activeSeconds: 2 } });
      expect(total(fixture)).toBe(2);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("rejects an already scheduled old-owner route drain when the still-mounted identity observer changes actor", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      await page.evaluate(() => (window as any).setMounted(false));
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      const before = [...fixture.calls];
      await holdIdentity(page, fixture);
      await setCookieActor(page, 202);
      fixture.failStart = false;
      await page.clock.runFor(5_000);
      expect(fixture.calls).toEqual(before);
      await resumeIdentity(page, fixture, 202);
      fixture.failStart = false;
      await page.clock.runFor(65_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.recorded.size).toBe(0);
      expect(fixture.completed.size).toBe(0);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("retires a failed-before-persist start after the whole parent unmounts, including A to B to A between drain ticks", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await page.evaluate(() => (window as any).unmountParent());
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      expect(fixture.calls).toEqual([original, original]);
      await expect.poll(() => page.evaluate(() => (window as any).authCache().observers), { timeout: 2_000 }).toBe(0);
      const before = [...fixture.calls];
      fixture.failStart = false;
      await setCookieActor(page, 202);
      await holdDetachedIdentity(page, fixture);
      await page.clock.runFor(5_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.sessions.size).toBe(0);
      await resumeDetachedIdentity(page, fixture, 202);
      await page.clock.runFor(5_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.sessions.size).toBe(0);
      // No drain poll sees B in this second recheck. The cache subscription must
      // still remember its settled replacement when A returns.
      await holdDetachedIdentity(page, fixture);
      await resumeDetachedIdentity(page, fixture, 101);
      await page.clock.runFor(65_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.sessions.size).toBe(0);
      expect(fixture.recorded.size).toBe(0);
      expect(fixture.completed.size).toBe(0);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("remembers a whole-parent A to B to A replacement entirely between cleanup drain polls", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      await page.evaluate(() => (window as any).unmountParent());
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      const before = [...fixture.calls];
      await expect.poll(() => page.evaluate(() => (window as any).authCache().observers), { timeout: 2_000 }).toBe(0);
      await holdDetachedIdentity(page, fixture);
      await resumeDetachedIdentity(page, fixture, 202);
      await holdDetachedIdentity(page, fixture);
      await resumeDetachedIdentity(page, fixture, 101);
      fixture.failStart = false;
      await page.clock.runFor(65_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.sessions.size).toBe(0);
      expect(fixture.recorded.size).toBe(0);
      expect(fixture.completed.size).toBe(0);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("resumes the exact original once when the whole parent unmounts during a same-actor auth recheck", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await holdIdentity(page, fixture);
      await page.evaluate(() => (window as any).unmountParent());
      await expect.poll(() => page.evaluate(() => (window as any).authCache().observers), { timeout: 2_000 }).toBe(0);
      fixture.failStart = false;
      await page.clock.runFor(5_000);
      expect(fixture.calls).toEqual([original]);
      expect(fixture.sessions.size).toBe(0);
      await resumeDetachedIdentity(page, fixture, 101);
      await page.clock.runFor(5_000);
      await expect.poll(() => fixture.completed.size, { timeout: 2_000 }).toBe(1);
      expect(fixture.calls.filter(call => call.name === "training.start")).toEqual([original, original]);
      expect([...fixture.sessions]).toEqual([[original.input.sessionKey, 101]]);
      expect(writes(fixture)).toHaveLength(1);
      expect(writes(fixture)[0]).toMatchObject({ name: "training.complete", actor: 101,
        input: { sessionKey: original.input.sessionKey, sequence: 1, activeSeconds: 2 } });
      expect(total(fixture)).toBe(2);
      await page.clock.runFor(65_000);
      expect(fixture.calls).toHaveLength(3);
      expect(fixture.recorded.size).toBe(1);
    } finally { await close(page, fixture); }
  }, 15_000);

  it("drains an ordinary same-owner whole-parent cleanup once without requiring another auth recheck", async () => {
    const { page, fixture } = await setup();
    try {
      fixture.failStart = true;
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      await page.clock.runFor(2_000);
      const original = fixture.calls[0];
      await page.evaluate(() => (window as any).unmountParent());
      await expect.poll(() => fixture.calls.length, { timeout: 2_000 }).toBe(2);
      await expect.poll(() => page.evaluate(() => (window as any).authCache().observers), { timeout: 2_000 }).toBe(0);
      fixture.failStart = false;
      await page.clock.runFor(5_000);
      await expect.poll(() => fixture.completed.size, { timeout: 2_000 }).toBe(1);
      expect(fixture.calls.filter(call => call.name === "training.start")).toEqual([original, original, original]);
      expect([...fixture.sessions]).toEqual([[original.input.sessionKey, 101]]);
      expect(writes(fixture)).toHaveLength(1);
      expect(writes(fixture)[0]).toMatchObject({ name: "training.complete", actor: 101,
        input: { sessionKey: original.input.sessionKey, sequence: 1, activeSeconds: 2 } });
      await page.clock.runFor(65_000);
      expect(fixture.calls).toHaveLength(4);
      expect(fixture.recorded.size).toBe(1);
      expect(total(fixture)).toBe(2);
    } finally { await close(page, fixture); }
  }, 15_000);

  it.each(["heartbeat", "complete"])("gates a detached lost-%s-ack queue during a recheck and retires it for another actor", async kind => {
    const { page, fixture } = await setup();
    try {
      await interact(page);
      await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("recording");
      await page.clock.runFor(2_000);
      fixture.failWrite = true;
      if (kind === "heartbeat") {
        await page.evaluate(() => (window as any).recording.retry());
        await expect.poll(() => page.evaluate(() => (window as any).recording.status), { timeout: 2_000 }).toBe("retrying");
      }
      await page.evaluate(() => (window as any).unmountParent());
      await expect.poll(() => writes(fixture).length, { timeout: 2_000 }).toBe(kind === "heartbeat" ? 2 : 1);
      await expect.poll(() => page.evaluate(() => (window as any).authCache().observers), { timeout: 2_000 }).toBe(0);
      const before = [...fixture.calls];
      fixture.failWrite = false;
      await setCookieActor(page, 202);
      await holdDetachedIdentity(page, fixture);
      await page.clock.runFor(5_000);
      expect(fixture.calls).toEqual(before);
      await resumeDetachedIdentity(page, fixture, 202);
      await page.clock.runFor(65_000);
      expect(fixture.calls).toEqual(before);
      expect(fixture.calls.every(call => call.actor === 101)).toBe(true);
      expect(fixture.sessions.size).toBe(1);
      expect(fixture.recorded.size).toBe(1);
      expect(total(fixture)).toBe(2);
    } finally { await close(page, fixture); }
  }, 15_000);
});

async function resumeIdentityAfterRefetch(page: Page, fixture: Fixture, user: number) {
  await holdIdentity(page, fixture);
  await resumeIdentity(page, fixture, user);
}

async function holdDetachedIdentity(page: Page, fixture: Fixture) {
  fixture.holdAuth = true;
  await page.evaluate(() => { void (window as any).refetchAuth(); });
  await expect.poll(() => Boolean(fixture.releaseAuth), { timeout: 2_000 }).toBe(true);
  expect(await page.evaluate(() => (window as any).authCache().auth.fetchStatus)).toBe("fetching");
}

async function resumeDetachedIdentity(page: Page, fixture: Fixture, user: number) {
  await setCookieActor(page, user);
  fixture.holdAuth = false;
  fixture.releaseAuth?.();
  fixture.releaseAuth = undefined;
  await expect.poll(() => page.evaluate(() => {
    const { auth } = (window as any).authCache();
    return { id: auth.data?.id, status: auth.status, fetchStatus: auth.fetchStatus };
  }), { timeout: 2_000 }).toEqual({ id: user, status: "success", fetchStatus: "idle" });
}

async function setCookieActor(page: Page, actor: number) {
  await page.context().addCookies([{ name: "fixture_actor", value: String(actor), url: origin, httpOnly: true }]);
}
