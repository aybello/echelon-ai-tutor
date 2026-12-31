import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, expect as browserExpect, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
// Load the server schema with the other test dependencies, before browser setup.
import { appRouter } from "../../../server/routers";

// Real React shell + pure helpers/CSS; auth, gates, telemetry and every RPC are
// in-process synthetic fixtures. No application server, database or model runs.
let browser: Browser;
let script: string;
let css: string;
let chatSchema: { parse: (input: unknown) => unknown };
const mathReply = String.raw`1. **Formula and why**

Use $Q = A \times v$ for flow.

$$
A = \frac{\pi d^2}{4} + ${"1234567890 + ".repeat(24)} 1
$$

2. **Answer**

Synthetic completed math.

[Unsafe](javascript:alert(1))

<script>window.unsafeTutorHtml = true</script>
<img src="javascript:alert(1)" onerror="window.unsafeTutorHtml = true">`;
const modules: Record<string, string> = {
  wouter: `import React from 'react';export const useSearch=()=>location.search;export const Link=({href,children,...p})=><a href={href} {...p}>{children}</a>;`,
  sonner: `export const toast={info:()=>{},error:()=>{}};`,
  "@/components/SiteNav": `export default ()=>null;`,
  "@/components/PurchaseGate": `export default ({children})=>children;`,
  "@/components/QuizGate": `export default ()=>null;`,
  "@/components/NextStepCard": `export default ()=>null;`,
  "@/components/ScoreHistory": `export default ()=>null;`,
  "@/components/ReportErrorModal": `export default ()=>null;`,
  "@/components/FeedbackModal": `export default ()=>null;`,
  "@/hooks/usePageMeta": `export const usePageMeta=()=>{};`,
  "@/lib/reviewFunnel": `export const shouldShowReviewPrompt=()=>false;`,
  "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=input=>{window.activityInputs.push(input)};`,
  "@/hooks/useAssessmentActivity": `const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,retry,saveError:null});`,
  "@/_core/hooks/useAuth": `
    import {useSyncExternalStore} from 'react';
    let state={user:{id:101,email:'fixture@example.test'},loading:false};const listeners=new Set();
    window.setActor=(id,loading=false)=>{state={user:id===null?null:{id,email:'fixture@example.test'},loading};listeners.forEach(fn=>fn())};
    export const useAuth=()=>useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn)},()=>state);`,
  "@/lib/trpc": `
    import {useCallback,useRef,useState} from 'react';
    const clone=value=>JSON.parse(JSON.stringify(value));
    function useMutation(kind,opts={}){
      const latest=useRef(opts);latest.current=opts;const [isPending,setPending]=useState(false);
      const mutateAsync=useCallback(async input=>{
        setPending(true);window.requests.push({kind,input:clone(input)});
        try{
          let result;
          if(kind==='start'){
            const n=++window.examNumber;
            result={sessionId:'fixture-exam-'+n,token:'fixture-session-'+n,examType:'class2-water',preview:false,
              duration:3600,deadline:Date.now()+3600000,
              questions:[731,1059].map(id=>({id,module:'Treatment',question:'Synthetic question '+id,options:['Alpha','Bravo','Charlie','Delta']}))};
          }else if(kind==='submit'){
            const scored=(available=true,token='fixture-review-'+window.examNumber)=>({
              score:0,total:2,pct:0,passed:false,unavailableCount:available?0:2,persisted:false,
              moduleBreakdown:{Treatment:{correct:0,total:2}},reviewToken:token,
              review:input.answers.map(a=>({questionNum:a.questionNum,correctIndex:available?2:null,scored:true,explanation:available?'Signed explanation '+a.questionNum:null}))});
            window.replayReview=(available,token)=>latest.current.onSuccess?.(scored(available,token),input);
            result=scored();
          }else{
            const index=window.tutorNumber++;
            if(window.failNext){window.failNext=false;throw new Error('Synthetic provider failure. Please retry.');}
            result=await new Promise(resolve=>{
              const finish=()=>resolve({reply:window.nextReply??'Synthetic reply '+index+' for question '+input.questionNum});
              window.pendingTutors[index]=finish;
              if(!window.deferTutor)queueMicrotask(finish);
            });
          }
          latest.current.onSuccess?.(result,input);return result;
        }catch(error){latest.current.onError?.(error,input);throw error}finally{setPending(false)}
      },[]);
      return {isPending,mutateAsync,mutate:input=>void mutateAsync(input).catch(()=>{}),reset:()=>{}};
    }
    export const trpc={useUtils:()=>({client:{}}),stripe:{checkAccess:{useQuery:()=>({data:{hasAccess:true}})}},
      exam:{startMock:{useMutation:opts=>useMutation('start',opts)},submitMock:{useMutation:opts=>useMutation('submit',opts)}},
      tutor:{chat:{useMutation:opts=>useMutation('tutor',opts)}}};`,
};

