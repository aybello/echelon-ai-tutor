import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true,
    minifyWhitespace: true,
    minifyIdentifiers: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
      import React, { useEffect } from 'react';
      import { flushSync } from 'react-dom';
      import { createRoot } from 'react-dom/client';
      import { useQuizSession } from './client/src/hooks/useQuizSession';
      Math.random=()=>0;
      window.bank = Array.from({length:15}, (_,i)=>({id:i+1,module:i<4?'Safety':'Pumps',topic:i%2?'Topic B':'Topic A',difficulty:'medium',question:'Synthetic '+(i+1),options:['A','B','C','D'],correctIndex:2,explanation:'Synthetic explanation',isCalc:i%2===0}));
      window.attempts=[]; window.requests=[];
      window.timedCallbackCount=0;
      const nativeSetTimeout=window.setTimeout.bind(window);
      window.setTimeout=(callback,delay,...args)=>nativeSetTimeout(()=>{if(delay===800)window.timedCallbackCount++;callback(...args)},delay);
      function App(){
        const session=useQuizSession({examType:window.course,allQuestions:window.free?window.bank:[],freeCourse:window.free});
        window.session=session;
        useEffect(()=>{if(window.free&&!session.initialized)session.initialize()},[session.initialized]);
        return <pre id="state">{JSON.stringify({id:session.current?.id,selected:session.selected,confirmed:session.confirmed,history:session.history.map(h=>h.questionId),status:session.questionStatus,module:session.selectedModule,calc:session.calcOnly,mode:session.quizMode})}</pre>;
      }
      const root=createRoot(document.getElementById('root'));
      window.unmount=()=>root.unmount();
      // Commit the timed answer before Back reads the updated session. Both
      // actions run in one browser task so the 800 ms timer cannot win on slow CI.
      window.expireThenGoBack = () => {
        flushSync(() => window.session.handleTimeUp());
        flushSync(() => window.session.goBack());
      };
      window.rerender=()=>root.render(<App/>);
      window.rerender();
    `,
    },
    plugins: [
      {
        name: "isolated-practice",
        setup(builder) {
          builder.onResolve(
            {
              filter:
                /^@\/lib\/trpc$|^wouter$|^sonner$|^@\/components\/(QuizGate|QuizModeBar|QuizSettingsDrawer)$|^@\/hooks\/useLearningActivitySession$/,
            },
            args => ({ path: args.path, namespace: "mock" })
          );
          builder.onLoad({ filter: /.*/, namespace: "mock" }, args => {
            const modules: Record<string, string> = {
              wouter: `export const useSearch=()=>location.search;export const useLocation=()=>[location.pathname,()=>{}];`,
              sonner: `export const toast=Object.assign(()=>{}, {error(){},warning(){}});`,
              "@/components/QuizGate": `export const setTrialUnlocked=()=>{};`,
              "@/components/QuizModeBar": `export const useAttemptLogger=()=>input=>window.attempts.push(input);`,
              "@/components/QuizSettingsDrawer": `export const DEFAULT_QUIZ_SETTINGS={sessionSize:15,difficulty:'all',timedMode:false,timedSeconds:60};`,
              "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=()=>{};`,
              "@/lib/trpc": `
            const query=async input=>{window.requests.push(input);const locked=window.access?.hasAccess!==true;
              let qs=window.bank.slice(0,locked?window.previewCount:undefined).filter(q=>q.id!==window.withdrawn);
              if(input.difficulty && input.difficulty!=="all")qs=qs.filter(q=>q.difficulty===input.difficulty);
              if(input.module)qs=qs.filter(q=>q.module===input.module);if(input.topic)qs=qs.filter(q=>q.topic===input.topic);if(input.calcOnly)qs=qs.filter(q=>q.isCalc);
              if(input.reviewMode==='missed')qs=qs.filter(q=>q.id===2);if(input.reviewMode==='bookmarked')qs=qs.filter(q=>q.id===3);
              // The API counts the eligible pool before exclusions and resume IDs.
              const total=qs.length;
              qs=qs.filter(q=>!input.excludeIds.includes(q.id));
              if(input.resumeIds)qs=input.resumeIds.map(id=>qs.find(q=>q.id===id)).filter(Boolean);
              return {questions:qs.slice(0,input.limit),total,locked,hasMore:qs.length>input.limit};};
            const utils={client:{quiz:{getRandomQuestions:{query}}}};
            // Keep the real actor/activity hooks. These synthetic anonymous
            // identities are already authoritative and idle on every render.
            const anonymousQuery={data:null,isLoading:false,isFetching:false,isError:false,isSuccess:true,status:'success',fetchStatus:'idle',dataUpdatedAt:1};
            const anonymousIdentity={useQuery:()=>window.authLoading ? {...anonymousQuery,isLoading:true,isFetching:true} : anonymousQuery};
            const unavailableMutation={mutateAsync:async()=>({tracking:false,recorded:false}),isPending:false};
            const unavailableActivity={useMutation:()=>unavailableMutation};
            export const trpc={useUtils:()=>utils,auth:{me:anonymousIdentity},dashboardAuth:{me:{useQuery:()=>window.actor ? {...anonymousQuery,data:{email:window.actor}} : anonymousQuery}},
              assessmentActivity:{record:unavailableActivity,resume:unavailableActivity},stripe:{checkAccess:{useQuery:()=>({data:window.access,isLoading:window.accessLoading})}},
              funnelAnalytics:{track:{useMutation:()=>({mutate(){}})}},quiz:{getMissedQuestions:{useQuery:()=>({data:{total:1,questionIds:[2]},refetch:()=>Promise.resolve()})}},
              dashboard:{bookmarkedQuestions:{useQuery:()=>({data:[{questionId:3}]})},lowConfidenceQuestions:{useQuery:()=>({data:[{questionId:4}]})}}};`,
            };
            return { contents: modules[args.path] };
          });
        },
      },
    ],
    alias: {
      "@": `${process.cwd()}/client/src`,
      "@shared": `${process.cwd()}/shared`,
    },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] } : {}) });
}, 30000);
afterAll(async () => {
  await browser?.close();
});
async function setup(course: string, free = false, search = "", hasAccess = true, actor?: string, previewCount?: number) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await context.route("**/*", route =>
    route.request().url().startsWith("https://practice.echelon.test/")
      ? route.fulfill({
          contentType: "text/html",
          body: '<div id="root"></div>',
        })
      : route.abort("blockedbyclient")
  );
  await page.goto("https://practice.echelon.test/" + search);
  await page.evaluate(
    ({ course, free, hasAccess, actor, previewCount }) => {
      Object.assign(window, { course, free, access: { hasAccess }, actor, previewCount });
      localStorage.setItem(
        "echelon_subscription_email",
        "practice@echelon.test"
      );
    },
    { course, free, hasAccess, actor, previewCount }
  );
  await page.addScriptTag({ content: script });
  await page.waitForFunction(() => Boolean((window as any).session?.current?.id), undefined, { timeout: 1000 });
  return page;
}
async function action(page: Page, name: string, value?: unknown) {
  // Keep the action and both frames in one browser call. The next action
  // must see React's committed render, including its updated callbacks.
  await page.evaluate(async ({ name, value }) => {
    await (window as any).session[name](value);
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
  }, { name, value });
}
it("rebuilds the WPI practice queue and history on a market switch", async () => {
  const page = await setup("wpi-class2-water-coll", false, "?country=US&state=OR");
  try {
    const requests = () => page.evaluate(() => (window as any).requests);
    expect((await requests())[0]).toMatchObject({ bankKey: "wpi-class2-water-coll", usPractice: true });
    await action(page, "setSelected", 2);
    await action(page, "handleTimeUp");
    expect(await page.evaluate(() => (window as any).session.history)).toHaveLength(1);
    await page.evaluate(() => {
      history.replaceState({}, "", "?province=BC");
      (window as any).rerender();
    });
    await expect.poll(async () => (await requests()).at(-1).usPractice).toBeUndefined();
    expect((await requests()).at(-1).excludeIds).toEqual([]);
    expect(await page.evaluate(() => (window as any).session.history)).toEqual([]);
  } finally {
    await page.context().close();
  }
});

