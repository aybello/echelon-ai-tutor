import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, expect as browserExpect, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// Real React component, helpers and CSS. All RPCs/auth/activity are local fixtures;
// no application server, database, email, model or external resource is used.
let browser: Browser;
let script: string;
let css: string;
let chatSchema: { parse: (input: unknown) => unknown };
let saveSchema: { parse: (input: unknown) => unknown };
const modules: Record<string, string> = {
  "@/hooks/useLearningActivitySession": `export const useLearningActivitySession=input=>{window.activityInputs.push(input)};`,
  "@/components/AIChatBox": `import React from 'react';export const AI_TUTOR_MARKDOWN_PLUGINS={};`,
  streamdown: `import React from 'react';export const Streamdown=({children})=><span>{children}</span>;`,
  "@/lib/trpc": `
    const chat={mutateAsync:async input=>{
      window.requests.push(JSON.parse(JSON.stringify(input)));
      if(window.failNext){window.failNext=false;throw new Error('Synthetic provider failure. Please retry.');}
      const reply=window.nextReply;window.nextReply=null;
      return {reply:reply??'Synthetic completed answer '+window.requests.length};
    }};
    const save={mutateAsync:async input=>{
      window.saves.push(JSON.parse(JSON.stringify(input)));
      if(window.saveFault==="network")throw new Error("Lost response");
      return {saved:window.saveFault!=="declined"};
    }};
    export const trpc={auth:{me:{useQuery:()=>({data:null})}},tutor:{chat:{useMutation:()=>chat},saveSession:{useMutation:()=>save}},
      dashboardAuth:{me:{useQuery:()=>({data:{email:'operator@echelon.test'}})}}};`,
};
beforeAll(async () => {
  // Parse only: no resolver, database, allowance or provider operation runs.
  const { appRouter } = await import("../../../server/routers");
  const procedures = appRouter._def.procedures as unknown as Record<string, { _def: { inputs: { parse: (input: unknown) => unknown }[] } }>;
  chatSchema = procedures["tutor.chat"]._def.inputs[0];
  saveSchema = procedures["tutor.saveSession"]._def.inputs[0];
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"test"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
      import { Toaster } from 'sonner';
      import AITutor from './client/src/components/AITutor';
      import ReviewAITutor from './client/src/components/ReviewAITutor';
      window.requests=[];window.saves=[];window.activityInputs=[];window.failNext=true;
      function Fixture(){const [open,setOpen]=useState(true);if(window.fixtureStandalone)return <ReviewAITutor questionText="Synthetic question"
        options={['A','B','C','D']} correctIndex={1} userAnswerIndex={0} examType={window.fixtureCourse} questionNum={731}/>;
        return open?<AITutor question={null} userAnswer={null}
        history={[]} patternMode={false} examType={window.fixtureCourse} onClose={()=>setOpen(false)}/>:<p>Tutor closed</p>;}
      window.tutorRoot=createRoot(document.getElementById('root'));
      window.tutorRoot.render(<><Toaster/><Fixture/></>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-tutor-recovery", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/|streamdown$)/ }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: modules[args.path], loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function setup(phone = false, course = "class1-water", standalone = false) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const url = "https://tutor-recovery.echelon.test/class1-water";
  await page.addInitScript(({ course, standalone }) => { (window as any).fixtureCourse = course; (window as any).fixtureStandalone = standalone; }, { course, standalone });
  await context.route("**/*", route => {
    const req = route.request();
    if (req.url() === url && req.isNavigationRequest() && req.resourceType() === "document") {
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.unexpectedIO=[];window.fetch=()=>{window.unexpectedIO.push('fetch');throw new Error('Network disabled')};window.WebSocket=class{constructor(){window.unexpectedIO.push('socket');throw new Error('Network disabled')}};window.EventSource=window.WebSocket;</script><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>` });
    }
    unexpected.push(req.url());
    return route.abort("blockedbyclient");
  });
  await page.goto(url);
  await browserExpect(standalone ? page.getByRole("button", { name: "Ask AI Tutor", exact: true }) : page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeVisible();
  return { page, async close() {
    try {
      expect(errors, "React/browser runtime errors").toEqual([]);
      expect(unexpected, "Unexpected resource requests").toEqual([]);
      expect(await page.evaluate(() => (window as any).unexpectedIO)).toEqual([]);
    } finally { await context.close(); }
  } };
}
async function send(page: Page, value: string) {
  await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill(value);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}
async function failFirst(page: Page) {
  await send(page, "Explain the synthetic formula");
  await browserExpect(page.getByRole("button", { name: /Retry/ })).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => ({
  requests: (window as any).requests,
  saves: (window as any).saves,
  activity: (window as any).activityInputs.at(-1),
}));

it("keeps the real registered chat schema count and per-message validation enforced", () => {
  const base = { examType: "class1-water", messages: [{ role: "user", content: "valid" }] };
  expect(() => chatSchema.parse(base)).not.toThrow();
  expect(() => chatSchema.parse({ ...base, messages: Array.from({ length: 21 }, () => base.messages[0]) })).toThrow();
  expect(() => chatSchema.parse({ ...base, messages: [{ role: "user", content: "x".repeat(2_001) }] })).toThrow();
  expect(() => chatSchema.parse({ ...base, messages: [{ role: "assistant", content: "x".repeat(16_001) }] })).toThrow();
});

it("bounds retained standalone review real handler questions 11/12 and strips UI-only errors", async () => {
  const fixture = await setup(true, "class1-water", true); const { page } = fixture;
  try {
    await page.evaluate(() => { (window as any).failNext = false; });
    await page.getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
    await browserExpect(page.getByText("Synthetic completed answer 1", { exact: true })).toBeVisible();
    for (let turn = 2; turn <= 12; turn++) {
      if (turn === 11) await page.evaluate(() => { (window as any).failNext = true; });
      await page.getByPlaceholder("Ask a follow-up question…").fill(`Standalone turn ${turn}`);
      await page.getByRole("button", { name: "Send", exact: true }).click();
      if (turn === 11) await browserExpect(page.getByText(/Synthetic provider failure/)).toBeVisible();
      else await browserExpect(page.getByText(`Synthetic completed answer ${turn}`, { exact: true })).toBeVisible();
    }
    const { requests } = await state(page);
    expect(requests).toHaveLength(12);
    for (const request of requests) {
      expect(() => chatSchema.parse(request)).not.toThrow();
      expect(request.messages.length).toBeLessThanOrEqual(20);
      expect(request.messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
    }
    expect(requests[10].messages.at(-1).content).toBe("Standalone turn 11");
    expect(requests[11].messages.at(-1).content).toBe("Standalone turn 12");
    await browserExpect(page.getByText("Standalone turn 2", { exact: true })).toHaveCount(1);
    await browserExpect(page.getByText("Standalone turn 12", { exact: true })).toHaveCount(1);
  } finally { await fixture.close(); }
});

for (const course of ["class1-water", "wpi-class1-water", "us-class1-water", "electrician-309a"]) {
  it(`bounds real main handler questions 11/12 and retry, preserving full visible/save transcript — ${course}`, async () => {
    const fixture = await setup(true, course); const { page } = fixture;
    try {
      await page.evaluate(() => { (window as any).failNext = false; });
      for (let turn = 1; turn <= 12; turn++) {
        if (turn === 11) await page.evaluate(() => { (window as any).failNext = true; });
        await send(page, `Synthetic learner turn ${turn}`);
        if (turn === 11) {
          await browserExpect(page.getByRole("button", { name: /Retry/ })).toBeVisible();
          await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill("Keep long-session draft");
          await page.getByRole("button", { name: /Retry/ }).click();
          await browserExpect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toHaveValue("Keep long-session draft");
        }
        await browserExpect(page.getByText(`Synthetic completed answer ${turn < 11 ? turn : turn + 1}`, { exact: true })).toBeVisible();
      }
      const result = await state(page);
      expect(result.requests).toHaveLength(13);
      for (const request of result.requests) {
        expect(() => chatSchema.parse(request)).not.toThrow();
        expect(request.examType).toBe(course);
        expect(request.messages.length).toBeLessThanOrEqual(20);
        expect(request.messages.at(-1).role).toBe("user");
        expect(request.messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
      }
      expect(result.requests[10].messages.at(-1).content).toBe("Synthetic learner turn 11");
      expect(result.requests[11].messages).toEqual(result.requests[10].messages);
      expect(result.requests[12].messages.at(-1).content).toBe("Synthetic learner turn 12");
      for (let turn = 1; turn <= 12; turn++) await browserExpect(page.getByText(`Synthetic learner turn ${turn}`, { exact: true })).toHaveCount(1);
      expect(result.activity.unitsCompleted).toBe(12);
      await page.getByRole("button", { name: "Close AI Tutor", exact: true }).click();
      const { saves } = await state(page);
      expect(saves[0].messages).toHaveLength(25);
      expect(() => saveSchema.parse(saves[0])).not.toThrow();
      expect(saves[0].messages.filter((m: any) => m.role === "user")).toHaveLength(12);
      expect(saves[0].messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
    } finally { await fixture.close(); }
  });
}

for (const phone of [false, true]) describe(`AI Tutor recovery — ${phone ? "phone" : "desktop"}`, () => {
  it("retries one failed learner turn without duplicate payload, bubble or activity and preserves the unsent draft", async () => {
    const fixture = await setup(phone); const { page } = fixture;
    try {
      await failFirst(page);
      await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill("Keep this unsent draft");
      await page.getByRole("button", { name: /Retry/ }).click();
      await browserExpect(page.getByText("Synthetic completed answer 2", { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.requests).toHaveLength(2);
      expect(result.requests[1].messages.filter((m: any) => m.role === "user")).toEqual([{ role: "user", content: "Explain the synthetic formula" }]);
      await browserExpect(page.getByText("Explain the synthetic formula", { exact: true })).toHaveCount(1);
      expect(result.activity.unitsCompleted).toBe(1);
      await browserExpect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toHaveValue("Keep this unsent draft");
      expect(result.requests[1].messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
    } finally { await fixture.close(); }
  });
});

describe("AI Tutor error-context boundaries", () => {
  it("renders a successful error-prefix reply as normal content and retains it in follow-up and saved history", async () => {
    const fixture = await setup(); const { page } = fixture;
    const reply = "__ERROR__: is a literal marker in this successful explanation.";
    try {
      await page.evaluate((text) => { (window as any).failNext = false; (window as any).nextReply = text; }, reply);
      await send(page, "Explain the literal marker");
      await browserExpect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeEnabled();
      const normalContent = await page.locator(".prose").filter({ hasText: reply }).count();
      const retryButtons = await page.getByRole("button", { name: /Retry/ }).count();
      await send(page, "Continue that explanation");
      await browserExpect(page.getByText("Synthetic completed answer 2", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Close AI Tutor", exact: true }).click();
      await browserExpect(page.getByText("Tutor closed", { exact: true })).toBeVisible();
      const result = await state(page);
      console.log("successful-prefix-evidence", JSON.stringify({ normalContent, retryButtons, requests: result.requests, saves: result.saves }));
      expect.soft(normalContent, "successful reply uses the normal assistant renderer with its literal prefix").toBe(1);
      expect.soft(retryButtons, "successful reply must not offer Retry").toBe(0);
      expect.soft(result.requests[1].messages, "follow-up preserves successful prefix-bearing assistant text").toContainEqual({ role: "assistant", content: reply });
      expect.soft(result.saves[0].messages, "save preserves successful prefix-bearing assistant text").toContainEqual({ role: "assistant", content: reply });
      for (const payload of [...result.requests, ...result.saves]) {
        for (const message of payload.messages) expect(Object.keys(message).sort()).toEqual(["content", "role"]);
      }
    } finally { await fixture.close(); }
  });
  it("keeps the same learner turn and draft through a second failed attempt and another retry", async () => {
    const fixture = await setup(); const { page } = fixture;
    try {
      await failFirst(page);
      await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill("Draft after the first error");
      await page.evaluate(() => { (window as any).failNext = true; });
      await page.getByRole("button", { name: /Retry/ }).click();
      await browserExpect(page.getByRole("button", { name: /Retry/ })).toBeVisible();
      await page.getByRole("button", { name: /Retry/ }).click();
      await browserExpect(page.getByText("Synthetic completed answer 3", { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.requests).toHaveLength(3);
      for (const request of result.requests) {
        expect(request.messages.filter((m: any) => m.role === "user")).toEqual([{ role: "user", content: "Explain the synthetic formula" }]);
        expect(request.messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
      }
      await browserExpect(page.getByText("Explain the synthetic formula", { exact: true })).toHaveCount(1);
      expect(result.activity.unitsCompleted).toBe(1);
      await browserExpect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toHaveValue("Draft after the first error");
    } finally { await fixture.close(); }
  });
  it("omits the transient assistant error from a normal follow-up request", async () => {
    const fixture = await setup(); const { page } = fixture;
    try {
      await failFirst(page);
      await send(page, "Try a simpler explanation instead");
      await browserExpect(page.getByText("Synthetic completed answer 2", { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.requests[1].messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
      expect(result.requests[1].messages.filter((m: any) => m.role === "user").map((m: any) => m.content)).toEqual(["Explain the synthetic formula", "Try a simpler explanation instead"]);
    } finally { await fixture.close(); }
  });
  it("omits the transient assistant error when closing and saving the session", async () => {
    const fixture = await setup(); const { page } = fixture;
    try {
      await failFirst(page);
      await page.getByRole("button", { name: "Close AI Tutor", exact: true }).click();
      await browserExpect(page.getByText("Tutor closed", { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.saves).toHaveLength(1);
      expect(result.saves[0].messages.some((m: any) => m.content.includes("Synthetic provider failure"))).toBe(false);
      expect(result.saves[0].messages.filter((m: any) => m.role === "user")).toEqual([{ role: "user", content: "Explain the synthetic formula" }]);
    } finally { await fixture.close(); }
  });
  it("preserves intentional repeated questions and literal learner text that starts with the error prefix", async () => {
    const fixture = await setup(); const { page } = fixture;
    try {
      await page.evaluate(() => { (window as any).failNext = false; });
      const literal = "__ERROR__: is literal text from my notes";
      await send(page, literal);
      await browserExpect(page.getByText("Synthetic completed answer 1", { exact: true })).toBeVisible();
      await send(page, literal);
      await browserExpect(page.getByText("Synthetic completed answer 2", { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.requests[1].messages.filter((m: any) => m.role === "user").map((m: any) => m.content)).toEqual([literal, literal]);
      await browserExpect(page.getByText(literal, { exact: true })).toHaveCount(2);
      await page.getByRole("button", { name: "Close AI Tutor", exact: true }).click();
      const closed = await state(page);
      expect(closed.saves[0].messages.filter((m: any) => m.role === "user").map((m: any) => m.content)).toEqual([literal, literal]);
    } finally { await fixture.close(); }
  });
});

for (const standalone of [false, true]) for (const phone of [false, true]) {
  it(`rejects an overlong draft locally without losing it or poisoning later history — ${standalone ? "standalone" : "main"} ${phone ? "phone" : "desktop"}`, async () => {
    const fixture = await setup(phone, "class1-water", standalone); const { page } = fixture;
    try {
      await page.evaluate(() => { (window as any).failNext = false; });
      if (standalone) {
        await page.getByRole("button", { name: "Ask AI Tutor", exact: true }).click();
        await browserExpect(page.getByText("Synthetic completed answer 1", { exact: true })).toBeVisible();
      }
      const box = standalone ? page.getByPlaceholder("Ask a follow-up question…") : page.getByRole("textbox", { name: "Ask the AI Tutor" });
      const before = (await state(page)).requests.length;
      const long = "x".repeat(2_001);
      await box.fill(long);
      await page.getByRole("button", { name: "Send", exact: true }).click();
      expect(await box.inputValue(), "overlong draft must remain editable").toBe(long);
      await browserExpect(page.getByRole("alert")).toContainText("2,000");
      await box.press("Enter");
      expect((await state(page)).requests).toHaveLength(before);
      const boundary = "y".repeat(2_000);
      await box.fill(boundary);
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await browserExpect(page.getByText(`Synthetic completed answer ${before + 1}`, { exact: true })).toBeVisible();
      const result = await state(page);
      expect(result.requests).toHaveLength(before + 1);
      for (const request of result.requests) expect(() => chatSchema.parse(request)).not.toThrow();
      expect(result.requests.at(-1).messages.at(-1).content).toBe(boundary);
      expect(result.requests.at(-1).messages.some((message: any) => message.content === long)).toBe(false);
    } finally { await fixture.close(); }
  });
}

it.each(["class1-water", "us-class1-water"])("saves only the last 20 complete %s exchanges on unmount", async course => {
  const fixture = await setup(false, course);
  const { page } = fixture;
  try {
    await page.evaluate(() => { (window as any).failNext = false; });
    for (let i = 1; i <= 21; i++) {
      await send(page, "Step " + i);
      await browserExpect(page.getByText("Synthetic completed answer " + i, { exact: true })).toBeVisible();
    }
    await page.evaluate(() => (window as any).tutorRoot.unmount());
    const { saves } = await state(page);
    expect(saves).toHaveLength(1);
    expect(() => saveSchema.parse(saves[0])).not.toThrow();
    expect(saves[0]).toMatchObject({ examType: course, expectedOwner: "email:operator@echelon.test" });
    expect(saves[0].messages).toEqual(Array.from({ length: 20 }, (_, i) => [
      { role: "user", content: "Step " + (i + 2) },
      { role: "assistant", content: "Synthetic completed answer " + (i + 2) },
    ]).flat());
  } finally { await fixture.close(); }
}, 20000);

it.each(["network", "declined"])("shows a retry after close on a %s save failure", async fault => {
  const fixture = await setup(true);
  const { page } = fixture;
  try {
    await page.evaluate(fault => {
      (window as any).failNext = false;
      (window as any).saveFault = fault;
    }, fault);
    await send(page, "Explain dosage");
    await page.getByText("Synthetic completed answer 1", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Close AI Tutor", exact: true }).click();
    await page.getByText("Tutor closed").waitFor();
    await page.getByText(/session summary wasn’t saved/).waitFor();
    await page.evaluate(() => { (window as any).saveFault = null; });
    await page.getByRole("button", { name: "Retry save" }).click();
    const { saves, requests } = await state(page);
    expect(requests).toHaveLength(1);
    expect(saves).toHaveLength(2);
    expect(saves[0]).toEqual(saves[1]);
    expect(saves[0].operationId).toMatch(/^[0-9a-f-]{36}$/);
  } finally { await fixture.close(); }
});
