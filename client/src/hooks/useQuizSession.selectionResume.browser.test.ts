import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
const origin = "https://selection.practice.test";
const selectedModule = "Synthetic Pumps";
const selectedTopic = "Synthetic Disinfection";
const courses = [
  { name: "Ontario OIT", key: "oit", path: "/quiz", search: "?province=ON" },
  {
    name: "U.S. WPI Class II Water",
    key: "wpi-class2-water",
    path: "/wpi-class2-water",
    search: "?country=US&state=OR",
  },
] as const;

beforeAll(async () => {
  // Bundle the real hook, resume helpers, actor observer and Wouter. Only
  // service boundaries and unrelated UI/activity dependencies are synthetic.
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
        Math.random=()=>0;
        Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});
        window.bank = ['Synthetic Safety','Synthetic Pumps','Synthetic Treatment'].flatMap((module,m)=>
          Array.from({length:30},(_,i)=>({
            id:(m+1)*100+i+1,module,
            topic:m===2?'Synthetic Disinfection':'Synthetic Pump Controls',
            difficulty:i<20?'medium':i<25?'easy':'hard',
            question:'Synthetic selection question '+m+'-'+i,
            options:['Synthetic A','Synthetic B','Synthetic C','Synthetic D'],
            correctIndex:2,explanation:'Synthetic explanation',isCalc:false
          })));
        window.attempts=[];window.requests=[];
        const emptyBank=[];
        function App(){
          const session=useQuizSession({examType:window.course,allQuestions:emptyBank});
          window.session=session;
          useEffect(()=>{window.committedSession=session});
          return <main><pre id="state">{JSON.stringify({
            id:session.current?.id,selected:session.selected,module:session.selectedModule,
            mode:session.quizMode,size:session.sessionSize,difficulty:session.quizSettings.difficulty,
            confirmed:session.confirmed,status:session.questionStatus
          })}</pre></main>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
      `,
    },
    plugins: [
      {
        name: "isolated-selection-practice",
        setup(builder) {
          builder.onResolve(
            {
              filter:
                /^@\/lib\/trpc$|^sonner$|^@\/components\/(QuizGate|QuizModeBar|QuizSettingsDrawer)$|^@\/hooks\/useLearningActivitySession$/,
            },
            args => ({ path: args.path, namespace: "fixture" })
          );
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => {
            const modules: Record<string, string> = {
              sonner: `export const toast=Object.assign(()=>{},{error(){},warning(){}});`,
              "@/components/QuizGate": `export const setTrialUnlocked=()=>{};`,
              "@/components/QuizModeBar": `const log=input=>{window.attempts.push(input);return Promise.resolve(true)};export const useAttemptLogger=()=>log;`,
              "@/components/QuizSettingsDrawer": `export const DEFAULT_QUIZ_SETTINGS={sessionSize:15,difficulty:'all',timedMode:false,timedSeconds:60};`,
              "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=()=>{};`,
              "@/lib/trpc": `
                const settled={isLoading:false,isFetching:false,isError:false,isSuccess:true,status:'success',fetchStatus:'idle',dataUpdatedAt:1};
                const oauth={...settled,data:{id:101}};
                const email={...settled,data:null};
                const access={...settled,data:{hasAccess:true}};
                const unavailable={useMutation:()=>({mutateAsync:async()=>({tracking:false,recorded:false}),isPending:false})};
                const query=async input=>{
                  window.requests.push(JSON.parse(JSON.stringify(input)));
                  let qs=window.bank.filter(q=>
                    (!input.module||q.module===input.module)&&
                    (!input.topic||q.topic===input.topic)&&
                    (!input.calcOnly||q.isCalc)&&
                    (!input.difficulty||input.difficulty==='all'||q.difficulty===input.difficulty));
                  const total=qs.length;
                  qs=qs.filter(q=>!input.excludeIds.includes(q.id));
                  if(input.resumeIds)qs=input.resumeIds.map(id=>qs.find(q=>q.id===id)).filter(Boolean);
                  return {questions:qs.slice(0,input.limit),total,locked:false,hasMore:qs.length>input.limit};
                };
                const utils={client:{quiz:{getRandomQuestions:{query}}}};
                export const trpc={useUtils:()=>utils,
                  auth:{me:{useQuery:()=>oauth}},dashboardAuth:{me:{useQuery:()=>email}},
                  stripe:{checkAccess:{useQuery:()=>access}},
                  assessmentActivity:{record:unavailable,resume:unavailable},
                  funnelAnalytics:{track:{useMutation:()=>({mutate(){}})}},
                  quiz:{getMissedQuestions:{useQuery:()=>({data:{total:0,questionIds:[]},refetch:async()=>({})})}},
                  dashboard:{bookmarkedQuestions:{useQuery:()=>({data:[]})},lowConfidenceQuestions:{useQuery:()=>({data:[]})}}};
              `,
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
    ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1"
      ? { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] }
      : {}),
  });
}, 30_000);

afterAll(async () => {
  await browser?.close();
});

async function settle(page: Page) {
  const ready = () => page.evaluate(() => {
    const w = window as any;
    return Boolean(w.session?.current && w.session.initialized &&
      w.session.trialUnlocked && !w.session.questionStatus &&
      w.committedSession === w.session);
  });
  await expect.poll(async () => {
    if (!await ready()) return false;
    await page.evaluate(() => new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    ));
    return ready();
  }, { timeout: 3_000 }).toBe(true);
}

