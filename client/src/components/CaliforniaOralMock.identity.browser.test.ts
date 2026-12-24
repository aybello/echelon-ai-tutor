import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Actual mounted component, React effects and tab storage. The deliberately
// non-cooperative synthetic transport resolves even after abort to exercise
// stale-result guards independently of network cancellation. No app server.
let browser: Browser;
let html: string;
const origin = "https://oral.fixture.test";
const href = origin + "/us/mock/ca-water-treatment-t5";
const modules: Record<string, string> = {
  "@/components/SiteNav": "export default ()=>null;",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  // Keep the ordinary auth hint cached/unchanged across the cookie transition.
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:{id:1},loading:false});",
  "@/lib/trpc": `
    const api=Object.fromEntries(['access','start','resume','finish'].map(kind=>
      [kind,{mutate:(input,options)=>window.oralFixture.send(kind,input,options.signal)}]));
    export const trpc={useUtils:()=>({client:{dedicatedWaterOral:api}})};
  `,
};
beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "oral.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import CaliforniaOralMock from '@/components/CaliforniaOralMock';
      const root=createRoot(document.getElementById('root'));
      window.unmountOral=()=>root.unmount();
      root.render(<CaliforniaOralMock picker={<span>Grade picker</span>}/>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "oral-identity-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

type Kind = "access" | "start" | "resume" | "finish";
async function fixture(run: (page: Page) => Promise<void>, holdAccess = false) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(4500);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(({ holdAccess }) => {
      const w = window as any;
      const state: any = w.oralFixture = {
        owner: "A", denied: false, holds: new Set(holdAccess ? ["access"] : []), calls: [] as any[],
        reads: [] as string[], writes: [] as any[], forms: new Map(), nextToken: 0,
        form(owner: string) {
          const token = "signed-" + owner + "-" + ++state.nextToken;
          const value = { token, deadline: Date.now() + 1_800_000,
            questions: Array.from({ length: 6 }, (_, index) => ({ area: "Operations", prompt: owner + " scenario " + (index + 1) })) };
          state.forms.set(token, value);
          return value;
        },
        send(kind: string, input: any, signal: AbortSignal) {
          const owner = state.owner;
          const value = kind === "access" ? { owner } : kind === "start" ? state.form(owner) :
            kind === "resume" ? state.forms.get(input.token) : { expired: false, review: Array.from({ length: 6 }, () => [owner + " safety checklist"]) };
          return new Promise((resolve, reject) => {
            const call = { kind, input, signal, owner, resolve: () => resolve(value), reject: () => reject(new Error("Synthetic stale failure")) };
            state.calls.push(call);
            if (!state.holds.has(kind)) state.denied ? call.reject() : call.resolve();
          });
        },
      };
      localStorage.setItem("echelon_access_token", "unchanged-synthetic-pass");
      const get = Storage.prototype.getItem;
      const set = Storage.prototype.setItem;
      const remove = Storage.prototype.removeItem;
      Storage.prototype.getItem = function(key) {
        if (key.startsWith("echelon.ca-oral.")) state.reads.push(key);
        return get.call(this, key);
      };
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith("echelon.ca-oral.")) state.writes.push({ key, value });
        return set.call(this, key, value);
      };
      Storage.prototype.removeItem = function(key) {
        if (key.startsWith("echelon.ca-oral.")) state.writes.push({ key, remove: true });
        return remove.call(this, key);
      };
    }, { holdAccess });
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.goto(href);
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function countCalls(page: Page, kind: Kind, count: number) {
  await expect.poll(() => page.evaluate(kind => (window as any).oralFixture.calls.filter((call: any) => call.kind === kind).length, kind)).toBe(count);
}
async function settle(page: Page, kind: Kind, index: number, reject = false) {
  await page.evaluate(({ kind, index, reject }) => {
    const call = (window as any).oralFixture.calls.filter((call: any) => call.kind === kind)[index];
    reject ? call.reject() : call.resolve();
  }, { kind, index, reject });
  // Drain promise callbacks and React effects, not an arbitrary time delay.
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function retire(page: Page, owner: string, persisted = false) {
  const text = await page.evaluate(({ owner, persisted }) => {
    (window as any).oralFixture.owner = owner;
    if (persisted) window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    else window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: owner === "B" ? "1".repeat(32) : "2".repeat(32) }));
    return document.getElementById("root")?.textContent;
  }, { owner, persisted });
  expect(text).toContain("Checking T5 course access");
  expect(text).not.toContain("scenario");
}