const courses = [
  ["class1-water", false],
  ["wpi-class1-water", false],
  ["us-class1-water", false],
  ["electrician-309a", true],
] as const;
describe.each(courses)("%s timed answer-state lifecycle", (course, free) => {
  it("does not skip the next unanswered question when Next beats timed auto-advance", async () => {
    const page = await setup(course, free);
    try {
      await action(page, "setSelected", 2);
      await action(page, "handleTimeUp");
      await action(page, "handleNext");
      const next = await page.evaluate(
        () => (window as any).session.current.id
      );
      await action(page, "setSelected", 1);
      await page.waitForTimeout(1000);
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).toBe(next);
      expect(await page.evaluate(() => (window as any).attempts.length)).toBe(
        1
      );
      expect(await page.evaluate(() => (window as any).session.confirmed)).toBe(
        false
      );
      expect(await page.evaluate(() => (window as any).session.selected)).toBe(
        1
      );
    } finally {
      await page.context().close();
    }
  });
  it("does not advance a freshly reset session from an earlier question's timer", async () => {
    const page = await setup(course, free);
    try {
      await action(page, "handleTimeUp");
      await action(page, "resetSession");
      const fresh = await page.evaluate(
        () => (window as any).session.current.id
      );
      await action(page, "setSelected", 1);
      await page.waitForTimeout(1000);
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).toBe(fresh);
      expect(await page.evaluate(() => (window as any).session.selected)).toBe(
        1
      );
      expect(
        await page.evaluate(() => (window as any).session.history)
      ).toHaveLength(0);
    } finally {
      await page.context().close();
    }
  });
  it.each([
    ["module", "handleModuleChange", "Pumps"],
    ["retry mistakes", "handleModeChange", "missed"],
    ["bookmarks", "handleModeChange", "bookmarked"],
    ["calculation-only", "handleCalcOnlyToggle", undefined],
    [
      "settings",
      "handleSettingsApply",
      { sessionSize: 15, difficulty: "all", timedMode: true, timedSeconds: 60 },
    ],
  ])(
    "keeps the fresh %s selection when an old timed answer is pending",
    async (_label, name, value) => {
      const page = await setup(course, free);
      try {
        // These assertions cover a pending timed answer, not an unanswered
        // timeout (which intentionally has no canonical attempt to log).
        await action(page, "setSelected", 2);
        await action(page, "handleTimeUp");
        await action(page, name as string, value);
        const fresh = await page.evaluate(
          () => (window as any).session.current.id
        );
        await action(page, "setSelected", 1);
        const history = await page.evaluate(() =>
          (window as any).session.history.map((h: any) => h.questionId)
        );
        await page.waitForTimeout(1000);
        expect(
          await page.evaluate(() => (window as any).session.current.id)
        ).toBe(fresh);
        expect(
          await page.evaluate(() => (window as any).session.selected)
        ).toBe(1);
        expect(
          await page.evaluate(() =>
            (window as any).session.history.map((h: any) => h.questionId)
          )
        ).toEqual(history);
        expect(
          await page.evaluate(() => (window as any).attempts)
        ).toHaveLength(1);
      } finally {
        await page.context().close();
      }
    }
  );
  it("stops timed feedback auto-advance when navigating back and preserves saved answers", async () => {
    const page = await setup(course, free);
    try {
      const firstQuestion = await page.evaluate(
        () => (window as any).session.current.id
      );
      await action(page, "setSelected", 1);
      await action(page, "handleConfirm");
      await action(page, "handleNext");
      const timedQuestion = await page.evaluate(
        () => (window as any).session.current.id
      );
      await action(page, "setSelected", 2);
      await page.evaluate(() => (window as any).expireThenGoBack());
      await page.waitForTimeout(1000);
      expect(
        await page.evaluate(() => (window as any).timedCallbackCount)
      ).toBe(0);
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).toBe(firstQuestion);
      expect(await page.evaluate(() => (window as any).session.selected)).toBe(
        1
      );
      expect(
        await page.evaluate(() => (window as any).session.history)
      ).toHaveLength(2);
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(
        2
      );
      await action(page, "handleNext");
      expect(await page.evaluate(() => (window as any).session.current.id)).toBe(
        timedQuestion
      );
      expect(await page.evaluate(() => (window as any).session.confirmed)).toBe(true);
    } finally {
      await page.context().close();
    }
  });
  it("still advances once after normal expiry and logs the latest answer only once", async () => {
    const page = await setup(course, free);
    try {
      const original = await page.evaluate(
        () => (window as any).session.current.id
      );
      await action(page, "setSelected", 2);
      await action(page, "setConfidence", 75);
      await action(page, "handleTimeUp");
      expect(
        await page.evaluate(() => (window as any).session.history[0])
      ).toMatchObject({
        questionId: original,
        selectedOption: 2,
        confidence: 75,
        correct: true,
      });
      await page.waitForTimeout(1000);
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).not.toBe(original);
      expect(await page.evaluate(() => (window as any).session.confirmed)).toBe(
        false
      );
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(
        1
      );
      const next = await page.evaluate(
        () => (window as any).session.current.id
      );
      await page.waitForTimeout(900);
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).toBe(next);
    } finally {
      await page.context().close();
    }
  });
  it("does not request another paged question after the hook unmounts", async () => {
    const page = await setup(course, free);
    try {
      await action(page, "setSelected", 2);
      await action(page, "handleTimeUp");
      await page.evaluate(() => (window as any).unmount());
      const requests = await page.evaluate(
        () => (window as any).requests.length
      );
      const current = await page.evaluate(
        () => (window as any).session.current.id
      );
      await page.waitForTimeout(1000);
      expect(await page.evaluate(() => (window as any).requests.length)).toBe(
        requests
      );
      expect(
        await page.evaluate(() => (window as any).session.current.id)
      ).toBe(current);
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(
        1
      );
      expect(
        await page.evaluate(() => (window as any).timedCallbackCount)
      ).toBe(0);
    } finally {
      await page.context().close();
    }
  });
});

