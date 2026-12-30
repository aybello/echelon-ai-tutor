import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// Real AccountTutor auth observers, QuizShell pause/remount branch, useQuizSession,
// PracticeSaveStatus and React Query/tRPC lifecycle. Only unrelated presentation,
// activity and attempt transport are fixtures. No server, DB, model or provider.
const origin = "https://pr499-tutor-identity.test";
const pauseText = "Checking your account. Your practice is paused.";
let browser: Browser;
let script: string;

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    loader: { ".css": "empty" },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, {useEffect} from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {observable} from '@trpc/server/observable';
      import {trpc} from '@/lib/trpc';
      import {useQuizSession} from './client/src/hooks/useQuizSession';
      import QuizShell from './client/src/components/QuizShell';
      import AITutor from './client/src/components/AITutor';
      Math.random=()=>0;
      Object.defineProperty(navigator,'doNotTrack',{value:'1',configurable:true});
      window.attempts=[];
      const client=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false,gcTime:Infinity}}});
      const authKey=getQueryKey(trpc.auth.me,undefined,'query');
      const emailKey=getQueryKey(trpc.dashboardAuth.me,undefined,'query');
      client.setQueryData(authKey,{id:101}); client.setQueryData(emailKey,null);
      window.identityIdle=()=>[authKey,emailKey].every(key=>{
        const state=client.getQueryState(key);return state?.status==='success'&&state.fetchStatus==='idle';
      });
      window.refetchIdentity=()=>Promise.all([authKey,emailKey].map(queryKey=>client.refetchQueries({queryKey,exact:true})));
      const rpc=trpc.createClient({links:[()=>({op})=>observable(observer=>{
        let active=true;
        fetch('/fixture/'+op.path,{method:'POST',body:JSON.stringify(op.input??null)})
          .then(response=>{if(!response.ok)throw new Error('Synthetic failure');return response.json()})
          .then(data=>{if(active){observer.next({result:{data}});observer.complete()}},error=>{if(active)observer.error(error)});
        return ()=>{active=false};
      })]});
      const emptyBank=[];
      const staticQuestion={id:499,question:'Private static question',module:'Synthetic module',options:['A','B','C','D'],correctIndex:2};
      function Tutor({session}){return <AITutor question={session.current} userAnswer={session.selected}
        history={session.history} patternMode={false} examType={window.config.course} onClose={()=>session.setTutorOpen(false)}/>}
      function Shell({session,owned=false}){return <QuizShell
        currentPath={'/'+window.config.course} courseLabel="Synthetic course" courseTitle="Synthetic practice"
        examType={window.config.course} history={session.history} correctCount={session.correctCount} wrongCount={session.wrongCount}
        sessionSize={15} selectedModule={session.selectedModule} onModuleChange={session.handleModuleChange}
        calcOnly={session.calcOnly} onCalcOnlyToggle={session.handleCalcOnlyToggle} current={session.current}
        questionStatus={session.questionStatus} identityPaused={session.identityPaused}
        {...(owned?{ownsIdentityVerification:true}:{})}
        selected={session.selected} confidence={session.confidence} confirmed={session.confirmed} showSteps={false}
        tutorOpen={session.tutorOpen} onSelect={session.setSelected} onConfirm={session.handleConfirm}
        onNext={session.handleNext} onGoBack={session.goBack} onConfidenceChange={session.setConfidence}
        onToggleSteps={()=>{}} onTutorOpen={()=>session.setTutorOpen(true)} onTutorClose={()=>session.setTutorOpen(false)}
        onResetSession={session.resetSession} renderAITutor={()=><Tutor session={session}/>}/>}
      function StrictQuiz(){
        const session=useQuizSession({examType:window.config.course,allQuestions:emptyBank});
        window.session=session;
        useEffect(()=>{window.committedSession=session});
        return <Shell session={session} owned/>;
      }
      function App(){
        if(window.config.mode==='strict')return <StrictQuiz/>;
        const session={current:staticQuestion,selected:null,history:[],correctCount:0,wrongCount:0,selectedModule:null,
          calcOnly:false,confirmed:false,tutorOpen:true,setTutorOpen:()=>{},setSelected:()=>{},setConfidence:()=>{},
          handleConfirm:()=>{},handleNext:()=>{},goBack:()=>{},resetSession:()=>{},handleModuleChange:()=>{},handleCalcOnlyToggle:()=>{}};
        return window.config.mode==='standalone'?<Tutor session={session}/>:<Shell session={session}/>;
      }
      window.root=createRoot(document.getElementById('root'));
      window.root.render(<trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}><App/></QueryClientProvider></trpc.Provider>);
    ` },
    plugins: [{ name: "pr499-real-tutor-query-isolation", setup(builder) {
      builder.onResolve({ filter: /^sonner$|^wouter$|^@\/components\/|^@\/hooks\/useLearningActivitySession$|^@\/lib\/|^@shared\// }, args => {
        if (args.path.startsWith("@shared/") && args.path !== "@shared/usWastewaterRegionalOutline") return;
        if (args.path.startsWith("@/lib/") && !["@/lib/trpc", "@/lib/reviewFunnel", "@/lib/practiceResources"].includes(args.path)) return;
        if (["@/components/PracticeSaveStatus", "@/components/PracticeOptions", "@/components/PracticeSessionRail",
          "@/components/TutorGuideMark", "@/lib/studyLocale", "@/lib/trpcLinks", "@/lib/class1OptionOrder",
          "@/lib/practiceOptionText", "@/lib/missedRetry", "@/lib/usPracticeScope", "@/lib/courseNavigation", "@/lib/nextStepHref",
          "@/lib/usWastewaterLesson", "@/lib/studySaveId", "@/lib/tutorInteraction", "@/lib/anonymousAnalytics",
          "@/lib/practiceResume", "@/lib/practiceQueue", "@/lib/practiceSaveOutbox", "@/lib/studyRecorder",
          "@/lib/authRetry", "@/lib/trpcTransformer"].includes(args.path)) return;
        return { path: args.path, namespace: "fixture" };
      });
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => {
        const modules: Record<string, string> = {
          "@/lib/trpc": `import {createTRPCReact} from '@trpc/react-query';export const trpc=createTRPCReact();`,
          wouter: `import React from 'react';const navigate=()=>{};export const useSearch=()=>location.search;export const useLocation=()=>['/',navigate];export const Link=({href,children,...props})=><a href={href} {...props}>{children}</a>;`,
          sonner: `export const toast=Object.assign(()=>{},{error(){},warning(){}});`,
          "@/components/SiteNav": `import React from 'react';import {trpc} from '@/lib/trpc';export default function SiteNav(){trpc.auth.me.useQuery(undefined,{retry:false});return <nav>Synthetic navigation</nav>}`,
          "@/components/QuizGate": `export const setTrialUnlocked=()=>{};`,
          "@/components/QuizSettingsDrawer": `export const DEFAULT_QUIZ_SETTINGS={sessionSize:15,difficulty:'all',timedMode:false,timedSeconds:60};`,
          "@/components/QuizModeBar": `export const useAttemptLogger=()=>input=>{window.attempts.push(input);return Promise.resolve(false)};`,
          "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=()=>{};`,
          "@/components/TutorAssistantMessage": `import React from 'react';export const preloadTutorMarkdown=()=>Promise.resolve();export const TutorAssistantMessage=({content})=><span>{content}</span>;`,
          "@/components/FeatureSuggestion": `export const SuggestionInvitation=()=>null;`,
          "@/components/SessionPrompts": `export const SessionPrompts=()=>null;`,
          "@shared/usWastewaterRegionalOutline": `export const hasLocalWastewaterStudy=()=>false;`,
          "@/lib/reviewFunnel": `export const shouldShowReviewPrompt=()=>false;export const GOOGLE_REVIEW_URL='';export const markReviewPromptShown=()=>{};export const markAsReviewed=()=>{};`,
          "@/lib/practiceResources": `export const getPracticeGuidePath=()=>null;`,
        };
        return { contents: modules[args.path] ?? "export default function UnrelatedPresentation(){return null}", loader: "tsx", resolveDir: process.cwd() };
      });
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium" } : {}),
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: "/tmp", NODE_ENV: "test", DOTENV_CONFIG_PATH: "/dev/null" },
    args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-first-run",
      "--no-default-browser-check", "--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
}, 30000);