async function action(page: Page, name: string, value?: unknown) {
  await page.evaluate(({ name, value }) => (window as any).session[name](value), { name, value });
  await settle(page);
}

async function read(page: Page) {
  return page.evaluate(() => {
    const { session } = window as any;
    return {
      current: session.current?.id ?? null,
      currentModule: session.current?.module ?? null,
      currentTopic: session.current?.topic ?? null,
      currentDifficulty: session.current?.difficulty ?? null,
      module: session.selectedModule,
      mode: session.quizMode,
      size: session.sessionSize,
      difficulty: session.quizSettings.difficulty,
      selected: session.selected,
      confidence: session.confidence,
      confirmed: session.confirmed,
      history: session.history.map((h: any) => ({ id: h.questionId, selected: h.selectedOption })),
    };
  });
}

async function evidence(page: Page) {
  return page.evaluate(() => {
    const w = window as any;
    const drafts = Object.keys(sessionStorage)
      .filter(key => key.startsWith("echelon:practice-resume:v1:"))
      .map(key => JSON.parse(sessionStorage.getItem(key)!));
    return { requests: w.requests, attempts: w.attempts, drafts };
  });
}

describe.each(courses)("$name standard practice 10-question medium selection resume", course => {
  it.each([
    ["module", "hard refresh"],
    ["topic", "hard refresh"],
    ["module", "browser Back/Forward"],
    ["topic", "browser Back/Forward"],
  ] as const)("restores selected %s, question and pending answer after %s", async (filter, interruption) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const courseUrl = `${origin}${course.path}${course.search}${filter === "topic" ? `&topic=${encodeURIComponent(selectedTopic)}` : ""}`;
    // Every document is bootstrapped automatically, including browser history
    // restoration. No shared browser, live server, DB, credentials or providers.
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort("blockedbyclient");
      if (url.pathname === "/fixture.js")
        return route.fulfill({ contentType: "application/javascript", body: script });
      if (url.pathname === course.path)
        return route.fulfill({ contentType: "text/html", body: `<!doctype html><div id="root"></div><script>window.course=${JSON.stringify(course.key)}</script><script src="/fixture.js"></script>` });
      if (url.pathname === "/landing" || url.pathname === "/elsewhere")
        return route.fulfill({ contentType: "text/html", body: `<!doctype html><p id="elsewhere">Synthetic non-practice page</p>` });
      return route.abort("blockedbyclient");
    });
    try {
      await page.goto(`${origin}/landing`);
      await page.goto(courseUrl);
      await settle(page);
      await action(page, "handleSettingsApply", {
        sessionSize: 10, difficulty: "medium", timedMode: false, timedSeconds: 60,
      });
      if (filter === "module") await action(page, "handleModuleChange", selectedModule);
      for (const answer of [0, 2]) {
        await action(page, "setSelected", answer);
        await action(page, "handleConfirm");
        await action(page, "handleNext");
      }
      await action(page, "setSelected", 1);
      await action(page, "setConfidence", 75);
      const before = await read(page);
      expect(before).toMatchObject({
        mode: "standard", size: 10, difficulty: "medium", currentDifficulty: "medium",
        selected: 1, confidence: 75, confirmed: false,
        module: filter === "module" ? selectedModule : null,
        ...(filter === "topic" ? { currentTopic: selectedTopic } : { currentModule: selectedModule }),
      });
      expect(before.history.map((h: { selected: number | null }) => h.selected)).toEqual([0, 2]);
      expect(before.history.map((h: { id: number }) => h.id)).not.toContain(before.current);
      await expect.poll(async () => (await evidence(page)).drafts.some(d =>
        d.draft.current.id === before.current && d.draft.current.selected === 1 &&
        d.draft.current.confidence === 75 && d.draft.history.length === 2
      )).toBe(true);
      expect((await evidence(page)).attempts).toHaveLength(2);
      console.info("PR499 selection baseline before", JSON.stringify({ course: course.key, filter, interruption, state: before, evidence: await evidence(page) }));

      const assertRestored = async (stage: string) => {
        await settle(page);
        const after = await read(page);
        const observed = await evidence(page);
        console.info("PR499 selection baseline after", JSON.stringify({ course: course.key, filter, interruption, stage, state: after, evidence: observed }));
        // Soft assertions expose each lost field and both history directions
        // rather than stopping at the first mismatch on the baseline candidate.
        expect.soft(after, `${course.name} ${filter} selection after ${stage}`).toEqual(before);
        expect.soft(observed.attempts, "restoration must not submit saved or pending answers").toEqual([]);
        expect.soft(observed.requests.some((request: any) =>
          request.bankKey === course.key && request.difficulty === "medium" &&
          request.reviewMode === "standard" &&
          (filter === "module" ? request.module === selectedModule : request.topic === selectedTopic) &&
          (course.key === "oit" ? request.usPractice === undefined : request.usPractice === true) &&
          request.resumeIds?.includes(before.current)
        ), "server must reissue saved IDs using the selected standard-practice filters").toBe(true);
      };
      if (interruption === "hard refresh") {
        await page.reload();
        await assertRestored("hard refresh");
      } else {
        await page.goto(`${origin}/elsewhere`);
        await page.goBack();
        expect(page.url()).toBe(courseUrl);
        await assertRestored("browser Back");
        await page.goBack();
        expect(page.url()).toBe(`${origin}/landing`);
        await page.goForward();
        expect(page.url()).toBe(courseUrl);
        await assertRestored("browser Forward");
      }
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }, 20_000);
});