describe("locked finite-preview navigation", () => {
  it("returns the delivered final preview question after Back instead of showing an empty state", async () => {
    const page = await setup("oit", false, "", false);
    try {
      for (let index = 0; index < 14; index += 1) {
        await action(page, "setSelected", 2);
        await action(page, "handleConfirm");
        await action(page, "handleNext");
        await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBe(index + 2);
      }

      expect(await page.evaluate(() => (window as any).session.history)).toHaveLength(14);
      expect(await page.evaluate(() => (window as any).session.current?.id)).toBe(15);
      expect(await page.evaluate(() => (window as any).session.confirmed)).toBe(false);
      const attemptsBeforeBack = await page.evaluate(() => (window as any).attempts.length);
      const requestsBeforeBack = await page.evaluate(() => (window as any).requests.length);

      await action(page, "goBack");
      expect(await page.evaluate(() => (window as any).session.history)).toHaveLength(14);
      expect(await page.evaluate(() => (window as any).session.current?.id)).toBe(14);

      await action(page, "handleNext");
      await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBe(15);
      expect(await page.evaluate(() => (window as any).session.questionStatus)).not.toBe("empty");
      expect(await page.evaluate(() => (window as any).session.confirmed)).toBe(false);
      expect(await page.evaluate(() => (window as any).session.history)).toHaveLength(14);
      expect(await page.evaluate(() => (window as any).attempts.length)).toBe(attemptsBeforeBack);
      expect(await page.evaluate(() => (window as any).requests.length)).toBe(requestsBeforeBack);

      await action(page, "setSelected", 2);
      await action(page, "handleConfirm");
      expect(await page.evaluate(() => (window as any).session.history)).toHaveLength(15);
      expect(await page.evaluate(() => (window as any).attempts.length)).toBe(attemptsBeforeBack + 1);
      expect(await page.evaluate(() => (window as any).session.trialDone)).toBe(true);
    } finally {
      await page.context().close();
    }
  });
});

