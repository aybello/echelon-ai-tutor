import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// Desktop Chromium with a mobile-sized viewport, NOT physical-phone evidence.
// No app server, credentials, database, model, or provider is used. All browser
// requests are intercepted; Chromium's background traffic uses a closed proxy.
const origin = "https://pr499-shell-pause.test";
const pauseMessage = "Checking your account. Your practice is paused.";
const questionText = "Private synthetic retained question 499";
const explanationText = "Private synthetic explanation 499";
const tutorText = "Private synthetic tutor conversation 499";
const choices = ["Private option zero 499", "Private selected option one 499", "Private option two 499", "Private option three 499"];
let browser: Browser;
let script: string;

type Course = "oit" | "wpi-class2-water";
type FixtureMode = "answered" | "timed" | "complete";

beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    loader: { ".css": "empty" },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React, { Profiler, useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import QuizShell from './client/src/components/QuizShell';
        const question = {
          id: 499, question: ${JSON.stringify(questionText)}, options: ${JSON.stringify(choices)},
          correctAnswer: 0, correctIndex: 0, explanation: ${JSON.stringify(explanationText)}, module: 'Private history module 499'
        };
        const history = [
          {questionId:497, correct:true, selectedOption:0, module:'Private history module 499'},
          {questionId:499, correct:false, selectedOption:1, module:'Private history module 499', questionObj:question},
          {questionId:501, correct:true, selectedOption:0, module:'Private history module 499'}
        ];
        window.shellAudit = { navMounts:0, navUnmounts:0, profilerMounts:0, timeUps:[], missedReads:[], bookmarkReads:[], mutations:[], toasts:[] };
        function App() {
          const [paused, setPaused] = useState(false);
          window.setIdentityPaused = setPaused;
          window.shellPropsSnapshot = () => ({
            sameQuestion: question === window.originalQuestion, currentId: window.auditConfig.mode === 'complete' ? null : question.id,
            selected:1, confirmed:window.auditConfig.mode !== 'timed', tutorOpen:true,
            historyIds:history.map(answer=>answer.questionId), correctCount:2, wrongCount:1, paused
          });
          window.originalQuestion = question;
          return <Profiler id="actual-quiz-shell" onRender={(_id,phase)=>{if(phase==='mount')window.shellAudit.profilerMounts++}}>
            <QuizShell currentPath={'/'+window.auditConfig.course} courseLabel="Synthetic course 499" courseTitle="Synthetic practice 499"
              examType={window.auditConfig.course} history={history} correctCount={2} wrongCount={1} sessionSize={10}
              selectedModule={null} onModuleChange={()=>{}} calcOnly={false} onCalcOnlyToggle={()=>{}}
              current={window.auditConfig.mode === 'complete' ? undefined : question} identityPaused={paused}
              selected={1} confidence={4} confirmed={window.auditConfig.mode !== 'timed'} showSteps={false} tutorOpen={true}
              onSelect={()=>{}} onConfirm={()=>{}} onNext={()=>{}} onGoBack={()=>{}} onConfidenceChange={()=>{}}
              onToggleSteps={()=>{}} onTutorOpen={()=>{}} onTutorClose={()=>{}} onResetSession={()=>{}} onModeChange={()=>{}}
              renderAITutor={()=><aside data-testid="synthetic-tutor">${tutorText}</aside>}
              timedSeconds={window.auditConfig.mode === 'timed' ? 6 : 0}
              onTimeUp={()=>window.shellAudit.timeUps.push(performance.now())}/>
          </Profiler>;
        }
        createRoot(document.getElementById('root')).render(<App/>);
      `,
    },
    plugins: [{
      name: "pr499-shell-pause-isolation",
      setup(builder) {
        builder.onResolve({ filter: /^sonner$|^wouter$|^@\/components\/|^@\/lib\/|^@shared\// }, args => {
          // Real shell, question/feedback/actions/results, options, history rail,
          // locale, canonical course registry and U.S./OR presentation helpers.
          if (args.path.startsWith("@shared/") && args.path !== "@shared/usWastewaterRegionalOutline") return;
          if (["@/components/SessionPrompts", "@/lib/sessionPrompts", "@/components/PracticeOptions", "@/components/PracticeSessionRail", "@/lib/studyLocale",
            "@/lib/class1OptionOrder", "@/lib/practiceOptionText", "@/lib/missedRetry", "@/lib/usPracticeScope",
            "@/lib/courseNavigation", "@/lib/nextStepHref", "@/lib/usWastewaterLesson"].includes(args.path)) return;
          return { path: args.path, namespace: "pr499-shell-pause-mock" };
        });
        builder.onLoad({ filter: /.*/, namespace: "pr499-shell-pause-mock" }, args => {
          if (args.path === "@/components/SiteNav") return {
            loader: "tsx", resolveDir: process.cwd(), contents: `
              import React, {useEffect, useState} from 'react';
              export default function SiteNav({currentPath}) {
                const [instance] = useState(()=>++window.shellAudit.navMounts);
                useEffect(()=>()=>{window.shellAudit.navUnmounts++},[]);
                return <nav aria-label="Synthetic course navigation" data-testid="synthetic-nav" data-instance={instance}>
                  <a href={currentPath}>Synthetic navigation 499</a>
                </nav>;
              }
            `,
          };
          if (args.path === "wouter") return {
            loader: "tsx", resolveDir: process.cwd(), contents: `
              import React from 'react';
              export const useSearch=()=>location.search;
              export const Link=({href,children,...props})=><a href={href} {...props} onClick={event=>event.preventDefault()}>{children}</a>;
            `,
          };
          if (args.path === "sonner") return { contents: `
            export const toast=Object.assign(message=>window.shellAudit.toasts.push(message), {
              error:message=>window.shellAudit.toasts.push(message), warning:message=>window.shellAudit.toasts.push(message)
            });
          ` };
          if (args.path === "@/components/PracticeSaveStatus") return { contents: `
            const scope={identity:'user:499',courseKey:window.auditConfig.course};
            export const useVerifiedPracticeSaveScope=()=>scope;
            export default function PracticeSaveStatus(){return null}
          ` };
          if (args.path === "@/lib/trpc") return { contents: `
            export const trpc={
              quiz:{getMissedQuestions:{useQuery:(input,options)=>{
                window.shellAudit.missedReads.push({input,options});return {data:{total:2}};
              }}},
              useUtils:()=>({
                client:{dashboard:{bookmarkedQuestions:{query:async input=>{
                  window.shellAudit.bookmarkReads.push(input);return [{questionId:499}];
                }}}},
                dashboard:{bookmarkedQuestions:{invalidate:async()=>{}}}
              }),
              dashboard:{toggleBookmark:{useMutation:()=>({isPending:false,mutate:input=>window.shellAudit.mutations.push(input)})}}
            };
          ` };
          if (args.path === "@/components/FeatureSuggestion") return { contents: "import React from 'react'; export const SuggestionInvitation=()=>React.createElement('p',null,'One request: a suggestion');", resolveDir: process.cwd() };
          if (args.path === "@/components/ProductPulse") return { contents: "import React from 'react'; export default ()=>React.createElement('p',null,'One request: a rating');", resolveDir: process.cwd() };
          if (args.path === "@shared/usWastewaterRegionalOutline") return { contents: "export const hasLocalWastewaterStudy=()=>false;" };
          if (args.path === "@/lib/reviewFunnel") return { contents: "export const shouldShowReviewPrompt=()=>false; export const GOOGLE_REVIEW_URL=''; export const markReviewPromptShown=()=>{}; export const markAsReviewed=()=>{};" };
          if (args.path === "@/lib/practiceResources") return { contents: "export const getPracticeGuidePath=()=>null;" };
          return { contents: "export default function UnrelatedSyntheticDependency(){return null}" };
        });
      },
    }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({
    headless: true,
    ...(process.env.ECHELON_SYSTEM_CHROMIUM === "1" ? { executablePath: "/usr/bin/chromium" } : {}),
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: "/tmp", NODE_ENV: "test", DOTENV_CONFIG_PATH: "/dev/null" },
    args: ["--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-first-run",
      "--no-default-browser-check", "--disable-domain-reliability", "--metrics-recording-only",
      "--disable-features=MediaRouter,OptimizationHints", "--proxy-server=http://127.0.0.1:9", "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
}, 30000);

afterAll(async () => { await browser?.close(); });

async function setup(course: Course, mode: FixtureMode) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  const unexpectedRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await context.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && request.isNavigationRequest() && url.pathname === `/${course}`) {
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><div id="root"></div></body></html>' });
    }
    unexpectedRequests.push(request.url());
    return route.abort("blockedbyclient");
  });
  await page.goto(`${origin}/${course}?country=US&state=OR`);
  await page.evaluate(config => { (window as any).auditConfig = config; }, { course, mode });
  await page.addScriptTag({ content: script });
  await (mode === "complete" ? page.getByRole("heading", { name: "Session Complete!" }) : page.getByTestId("practice-question")).waitFor();
  await expect.poll(() => page.evaluate(() => (window as any).shellAudit.bookmarkReads.length)).toBe(1);
  return { page, context, unexpectedRequests, pageErrors };
}

async function audit(page: Page) {
  return page.evaluate(() => ({ ...(window as any).shellAudit, props: (window as any).shellPropsSnapshot() }));
}

async function pause(page: Page) {
  await page.evaluate(() => {
    (window as any).retainedNav = document.querySelector('[data-testid="synthetic-nav"]');
    (window as any).setIdentityPaused(true);
  });
  await page.getByRole("status").getByText(pauseMessage, { exact: true }).waitFor();
  expect(await page.getByRole("status").isVisible()).toBe(true);
  // Count and textContent assert removal from the DOM, not CSS hiding.
  expect(await page.locator(".qs-question-card, .practice-choices, .practice-explanation, .practice-results, .practice-session-stats, .practice-session-rail, .practice-tutor-slot").count()).toBe(0);
  expect(await page.getByTestId("practice-question").count()).toBe(0);
  expect(await page.getByTestId("synthetic-tutor").count()).toBe(0);
  const domText = await page.locator("body").textContent();
  for (const privateText of [questionText, explanationText, tutorText, ...choices, "Private history module 499", "Session Complete!"]) {
    expect(domText).not.toContain(privateText);
  }
  expect(await page.evaluate(() => ({
    sameNavigationNode: document.querySelector('[data-testid="synthetic-nav"]') === (window as any).retainedNav,
    mounts: (window as any).shellAudit.navMounts,
    unmounts: (window as any).shellAudit.navUnmounts,
  }))).toEqual({ sameNavigationNode: true, mounts: 1, unmounts: 0 });
}

async function resume(page: Page) {
  await page.evaluate(() => (window as any).setIdentityPaused(false));
  await page.waitForFunction(message => !document.querySelector('[role="status"]')?.textContent?.includes(message), pauseMessage);
}

function expectSameSession(before: Awaited<ReturnType<typeof audit>>, after: Awaited<ReturnType<typeof audit>>) {
  expect(after.props).toEqual({ ...before.props, paused: after.props.paused });
  expect(after.props.sameQuestion).toBe(true);
  expect(after.props.selected).toBe(1);
  expect(after.navMounts).toBe(before.navMounts);
  expect(after.navUnmounts).toBe(before.navUnmounts);
  expect(after.profilerMounts).toBe(1);
  expect(after.timeUps).toEqual(before.timeUps);
  expect(after.bookmarkReads).toEqual(before.bookmarkReads);
  expect(after.mutations).toEqual([]);
}

for (const course of ["oit", "wpi-class2-water"] as const) {
  describe(`actual QuizShell identity pause: ${course}, US/OR synthetic browser`, () => {
    it("removes retained question, selected answer, explanation, tutor and history stats, then restores the same session without remounting navigation", async () => {
      const fixture = await setup(course, "answered");
      const { page, context } = fixture;
      try {
        const before = await audit(page);
        expect(before.props.historyIds).toEqual([497, 499, 501]);
        expect(before.navMounts).toBe(1);
        expect(before.navUnmounts).toBe(0);
        expect(before.missedReads.length).toBeGreaterThan(0);
        expect(before.missedReads.every((read: any) => read.input.examType === course && read.options.enabled === true)).toBe(true);
        expect(before.bookmarkReads).toEqual([{ examType: course }]);
        expect(await page.getByTestId("practice-question").textContent()).toBe(questionText);
        expect(await page.locator('.qs-option[aria-pressed="true"]').count()).toBe(1);
        expect(await page.locator('.qs-option[aria-pressed="true"] .practice-choice-text').textContent()).toBe(choices[1]);
        expect(await page.locator(".practice-explanation").textContent()).toContain(explanationText);
        expect(await page.getByTestId("synthetic-tutor").textContent()).toBe(tutorText);
        expect(await page.locator(".practice-position").textContent()).toBe("Question 2 of 10");
        expect(await page.locator(".practice-score").allTextContents()).toEqual(["2 correct", "67% accuracy"]);
        if (course === "wpi-class2-water") {
          expect(await page.locator(".practice-exam-context").textContent()).toContain("Oregon");
          expect(await page.locator(".practice-exam-context").textContent()).toContain("U.S. practice uses a filtered selection");
        }
        await pause(page);
        expectSameSession(before, await audit(page));
        await resume(page);
        await page.getByTestId("practice-question").waitFor();
        expectSameSession(before, await audit(page));
        expect(await page.getByTestId("practice-question").getAttribute("data-question-id")).toBe("499");
        expect(await page.locator('.qs-option[aria-pressed="true"] .practice-choice-text').textContent()).toBe(choices[1]);
        expect(await page.locator(".practice-explanation").textContent()).toContain(explanationText);
        expect(await page.getByTestId("synthetic-tutor").textContent()).toBe(tutorText);
        expect(await page.locator(".practice-position").textContent()).toBe("Question 2 of 10");
        expect(await page.locator(".practice-score").allTextContents()).toEqual(["2 correct", "67% accuracy"]);
        expect(fixture.pageErrors).toEqual([]);
        expect(fixture.unexpectedRequests).toEqual([]);
      } finally { await context.close(); }
    }, 15000);

    it("removes completed results and private missed-answer review from the DOM while paused", async () => {
      const fixture = await setup(course, "complete");
      const { page, context } = fixture;
      try {
        const before = await audit(page);
        expect(await page.locator(".practice-results").textContent()).toContain("2 of 3 correct");
        expect(await page.locator(".practice-misses").textContent()).toContain(questionText);
        expect(await page.locator(".practice-misses").textContent()).toContain(choices[1]);
        expect(await page.locator(".practice-misses").textContent()).toContain(explanationText);
        await pause(page);
        // A completed session must retain its navigation and mounted shell too.
        expectSameSession(before, await audit(page));
        await resume(page);
        await page.getByRole("heading", { name: "Session Complete!" }).waitFor();
        expectSameSession(before, await audit(page));
        expect(await page.locator(".practice-results").textContent()).toContain("2 of 3 correct");
        expect(await page.locator(".practice-misses").textContent()).toContain(explanationText);
        expect(fixture.pageErrors).toEqual([]);
        expect(fixture.unexpectedRequests).toEqual([]);
      } finally { await context.close(); }
    }, 15000);

    it("asks for the same one thing each time the learner returns to a finished session", async () => {
      const fixture = await setup(course, "complete");
      const { page, context } = fixture;
      try {
        const request = page.getByText(/^One request:/);
        expect(await request.allTextContents()).toEqual(["One request: a suggestion"]);
        for (let i = 0; i < 2; i++) {
          await pause(page);
          await resume(page);
          await page.getByRole("heading", { name: "Session Complete!" }).waitFor();
          expect(await request.allTextContents()).toEqual(["One request: a suggestion"]);
        }
        // The turn passes once per finished session, not once per look at it.
        expect(await page.evaluate(() => localStorage.getItem("echelon_session_prompt_turn"))).toBe("1");
        expect(fixture.pageErrors).toEqual([]);
      } finally { await context.close(); }
    }, 15000);

    it("holds a real six-second countdown through a two-second pause, resumes four seconds rather than resetting, and expires exactly once", async () => {
      const fixture = await setup(course, "timed");
      const { page, context } = fixture;
      try {
        expect(await page.locator(".practice-clock").textContent()).toBe("6s");
        await page.waitForFunction(() => document.querySelector(".practice-clock")?.textContent === "4s", undefined, { timeout: 3000 });
        const before = await audit(page);
        expect(before.timeUps).toEqual([]);
        await pause(page);
        // Real browser time: no fake clocks, page.clock, or mocked timer APIs.
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 2200)));
        expectSameSession(before, await audit(page));
        const resumedAt = await page.evaluate(() => { (window as any).setIdentityPaused(false); return performance.now(); });
        await page.locator(".practice-clock").waitFor();
        expect(await page.locator(".practice-clock").textContent()).toBe("4s");
        expect(await page.locator('.qs-option[aria-pressed="true"] .practice-choice-text').textContent()).toBe(choices[1]);
        await page.waitForFunction(() => document.querySelector(".practice-clock")?.textContent === "3s", undefined, { timeout: 1500 });
        await page.waitForFunction(() => (window as any).shellAudit.timeUps.length === 1, undefined, { timeout: 4000 });
        const expired = await audit(page);
        const resumedDuration = expired.timeUps[0] - resumedAt;
        // The interval retains its tick phase: four remaining ticks take between
        // three and four seconds, with a small scheduler allowance, never six.
        expect(resumedDuration).toBeGreaterThanOrEqual(2800);
        expect(resumedDuration).toBeLessThan(4800);
        expect(await page.locator(".practice-clock").textContent()).toBe("0s");
        expect(expired.navMounts).toBe(before.navMounts);
        expect(expired.navUnmounts).toBe(0);
        expect(expired.profilerMounts).toBe(1);
        expect(expired.props).toEqual({ ...before.props, paused: false });
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 1250)));
        expect((await audit(page)).timeUps).toHaveLength(1);
        expect((await audit(page)).toasts).toHaveLength(1);
        expect(fixture.pageErrors).toEqual([]);
        expect(fixture.unexpectedRequests).toEqual([]);
      } finally { await context.close(); }
    }, 15000);
  });
}