it.each([[false, false], [true, false], [false, true], [true, true]])("requires a distinct B bootstrap with unchanged token and ignores A's late bootstrap (reject=%s, persisted=%s)", async (reject, persisted) => {
  await fixture(async page => {
    await countCalls(page, "access", 1);
    await retire(page, "B", persisted);
    await countCalls(page, "access", 2);
    expect(await page.evaluate(() => (window as any).oralFixture.calls[0].signal.aborted)).toBe(true);
    await settle(page, "access", 1);
    await button(page, "Start oral rehearsal").waitFor();
    await settle(page, "access", 0, reject);
    await button(page, "Start oral rehearsal").click();
    await page.getByRole("heading", { name: "B scenario 1", exact: true }).waitFor();
    const evidence = await page.evaluate(() => ({
      reads: (window as any).oralFixture.reads, writes: (window as any).oralFixture.writes,
      authInputs: (window as any).oralFixture.calls.filter((call: any) => call.kind === "access").map((call: any) => call.input),
      stored: JSON.stringify(sessionStorage),
    }));
    expect(evidence.authInputs).toEqual([{ accessToken: "unchanged-synthetic-pass" }, { accessToken: "unchanged-synthetic-pass" }]);
    expect(evidence.reads).toEqual(["echelon.ca-oral.v1:B"]);
    expect(evidence.writes.every((write: any) => write.key === "echelon.ca-oral.v1:B")).toBe(true);
    expect(evidence.stored).toContain("signed-B-");
    expect(evidence.stored).not.toContain("unchanged-synthetic-pass");
  }, true);
}, 16000);