describe("standard practice interruption and resume", () => {
  it("keeps a short locked preview at three questions across reloads without replaying answers", async () => {
    const course = "us-texas-class-d-water";
    const page = await setup(course, false, "?country=US&state=TX", false, undefined, 3);
    try {
      const snapshot = () => page.evaluate(() => {
        const { session, attempts } = window as any;
        return {
          current: session.current?.id,
          history: session.history.map((entry: any) => entry.questionId),
          total: session.sessionSize,
          gate: session.trialDone,
          unlocked: session.trialUnlocked,
          writes: attempts.map((a: any) => a.questionId),
        };
      });
      const reload = async () => {
        await page.reload();
        await page.evaluate(course => {
          Object.assign(window, { course, free: false, access: { hasAccess: false }, previewCount: 3 });
        }, course);
        await page.addScriptTag({ content: script });
        await expect.poll(async () => (await snapshot()).current).toBeTruthy();
      };
      for (const answer of [0, 2]) {
        await action(page, "setSelected", answer);
        await action(page, "handleConfirm");
        await action(page, "handleNext");
      }
      const prior = await snapshot();
      expect(prior).toMatchObject({ total: 3, gate: false, unlocked: false, writes: prior.history });
      expect(new Set([...prior.history, prior.current]).size).toBe(3);
      await reload();
      expect(await page.evaluate(() => (window as any).requests.map((r: any) => r.resumeIds)))
        .toEqual([[...prior.history, prior.current]]);
      expect.soft(await snapshot()).toEqual({ ...prior, writes: [] });
      await action(page, "setSelected", 1);
      await action(page, "handleConfirm");
      const finished = { ...prior, history: [...prior.history, prior.current], gate: true };
      expect.soft(await snapshot()).toEqual({ ...finished, writes: [prior.current] });
      await reload();
      expect(await snapshot()).toEqual({ ...finished, writes: [] });
    } finally {
      await page.context().close();
    }
  });

  it("reopens a paid 30-question session with its selected difficulty and no duplicate attempts", async () => {
    const course = "us-texas-class-d-water";
    const actor = "operator@example.test";
    const page = await setup(course, false, "", true, actor);
    try {
      const snapshot = () => page.evaluate(() => {
        const { session, attempts } = window as any;
        return { current: session.current?.id, size: session.sessionSize, difficulty: session.quizSettings.difficulty,
          history: session.history.map((entry: any) => entry.questionId), writes: attempts.length };
      });
      await action(page, "handleSettingsApply", { sessionSize: 30, difficulty: "medium", timedMode: false, timedSeconds: 60 });
      await expect.poll(async () => (await snapshot()).current).toBeTruthy();
      for (const answer of [0, 2]) {
        await action(page, "setSelected", answer);
        await action(page, "handleConfirm");
        await action(page, "handleNext");
      }
      const before = await snapshot();
      expect(before.history).toHaveLength(2);
      expect(before).toMatchObject({ size: 30, difficulty: "medium", writes: 2 });
      const next = await page.context().newPage();
      await next.goto(page.url());
      await next.evaluate(({ course, actor }) => {
        Object.assign(window, { course, actor, free: false, access: { hasAccess: true } });
      }, { course, actor });
      await next.addScriptTag({ content: script });
      await expect.poll(() => next.evaluate(() => (window as any).session.current?.id)).toBeTruthy();
      const restored = await next.evaluate(() => {
        const { session, attempts, requests } = window as any;
        return { current: session.current?.id, size: session.sessionSize, difficulty: session.quizSettings.difficulty,
          history: session.history.map((entry: any) => entry.questionId), writes: attempts.length,
          resumed: requests.filter((r: any) => r.resumeIds).map((r: any) => r.difficulty) };
      });
      expect(restored).toEqual({ ...before, writes: 0, resumed: ["medium"] });
      // If the selected question is withdrawn, retire this draft and its
      // settings. An obsolete filter must not strand a valid paid learner.
      await next.reload();
      await next.evaluate(({ course, actor, withdrawn }) => {
        Object.assign(window, { course, actor, withdrawn, free: false, access: { hasAccess: true } });
      }, { course, actor, withdrawn: before.current });
      await next.addScriptTag({ content: script });
      await expect.poll(() => next.evaluate(() => (window as any).session.current?.id)).toBeTruthy();
      expect(await next.evaluate(() => {
        const { session, attempts } = window as any;
        return [session.sessionSize, session.quizSettings.difficulty, session.history.length, attempts.length];
      })).toEqual([15, "all", 0, 0]);
    } finally {
      await page.context().close();
    }
  });

  it.each(["refresh", "leave and reopen"] as const)(
    "restores the third question and two answers after %s without submitting them again",
    async interruption => {
      const course = "oit-ww";
      const actor = "first@echelon.test";
      const page = await setup(course, false, "", true, actor);
      try {
        const snapshot = () => page.evaluate(() => {
          const session = (window as any).session;
          return {
            current: session.current?.id ?? null,
            history: session.history.map((entry: any) => ({
              id: entry.questionId,
              selected: entry.selectedOption,
              correct: entry.correct,
            })),
            confirmed: session.confirmed,
          };
        });
        // setup() injects the compiled hook and test services after loading
        // a blank HTML shell. Repeat that bootstrap on each *new document*.
        const bootstrap = async () => {
          await page.evaluate(({ course, actor }) => {
            Object.assign(window, { course, actor, free: false, access: { hasAccess: true } });
          }, { course, actor });
          await page.addScriptTag({ content: script });
          await expect.poll(async () => (await snapshot()).current).toBeTruthy();
        };
        const originalUrl = page.url();
        for (const answer of [0, 2]) {
          await action(page, "setSelected", answer);
          await action(page, "handleConfirm");
          await action(page, "handleNext");
        }
        const prior = await snapshot();
        expect(prior.history).toHaveLength(2);
        expect(prior.history.map((entry: { selected: number }) => entry.selected)).toEqual([0, 2]);
        expect(prior.history.some((entry: { id: number }) => entry.id === prior.current)).toBe(false);
        expect(await page.evaluate(() => (window as any).attempts.length)).toBe(2);

        if (interruption === "refresh") {
          await page.reload();
        } else {
          await page.goto("https://practice.echelon.test/elsewhere");
          await page.goto(originalUrl);
        }
        await bootstrap();
        await expect.poll(snapshot).toEqual(prior);
        expect(await page.evaluate(() => (window as any).attempts.length)).toBe(0);

        await action(page, "setSelected", 1);
        await action(page, "handleConfirm");
        expect(await page.evaluate(() => (window as any).attempts.map((a: any) => a.questionId)))
          .toEqual([prior.current]);
        await action(page, "handleNext");
        const next = await snapshot();
        expect(next.history).toHaveLength(3);
        expect(next.history.some((entry: { id: number }) => entry.id === next.current)).toBe(false);

        await action(page, "resetSession");
        await page.reload();
        await bootstrap();
        expect((await snapshot()).history).toEqual([]);
        expect(await page.evaluate(() => (window as any).attempts.length)).toBe(0);
      } finally {
        await page.context().close();
      }
    },
  );
});