afterAll(async () => { await browser?.close(); });

type Course = "oit" | "wpi-class2-water";
type Mode = "strict" | "standalone" | "legacy-shell";
async function setup(course: Course, mode: Mode = "strict") {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  const errors: string[] = [];
  const unexpected: string[] = [];
  const fixture = {
    user: { id: 101 }, held: mode !== "strict", releases: [] as Array<() => void>,
    calls: { auth: 0, email: 0, questions: 0, writes: 0 },
  };
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { unexpected.push(url.href); return route.abort("blockedbyclient"); }
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' });
    const name = url.pathname.replace("/fixture/", "");
    let data: unknown = null;
    if (name === "auth.me" || name === "dashboardAuth.me") {
      fixture.calls[name === "auth.me" ? "auth" : "email"]++;
      if (fixture.held) await new Promise<void>(resolve => fixture.releases.push(resolve));
      else await new Promise(resolve => setTimeout(resolve, 35));
      data = name === "auth.me" ? fixture.user : null;
    } else if (name === "stripe.checkAccess") data = { hasAccess: true };
    else if (name === "quiz.getRandomQuestions") {
      fixture.calls.questions++;
      data = { questions: Array.from({ length: 15 }, (_, i) => ({
        id: fixture.calls.questions * 100 + i, module: "Synthetic module", topic: "Synthetic topic", difficulty: "medium",
        question: "Private question " + fixture.user.id + "-" + fixture.calls.questions + "-" + i,
        options: ["Private option A", "Private option B", "Private option C", "Private option D"],
        correctIndex: 2, explanation: "Private explanation", isCalc: false,
      })), total: 1000, locked: false, hasMore: false };
    } else if (name === "quiz.getMissedQuestions") data = { total: 0, questionIds: [] };
    else if (name === "dashboard.bookmarkedQuestions" || name === "dashboard.lowConfidenceQuestions") data = [];
    else if (name === "assessmentActivity.record" || name === "assessmentActivity.resume") data = { tracking: false, recorded: false };
    else if (name === "funnelAnalytics.track") data = { success: true };
    else { fixture.calls.writes++; unexpected.push(name); return route.abort("blockedbyclient"); }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(data) });
  });
  await page.goto(origin + (mode === "strict" ? "/?panel=tutor" : "/"));
  await page.evaluate(config => { (window as any).config = config; }, { course, mode });
  await page.addScriptTag({ content: script });
  return { page, fixture, errors, unexpected, async close() {
    fixture.held = false;
    fixture.releases.splice(0).forEach(release => release());
    try { expect(errors).toEqual([]); expect(unexpected).toEqual([]); }
    finally { await context.close(); }
  } };
}