it.each(["start", "resume", "finish"].flatMap(kind => [false, true].flatMap(reject => ["A", "B"].map(owner => ({ kind: kind as Kind, reject, owner })))))("ignores stale $kind completion (reject=$reject, new owner=$owner) and storage effects across persisted-page retirement", async ({ kind, reject, owner }) => {
  await fixture(async page => {
    await button(page, "Start oral rehearsal").waitFor();
    if (kind !== "start") {
      await button(page, "Start oral rehearsal").click();
      await page.getByRole("heading", { name: "A scenario 1", exact: true }).waitFor();
      await expect.poll(() => page.evaluate(() => sessionStorage.getItem("echelon.ca-oral.v1:A"))).not.toBeNull();
    }
    if (kind === "resume") {
      await retire(page, "A", true);
      await button(page, "Resume rehearsal").waitFor();
    }
    await page.evaluate(kind => (window as any).oralFixture.holds.add(kind), kind);
    if (kind === "finish") {
      for (let index = 1; index < 6; index++) await button(page, "Next question").click();
      await button(page, "Finish and review").click();
    } else await button(page, kind === "resume" ? "Resume rehearsal" : "Start oral rehearsal").click();
    await countCalls(page, kind, 1);
    await page.evaluate(() => (window as any).oralFixture.holds.add("access"));
    await retire(page, owner, true);
    expect(await page.evaluate(kind => (window as any).oralFixture.calls.find((call: any) => call.kind === kind).signal.aborted, kind)).toBe(true);
    const writesBefore = await page.evaluate(() => (window as any).oralFixture.writes.length);
    // A late finish must not delete the former or same-owner recovered draft.
    await settle(page, kind, 0, reject);
    expect(await page.locator("body").innerText()).toContain("Checking T5 course access");
    expect(await page.evaluate(() => (window as any).oralFixture.writes.length)).toBe(writesBefore);
    const accessCount = await page.evaluate(() => (window as any).oralFixture.calls.filter((call: any) => call.kind === "access").length);
    await settle(page, "access", accessCount - 1);
    const entry = owner === "B" || kind === "start" ? "Start oral rehearsal" : "Resume rehearsal";
    await button(page, entry).waitFor();
    await page.evaluate(kind => (window as any).oralFixture.holds.delete(kind), kind);
    await button(page, entry).click();
    const recoveredLast = owner === "A" && kind === "finish";
    await page.getByRole("heading", { name: owner + " scenario " + (recoveredLast ? "6" : "1"), exact: true }).waitFor();
    expect(await page.locator("body").innerText()).not.toContain("safety checklist");
    expect((await page.evaluate(() => (window as any).oralFixture.writes)).slice(writesBefore).every((write: any) => write.key === "echelon.ca-oral.v1:" + owner)).toBe(true);
    if (recoveredLast) for (let index = 1; index < 6; index++) await button(page, "Previous").click();
    // Also reject an in-flight operation after complete unmount. No late storage.
    await page.evaluate(() => { (window as any).oralFixture.holds.add("finish"); });
    for (let index = 1; index < 6; index++) await button(page, "Next question").click();
    await button(page, "Finish and review").click();
    await page.evaluate(() => (window as any).unmountOral());
    const beforeUnmountReply = await page.evaluate(() => (window as any).oralFixture.writes.length);
    const finishCount = await page.evaluate(() => (window as any).oralFixture.calls.filter((call: any) => call.kind === "finish").length);
    await settle(page, "finish", finishCount - 1, true);
    expect(await page.evaluate(() => (window as any).oralFixture.writes.length)).toBe(beforeUnmountReply);
    expect(await page.locator("#root").innerText()).toBe("");
  });
}, 24000);

it("rechecks the current identity on persisted pageshow and fails closed on revoked paid access", async () => {
  await fixture(async page => {
    await button(page, "Start oral rehearsal").click();
    await page.getByRole("heading", { name: "A scenario 1", exact: true }).waitFor();
    await page.evaluate(() => { (window as any).oralFixture.denied = true; });
    await retire(page, "B", true);
    await page.getByRole("heading", { name: "Check your course access", exact: true }).waitFor();
    expect(await page.locator("body").innerText()).not.toContain("A scenario");
    await page.evaluate(() => { (window as any).oralFixture.denied = false; });
    await button(page, "Try again").click();
    await button(page, "Start oral rehearsal").click();
    await page.getByRole("heading", { name: "B scenario 1", exact: true }).waitFor();
  });
}, 14000);

it("keeps the original clock and rehearsal usable when tab storage writes fail", async () => {
  await fixture(async page => {
    await button(page, "Start oral rehearsal").waitFor();
    await page.evaluate(() => {
      const save = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (key.startsWith("echelon.ca-oral.")) throw new DOMException("Synthetic storage failure", "QuotaExceededError");
        return save.call(this, key, value);
      };
    });
    await button(page, "Start oral rehearsal").click();
    await page.getByRole("heading", { name: "A scenario 1", exact: true }).waitFor();
    await page.getByText("This browser can’t save your place. Keep this tab open.", { exact: true }).waitFor();
    const deadline = await page.evaluate(() => [...(window as any).oralFixture.forms.values()][0].deadline);
    await page.clock.setFixedTime(new Date(deadline - 120_000));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => page.getByRole("timer").innerText()).toContain("2:00");
    for (let index = 1; index < 6; index++) await button(page, "Next question").click();
    await button(page, "Finish and review").click();
    await page.getByText("A safety checklist", { exact: true }).waitFor();
    expect(await page.getByRole("timer").count()).toBe(0);
  });
}, 16000);