it.each(["withdrawn item", "different account"] as const)(
  "does not revive the former standard practice attempt after %s",
  async reason => {
    const course = "oit-ww";
    const actor = "first@echelon.test";
    const page = await setup(course, false, "", true, actor);
    try {
      await action(page, "setSelected", 2);
      await action(page, "handleConfirm");
      await action(page, "handleNext");
      const withdrawn = await page.evaluate(() => (window as any).session.history[0].questionId);
      await page.reload();
      await page.evaluate(({ course, actor, reason, withdrawn }) => {
        Object.assign(window, { course, free: false, access: { hasAccess: true },
          actor: reason === "different account" ? "second@echelon.test" : actor,
          withdrawn: reason === "withdrawn item" ? withdrawn : undefined,
        });
      }, { course, reason, actor, withdrawn });
      await page.addScriptTag({ content: script });
      await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBeTruthy();
      const state = await page.evaluate(() => ({
        history: (window as any).session.history,
        current: (window as any).session.current.id,
        attempts: (window as any).attempts,
        resumeRequests: (window as any).requests.filter((r: any) => r.resumeIds),
      }));
      expect(state.history).toEqual([]);
      expect(state.attempts).toEqual([]);
      if (reason === "withdrawn item") {
        expect(state.current).not.toBe(withdrawn);
        expect(state.resumeRequests).toHaveLength(1);
        expect(state.resumeRequests[0].resumeIds).toContain(withdrawn);
      } else {
        expect(state.resumeRequests).toEqual([]);
      }
    } finally { await page.context().close(); }
  },
);

