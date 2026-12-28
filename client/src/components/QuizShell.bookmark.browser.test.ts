import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;

type Bookmark = { questionId: number };
type SetupOptions = {
  missouriStart?: number;
  scope?: { identity: string; courseKey: string } | null;
  bookmarks?: Bookmark[];
  manualRead?: boolean;
  readError?: boolean;
  completedAction?: { type: "missed-questions" } | { type: "topic-practice"; module: string };
};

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
        import React, { useState } from 'react';
        import { createRoot } from 'react-dom/client';
        import QuizShell from './client/src/components/QuizShell';
        const questions = [
          {id: 17, question: 'Saved synthetic question', options: ['A','B'], correctAnswer: 0, explanation: 'Synthetic explanation'},
          {id: 29, question: 'Unsaved synthetic question', options: ['A','B'], correctAnswer: 0, explanation: 'Synthetic explanation'},
          {id: 31, question: 'Another saved synthetic question', options: ['A','B'], correctAnswer: 0, explanation: 'Synthetic explanation'},
        ];
        function App() {
          const [index, setIndex] = useState(0);
          const [course, setCourse] = useState(window.auditConfig.completedAction ? 'class1-water' : 'audit-course');
          window.showQuestion = id => setIndex(questions.findIndex(question => question.id === id));
          window.showCourse = value => setCourse(value);
          return <QuizShell currentPath={'/' + course} courseLabel="Audit" courseTitle="Practice" history={[{questionId:17},{questionId:29}]}
            correctCount={2} wrongCount={0} selectedModule={null} onModuleChange={()=>{}} calcOnly={false} onCalcOnlyToggle={()=>{}}
            current={window.auditConfig.completedAction ? undefined : questions[index]} selected={0} confidence={50} confirmed={true} showSteps={false} tutorOpen={false}
            onSelect={()=>{}} onConfirm={()=>{}} onNext={()=>setIndex(1)} onGoBack={()=>setIndex(0)} onConfidenceChange={()=>{}}
            onToggleSteps={()=>{}} onTutorOpen={()=>{}} onTutorClose={()=>{}} onResetSession={()=>{}} onModeChange={mode=>window.changedMode=mode} examType={course} />;
        }
        createRoot(document.getElementById('root')).render(<App/>);
      `,
    },
    loader: { ".css": "empty" },
    plugins: [{
      name: "isolated-quiz-shell",
      setup(builder) {
        builder.onResolve({ filter: /^sonner$|^wouter$|^@\/components\/|^@\/lib\/|^@shared\// }, args => {
          if (args.path === "@/lib/usWastewaterLesson" || args.path === "@shared/usMockFormat") return;
          // Navigation stays real, including its pure eligibility dependency.
          if (["@/components/NextStepCard", "@/lib/nextStepHref", "@/lib/readAccessToken", "@/lib/courseNavigation", "@shared/funnelNavigation", "@shared/equipmentStudy", "@shared/interactiveEligibility", "@shared/courseRegistry", "@shared/usStudyContext", "@shared/pennsylvaniaBanks",
            "@/lib/usPracticeScope", "@shared/quick10Eligibility", "@shared/sitePolicy", "@shared/usExamRouting",
            "@shared/usWaterPractice", "@shared/usWastewaterLesson", "@shared/wastewaterPaths", "@shared/novaScotiaPreparation",
            // The locale catalogue is pure and has no runtime dependency, so the
            // real one runs here and this test checks the real English wording.
            "@/lib/studyLocale", "@shared/studyLocale", "@/lib/practiceOptionText", "@shared/revisionConcepts"].includes(args.path)) return;
          return { path: args.path, namespace: "mock" };
        });
        builder.onLoad({ filter: /.*/, namespace: "mock" }, args => {
          if (args.path === "@/lib/nextStepHref") return { contents: `export const isQuick10Eligible=key=>key && key!=="electrician-309a"; export const quick10Href=(key,search)=>"/quick-10?course="+key;` };
          if (args.path === "sonner") return { contents: `
            window.toasts=[];
            export const toast=Object.assign(message=>window.toasts.push(message), {error(message){window.toasts.push(message)},warning(message){window.toasts.push(message)}});
          ` };
          if (args.path === "wouter") return { loader: "tsx", resolveDir: process.cwd(), contents: `
            import React from 'react';
            export const useSearch=()=>location.search;
            export const Link=({href,children,...props})=><a href={href} {...props} onClick={event=>{event.preventDefault();history.pushState({},'',href)}}>{children}</a>;
          ` };
          if (args.path === "@/components/FeatureSuggestion") return { contents: `export const SuggestionInvitation=()=>null;` };
          if (args.path === "@/components/PracticeSaveStatus") return { contents: `
            import {useSyncExternalStore} from 'react';
            const subscribe=fn=>{window.auditListeners.add(fn);return()=>window.auditListeners.delete(fn)};
            export const useVerifiedPracticeSaveScope=()=>useSyncExternalStore(subscribe,()=>window.auditState.scope);
            export default function PracticeSaveStatus(){return null}
          `, resolveDir: process.cwd() };
          if (args.path === "@/lib/trpc") return { contents: `
            import {useSyncExternalStore} from 'react';
            window.auditListeners=new Set();
            window.auditState={scope:window.auditConfig.scope};
            window.invalidations=[]; window.mutations=[]; window.queryCalls=[]; window.reads=[];
            const notify=()=>window.auditListeners.forEach(fn=>fn());
            window.setAuditState=patch=>{window.auditState={...window.auditState,...patch};notify()};
            window.resolveMutation=(index,data)=>window.mutations[index].resolve(data);
            window.rejectMutation=(index)=>window.mutations[index].reject(new Error('synthetic mutation failure'));
            window.resolveRead=(index,data)=>window.reads[index].resolve(data);
            window.rejectRead=(index)=>window.reads[index].reject(new Error('synthetic read failure'));
            const subscribe=fn=>{window.auditListeners.add(fn);return()=>window.auditListeners.delete(fn)};
            const useAuditState=()=>useSyncExternalStore(subscribe,()=>window.auditState);
            const query=input=>{
              let resolve, reject;
              const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
              window.reads.push({input,resolve,reject});
              if (!window.auditConfig.manualRead) queueMicrotask(()=>window.auditConfig.readError ? reject(new Error('synthetic read failure')) : resolve(window.auditConfig.bookmarks));
              return promise;
            };
            export const trpc={quiz:{getMissedQuestions:{useQuery:()=>({data:{total:2}})}},useUtils:()=>({client:{dashboard:{bookmarkedQuestions:{query}}},dashboard:{bookmarkedQuestions:{invalidate:async input=>{window.invalidations.push(input)}}}}),dashboard:{
              nextStep:{useQuery:()=>({data:{step:{message:'Start your next practice',buttonLabel:'Start next practice',action:window.auditConfig.completedAction}}})},
              bookmarkedQuestions:{useQuery:(input,options)=>{useAuditState();window.queryCalls.push({input,options});return window.auditConfig.readError
                ? {isLoading:false,isFetching:false,isError:true,isSuccess:false}
                : window.auditConfig.manualRead
                  ? {isLoading:true,isFetching:true,isError:false,isSuccess:false}
                  : {data:window.auditConfig.bookmarks,isLoading:false,isFetching:false,isError:false,isSuccess:true}}},
              toggleBookmark:{useMutation:options=>({isPending:false,mutate:input=>{const context=options.onMutate?.(input);let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});window.mutations.push({input,resolve,reject});promise.then(data=>options.onSuccess(data,input,context),error=>options.onError?.(error,input,context));}})}
            }};
          `, resolveDir: process.cwd() };
          if (args.path === "@shared/usWastewaterRegionalOutline") return { contents: `export const hasLocalWastewaterStudy=code=>["NV","SC","GA","MS","VA","OR"].some(state=>state===code);` };
          return { contents: `export default function Stub(){return null}; export const TutorPanelPlacement={Provider:({children})=>children}; export const readUSStudyContext=()=>({isUS:false}); export const withUSStudyContext=x=>x; export const resolveCourseKey=value=>value?{courseKey:value,examFamily:'western'}:null; export const resolveStudyNotesTopics=()=>({initialTopic:null}); export const shouldShowReviewPrompt=()=>false; export const GOOGLE_REVIEW_URL=''; export const markReviewPromptShown=()=>{}; export const markAsReviewed=()=>{}; export const getPracticeGuidePath=()=>null; export const buildPricingHref=()=>'/pricing'; export const class1OptionOrder=(_e,_i,n)=>Array.from({length:n},(_,i)=>i); export const class1DisplayLetter=()=> 'A';` };
        });
      },
    }],
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, ...(process.env.UI_TEST_CHROMIUM_PATH ? { executablePath: process.env.UI_TEST_CHROMIUM_PATH } : {}) });
}, 30000);

afterAll(async () => { await browser?.close(); });

async function setup(options: SetupOptions = {}) {
  const page = await browser.newPage();
  await page.route("**/*", route => route.request().url().startsWith("https://practice.echelon.test/")
    ? route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' })
    : route.abort("blockedbyclient"));
  if (options.missouriStart) await page.clock.setFixedTime(new Date(options.missouriStart));
  await page.goto(options.missouriStart ? "https://practice.echelon.test/us-class1-water?country=US&state=MO" : `https://practice.echelon.test/${options.completedAction ? "class1-water" : ""}`);
  await page.evaluate(config => { (window as any).auditConfig = config; }, {
    scope: options.scope === undefined ? { identity: "user:7", courseKey: "audit-course" } : options.scope,
    bookmarks: options.bookmarks ?? [{ questionId: 17 }, { questionId: 31 }],
    manualRead: options.manualRead ?? false,
    readError: options.readError ?? false,
    completedAction: options.completedAction,
  });
  await page.addScriptTag({ content: script });
  await page.getByText(options.completedAction ? "Session Complete!" : "Saved synthetic question").waitFor();
  return page;
}

