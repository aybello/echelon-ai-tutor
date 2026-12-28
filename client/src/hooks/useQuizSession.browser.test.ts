import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { usMetaLink } from "../../../shared/metaCampaigns";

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
      import { flushSync } from 'react-dom';
      import { createRoot } from 'react-dom/client';
      import { useQuizSession } from './client/src/hooks/useQuizSession';
      import MarketingPageViewTracker from './client/src/components/MarketingPageViewTracker';
      import { paidCheckoutContext } from './client/src/lib/marketingAnalytics';
      window.readCheckout = paidCheckoutContext;
      window.events=[];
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
      window.rerender=()=>root.render(<><MarketingPageViewTracker/>{!location.pathname.startsWith("/us/states/") && <App/>}</>);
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
              funnelAnalytics:{track:{useMutation:()=>({mutate(input){window.events.push(input)}})}},quiz:{getMissedQuestions:{useQuery:()=>({data:{total:1,questionIds:[2]},refetch:()=>Promise.resolve()})}},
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
async function setup(course: string, free = false, search = "", hasAccess = true, origin = "https://practice.echelon.test") {
  // Exercise the real storefront checks with a synthetic document and no network.
  const context = await browser.newContext({ offline: true, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.route("**/*", route =>
    route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({
          contentType: "text/html",
          body: '<div id="root"></div>',
        })
      : route.abort("blockedbyclient")
  );
  await page.goto(origin + "/" + search);
  await page.evaluate(
    ({ course, free, hasAccess }) => {
      Object.assign(window, { course, free, access: { hasAccess } });
      localStorage.setItem(
        "echelon_subscription_email",
        "practice@echelon.test"
      );
    },
    { course, free, hasAccess }
  );
  await page.addScriptTag({ content: script });
  if (search.startsWith("us/states/")) {
    await expect.poll(() => page.evaluate(() => (window as any).events?.length)).toBeGreaterThan(0);
    return page;
  }
  await expect
    .poll(() => page.evaluate(() => (window as any).session.current?.id))
    .toBeTruthy();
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
it("distinguishes a tagged Ottawa arrival from an answer and carries it to checkout", async () => {
  const page = await setup("class2-ww", false,
    "class2-ww?province=ON&utm_source=meta&utm_medium=paid_social&utm_campaign=ottawa_wwt2&utm_content=ropec_class2&fbclid=discard", false, "https://echeloninstitute.ca");
  try {
    const events = () => page.evaluate(() => (window as any).events);
    const landing = (await events()).filter((e: any) => e.event === "meta_landing");
    expect(landing).toEqual([{ event: "meta_landing", metaAd: "ottawa-class2", visitorId: expect.any(String) }]);
    expect((await events()).some((e: any) => e.event === "marketing_page_viewed" || e.event === "meta_practice_started")).toBe(false);
    await action(page, "handleTimeUp");
    expect((await events()).some((e: any) => e.event === "meta_practice_started")).toBe(false);
    await action(page, "handleNext");
    await action(page, "setSelected", 0);
    await action(page, "handleConfirm");
    await action(page, "handleNext");
    await action(page, "setSelected", 2);
    await action(page, "handleConfirm");
    expect((await events()).filter((e: any) => e.event === "meta_practice_started")).toEqual([
      { ...landing[0], event: "meta_practice_started" },
    ]);
    const checkout = await page.evaluate(() => {
      history.replaceState({}, "", "/pricing?province=ON");
      return (window as any).readCheckout();
    });
    expect(checkout.analyticsContext).toMatchObject({ channel: "meta", metaAd: "ottawa-class2" });
    expect(JSON.stringify([checkout, await events()])).not.toContain("discard");
  } finally { await page.context().close(); }
});

it("keeps a US state ad through a practice answer and an untagged pricing link", async () => {
  const url = new URL(usMetaLink("US-NC")!);
  const page = await setup("nc-water-treatment", false, url.pathname.slice(1) + url.search, false, url.origin);
  try {
    const events = () => page.evaluate(() => (window as any).events);
    const landed = (await events()).filter((e: any) => e.event === "meta_landing");
    expect(landed).toEqual([{ event: "meta_landing", metaAd: "us-nc-operators", visitorId: expect.any(String) }]);
    expect(await events()).toContainEqual(expect.objectContaining({
      event: "marketing_page_viewed", market: "US", region: "US-NC", channel: "meta",
    }));
    await page.evaluate(() => {
      history.pushState({}, "", "/us/practice/nc-water-treatment?country=US&state=NC");
      (window as any).rerender();
    });
    await expect.poll(() => page.evaluate(() => (window as any).session?.current?.id)).toBeTruthy();
    await action(page, "setSelected", 2);
    await action(page, "handleConfirm");
    expect((await events()).filter((e: any) => e.event.startsWith("meta_"))).toEqual([
      landed[0], { ...landed[0], event: "meta_practice_started" },
    ]);
    const checkout = await page.evaluate(() => {
      history.replaceState({}, "", "/pricing?country=US&state=NC");
      return (window as any).readCheckout();
    });
    expect(checkout.analyticsContext).toMatchObject({
      channel: "meta", metaAd: "us-nc-operators", market: "US", region: "US-NC",
    });
  } finally { await page.context().close(); }
});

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