it.each([
  ["reload", false],
  ["course in a new tab", false],
  ["Pumps link", false],
  ["Pumps link", true],
] as const)("resumes paid module practice on %s, started in Pumps = %s", async (reopen, startedInPumps) => {
  const course = "us-texas-class-d-water";
  const actor = "operator@example.test";
  const search = "?country=US&state=TX";
  const page = await setup(course, false, search + (startedInPumps ? "&module=Pumps" : ""), true, actor);
  try {
    const read = (p: Page) => p.evaluate(() => {
      const {session, attempts} = window as any;
      return { current: session.current?.id, module: session.selectedModule,
        confirmed: session.confirmed, history: session.history.map((h: any) => h.questionId),
        writes: attempts.map((a: any) => a.questionId) };
    });
    await action(page, "setSelected", 2);
    await action(page, "handleConfirm");
    if (!startedInPumps) await action(page, "handleModuleChange", "Pumps");
    else await action(page, "handleNext");
    await expect.poll(() => page.evaluate(() => (window as any).session.current?.module)).toBe("Pumps");
    await action(page, "setSelected", 1);
    await action(page, "handleConfirm");
    const prior = await read(page);
    expect(prior.history).toHaveLength(2);
    expect(prior).toMatchObject({ confirmed: true, module: "Pumps", writes: prior.history });
    const returned = reopen === "course in a new tab" ? await page.context().newPage() : page;
    if (reopen === "reload") await returned.reload();
    else await returned.goto("https://practice.echelon.test/" + search + (reopen === "Pumps link" ? "&module=Pumps" : ""));
    await returned.evaluate(({ course, actor }) => {
      Object.assign(window, { course, actor, free: false, access: { hasAccess: true } });
    }, { course, actor });
    await returned.addScriptTag({ content: script });
    await expect.poll(async () => (await read(returned)).current).toBeTruthy();
    expect.soft(await read(returned)).toEqual({ ...prior, writes: [] });
    expect.soft(await returned.evaluate(() => (window as any).session.availableQuestionCount)).toBe(11);
    await action(returned, "handleNext");
    await expect.poll(() => returned.evaluate(() => {
      const { current, confirmed } = (window as any).session;
      return { module: current?.module, confirmed };
    })).toEqual({ module: "Pumps", confirmed: false });
    expect(prior.history).not.toContain((await read(returned)).current);
  } finally {
    await page.context().close();
  }
});

