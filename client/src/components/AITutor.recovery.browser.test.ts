import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, expect as browserExpect, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// Real React component, helpers and CSS. All RPCs/auth/activity are local fixtures;
// no application server, database, email, model or external resource is used.
let browser: Browser;
let script: string;
let css: string;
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
    const save={mutate:input=>window.saves.push(JSON.parse(JSON.stringify(input)))};
    export const trpc={tutor:{chat:{useMutation:()=>chat},saveSession:{useMutation:()=>save}},
      dashboardAuth:{me:{useQuery:()=>({data:{email:'operator@echelon.test'}})}}};`,
};
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"test"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
      import AITutor from './client/src/components/AITutor';
      window.requests=[];window.saves=[];window.activityInputs=[];window.failNext=true;
      function Fixture(){const [open,setOpen]=useState(true);return open?<AITutor question={null} userAnswer={null}
        history={[]} patternMode={false} examType="class1-water" onClose={()=>setOpen(false)}/>:<p>Tutor closed</p>;}
      createRoot(document.getElementById('root')).render(<Fixture/>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-tutor-recovery", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/|streamdown$)/ }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: modules[args.path], loader: "tsx", resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  browser = await chromium.launch({ headless: true, args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function setup(phone = false) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const url = "https://tutor-recovery.echelon.test/class1-water";
  await context.route("**/*", route => {
    const req = route.request();
    if (req.url() === url && req.isNavigationRequest() && req.resourceType() === "document") {
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>window.unexpectedIO=[];window.fetch=()=>{window.unexpectedIO.push('fetch');throw new Error('Network disabled')};window.WebSocket=class{constructor(){window.unexpectedIO.push('socket');throw new Error('Network disabled')}};window.EventSource=window.WebSocket;</script><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>` });
    }
    unexpected.push(req.url());
    return route.abort("blockedbyclient");
  });
  await page.goto(url);
  await browserExpect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeVisible();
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