beforeAll(async () => {
  // Input parsing only; the real resolver is never called.
  const procedures = appRouter._def.procedures as unknown as Record<string, { _def: { inputs: { parse: (input: unknown) => unknown }[] } }>;
  chatSchema = procedures["tutor.chat"]._def.inputs[0];
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    minifyWhitespace: true, minifyIdentifiers: true,
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"test"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import MockExamShell from './client/src/components/MockExamShell';
      window.requests=[];window.activityInputs=[];window.examNumber=0;window.tutorNumber=0;window.pendingTutors=[];
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><MockExamShell title="Synthetic mock" badge="Fixture"
        examQuestions={2} examDuration={3600} passThreshold={0.7} moduleTargets={{Treatment:2}} moduleColors={{}}
        productKey={window.fixtureCourse} freeAccess practicePath="/class2-water" practiceLabel="Practice" currentPath="/class2-water-mock"/></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-mock-tutor", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/|wouter$|sonner$)/ }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: modules[args.path], loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  const require = createRequire(`${process.cwd()}/package.json`);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const stylesheet = await compile(await readFile("client/src/index.css", "utf8"), {
    base: `${process.cwd()}/client/src`, onDependency() {},
  });
  css = stylesheet.build(["font-semibold", "list-decimal", "list-inside", "prose", "prose-sm", "whitespace-normal", "max-w-none", "break-words"]) + css;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH || (process.env.ECHELON_SYSTEM_CHROMIUM ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true, args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function setup(phone: boolean, course = "class2-water", search = "", mixed = false) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("dialog", dialog => dialog.accept());
  const url = "https://mock-tutor.echelon.test/class2-water-mock" + search;
  await page.addInitScript(value => { (window as any).fixtureCourse = value; }, course);
  await context.route("**/*", route => {
    const request = route.request();
    if (request.url() === url && request.isNavigationRequest() && request.resourceType() === "document") {
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.unexpectedIO=[];window.fetch=()=>{window.unexpectedIO.push('fetch');return Promise.reject(new Error('Network disabled'))};window.WebSocket=class{constructor(){window.unexpectedIO.push('socket');throw new Error('Network disabled')}};window.EventSource=window.WebSocket;</script><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>` });
    }
    unexpected.push(request.url());
    return route.abort("blockedbyclient");
  });
  await page.goto(url);
  await page.getByRole("button", { name: /Start Exam/ }).waitFor();
  const intro = await page.locator("body").innerText();
  await page.getByRole("button", { name: /Start Exam/ }).click();
  if (mixed) {
    await page.getByRole("button", { name: "Flag for review", exact: true }).click();
    await page.locator(".mes-option-btn").first().click();
  }
  await page.getByRole("button", { name: "Submit ✓", exact: true }).click();
  await page.getByRole("button", { name: "Review Answers", exact: true }).click();
  return { page, intro, async close() {
    try {
      expect(errors, "React/browser runtime errors").toEqual([]);
      expect(unexpected, "Unexpected resource requests").toEqual([]);
      expect(await page.evaluate(() => (window as any).unexpectedIO)).toEqual([]);
    } finally { await context.close(); }
  } };
}
const card = (page: Page, id = 731) => page.getByText(`Q${id === 731 ? 1 : 2}. Synthetic question ${id}`, { exact: true }).locator("..").locator("..");
const tutorRequests = (page: Page) => page.evaluate(() => (window as any).requests.filter((request: any) => request.kind === "tutor").map((request: any) => request.input));
async function openTutor(page: Page, id = 731) {
  await card(page, id).getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
  await browserExpect(card(page, id).getByText(new RegExp(`Synthetic reply \\d+ for question ${id}`)).first()).toBeVisible({ timeout: 3500 });
}
async function followup(page: Page) {
  await card(page).getByPlaceholder("Ask a follow-up question…").fill("Private synthetic follow-up");
  await card(page).getByRole("button", { name: "Send", exact: true }).click();
  await browserExpect(card(page).getByText("Synthetic reply 1 for question 731", { exact: true })).toBeVisible({ timeout: 3500 });
}
async function toggleAnswers(page: Page) {
  await page.getByRole("button", { name: "Hide Answers", exact: true }).click();
  await browserExpect(card(page)).not.toBeVisible({ timeout: 3500 });
  expect(await page.getByPlaceholder("Ask a follow-up question…").count() === 0 ||
    await page.getByPlaceholder("Ask a follow-up question…").first().isHidden()).toBe(true);
  await page.getByRole("button", { name: "Review Answers", exact: true }).click();
  const reopen = card(page).getByRole("button", { name: "Ask AI Tutor", exact: true });
  if (await reopen.count()) await reopen.click();
}

it.each([
  ["wpi-class4-wastewater", "AZ", "Treatment processes: 42", true],
  ["wpi-class1-wastewater", "GA", "Equipment: 50", false],
  ["wpi-class1-water-coll", "NV", "Equipment: 28", true],
  ["wpi-class4-wastewater", "SC", "Treatment processes: 42", true],
  ["wpi-class2-water-coll", "AK", "Lift stations: 18", false],
] as const)("shows the US topic mix and submits the state for %s in %s", async (course, state, target, hasUnscored) => {
  const fixture = await setup(true, course, "?country=US&state=" + state);
  try {
    expect(fixture.intro).toContain(target);
    if (state === "SC") expect(fixture.intro).toContain("four hours");
    if (state === "GA" || state === "NV") expect(fixture.intro).toContain("April 2023");
    expect(fixture.intro.includes("10 unscored questions")).toBe(hasUnscored);
    const start = await fixture.page.evaluate(() => (window as any).requests.find((r: any) => r.kind === "start"));
    expect(start.input).toMatchObject({ courseKey: course, studyState: state });
  } finally { await fixture.close(); }
});

for (const course of ["class1-water", "wpi-class1-water", "us-class1-water", "electrician-309a"]) {
  it(`bounds active mock handler questions 11/12 and filters failed context without losing visible transcript — ${course}`, async () => {
    const fixture = await setup(true, course); const { page } = fixture;
    try {
      await openTutor(page);
      for (let turn = 2; turn <= 12; turn++) {
        if (turn === 11) await page.evaluate(() => { (window as any).failNext = true; });
        await card(page).getByPlaceholder("Ask a follow-up question…").fill(`Synthetic mock turn ${turn}`);
        await card(page).getByRole("button", { name: "Send", exact: true }).click();
        await browserExpect(card(page).getByRole("button", { name: "Send", exact: true })).toBeDisabled();
        if (turn === 11) await browserExpect(card(page).getByText(/Synthetic provider failure/)).toBeVisible();
        else await browserExpect(card(page).getByText(`Synthetic reply ${turn - 1} for question 731`, { exact: true })).toBeVisible();
      }
      const requests = await tutorRequests(page);
      expect(requests).toHaveLength(12);
      for (const request of requests) {
        expect(() => chatSchema.parse(request)).not.toThrow();
        expect(request.examType).toBe(course);
        expect(request.messages.length).toBeLessThanOrEqual(20);
        expect(request.messages.at(-1).role).toBe("user");
        expect(request.messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
      }
      expect(requests[10].messages.at(-1).content).toBe("Synthetic mock turn 11");
      expect(requests[11].messages.at(-1).content).toBe("Synthetic mock turn 12");
      for (let turn = 2; turn <= 12; turn++) await browserExpect(card(page).getByText(`You:Synthetic mock turn ${turn}`, { exact: true })).toHaveCount(1);
      await browserExpect(card(page).getByText("Synthetic reply 0 for question 731", { exact: true })).toHaveCount(1);
    } finally { await fixture.close(); }
  }, 15000);
}

it("renders real active mock bold/list/KaTeX safely and contains long math at phone width while learner text stays literal", async () => {
  const fixture = await setup(true); const { page } = fixture;
  try {
    await page.evaluate(reply => { (window as any).nextReply = reply; }, mathReply);
    await card(page).getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
    const assistant = card(page).locator(".tutor-assistant-message");
    await browserExpect(assistant).toHaveCount(1);
    await browserExpect(assistant.locator('[data-streamdown="strong"]').first()).toHaveText("Formula and why");
    expect(await assistant.locator('[data-streamdown="strong"]').first().evaluate(element => Number(getComputedStyle(element).fontWeight))).toBeGreaterThanOrEqual(600);
    expect(await assistant.locator("ol > li").count()).toBeGreaterThanOrEqual(2);
    expect(await assistant.locator(".katex").count()).toBeGreaterThanOrEqual(2);
    const literal = "**Learner literal** $x$ <b>not HTML</b>";
    await card(page).getByPlaceholder("Ask a follow-up question…").fill(literal);
    await card(page).getByRole("button", { name: "Send", exact: true }).click();
    await browserExpect(assistant).toHaveCount(2);
    const learner = card(page).getByText(literal, { exact: true });
    expect(await learner.locator("strong,b,.katex").count()).toBe(0);
    const content = await assistant.first().innerText();
    expect(content).not.toContain("**Formula and why**");
    expect(content).not.toContain("$$");
    expect(content).not.toContain("\\frac");
    expect(await assistant.locator("script,[onerror],[onclick],a[href^='javascript:'],img[src^='javascript:']").count()).toBe(0);
    expect(await page.evaluate(() => (window as any).unsafeTutorHtml)).toBeUndefined();
    const widths = await assistant.first().evaluate(element => {
      const math = element.querySelector(".katex-display") as HTMLElement;
      return { page: document.documentElement.scrollWidth, viewport: innerWidth, width: element.clientWidth,
        mathWidth: math.clientWidth, mathScroll: math.scrollWidth, overflow: getComputedStyle(math).overflowX };
    });
    expect(widths.page).toBeLessThanOrEqual(widths.viewport);
    expect(widths.mathWidth).toBeLessThanOrEqual(widths.width);
    expect(widths.mathScroll).toBeGreaterThan(widths.mathWidth);
    expect(widths.overflow).toBe("auto");
    console.log("synthetic-mock-math-layout", JSON.stringify(widths));
  } finally { await fixture.close(); }
}, 15000);

for (const phone of [false, true]) describe(`mock Tutor lifecycle — ${phone ? "phone" : "desktop"}`, () => {
  // Three answers, a review toggle and two storage checks share one mounted
  // browser session. Match the history case budget and keep each UI wait bounded.
  it("retains follow-up transcript and draft through Hide/Review without automatic resend", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await card(page).getByPlaceholder("Ask a follow-up question…").fill("Unsent private draft");
      const before = await tutorRequests(page);
      expect(before).toHaveLength(2);
      expect(before[1]).toMatchObject({ questionNum: 731, selectedIndex: null, mockSessionToken: "fixture-session-1", mockReviewToken: "fixture-review-1" });
      expect(before[1].messages.map((message: any) => message.role)).toEqual(["user", "assistant", "user"]);
      await toggleAnswers(page);
      expect(await tutorRequests(page), "Hide/Review must not send another auto-explanation").toEqual(before);
      await browserExpect(card(page).getByText("Private synthetic follow-up", { exact: false })).toBeVisible({ timeout: 3500 });
      expect(await card(page).getByPlaceholder("Ask a follow-up question…").inputValue()).toBe("Unsent private draft");
      await card(page).getByRole("button", { name: "Send", exact: true }).click();
      await browserExpect(card(page).getByText("Synthetic reply 2 for question 731", { exact: true })).toBeVisible({ timeout: 3500 });
      expect((await tutorRequests(page))[2].messages.map((message: any) => message.content)).toContain("Private synthetic follow-up");
      const storage = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
      expect(storage).not.toContain("Private synthetic follow-up");
      expect(storage).not.toContain("Unsent private draft");
    } finally { await fixture.close(); }
  }, 15000);

  it("keeps an in-flight explanation through hide/reopen without a duplicate request", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await page.evaluate(() => {
        (window as any).scrollCalls = 0;
        HTMLElement.prototype.scrollIntoView = () => { (window as any).scrollCalls++; };
      });
      await page.evaluate(() => { (window as any).deferTutor = true; });
      await card(page).getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
      await page.getByRole("button", { name: "Hide Answers", exact: true }).click();
      expect(await page.evaluate(() => (window as any).activityInputs.filter((input: any) => input.activityType === "ai_tutor").slice(-2).every((input: any) => !input.enabled))).toBe(true);
      await page.keyboard.press("Escape"); // Hidden Tutor must not handle global keys.
      const scrolls = await page.evaluate(() => (window as any).scrollCalls);
      expect(await tutorRequests(page)).toHaveLength(1);
      await page.evaluate(() => (window as any).pendingTutors[0]());
      // Wait for the hidden response's React commit, not an arbitrary delay.
      await expect.poll(() => card(page).innerText()).toContain("Synthetic reply 0 for question 731");
      expect(await page.evaluate(() => (window as any).scrollCalls)).toBe(scrolls);
      await page.getByRole("button", { name: "Review Answers", exact: true }).click();
      await browserExpect(card(page).getByText("Synthetic reply 0 for question 731", { exact: true })).toBeVisible({ timeout: 3500 });
      expect(await tutorRequests(page)).toHaveLength(1);
    } finally { await fixture.close(); }
  });

  it("isolates questions and Tutor Close/Escape without losing the existing conversation", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await card(page).getByRole("button", { name: "Close AI Tutor", exact: true }).click();
      await openTutor(page, 1059);
      expect(await card(page, 1059).innerText()).not.toContain("Private synthetic follow-up");
      expect((await tutorRequests(page))[2].messages).toHaveLength(1);
      await page.keyboard.press("Escape");
      await card(page).getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
      expect(await tutorRequests(page)).toHaveLength(3);
      await browserExpect(card(page).getByText("Private synthetic follow-up", { exact: false })).toBeVisible({ timeout: 3500 });
    } finally { await fixture.close(); }
  }, 15000);

  it("discards the transcript and late responses on a new exam even with reused question IDs", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await page.evaluate(() => { (window as any).deferTutor = true; });
      await card(page).getByPlaceholder("Ask a follow-up question…").fill("Old exam pending");
      await card(page).getByRole("button", { name: "Send", exact: true }).click();
      await page.getByRole("button", { name: /Retake Exam/ }).click();
      expect(await page.getByText("Private synthetic follow-up", { exact: false }).count()).toBe(0);
      expect(await page.getByText("Signed explanation 731", { exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Submit ✓", exact: true }).click();
      await page.getByRole("button", { name: "Review Answers", exact: true }).click();
      await page.evaluate(() => { (window as any).deferTutor = false; (window as any).pendingTutors[2](); });
      await openTutor(page);
      expect(await card(page).innerText()).not.toContain("Private synthetic follow-up");
      expect(await card(page).innerText()).not.toContain("Old exam pending");
      expect(await card(page).innerText()).not.toContain("Synthetic reply 2");
      const request = (await tutorRequests(page)).at(-1);
      expect(request.messages).toHaveLength(1);
      expect(request.mockSessionToken).toBe("fixture-session-2");
    } finally { await fixture.close(); }
  }, 15000);

  it("clears across a same-email actor change and never restores another actor's transcript", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await page.evaluate(() => (window as any).setActor(202));
      await page.getByRole("button", { name: /Start Exam/ }).waitFor();
      expect(await page.getByText("Private synthetic follow-up", { exact: false }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Ask AI Tutor", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: /Start Exam/ }).click();
      await page.getByRole("button", { name: "Submit ✓", exact: true }).click();
      await page.getByRole("button", { name: "Review Answers", exact: true }).click();
      await openTutor(page);
      expect((await tutorRequests(page)).at(-1).messages).toHaveLength(1);
      expect(await card(page).innerText()).not.toContain("Private synthetic follow-up");
    } finally { await fixture.close(); }
  });

  it("discards pending private state while actor identity is loading", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await page.evaluate(() => { (window as any).deferTutor = true; });
      await card(page).getByPlaceholder("Ask a follow-up question…").fill("Prior identity pending");
      await card(page).getByRole("button", { name: "Send", exact: true }).click();
      await page.evaluate(() => (window as any).setActor(101, true));
      expect(await page.getByText("Private synthetic follow-up", { exact: false }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Ask AI Tutor", exact: true }).count()).toBe(0);
      await page.evaluate(() => { (window as any).pendingTutors[2](); (window as any).setActor(101, false); (window as any).deferTutor = false; });
      await openTutor(page);
      expect(await card(page).innerText()).not.toContain("Prior identity pending");
      expect(await card(page).innerText()).not.toContain("Private synthetic follow-up");
      expect((await tutorRequests(page)).at(-1).messages).toHaveLength(1);
    } finally { await fixture.close(); }
  }, 15000);

  it("unmounts revoked review, ignores its late reply, and starts fresh if review is reissued", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await page.evaluate(() => { (window as any).deferTutor = true; });
      await card(page).getByPlaceholder("Ask a follow-up question…").fill("Revoked pending question");
      await card(page).getByRole("button", { name: "Send", exact: true }).click();
      await page.getByRole("button", { name: "Hide Answers", exact: true }).click();
      await page.evaluate(() => (window as any).replayReview(false));
      await page.getByRole("button", { name: "Review Answers", exact: true }).click();
      await browserExpect(page.getByText("Answer review is unavailable because this question changed after your exam was finalized.", { exact: true })).toHaveCount(2);
      expect(await page.getByRole("button", { name: "Ask AI Tutor", exact: true }).count()).toBe(0);
      expect(await page.getByText("Private synthetic follow-up", { exact: false }).count()).toBe(0);
      expect(await page.getByText("Signed explanation 731", { exact: true }).count()).toBe(0);
      await page.evaluate(() => { (window as any).pendingTutors[2](); (window as any).deferTutor = false; (window as any).replayReview(true, 'reissued-review'); });
      await openTutor(page);
      expect(await card(page).innerText()).not.toContain("Revoked pending question");
      expect(await card(page).innerText()).not.toContain("Private synthetic follow-up");
      expect((await tutorRequests(page)).at(-1)).toMatchObject({ mockReviewToken: "reissued-review", messages: [expect.objectContaining({ role: "user" })] });
    } finally { await fixture.close(); }
  }, 15000);

  it("resets on replacement review capability without reviving the old transcript", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await openTutor(page); await followup(page);
      await page.evaluate(() => (window as any).replayReview(true, 'replacement-review'));
      await openTutor(page);
      expect(await card(page).innerText()).not.toContain("Private synthetic follow-up");
      expect((await tutorRequests(page)).at(-1).messages).toHaveLength(1);
      expect((await tutorRequests(page)).at(-1).mockReviewToken).toBe("replacement-review");
    } finally { await fixture.close(); }
  }, 15000);
});

for (const phone of [false, true]) it(`preserves overlong inline mock draft and accepts the exact schema boundary — ${phone ? "phone" : "desktop"}`, async () => {
  const fixture = await setup(phone); const { page } = fixture;
  try {
    await openTutor(page);
    const box = card(page).getByPlaceholder("Ask a follow-up question…");
    const long = "x".repeat(2_001);
    await box.fill(long);
    await card(page).getByRole("button", { name: "Send", exact: true }).click();
    expect(await box.inputValue(), "overlong draft must remain editable").toBe(long);
    await browserExpect(card(page).getByRole("alert")).toContainText("2,000");
    await box.press("Enter");
    expect(await tutorRequests(page)).toHaveLength(1);
    await box.fill("y".repeat(2_000));
    await card(page).getByRole("button", { name: "Send", exact: true }).click();
    await browserExpect(card(page).getByText("Synthetic reply 1 for question 731", { exact: true })).toBeVisible();
    const requests = await tutorRequests(page);
    expect(requests).toHaveLength(2);
    for (const request of requests) expect(() => chatSchema.parse(request)).not.toThrow();
    expect(requests[1].messages.at(-1).content).toBe("y".repeat(2_000));
    expect(requests[1].messages.some((message: any) => message.content === long)).toBe(false);
  } finally { await fixture.close(); }
});

it("moves to the review, filters without losing a tutor draft, and returns to results", async () => {
  const {page, close} = await setup(true);
  try {
    const heading = page.getByRole("heading", {name:"Question Review"});
    await browserExpect(heading).toBeFocused();
    await browserExpect(heading).toBeInViewport();
    await page.getByRole("button",{name:"Skipped (2)"}).click();
    await openTutor(page);
    const followup = card(page).getByPlaceholder("Ask a follow-up question…");
    await followup.fill("Synthetic draft");
    await page.getByRole("button",{name:"Missed (0)"}).click();
    await browserExpect(card(page)).toBeHidden();
    await browserExpect(page.getByText("No questions in this filter.")).toBeVisible();
    await page.getByRole("button",{name:"Skipped (2)"}).click();
    await browserExpect(followup).toHaveValue("Synthetic draft");
    await followup.focus();
    await page.getByRole("button",{name:"Back to results",exact:true}).first().click();
    const open = page.getByRole("button",{name:"Review Answers", exact:true});
    await browserExpect(open).toBeFocused();
    await browserExpect(open).toBeInViewport();
    await open.click();
    await browserExpect(page.getByRole("button",{name:"Skipped (2)"})).toHaveAttribute("aria-pressed","true");
    await browserExpect(card(page)).toBeFocused();
    await browserExpect(followup).toHaveValue("Synthetic draft");
    expect(await tutorRequests(page)).toHaveLength(1);
  } finally { await close(); }
});

it("keeps incorrect and flagged questions distinct from unanswered questions in a mixed review", async () => {
  const {page, close} = await setup(false, "class2-water", "", true);
  try {
    await page.getByRole("button", {name:"Missed (1)"}).click();
    await browserExpect(card(page)).toBeVisible();
    await browserExpect(card(page,1059)).toBeHidden();
    await page.getByRole("button", {name:"Skipped (1)"}).click();
    await browserExpect(card(page)).toBeHidden();
    await browserExpect(card(page,1059)).toBeVisible();
    await page.getByRole("button", {name:"Flagged (1)"}).click();
    await browserExpect(card(page)).toBeVisible();
    await browserExpect(card(page,1059)).toBeHidden();
    await page.getByRole("button", {name:"All (2)"}).click();
    await browserExpect(card(page)).toBeVisible();
    await browserExpect(card(page,1059)).toBeVisible();
    expect(await page.evaluate(() => (window as any).requests.filter((r: any) => r.kind === "submit").length)).toBe(1);
  } finally { await close(); }
});
