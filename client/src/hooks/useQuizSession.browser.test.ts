import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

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
      import React, { useEffect } from 'react';
      import { createRoot } from 'react-dom/client';
      import { useQuizSession } from './client/src/hooks/useQuizSession';
      import PracticeQuestionStatus from './client/src/components/PracticeQuestionStatus';
      Math.random=()=>Number(new URLSearchParams(location.search).get('random')??0);
      window.bank = Array.from({length:15}, (_,i)=>({id:i+1,module:i<4?'Safety':'Pumps',topic:i%2?'Topic B':'Topic A',difficulty:'medium',question:'Synthetic '+(i+1),options:['A','B','C','D'],correctIndex:2,explanation:'Synthetic explanation',isCalc:i%2===0}));
      window.attempts=[]; window.requests=[];
      window.timedCallbackCount=0;
      const nativeSetTimeout=window.setTimeout.bind(window);
      window.setTimeout=(callback,delay,...args)=>nativeSetTimeout(()=>{if(delay===800)window.timedCallbackCount++;callback(...args)},delay);
      function App(){
        const [bank,setBank]=React.useState(window.bankOverride??window.bank);
        window.setBank=setBank;
        const session=useQuizSession({examType:window.course,allQuestions:window.free?bank:[],freeCourse:window.free});
        window.session=session;
        useEffect(()=>{if(window.free&&!session.initialized)session.initialize()},[session.initialized,session.initialize]);
        return <><pre id="state">{JSON.stringify({id:session.current?.id,selected:session.selected,confirmed:session.confirmed,history:session.history.map(h=>h.questionId),status:session.questionStatus,module:session.selectedModule,calc:session.calcOnly,mode:session.quizMode})}</pre>
          {session.questionStatus === 'empty' && <PracticeQuestionStatus status="empty" answerCount={session.history.length} modules={[{name:'Safety'},{name:'Pumps'}]} selectedModule={session.selectedModule} calcOnly={session.calcOnly} hasCalcOnly onModuleChange={session.handleModuleChange} onCalcOnlyToggle={session.handleCalcOnlyToggle} onRestart={session.resetSession}/>}</>;
      }
      const root=createRoot(document.getElementById('root'));
      window.unmount=()=>root.unmount();
      root.render(<App/>);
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
            const query=async input=>{window.requests.push(input);let qs=window.bank.filter(q=>!input.excludeIds.includes(q.id));
              if(input.module)qs=qs.filter(q=>q.module===input.module);if(input.topic)qs=qs.filter(q=>q.topic===input.topic);if(input.calcOnly)qs=qs.filter(q=>q.isCalc);
              if(input.reviewMode==='missed')qs=qs.filter(q=>q.id===2);if(input.reviewMode==='bookmarked')qs=qs.filter(q=>q.id===3);
              return {questions:qs,total:qs.length,locked:window.access?.hasAccess!==true,hasMore:false};};
            const utils={client:{quiz:{getRandomQuestions:{query}}}};
            // Keep the real actor/activity hooks. These synthetic anonymous
            // identities are already authoritative and idle on every render.
            const anonymousQuery={data:null,isLoading:false,isFetching:false,isError:false,isSuccess:true,status:'success',fetchStatus:'idle',dataUpdatedAt:1};
            const anonymousIdentity={useQuery:()=>anonymousQuery};
            const unavailableMutation={mutateAsync:async()=>({tracking:false,recorded:false}),isPending:false};
            const unavailableActivity={useMutation:()=>unavailableMutation};
            export const trpc={useUtils:()=>utils,auth:{me:anonymousIdentity},dashboardAuth:{me:anonymousIdentity},
              assessmentActivity:{record:unavailableActivity,resume:unavailableActivity},stripe:{checkAccess:{useQuery:()=>({data:window.access})}},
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
  browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {}),
  });
}, 30000);
afterAll(async () => {
  await browser?.close();
});
async function setup(course: string, free = false, search = "", hasAccess = true, options: { bank?: unknown[]; waitForQuestion?: boolean } = {}) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/*", route =>
    route.request().url().startsWith("https://practice.echelon.test/")
      ? route.fulfill({
          contentType: "text/html",
          body: '<div id="root"></div>',
        })
      : route.abort("blockedbyclient")
  );
  await page.goto("https://practice.echelon.test/" + search);
  await page.evaluate(
    ({ course, free, hasAccess, bank }) => {
      Object.assign(window, { course, free, access: { hasAccess }, bankOverride: bank });
      localStorage.setItem(
        "echelon_subscription_email",
        "practice@echelon.test"
      );
    },
    { course, free, hasAccess, bank: options.bank }
  );
  await page.addScriptTag({ content: script });
  if (options.waitForQuestion !== false) {
    await expect.poll(() => page.evaluate(() => (window as any).session.current?.id)).toBeTruthy();
  } else {
    await expect.poll(() => page.evaluate(() => Boolean((window as any).session))).toBe(true);
  }
  return page;
}
async function action(page: Page, name: string, value?: unknown) {
  await page.evaluate(
    ({ name, value }) => (window as any).session[name](value),
    { name, value }
  );
  // Wait for React's committed render, rather than retaining an earlier callback.
  await page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
}
const courses = [
  ["class1-water", false],
  ["wpi-class1-water", false],
  ["us-class1-water", false],
  ["electrician-309a", true],
] as const;
describe("free-course initial practice filters", () => {
  it.each([
    ["module", "?module=Pumps", "Pumps", false],
    ["calculation-only", "?calcOnly=true&random=0.1", undefined, true],
    ["combined", "?module=Pumps&calcOnly=true&random=0.1", "Pumps", true],
    ["topic", "?topic=Topic%20B", undefined, false],
  ] as const)("honours the initial %s selection before the first answer", async (_name, search, module, calcOnly) => {
    const page = await setup("electrician-309a", true, search);
    try {
      const current = await page.evaluate(() => (window as any).session.current);
      if (module) expect(current.module).toBe(module);
      if (calcOnly) expect(current.isCalc).toBe(true);
      if (search.includes("topic=")) expect(current.topic).toBe("Topic B");
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(0);
      expect(await page.evaluate(() => (window as any).requests)).toHaveLength(0);
    } finally {
      await page.context().close();
    }
  });
});
describe("free-course filter boundaries", () => {
  it("keeps an empty deep-link empty on restart and settings, then recovers through module selection", async () => {
    const page = await setup("electrician-309a", true, "?module=Missing", true, { waitForQuestion: false });
    try {
      await expect.poll(() => page.evaluate(() => (window as any).session.initialized)).toBe(true);
      for (const handler of [null, "resetSession", "handleSettingsApply"]) {
        if (handler) await action(page, handler, handler === "handleSettingsApply"
          ? { sessionSize: 15, difficulty: "all", timedMode: false, timedSeconds: 60 } : undefined);
        expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
        expect(await page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
      }
      await action(page, "handleModuleChange", "Pumps");
      expect(await page.evaluate(() => (window as any).session.current.module)).toBe("Pumps");
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBeUndefined();
      await action(page, "handleModuleChange", "Missing");
      expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(0);
    } finally { await page.context().close(); }
  });
  it("waits for the bank rather than treating unloaded data as an empty selection", async () => {
    const page = await setup("electrician-309a", true, "?module=Pumps", true, { bank: [], waitForQuestion: false });
    try {
      expect(await page.evaluate(() => (window as any).session.initialized)).toBe(false);
      expect(await page.evaluate(() => (window as any).session.questionStatus)).not.toBe("empty");
      await page.evaluate(() => (window as any).setBank((window as any).bank));
      await expect.poll(() => page.evaluate(() => (window as any).session.current?.module)).toBe("Pumps");
      const first = await page.evaluate(() => (window as any).session.current.id);
      await page.evaluate(() => { Math.random = () => 0.99; });
      await action(page, "initialize");
      expect(await page.evaluate(() => (window as any).session.current.id)).toBe(first);
    } finally { await page.context().close(); }
  });
  it.each([[14, 1], [15, 2]])("uses only the selected slice for the %i-question difficulty threshold", async (mediumCount, expectedId) => {
    const bank = Array.from({ length: mediumCount + 1 }, (_, i) => ({ id: i + 1, module: "Pumps", difficulty: i === 0 ? "easy" : "medium", question: `Synthetic ${i}`, options: ["A","B","C","D"], correctIndex: 2, explanation: "Synthetic explanation", isCalc: false }));
    bank.push({ ...bank[1], id: 100, module: "Safety" });
    const page = await setup("electrician-309a", true, "?module=Pumps", true, { bank });
    try {
      expect(await page.evaluate(() => (window as any).session.current.id)).toBe(expectedId);
      expect(await page.evaluate(() => (window as any).session.current.module)).toBe("Pumps");
    } finally { await page.context().close(); }
  });
  it("does not escape a topic when its small slice is exhausted and restarted", async () => {
    const page = await setup("electrician-309a", true, "?topic=Topic%20B");
    try {
      for (let i = 0; i < 7; i++) {
        expect(await page.evaluate(() => (window as any).session.current.topic)).toBe("Topic B");
        await action(page, "setSelected", 2);
        await action(page, "handleConfirm");
        await action(page, "handleNext");
      }
      expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(7);
      await action(page, "resetSession");
      expect(await page.evaluate(() => (window as any).session.current.topic)).toBe("Topic B");
    } finally { await page.context().close(); }
  });
});
describe("free-course empty selection recovery", () => {
  it("retains the topic when calculation-only is turned off", async () => {
    const page = await setup("electrician-309a", true, "?topic=Topic%20B&calcOnly=true", true, { waitForQuestion: false });
    try {
      await expect.poll(() => page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
      await action(page, "handleCalcOnlyToggle");
      expect(await page.evaluate(() => (window as any).session.current?.topic)).toBe("Topic B");
      expect(await page.evaluate(() => (window as any).session.calcOnly)).toBe(false);
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBeUndefined();
    } finally { await page.context().close(); }
  });
  it("recovers through the rendered empty-state Calc Only control without escaping the topic", async () => {
    const page = await setup("electrician-309a", true, "?topic=Topic%20B&calcOnly=true", true, { waitForQuestion: false });
    try {
      await expect.poll(() => page.getByRole("status").textContent()).toContain("No questions are available");
      await page.getByRole("button", { name: "Turn off Calc Only", exact: true }).click();
      await expect.poll(() => page.evaluate(() => (window as any).session.current?.topic)).toBe("Topic B");
      expect(await page.getByRole("status").count()).toBe(0);
      expect(await page.evaluate(() => (window as any).attempts)).toHaveLength(0);
    } finally { await page.context().close(); }
  });
  it("keeps Standard recovery empty when the retained module has no matches", async () => {
    const page = await setup("electrician-309a", true, "?mode=missed&module=Missing", true, { waitForQuestion: false });
    try {
      await expect.poll(() => page.evaluate(() => (window as any).session.initialized)).toBe(true);
      await action(page, "handleModeChange", "standard");
      expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
    } finally { await page.context().close(); }
  });
  it("retains recovery status when missed IDs have no local bank match", async () => {
    const bank = [{ id: 1, module: "Safety", topic: "Topic A", difficulty: "medium", question: "Synthetic", options: ["A","B","C","D"], correctIndex: 2, explanation: "Synthetic explanation", isCalc: false }];
    const page = await setup("electrician-309a", true, "", true, { bank });
    try {
      await action(page, "handleModeChange", "missed");
      expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
    } finally { await page.context().close(); }
  });
  it("intersects initial bookmarks with the selected module", async () => {
    const page = await setup("electrician-309a", true, "?mode=bookmarked&module=Pumps", true, { waitForQuestion: false });
    try {
      await expect.poll(() => page.evaluate(() => (window as any).session.initialized)).toBe(true);
      expect(await page.evaluate(() => (window as any).session.current)).toBeNull();
      expect(await page.evaluate(() => (window as any).session.questionStatus)).toBe("empty");
    } finally { await page.context().close(); }
  });
});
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
      await action(page, "handleTimeUp");
      await action(page, "goBack");
      await page.waitForTimeout(1000);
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