it("retains the sole preview question when a late identity check confirms a guest", async () => {
  const course = "us-texas-class-d-water";
  const page = await setup(course, false, "", false, undefined, 1);
  try {
    await page.reload();
    await page.evaluate(course => {
      Object.assign(window, { course, free: false, authLoading: true, access: { hasAccess: false }, previewCount: 1 });
    }, course);
    await page.addScriptTag({ content: script });
    await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBe(1);
    await page.evaluate(() => {
      const w = window as any;
      w.authLoading = false;
      w.rerender();
    });
    await expect.poll(() => page.evaluate(() => (window as any).requests.length)).toBe(2);
    expect(await page.evaluate(() => (window as any).requests.at(-1).excludeIds)).toEqual([]);
    await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBe(1);
  } finally {
    await page.context().close();
  }
});

it("waits for initial access and draws a diagnostic topic once when the guest lookup resolves late", async () => {
  const course = "class3-water-dist";
  const page = await setup(course, false, "?topic=Topic%20A");
  try {
    await page.reload();
    await page.evaluate(course => {
      Object.assign(window, { course, free: false, authLoading: true, accessLoading: true });
    }, course);
    await page.addScriptTag({ content: script });
    await page.locator("#state").waitFor();
    expect(await page.evaluate(() => (window as any).requests)).toHaveLength(0);
    await page.evaluate(() => {
      const w = window as any;
      w.accessLoading = false;
      w.access = { hasAccess: true };
      w.rerender();
    });
    await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBeTruthy();
    await page.evaluate(async () => {
      const w = window as any;
      w.authLoading = false;
      w.rerender();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
    expect(await page.evaluate(() => (window as any).requests.map((r: { topic: string }) => r.topic))).toEqual(["Topic A"]);
  } finally {
    await page.context().close();
  }
});