async function state(page: Page) {
  return page.evaluate(() => {
    const w = window as any, s = w.session;
    return { id: s?.current?.id, question: s?.current?.question, selected: s?.selected,
      confirmed: s?.confirmed, history: s?.history.length, paused: s?.identityPaused,
      idle: w.identityIdle(), attempts: w.attempts.length };
  });
}
async function settled(page: Page, tutor = true) {
  await expect.poll(() => page.evaluate(tutor => {
    const w = window as any, s = w.session;
    return !!(w.identityIdle() && s?.current && !s.identityPaused && !s.questionStatus &&
      w.committedSession === s && (!tutor || document.querySelector('.ai-tutor-composer input')));
  }, tutor), { timeout: 3000 }).toBe(true);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect((await state(page)).paused).toBe(false);
}

for (const course of ["oit", "wpi-class2-water"] as const) describe(`actual AccountTutor strict owner: ${course}`, () => {
  it("settles finite identity reads, removes private DOM and blocks answers during refetch, resumes once and retires a foreign learner", async () => {
    const run = await setup(course);
    const { page, fixture } = run;
    try {
      await settled(page);
      await page.evaluate(() => { const w = window as any; w.session.setSelected(1); w.oldConfirm = w.session.handleConfirm; });
      await expect.poll(async () => (await state(page)).selected).toBe(1);
      const before = await state(page);
      const initialCalls = { ...fixture.calls };
      expect(initialCalls.auth).toBeLessThanOrEqual(3);
      expect(initialCalls.email).toBeLessThanOrEqual(3);
      await page.waitForTimeout(250);
      expect(fixture.calls).toEqual(initialCalls);
      expect(await state(page)).toEqual(before);
      const privateQuestion = await page.getByTestId("practice-question").textContent();
      fixture.held = true;
      await page.evaluate(() => { void (window as any).refetchIdentity(); });
      await expect.poll(() => fixture.releases.length).toBe(2);
      await page.getByText(pauseText, { exact: true }).waitFor();
      expect(await page.locator('.qs-question-card, .practice-choices, .practice-explanation, .practice-tutor-slot, .ai-tutor-panel').count()).toBe(0);
      expect(await page.getByTestId("practice-question").count()).toBe(0);
      expect(await page.locator('body').textContent()).not.toContain(privateQuestion);
      await page.evaluate(() => {
        const w = window as any, s = w.session;
        s.setSelected(3); s.setConfidence(3); s.handleConfirm(); s.handleTimeUp();
        s.handleNext(); s.goBack(); s.resetSession(); w.oldConfirm();
      });
      await page.waitForTimeout(80);
      expect(await state(page)).toMatchObject({ id: before.id, selected: 1, history: 0, confirmed: false, paused: true, attempts: 0 });
      expect(fixture.calls.questions).toBe(initialCalls.questions);
      fixture.held = false; fixture.releases.splice(0).forEach(release => release());
      await settled(page);
      expect(await state(page)).toMatchObject({ id: before.id, selected: 1, history: 0, confirmed: false, attempts: 0 });
      const resumedCalls = { ...fixture.calls };
      expect(resumedCalls).toEqual({ ...initialCalls, auth: initialCalls.auth + 1, email: initialCalls.email + 1 });
      await page.waitForTimeout(250);
      expect(fixture.calls).toEqual(resumedCalls);
      // Save a real local hook answer, then ensure the foreign identity cannot
      // inherit it or invoke the old learner's captured confirm callback.
      await page.evaluate(() => (window as any).session.handleConfirm());
      await expect.poll(async () => (await state(page)).history).toBe(1);
      fixture.user = { id: 202 }; fixture.held = true;
      await page.evaluate(() => { void (window as any).refetchIdentity(); });
      await expect.poll(() => fixture.releases.length).toBe(2);
      await page.getByText(pauseText, { exact: true }).waitFor();
      expect(await page.locator('.practice-tutor-slot, [data-testid="practice-question"]').count()).toBe(0);
      fixture.held = false; fixture.releases.splice(0).forEach(release => release());
      await expect.poll(async () => {
        const s = await state(page); return s.id !== before.id && s.question?.includes('202-') && s.history === 0 && s.selected === null;
      }).toBe(true);
      await settled(page, false);
      const foreign = await state(page);
      await page.evaluate(() => { const w = window as any; w.oldConfirm(); w.session.setTutorOpen(true); });
      await settled(page);
      expect(await state(page)).toMatchObject({ id: foreign.id, selected: null, history: 0, attempts: foreign.attempts });
      const foreignCalls = { ...fixture.calls };
      await page.waitForTimeout(250);
      expect(fixture.calls).toEqual(foreignCalls);
      expect(await page.locator('body').textContent()).not.toContain(privateQuestion);
      expect(fixture.calls.writes).toBe(0);
    } finally { await run.close(); }
  }, 15000);
});

for (const mode of ["standalone", "legacy-shell"] as const) it(`retains fresh mount verification without a strict owner: ${mode}`, async () => {
  const run = await setup("oit", mode);
  const { page, fixture } = run;
  try {
    await expect.poll(() => fixture.releases.length).toBe(2);
    expect(fixture.calls.auth).toBe(1);
    expect(fixture.calls.email).toBe(1);
    expect(await page.locator('.ai-tutor-composer').count()).toBe(0);
    fixture.held = false; fixture.releases.splice(0).forEach(release => release());
    await page.locator('.ai-tutor-composer input').waitFor();
    await page.waitForTimeout(150);
    expect(fixture.calls).toMatchObject({ auth: 1, email: 1, writes: 0 });
  } finally { await run.close(); }
}, 10000);
