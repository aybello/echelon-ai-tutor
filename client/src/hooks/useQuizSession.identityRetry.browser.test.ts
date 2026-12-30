import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import superjson from "superjson";
import type { AssessmentActivityCapability, AssessmentActivityRecordInput } from "../../../shared/assessmentActivity";

// This is an intercepted HTTP fixture, not evidence of database uniqueness.
// The production hook, logger, status UI, outbox, React Query and tRPC HTTP
// transport are bundled unchanged. No app server, DB or provider is contacted.
const origin = "https://identity-retry.practice.test";
const courses = [
  { name: "Ontario OIT", key: "oit", path: "/quiz", search: "?province=ON" },
  {
    name: "U.S. WPI Class II Water",
    key: "wpi-class2-water",
    path: "/wpi-class2-water",
    search: "?country=US&state=OR",
  },
] as const;
type Course = (typeof courses)[number];
let browser: Browser;
let script: string;

beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, { useEffect, useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
        import { getQueryKey } from '@trpc/react-query';
        import { createAppTrpcLinks } from './client/src/lib/trpcLinks';
        import { trpc } from './client/src/lib/trpc';
        import { useQuizSession } from './client/src/hooks/useQuizSession';
        import { useAttemptLogger } from './client/src/components/QuizModeBar';
        import PracticeSaveStatus, { useVerifiedPracticeSaveScope } from './client/src/components/PracticeSaveStatus';
        import { listPendingPracticeSaves, practiceSaveInput } from './client/src/lib/practiceSaveOutbox';
        Math.random=()=>0;
        Object.defineProperty(navigator,'doNotTrack',{value:window.trackActivity?'0':'1',configurable:true});
        const client=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false,gcTime:Infinity},mutations:{retry:false}}});
        const authKey=getQueryKey(trpc.auth.me,undefined,'query');
        const emailKey=getQueryKey(trpc.dashboardAuth.me,undefined,'query');
        const accessKey=getQueryKey(trpc.stripe.checkAccess,{examType:window.course,email:undefined,accessToken:undefined},'query');
        // Seed only the old verified result. Mount/refetch still uses the actual
        // HTTP link and authoritative React Query fetchStatus transitions.
        client.setQueryData(authKey,{id:101});
        client.setQueryData(emailKey,null);
        const rpc=trpc.createClient({links:createAppTrpcLinks()});
        window.identityQueries=()=>({auth:client.getQueryState(authKey),email:client.getQueryState(emailKey),access:client.getQueryState(accessKey)});
        window.refetchAuth=()=>client.refetchQueries({queryKey:authKey,exact:true});
        window.invalidateAuth=()=>client.invalidateQueries({queryKey:authKey,exact:true,refetchType:'none'});
        window.setQueryOnline=value=>onlineManager.setOnline(value);
        window.outbox=()=>listPendingPracticeSaves(localStorage,{identity:'user:101',courseKey:window.course});
        window.outboxInput=()=>window.outbox().map(item=>practiceSaveInput(item));
        window.canonicalSettled=()=>client.getMutationCache().getAll().some(mutation=>
          mutation.state.variables?.operationId===window.outboxInput()[0]?.operationId &&
          ['success','error'].includes(mutation.state.status));
        function NavigationObserver(){
          const auth=trpc.auth.me.useQuery(undefined,{retry:false});
          useEffect(()=>{window.navigationAuth={status:auth.status,fetchStatus:auth.fetchStatus,dataUpdatedAt:auth.dataUpdatedAt,isFetchedAfterMount:auth.isFetchedAfterMount}},[auth.status,auth.fetchStatus,auth.dataUpdatedAt,auth.isFetchedAfterMount]);
          return <nav>Synthetic navigation</nav>;
        }
        const emptyBank=[];
        function App(){
          const [statusVisible,setStatusVisible]=useState(true);
          window.setStatusVisible=setStatusVisible;
          const session=useQuizSession({examType:window.course,allQuestions:emptyBank});
          const scope=useVerifiedPracticeSaveScope(window.course);
          const directLogger=useAttemptLogger(window.course,'standard','synthetic-direct-logger');
          // Activity and canonical RPCs can cause concurrent discarded renders.
          // Expose the actual committed callbacks, never speculative render state.
          useEffect(()=>{window.session=session;window.strictScope=scope;window.directLogger=directLogger;
            window.committedSession=session;window.committedScope=scope});
          // Match the current-question branch in QuizShell, including its
          // navigation observer's initial stale auth refetch.
          if(!session.current)return <p data-testid="loading">Loading synthetic question</p>;
          return <main><NavigationObserver/>{statusVisible&&<aside data-testid="save-panel"><PracticeSaveStatus courseKey={window.course}/></aside>}
            <p data-testid="question">{session.current.question}</p>
            <button onClick={()=>session.setSelected(1)}>Select synthetic answer 1</button>
            <button onClick={()=>session.handleConfirm()}>Confirm synthetic answer</button>
          </main>;
        }
        createRoot(document.getElementById('root')).render(
          <trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}><App/></QueryClientProvider></trpc.Provider>
        );
      `,
    },
    alias: {
      "@": `${process.cwd()}/client/src`,
      "@shared": `${process.cwd()}/shared`,
    },
    plugins: [
      {
        name: "unrelated-quiz-boundaries-only",
        setup(builder) {
          builder.onResolve(
            {
              filter:
                /^sonner$|^@\/components\/(QuizGate|QuizSettingsDrawer)$|^@\/hooks\/useLearningActivitySession$/,
            },
            args => ({ path: args.path, namespace: "fixture" })
          );
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
            contents: (
              {
                sonner: `export const toast=Object.assign(()=>{},{error(){},warning(){}});`,
                "@/components/QuizGate": `export const setTrialUnlocked=()=>{};`,
                "@/components/QuizSettingsDrawer": `export const DEFAULT_QUIZ_SETTINGS={sessionSize:15,difficulty:'all',timedMode:false,timedSeconds:60};`,
                "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=()=>{};`,
              } as Record<string, string>
            )[args.path],
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium" } : {}),
    args: ["--no-sandbox"],
  });
}, 30_000);