function bookmarkButton(page: Page) {
  return page.getByRole("button", { name: /bookmark/i }).last();
}

async function expectBookmarkText(page: Page, text: string) {
  await expect.poll(async () => bookmarkButton(page).textContent()).toBe(text);
}

it("refreshes Missouri exam guidance on the open practice page without losing the question", async () => {
  const switchTime = Date.parse("2027-01-01T06:00:00Z");
  const page = await setup({ missouriStart: switchTime - 60000 });
  try {
    await page.evaluate(() => (window as any).showCourse("us-class1-water"));
    const subtitle = page.locator(".practice-exam-context");
    expect(await subtitle.innerText()).toContain("US Class I preparation");
    expect(await subtitle.innerText()).not.toContain("110-question mock");
    await page.clock.setFixedTime(new Date(switchTime));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await subtitle.filter({ hasText: "Missouri Drinking Water D" }).waitFor({ timeout: 3000 });
    expect(await subtitle.innerText()).toContain("110-question mock");
    expect(await page.getByText("Saved synthetic question", { exact: true }).isVisible()).toBe(true);
  } finally { await page.close(); }
});

describe("QuizShell saved bookmark state in an isolated browser", () => {
  it("describes the U.S. subset on a shared WPI quiz only", async () => {
    const page = await setup();
    try {
      await page.evaluate(() => {
        history.replaceState({}, "", "?country=US");
        (window as any).showCourse("wpi-class3-water");
      });
      await expect.poll(() => page.locator("body").innerText()).toContain("U.S. practice uses a filtered selection");
      await page.evaluate(() => (window as any).showCourse("us-class1-water"));
      await expect.poll(() => page.locator("body").innerText()).not.toContain("U.S. practice uses a filtered selection");
    } finally { await page.close(); }
  });

  for (const action of [{ type: "missed-questions" }, { type: "topic-practice", module: "Pumps & Motors / Drives" }] as const) {
    it(`starts ${action.type} from a completed quiz with a fresh document`, async () => {
      const page = await setup({ completedAction: action });
      try {
        const link = page.getByRole("link", { name: "Start next practice" });
        const href = action.type === "missed-questions" ? "/class1-water?mode=missed" : "/class1-water?module=Pumps%20%26%20Motors%20%2F%20Drives";
        expect(await link.evaluate(element => element.tagName)).toBe("A");
        expect(await link.getAttribute("href")).toBe(href);
        await page.evaluate(() => { (window as any).oldCompletedDocument = true; });
        const navigation = page.waitForRequest(request => request.isNavigationRequest() && request.url() === `https://practice.echelon.test${href}`);
        await link.click();
        expect((await navigation).resourceType()).toBe("document");
        await page.waitForLoadState();
        expect(await page.evaluate(() => (window as any).oldCompletedDocument)).toBeUndefined();
        expect(await page.getByText("Session Complete!").count()).toBe(0);
        const destination = new URL(page.url());
        expect(destination.pathname).toBe("/class1-water");
        expect(destination.searchParams.get(action.type === "missed-questions" ? "mode" : "module")).toBe(action.type === "missed-questions" ? "missed" : action.module);
      } finally { await page.close(); }
    });
  }

  it("runs Retry and 309A ordinary Quick 10 through the active session handler", async () => {
    const page = await setup();
    try {
      await page.getByRole("button", {name: /Retry 2 mistakes/}).click();
      expect(await page.evaluate(() => (window as any).changedMode)).toBe("missed");
      await page.evaluate(() => (window as any).showCourse("electrician-309a"));
      await page.getByRole("button", {name: /Quick 10/}).click();
      expect(await page.evaluate(() => (window as any).changedMode)).toBe("quick10");
    } finally { await page.close(); }
  });
  it("renders the durable bookmark for each displayed question", async () => {
    const page = await setup();
    try {
      await expectBookmarkText(page, "🔖 Bookmarked");
      await page.evaluate(() => (window as any).showQuestion(29));
      await expectBookmarkText(page, "📑 Bookmark");
      await page.evaluate(() => (window as any).showQuestion(17));
      await expectBookmarkText(page, "🔖 Bookmarked");
    } finally { await page.close(); }
  });

  it("cannot mutate while the durable bookmark read is pending", async () => {
    const page = await setup({ manualRead: true });
    try {
      await expectBookmarkText(page, "Loading bookmark…");
      await expect(bookmarkButton(page).isDisabled()).resolves.toBe(true);
      await bookmarkButton(page).click({ force: true });
      expect(await page.evaluate(() => (window as any).mutations.length)).toBe(0);
    } finally { await page.close(); }
  });

  it("shows an unavailable disabled control after a failed read", async () => {
    const page = await setup({ readError: true });
    try {
      await expectBookmarkText(page, "Bookmark unavailable");
      await expect(bookmarkButton(page).isDisabled()).resolves.toBe(true);
      await bookmarkButton(page).click({ force: true });
      expect(await page.evaluate(() => (window as any).mutations.length)).toBe(0);
    } finally { await page.close(); }
  });

  it("does not read or toggle without a verified scope", async () => {
    const page = await setup({ scope: null });
    try {
      await expectBookmarkText(page, "Bookmark unavailable");
      await expect(bookmarkButton(page).isDisabled()).resolves.toBe(true);
      expect(await page.evaluate(() => (window as any).reads.length)).toBe(0);
    } finally { await page.close(); }
  });

  it("ignores an identity-only stale read until the new scope read succeeds", async () => {
    const page = await setup({ manualRead: true });
    try {
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(1);
      await page.evaluate(() => (window as any).setAuditState({ scope: { identity: "email:b@example.test", courseKey: "audit-course" } }));
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(2);

      await page.evaluate(() => (window as any).resolveRead(0, [{ questionId: 17 }]));
      await expectBookmarkText(page, "Loading bookmark…");
      await expect(bookmarkButton(page).isDisabled()).resolves.toBe(true);

      await page.evaluate(() => (window as any).resolveRead(1, []));
      await expectBookmarkText(page, "📑 Bookmark");
      await expect(bookmarkButton(page).isDisabled()).resolves.toBe(false);
      await bookmarkButton(page).click();
      expect(await page.evaluate(() => (window as any).mutations[0].input)).toEqual({ bankKey: "audit-course", questionId: 17, bookmarked: true });
    } finally { await page.close(); }
  });

  it("does not apply a delayed mutation response after a question and course switch", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      expect(await page.evaluate(() => (window as any).mutations[0].input)).toEqual({ bankKey: "audit-course", questionId: 17, bookmarked: false });
      await page.evaluate(() => {
        (window as any).showQuestion(31);
        (window as any).showCourse("other-course");
        (window as any).setAuditState({ scope: { identity: "email:other@example.test", courseKey: "other-course" } });
      });
      await expectBookmarkText(page, "🔖 Bookmarked");
      await page.evaluate(() => (window as any).resolveMutation(0, { ok: true, bookmarked: false }));
      await expectBookmarkText(page, "🔖 Bookmarked");
      expect(await page.evaluate(() => (window as any).invalidations)).toEqual([{ examType: "audit-course" }]);
      expect(await page.evaluate(() => (window as any).toasts)).toEqual([]);
    } finally { await page.close(); }
  });

  it("keeps the originating bookmark snapshot current after same-course navigation", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      expect(await page.evaluate(() => (window as any).mutations[0].input)).toEqual({ bankKey: "audit-course", questionId: 17, bookmarked: false });
      await page.evaluate(() => (window as any).showQuestion(29));
      await expectBookmarkText(page, "📑 Bookmark");
      await page.evaluate(() => (window as any).resolveMutation(0, { ok: true, bookmarked: false }));
      expect(await page.evaluate(() => (window as any).toasts)).toEqual([]);
      await page.evaluate(() => (window as any).showQuestion(17));
      await page.waitForTimeout(250);
      await expectBookmarkText(page, "📑 Bookmark");
    } finally { await page.close(); }
  });

  it("refreshes a same-scope read that races a successful bookmark mutation", async () => {
    const page = await setup({ manualRead: true });
    try {
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(1);
      await page.evaluate(() => (window as any).resolveRead(0, [{ questionId: 17 }, { questionId: 31 }]));
      await expectBookmarkText(page, "🔖 Bookmarked");
      await bookmarkButton(page).click();
      await page.evaluate(() => (window as any).setAuditState({ scope: { identity: "user:8", courseKey: "audit-course" } }));
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(2);
      await page.evaluate(() => (window as any).setAuditState({ scope: { identity: "user:7", courseKey: "audit-course" } }));
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(3);
      await page.evaluate(() => (window as any).resolveMutation(0, { ok: true, bookmarked: false }));
      await expect.poll(async () => page.evaluate(() => (window as any).reads.length)).toBe(4);
      await page.evaluate(() => (window as any).resolveRead(2, [{ questionId: 17 }, { questionId: 31 }]));
      await page.evaluate(() => (window as any).resolveRead(3, [{ questionId: 31 }]));
      await expectBookmarkText(page, "📑 Bookmark");
    } finally { await page.close(); }
  });

  it("does not present success when a bookmark mutation returns ok false", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      await page.evaluate(() => (window as any).resolveMutation(0, { ok: false, bookmarked: false }));
      await expectBookmarkText(page, "🔖 Bookmarked");
      expect(await page.evaluate(() => (window as any).invalidations)).toEqual([]);
      expect(await page.evaluate(() => (window as any).toasts)).toEqual(["Could not save bookmark — please try again."]);
    } finally { await page.close(); }
  });

  it("does not show a failed bookmark toast after question navigation", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      await page.evaluate(() => (window as any).showQuestion(29));
      await expectBookmarkText(page, "📑 Bookmark");
      await page.evaluate(() => (window as any).resolveMutation(0, { ok: false, bookmarked: false }));
      await page.waitForTimeout(50);
      expect(await page.evaluate(() => (window as any).toasts)).toEqual([]);
    } finally { await page.close(); }
  });

  it("does not show a rejected bookmark toast after question navigation", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      await page.evaluate(() => (window as any).showQuestion(29));
      await expectBookmarkText(page, "📑 Bookmark");
      await page.evaluate(() => (window as any).rejectMutation(0));
      await page.waitForTimeout(50);
      expect(await page.evaluate(() => (window as any).toasts)).toEqual([]);
    } finally { await page.close(); }
  });

  it("shows a rejected bookmark toast while the originating question remains active", async () => {
    const page = await setup();
    try {
      await bookmarkButton(page).click();
      await page.evaluate(() => (window as any).rejectMutation(0));
      await expect.poll(async () => page.evaluate(() => (window as any).toasts)).toEqual(["Could not save bookmark — please try again."]);
    } finally { await page.close(); }
  });
});