afterAll(async () => {
  await browser?.close();
});

type AttemptInput = {
  operationId: string;
  examType: string;
  questionId: number;
  selectedIndex: number;
  bankKey: string;
  quizMode: string;
  sessionId: string;
  confidence: string | null;
  bookmarked: boolean;
  attemptToken: string;
};
type Fixture = {
  user: { id: number };
  auth: number;
  questions: Record<string, unknown>[];
  holdAuth: boolean;
  releaseAuth?: () => void;
  holdRetry: boolean;
  releaseRetry?: () => void;
  holdCanonical: boolean;
  releaseCanonical?: () => void;
  canonicalResult: "lost" | "success" | "failure";
  capabilities: AssessmentActivityCapability[];
  activity: (AssessmentActivityRecordInput & { user: number })[];
  resumes: string[];
  attempts: AttemptInput[];
  recorded: Map<string, AttemptInput>;
  outboxAtFirstSend?: unknown[];
  blocked: string[];
  unexpected: string[];
  errors: string[];
};

async function setup(course: Course, tracking = false) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(2_000);
  page.setDefaultNavigationTimeout(5_000);
  const fixture: Fixture = {
    user: { id: 101 },
    auth: 0,
    questions: [],
    holdAuth: false,
    holdRetry: true,
    holdCanonical: false,
    canonicalResult: "lost",
    capabilities: [],
    activity: [],
    resumes: [],
    attempts: [],
    recorded: new Map(),
    blocked: [],
    unexpected: [],
    errors: [],
  };
  page.on("pageerror", error => fixture.errors.push(error.message));
  // Install at context level before navigation. All requests, including every
  // tRPC procedure and any accidental external request, are intercepted.
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      fixture.blocked.push(url.origin);
      return route.abort("blockedbyclient");
    }
    if (url.pathname === course.path)
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><div id="root"></div><script>window.course=${JSON.stringify(course.key)};window.trackActivity=${tracking}</script>`,
      });
    const names = url.pathname.replace("/api/trpc/", "").split(",");
    const raw = JSON.parse(
      route.request().method() === "POST"
        ? (route.request().postData() ?? "null")
        : (url.searchParams.get("input") ?? "null")
    );
    const batch = url.searchParams.has("batch");
    const responses = await Promise.all(names.map(async (name, index) => {
      const input: any = superjson.deserialize(batch ? raw[index] : raw);
      let data: unknown;
      if (name === "auth.me") {
        fixture.auth++;
        if (fixture.holdAuth)
          await new Promise<void>(resolve => {
            fixture.releaseAuth = resolve;
          });
        else await new Promise(resolve => setTimeout(resolve, 35));
        data = fixture.user;
      } else if (name === "dashboardAuth.me") data = null;
      else if (name === "stripe.checkAccess") data = { hasAccess: true };
      else if (name === "quiz.getRandomQuestions") {
        fixture.questions.push(input);
        const generation = fixture.questions.length;
        const token = [
          Buffer.from(JSON.stringify({ alg: "synthetic-only" })).toString(
            "base64url"
          ),
          Buffer.from(
            JSON.stringify({
              exp: Math.floor(Date.now() / 1000) + 3_600,
              fixture: "pr499-identity-retry",
            })
          ).toString("base64url"),
          "synthetic-signature-not-a-real-receipt",
        ].join(".");
        const capability: AssessmentActivityCapability = {
          tracking: true,
          sessionId: `00000000-0000-4000-8000-${String(generation).padStart(12, "0")}`,
          capability: `synthetic-observation:${course.key}:${generation}`,
          nextSequence: 2,
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          source: "observed",
        };
        if (tracking) fixture.capabilities.push(capability);
        data = {
          questions: Array.from({ length: tracking ? 1 : 15 }, (_, i) => ({
            id: generation * 100 + i + 1,
            module: "Synthetic module",
            topic: "Synthetic topic",
            difficulty: "medium",
            question: `Synthetic ${course.key} question ${generation}-${i}`,
            options: ["Synthetic A", "Synthetic B", "Synthetic C", "Synthetic D"],
            correctIndex: 2,
            explanation: "Synthetic explanation",
            isCalc: false,
            attemptToken: token,
            ...(tracking && { activityTracking: capability }),
          })),
          total: 1000,
          locked: false,
          hasMore: false,
        };
      } else if (name === "quiz.getMissedQuestions")
        data = { total: 0, questionIds: [] };
      else if (
        name === "dashboard.bookmarkedQuestions" ||
        name === "dashboard.lowConfidenceQuestions"
      )
        data = [];
      else if (name === "funnelAnalytics.track") data = { success: true };
      else if (name === "assessmentActivity.record") {
        fixture.activity.push({ ...input, user: fixture.user.id });
        data = { tracking: true, recorded: true, accepted: input.events.length, duplicates: 0,
          nextSequence: Math.max(...input.events.map((event: { sequence: number }) => event.sequence)) + 1,
          status: "active", source: "observed" };
      } else if (name === "assessmentActivity.resume") {
        fixture.resumes.push(input.capability);
        const capability = fixture.capabilities.find(cap => cap.capability === input.capability);
        data = capability ? { ...capability, status: "active" } : { tracking: false };
      } else if (name === "quiz.logAttempt") {
        fixture.attempts.push(input);
        // Record before dropping the first acknowledgement. Retry is deduplicated
        // by exact operation ID in this fixture map, not in a real database.
        if (!fixture.recorded.has(input.operationId))
          fixture.recorded.set(input.operationId, input);
        if (fixture.attempts.length === 1) {
          fixture.outboxAtFirstSend = await page.evaluate(() =>
            (window as any).outbox()
          );
          if (fixture.holdCanonical)
            await new Promise<void>(resolve => { fixture.releaseCanonical = resolve; });
          if (fixture.canonicalResult === "lost") return null;
          data = { success: fixture.canonicalResult === "success" };
        } else {
          if (fixture.holdRetry)
            await new Promise<void>(resolve => {
              fixture.releaseRetry = resolve;
            });
          data = { success: true };
        }
      } else {
        fixture.unexpected.push(name);
        return null;
      }
      return { result: { data: superjson.serialize(data) } };
    }));
    if (responses.some(response => response === null)) return route.abort("failed");
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(batch ? responses : responses[0]),
    });
  });
  await page.goto(`${origin}${course.path}${course.search}`);
  await page.addScriptTag({ content: script });
  return { page, fixture };
}

async function state(page: Page) {
  return page.evaluate(() => {
    const w = window as any;
    return {
      id: w.session?.current?.id ?? null,
      token: w.session?.current?.attemptToken ?? null,
      selected: w.session?.selected,
      confidence: w.session?.confidence,
      confirmed: w.session?.confirmed,
      history: w.session?.history.map((h: any) => ({
        id: h.questionId,
        selected: h.selectedOption,
      })),
      paused: w.session?.identityPaused,
      scope: w.strictScope,
      outbox: w.outbox(),
    };
  });
}

async function renderedTurn(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
}

async function settled(page: Page, user = 101) {
  const ready = () =>
    page.evaluate(userId => {
      const w = window as any;
      const queries = w.identityQueries();
      const navigation = w.navigationAuth;
      return Boolean(
        Object.values(queries).every(
          (q: any) => q?.status === "success" && q.fetchStatus === "idle"
        ) &&
        queries.auth.data?.id === userId &&
        queries.access.data?.hasAccess === true &&
        navigation?.isFetchedAfterMount &&
        navigation.status === "success" &&
        navigation.fetchStatus === "idle" &&
        navigation.dataUpdatedAt === queries.auth.dataUpdatedAt &&
        w.session?.current?.id &&
        w.session.questionStatus === undefined &&
        w.strictScope?.identity === "user:" + userId &&
        w.committedSession === w.session &&
        w.committedScope === w.strictScope
      );
    }, user);
  // Initial scope and current can coexist transiently before the queue reset
  // and navigation mount-refetch effects. Require the committed idle result
  // to survive two animation frames before capturing callbacks or selections.
  await expect
    .poll(
      async () => {
        if (!(await ready())) return false;
        await renderedTurn(page);
        return ready();
      },
      { timeout: 3_000 }
    )
    .toBe(true);
}

async function selectAndCapture(page: Page) {
  await page
    .getByRole("button", { name: "Select synthetic answer 1", exact: true })
    .click();
  await page.evaluate(() => (window as any).session.setConfidence(50));
  await expect
    .poll(
      async () => {
        const s = await state(page);
        return s.selected === 1 && s.confidence === 50;
      },
      { timeout: 2_000 }
    )
    .toBe(true);
  await renderedTurn(page);
  await page.evaluate(() => {
    const w = window as any;
    w.oldConfirm = w.session.handleConfirm;
    w.oldTimeUp = w.session.handleTimeUp;
    w.oldSelect = w.session.setSelected;
    w.oldLogger = w.directLogger;
    w.originalInput = {
      questionId: w.session.current.id,
      attemptToken: w.session.current.attemptToken,
      selectedIndex: 1,
      bankKey: w.course,
      confidenceLevel: 2,
    };
  });
  return state(page);
}

async function holdIdentity(page: Page, fixture: Fixture) {
  const count = fixture.auth;
  fixture.holdAuth = true;
  await page.evaluate(() => {
    void (window as any).refetchAuth();
  });
  await expect.poll(() => fixture.auth, { timeout: 2_000 }).toBe(count + 1);
  await expect
    .poll(async () => (await state(page)).scope, { timeout: 2_000 })
    .toBeNull();
  await expect
    .poll(async () => (await state(page)).paused, { timeout: 2_000 })
    .toBe(true);
}

async function invokeWhilePending(page: Page) {
  await page.evaluate(async () => {
    const w = window as any;
    w.session.setSelected(3);
    w.session.setConfidence(3);
    w.session.handleConfirm();
    w.session.handleTimeUp();
    w.session.handleNext();
    w.oldSelect(0);
    w.oldConfirm();
    w.oldTimeUp();
    // Both the current real logger and a logger captured while verified must
    // reject pending identity without even enqueueing an operation.
    w.directResults = await Promise.all([
      w.directLogger(w.originalInput),
      w.oldLogger(w.originalInput),
    ]);
  });
  await renderedTurn(page);
}

async function releaseIdentity(page: Page, fixture: Fixture, user = 101) {
  fixture.holdAuth = false;
  fixture.releaseAuth?.();
  fixture.releaseAuth = undefined;
  await settled(page, user);
}

async function close(page: Page, fixture: Fixture) {
  fixture.holdAuth = false;
  fixture.holdRetry = false;
  fixture.releaseAuth?.();
  fixture.releaseRetry?.();
  fixture.releaseCanonical?.();
  await page.context().close();
}

function cleanFixture(fixture: Fixture) {
  expect(fixture.blocked, "unexpected outbound origins were blocked").toEqual(
    []
  );
  expect(
    fixture.unexpected,
    "only explicit synthetic procedures are allowed"
  ).toEqual([]);
  expect(
    fixture.errors,
    "browser must have no uncaught application errors"
  ).toEqual([]);
}

const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function terminalEvents(fixture: Fixture, capability: string) {
  return fixture.activity.filter(batch => batch.capability === capability).flatMap(batch =>
    batch.events.filter(event => event.action === "completed" || event.action === "abandoned")
      .map(event => ({ ...event, capability: batch.capability, user: batch.user })));
}

async function activityIdle(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    Object.keys(sessionStorage).filter(key => key.startsWith("echelon:assessment-activity-outbox:v1:"))
  ), { timeout: 2_000 }).toEqual([]);
  await renderedTurn(page);
}

describe.each(courses)(
  "$name real identity and durable attempt retry",
  course => {
    it.each(["success", "failure"] as const)("retains a canonical %s acknowledgement received while pending and completes the exact original capability once", async result => {
      const { page, fixture } = await setup(course, true);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const capability = await page.evaluate(() => (window as any).session.current.activityTracking.capability);
        fixture.holdCanonical = true;
        fixture.canonicalResult = result;
        await page.getByRole("button", { name: "Confirm synthetic answer", exact: true }).click();
        await expect.poll(() => Boolean(fixture.releaseCanonical), { timeout: 2_000 }).toBe(true);
        await activityIdle(page);
        if (result === "success") {
          // Retire the answered page while its real canonical request is held.
          // The replacement question must never adopt that acknowledgement.
          await page.evaluate(() => (window as any).session.handleModuleChange("Synthetic replacement"));
          await settled(page);
          expect((await state(page)).id).not.toBe(before.id);
          await activityIdle(page);
        }
        await holdIdentity(page, fixture);
        const activityCount = fixture.activity.length;
        const resumeCount = fixture.resumes.length;
        fixture.holdCanonical = false;
        fixture.releaseCanonical?.();
        fixture.releaseCanonical = undefined;
        if (result === "success") {
          await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
        } else {
          await expect.poll(() => page.evaluate(() => (window as any).canonicalSettled()), { timeout: 2_000 }).toBe(true);
          await expect.poll(() => page.getByRole("button", { name: "Retry pending answer", exact: true }).count(), { timeout: 2_000 }).toBe(0);
          await expect.poll(() => page.evaluate(() => (window as any).identityQueries().auth.fetchStatus), { timeout: 2_000 }).toBe("fetching");
        }
        await renderedTurn(page);
        expect(fixture.activity).toHaveLength(activityCount);
        expect(fixture.resumes).toHaveLength(resumeCount);
        expect(terminalEvents(fixture, capability)).toEqual([]);
        await releaseIdentity(page, fixture);
        if (result === "failure") {
          const original = fixture.attempts[0];
          expect((await state(page)).outbox).toHaveLength(1);
          const retry = page.getByRole("button", { name: "Retry pending answer", exact: true });
          await expect.poll(() => retry.isEnabled(), { timeout: 2_000 }).toBe(true);
          fixture.holdRetry = false;
          await retry.click();
          await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
          expect(fixture.attempts).toEqual([original, original]);
          await page.evaluate(() => (window as any).session.handleNext());
        }
        await expect.poll(() => terminalEvents(fixture, capability), { timeout: 2_000 }).toEqual([
          expect.objectContaining({ action: "completed", capability, user: 101 }),
        ]);
        await activityIdle(page);
        expect(terminalEvents(fixture, capability)).toHaveLength(1);
        expect(fixture.activity.every(batch => batch.user === 101)).toBe(true);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it.each([
      { result: "success", phase: "pending" },
      { result: "failure", phase: "pending" },
      { result: "success", phase: "replacement" },
      { result: "failure", phase: "replacement" },
    ] as const)("does not adopt a canonical $result acknowledgement in $phase when another learner settles", async ({ result, phase }) => {
      const { page, fixture } = await setup(course, true);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const capability = await page.evaluate(() => (window as any).session.current.activityTracking.capability);
        fixture.holdCanonical = true;
        fixture.canonicalResult = result;
        await page.getByRole("button", { name: "Confirm synthetic answer", exact: true }).click();
        await expect.poll(() => Boolean(fixture.releaseCanonical), { timeout: 2_000 }).toBe(true);
        await activityIdle(page);
        await page.evaluate(() => (window as any).session.handleModuleChange("Synthetic replacement"));
        await settled(page);
        await activityIdle(page);
        await holdIdentity(page, fixture);
        const originalActivity = fixture.activity.filter(batch => batch.capability === capability);
        if (phase === "replacement") {
          fixture.user = { id: 202 };
          await releaseIdentity(page, fixture, 202);
          expect((await state(page)).id).not.toBe(before.id);
          await activityIdle(page);
        }
        fixture.holdCanonical = false;
        fixture.releaseCanonical?.();
        fixture.releaseCanonical = undefined;
        if (result === "success")
          await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
        else
          await expect.poll(() => page.evaluate(() => (window as any).canonicalSettled()), { timeout: 2_000 }).toBe(true);
        if (phase === "pending") {
          await renderedTurn(page);
          expect(fixture.activity.filter(batch => batch.capability === capability)).toEqual(originalActivity);
          fixture.user = { id: 202 };
          await releaseIdentity(page, fixture, 202);
          expect((await state(page)).id).not.toBe(before.id);
        }
        await renderedTurn(page);
        await activityIdle(page);
        expect(fixture.activity.filter(batch => batch.capability === capability)).toEqual(originalActivity);
        expect(terminalEvents(fixture, capability)).toEqual([]);
        expect((await state(page)).history).toEqual([]);
        expect((await state(page)).confirmed).toBe(false);
        expect(fixture.activity.filter(batch => batch.user === 202).every(batch => batch.capability !== capability)).toBe(true);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it.each(["mounted", "unmounted"] as const)("retains an actual status-button retry acknowledgement with its panel %s while pending, without activity before the same owner resumes", async panel => {
      const { page, fixture } = await setup(course, true);
      try {
        await settled(page);
        await selectAndCapture(page);
        const capability = await page.evaluate(() => (window as any).session.current.activityTracking.capability);
        await page.getByRole("button", { name: "Confirm synthetic answer", exact: true }).click();
        const retry = page.getByRole("button", { name: "Retry pending answer", exact: true });
        await expect.poll(() => retry.isEnabled(), { timeout: 2_000 }).toBe(true);
        await activityIdle(page);
        const original = fixture.attempts[0];
        await retry.click();
        await expect.poll(() => Boolean(fixture.releaseRetry), { timeout: 2_000 }).toBe(true);
        await holdIdentity(page, fixture);
        expect(await retry.count()).toBe(0);
        if (panel === "unmounted") {
          await page.evaluate(() => (window as any).setStatusVisible(false));
          await expect.poll(() => page.getByTestId("save-panel").count(), { timeout: 2_000 }).toBe(0);
        }
        const activityCount = fixture.activity.length;
        const resumeCount = fixture.resumes.length;
        fixture.holdRetry = false;
        fixture.releaseRetry?.();
        fixture.releaseRetry = undefined;
        await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original, original]);
        expect((await state(page)).outbox).toEqual([]);
        expect(fixture.activity).toHaveLength(activityCount);
        expect(fixture.resumes).toHaveLength(resumeCount);
        expect(terminalEvents(fixture, capability)).toEqual([]);
        await releaseIdentity(page, fixture);
        await page.evaluate(() => (window as any).session.handleNext());
        await expect.poll(() => terminalEvents(fixture, capability), { timeout: 2_000 }).toEqual([
          expect.objectContaining({ action: "completed", capability, user: 101 }),
        ]);
        await page.evaluate(() => (window as any).setStatusVisible(true));
        await activityIdle(page);
        expect(terminalEvents(fixture, capability)).toHaveLength(1);
        expect(fixture.attempts).toEqual([original, original]);
        expect(fixture.activity.every(batch => batch.user === 101)).toBe(true);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it.each([
      { panel: "mounted", phase: "pending" },
      { panel: "unmounted", phase: "pending" },
      { panel: "mounted", phase: "replacement" },
      { panel: "unmounted", phase: "replacement" },
    ] as const)("does not adopt an actual status-button retry acknowledgement with its panel $panel in $phase when another learner settles", async ({ panel, phase }) => {
      const { page, fixture } = await setup(course, true);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const capability = await page.evaluate(() => (window as any).session.current.activityTracking.capability);
        await page.getByRole("button", { name: "Confirm synthetic answer", exact: true }).click();
        const retry = page.getByRole("button", { name: "Retry pending answer", exact: true });
        await expect.poll(() => retry.isEnabled(), { timeout: 2_000 }).toBe(true);
        await activityIdle(page);
        const original = fixture.attempts[0];
        await retry.click();
        await expect.poll(() => Boolean(fixture.releaseRetry), { timeout: 2_000 }).toBe(true);
        await holdIdentity(page, fixture);
        expect(await retry.count()).toBe(0);
        if (panel === "unmounted") {
          await page.evaluate(() => (window as any).setStatusVisible(false));
          await expect.poll(() => page.getByTestId("save-panel").count(), { timeout: 2_000 }).toBe(0);
        }
        const originalActivity = fixture.activity.filter(batch => batch.capability === capability);
        if (phase === "replacement") {
          fixture.user = { id: 202 };
          await releaseIdentity(page, fixture, 202);
          await activityIdle(page);
        }
        const activityCount = fixture.activity.length;
        const resumeCount = fixture.resumes.length;
        fixture.holdRetry = false;
        fixture.releaseRetry?.();
        fixture.releaseRetry = undefined;
        await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original, original]);
        expect(fixture.activity).toHaveLength(activityCount);
        expect(fixture.resumes).toHaveLength(resumeCount);
        if (phase === "pending") {
          fixture.user = { id: 202 };
          await releaseIdentity(page, fixture, 202);
        }
        expect((await state(page)).id).not.toBe(before.id);
        await page.evaluate(() => (window as any).setStatusVisible(true));
        await activityIdle(page);
        expect(fixture.activity.filter(batch => batch.capability === capability)).toEqual(originalActivity);
        expect(terminalEvents(fixture, capability)).toEqual([]);
        expect((await state(page)).history).toEqual([]);
        expect((await state(page)).confirmed).toBe(false);
        expect(fixture.activity.filter(batch => batch.user === 202).every(batch => batch.capability !== capability)).toBe(true);
        expect(fixture.attempts).toEqual([original, original]);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it("blocks the actual retry button against invalidated-but-idle identity cache until successful revalidation", async () => {
      const { page, fixture } = await setup(course);
      try {
        await settled(page);
        await selectAndCapture(page);
        await page.getByRole("button", { name: "Confirm synthetic answer", exact: true }).click();
        const retry = page.getByRole("button", { name: "Retry pending answer", exact: true });
        await expect.poll(() => retry.isEnabled(), { timeout: 2_000 }).toBe(true);
        const original = fixture.attempts[0];
        const pending = (await state(page)).outbox;
        const authCount = fixture.auth;
        await page.evaluate(() => (window as any).invalidateAuth());
        expect(await page.evaluate(() => {
          const auth = (window as any).identityQueries().auth;
          return { invalidated: auth.isInvalidated, status: auth.status, fetchStatus: auth.fetchStatus };
        })).toEqual({ invalidated: true, status: "success", fetchStatus: "idle" });
        await retry.click();
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original]);
        expect(fixture.auth).toBe(authCount);
        expect((await state(page)).outbox).toEqual(pending);
        await page.evaluate(() => (window as any).refetchAuth());
        await settled(page);
        expect(await page.evaluate(() => (window as any).identityQueries().auth.isInvalidated)).toBe(false);
        expect(fixture.attempts).toEqual([original]);
        // Enter the real retry handler while verified, then invalidate in the
        // same JS turn before the guarded production HTTP link reaches fetch.
        await retry.evaluate((button: HTMLButtonElement) => {
          button.click();
          void (window as any).invalidateAuth();
        });
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original]);
        expect((await state(page)).outbox).toEqual(pending);
        expect(await page.evaluate(() => (window as any).identityQueries().auth.isInvalidated)).toBe(true);
        await page.evaluate(() => (window as any).refetchAuth());
        await settled(page);
        expect(await page.evaluate(() => (window as any).identityQueries().auth.isInvalidated)).toBe(false);
        fixture.holdRetry = false;
        await retry.click();
        await expect.poll(async () => (await state(page)).outbox, { timeout: 2_000 }).toEqual([]);
        expect(fixture.attempts).toEqual([original, original]);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it("pauses pending identity, preserves the same learner choice and retries lost acknowledgement only on explicit double-tap", async () => {
      const { page, fixture } = await setup(course);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const questionRequests = fixture.questions.length;
        expect(before).toMatchObject({
          selected: 1,
          confidence: 50,
          confirmed: false,
          history: [],
          outbox: [],
        });
        expect(
          fixture.questions.every(input => input.bankKey === course.key)
        ).toBe(true);
        expect(
          fixture.questions.every(input =>
            course.key === "oit"
              ? input.usPractice === undefined
              : input.usPractice === true
          )
        ).toBe(true);
        await holdIdentity(page, fixture);
        await invokeWhilePending(page);
        expect(await state(page)).toMatchObject({
          id: before.id,
          token: before.token,
          selected: 1,
          confidence: 50,
          confirmed: false,
          history: [],
          paused: true,
          scope: null,
          outbox: [],
        });
        expect(
          await page.evaluate(() => (window as any).directResults)
        ).toEqual([false, false]);
        expect(fixture.attempts).toEqual([]);
        expect(fixture.recorded.size).toBe(0);
        expect(fixture.questions).toHaveLength(questionRequests);
        await releaseIdentity(page, fixture);
        expect(await state(page)).toEqual({ ...before, paused: false });
        expect(fixture.questions).toHaveLength(questionRequests);
        expect(fixture.attempts).toEqual([]);

        await page
          .getByRole("button", {
            name: "Confirm synthetic answer",
            exact: true,
          })
          .click();
        const retry = page.getByRole("button", {
          name: "Retry pending answer",
          exact: true,
        });
        await expect
          .poll(() => fixture.attempts.length, { timeout: 2_000 })
          .toBe(1);
        await expect
          .poll(() => retry.isEnabled(), { timeout: 2_000 })
          .toBe(true);
        const pending = await state(page);
        expect(pending).toMatchObject({
          id: before.id,
          selected: 1,
          confirmed: true,
          history: [{ id: before.id, selected: 1 }],
        });
        expect(pending.outbox).toHaveLength(1);
        expect(fixture.outboxAtFirstSend).toEqual(pending.outbox);
        expect(fixture.recorded.size).toBe(1);
        const original = fixture.attempts[0];
        expect(original).toMatchObject({
          examType: course.key,
          bankKey: course.key,
          questionId: before.id,
          selectedIndex: 1,
          confidence: "medium",
          bookmarked: false,
          quizMode: "standard",
          attemptToken: before.token,
        });
        expect(original.operationId).toMatch(uuid);
        expect(original.sessionId).toMatch(uuid);
        expect(
          await page.evaluate(() => (window as any).outboxInput())
        ).toEqual([original]);
        expect(pending.outbox[0]).toMatchObject({
          operationId: original.operationId,
          sessionId: original.sessionId,
          idempotencyVersion: 1,
          scope: { identity: "user:101", courseKey: course.key },
        });

        // A second actual auth refetch must hide recovery while busy, then expose
        // the same original operation without automatically replaying it.
        await holdIdentity(page, fixture);
        expect(await retry.count()).toBe(0);
        expect((await state(page)).outbox).toEqual(pending.outbox);
        await releaseIdentity(page, fixture);
        await renderedTurn(page);
        expect(fixture.attempts).toHaveLength(1);
        expect(fixture.recorded.size).toBe(1);
        expect(fixture.questions).toHaveLength(questionRequests);
        expect((await state(page)).outbox).toEqual(pending.outbox);
        await expect
          .poll(() => retry.isEnabled(), { timeout: 2_000 })
          .toBe(true);

        // Two synchronous DOM clicks exercise the real React retry handler before
        // its disabled render; the ref guard must admit exactly one in-flight RPC.
        await retry.evaluate((element: HTMLButtonElement) => {
          element.click();
          element.click();
        });
        await expect
          .poll(() => fixture.attempts.length, { timeout: 2_000 })
          .toBe(2);
        await expect
          .poll(() => retry.isDisabled(), { timeout: 2_000 })
          .toBe(true);
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original, original]);
        expect([...fixture.recorded.values()]).toEqual([original]);
        expect((await state(page)).outbox).toEqual(pending.outbox);
        fixture.holdRetry = false;
        fixture.releaseRetry?.();
        fixture.releaseRetry = undefined;
        await expect
          .poll(async () => (await state(page)).outbox, { timeout: 2_000 })
          .toEqual([]);
        await expect
          .poll(() => page.getByRole("status").textContent(), {
            timeout: 2_000,
          })
          .toContain("Answer confirmed saved to your course history.");
        expect(await retry.count()).toBe(0);
        await renderedTurn(page);
        expect(fixture.attempts).toEqual([original, original]);
        expect(fixture.recorded.size).toBe(1);
        expect((await state(page)).history).toEqual([
          { id: before.id, selected: 1 },
        ]);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);

    it("blocks answer writes while the real identity refetch is offline-paused and resumes without replay", async () => {
      const { page, fixture } = await setup(course);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const questionRequests = fixture.questions.length;
        const authRequests = fixture.auth;
        await page.context().setOffline(true);
        await page.evaluate(() => {
          const w = window as any;
          w.setQueryOnline(false);
          void w.refetchAuth();
        });
        await expect
          .poll(
            () =>
              page.evaluate(
                () => (window as any).identityQueries().auth.fetchStatus
              ),
            { timeout: 2_000 }
          )
          .toBe("paused");
        await expect
          .poll(async () => (await state(page)).paused, { timeout: 2_000 })
          .toBe(true);
        expect((await state(page)).scope).toBeNull();
        await invokeWhilePending(page);
        expect(await state(page)).toMatchObject({
          id: before.id,
          token: before.token,
          selected: 1,
          confidence: 50,
          confirmed: false,
          history: [],
          paused: true,
          scope: null,
          outbox: [],
        });
        expect(
          await page.evaluate(() => (window as any).directResults)
        ).toEqual([false, false]);
        expect(fixture.auth).toBe(authRequests);
        expect(fixture.questions).toHaveLength(questionRequests);
        expect(fixture.attempts).toEqual([]);
        expect(fixture.recorded.size).toBe(0);

        // Reconnection rechecks identity over intercepted HTTP. Keep that
        // actual request held until the still-paused choice has been inspected.
        fixture.holdAuth = true;
        await page.context().setOffline(false);
        await page.evaluate(() => (window as any).setQueryOnline(true));
        await expect
          .poll(() => fixture.auth, { timeout: 2_000 })
          .toBe(authRequests + 1);
        expect((await state(page)).paused).toBe(true);
        expect(fixture.attempts).toEqual([]);
        await releaseIdentity(page, fixture);
        expect(await state(page)).toEqual({ ...before, paused: false });
        expect(fixture.questions).toHaveLength(questionRequests);
        expect(fixture.attempts).toEqual([]);
        cleanFixture(fixture);
      } finally {
        await page.context().setOffline(false);
        await page.evaluate(() => (window as any).setQueryOnline(true));
        await close(page, fixture);
      }
    }, 15_000);

    it("clears the old choice for verified learner 202 and blocks captured learner-101 callbacks and logger", async () => {
      const { page, fixture } = await setup(course);
      try {
        await settled(page);
        const before = await selectAndCapture(page);
        const questionRequests = fixture.questions.length;
        await holdIdentity(page, fixture);
        await invokeWhilePending(page);
        expect(await state(page)).toMatchObject({
          id: before.id,
          selected: 1,
          confidence: 50,
          history: [],
          outbox: [],
        });
        expect(fixture.attempts).toEqual([]);
        fixture.user = { id: 202 };
        await releaseIdentity(page, fixture, 202);
        const changed = await state(page);
        expect(changed).toMatchObject({
          selected: null,
          confidence: null,
          confirmed: false,
          history: [],
          paused: false,
          scope: { identity: "user:202", courseKey: course.key },
          outbox: [],
        });
        expect(changed.id).not.toBe(before.id);
        expect(fixture.questions.length).toBeGreaterThan(questionRequests);
        await page.evaluate(async () => {
          const w = window as any;
          w.oldSelect(0);
          w.oldConfirm();
          w.oldTimeUp();
          w.staleLoggerResult = await w.oldLogger(w.originalInput);
        });
        await renderedTurn(page);
        expect(await state(page)).toEqual(changed);
        expect(
          await page.evaluate(() => (window as any).staleLoggerResult)
        ).toBe(false);
        expect(fixture.attempts).toEqual([]);
        expect(fixture.recorded.size).toBe(0);
        expect(
          await page.evaluate(() =>
            Object.keys(localStorage).filter(
              key =>
                key.startsWith("echelon:practice-save-outbox:v2:") ||
                key === "echelon:practice-save-outbox:v1"
            )
          )
        ).toEqual([]);
        cleanFixture(fixture);
      } finally {
        await close(page, fixture);
      }
    }, 15_000);
  }
);
