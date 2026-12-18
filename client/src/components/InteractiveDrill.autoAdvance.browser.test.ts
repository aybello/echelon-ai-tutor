import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import type { DrillActivity, DrillExample, DrillResult } from "./InteractiveDrill";

// Isolated esbuild/Chromium harness, following InteractiveDrill.browser.test.ts.
// No application server, production content, credentials, or persistent browser profile.
let browser: Browser;
let script: string;
let css: string;
const examples: DrillExample[] = [
  { id: "auto-one", mode: "rapid-swipe", prompt: "Synthetic auto one", correctAnswer: true, explanation: "Synthetic first explanation." },
  { id: "auto-two", mode: "rapid-swipe", prompt: "Synthetic auto two", correctAnswer: false, explanation: "Synthetic second explanation." },
  { id: "auto-three", mode: "rapid-swipe", prompt: "Synthetic auto three", correctAnswer: true, explanation: "Synthetic third explanation." },
  { id: "manual-one", mode: "before-after", prompt: "Synthetic manual one", correctAnswer: "before", explanation: "Synthetic manual explanation." },
  { id: "manual-two", mode: "before-after", prompt: "Synthetic manual two", correctAnswer: "after", explanation: "Synthetic final manual explanation." },
];

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: {
      resolveDir: process.cwd(), loader: "tsx",
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import InteractiveDrill from './client/src/components/InteractiveDrill';
        let root;
        window.__mountDrill = () => {
          root = createRoot(document.getElementById('root'));
          root.render(<InteractiveDrill examples={window.__drillExamples}
            timerSeconds={window.__timed ? 30 : null}
            onResult={result => window.__results.push(result)}
            onActivity={event => window.__activities.push(event)}
            onNewRound={window.__withNewRound ? () => window.__newRounds++ : undefined} />);
        };
        window.__unmountDrill = () => root.unmount();
        window.__mountDrill();
      `,
    },
    loader: { ".css": "empty" },
  });
  script = result.outputFiles[0].text;
  css = await readFile("client/src/components/InteractiveDrill.css", "utf8");
  browser = await chromium.launch({ headless: true });
}, 30_000);

afterAll(async () => { await browser?.close(); });

type Options = { timed?: boolean; withNewRound?: boolean };
async function withDrill(run: (page: Page) => Promise<void>, options: Options = {}) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(1_500);
  const requests: string[] = [];
  const sockets: string[] = [];
  const errors: string[] = [];
  page.on("request", request => requests.push(request.url()));
  page.on("websocket", socket => sockets.push(socket.url()));
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => route.abort("blockedbyclient"));
  await context.routeWebSocket("**/*", socket => { sockets.push(socket.url()); socket.close(); });
  try {
    await page.setContent('<!doctype html><html><body><button id="outside">Outside drill</button><div id="root"></div></body></html>');
    // The installed clock ticks immediately. Give pauseAt a future target
    // and freeze before mounting so assertions never consume the feedback delay.
    await page.clock.install({ time: new Date("2025-12-31T00:00:00Z") });
    await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
    await page.evaluate(({ data, options }) => {
      const state = window as any;
      state.__drillExamples = data;
      state.__timed = options.timed ?? false;
      state.__withNewRound = options.withNewRound ?? false;
      state.__results = [];
      state.__activities = [];
      state.__newRounds = 0;
      state.__storageWrites = [];
      // Both storage APIs record method/property mutations without persisting any data.
      for (const name of ["localStorage", "sessionStorage"]) {
        const storage = new Proxy({
          length: 0, key: () => null, getItem: () => null,
          setItem: (...args: unknown[]) => state.__storageWrites.push([name, "setItem", ...args]),
          removeItem: (...args: unknown[]) => state.__storageWrites.push([name, "removeItem", ...args]),
          clear: () => state.__storageWrites.push([name, "clear"]),
        }, {
          set: (_target, key, value) => { state.__storageWrites.push([name, "property set", String(key), value]); return true; },
          deleteProperty: (_target, key) => { state.__storageWrites.push([name, "property delete", String(key)]); return true; },
        });
        Object.defineProperty(window, name, { configurable: true, get: () => storage });
      }
    }, { data: examples, options });
    try {
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: script });
      await heading(page, "Synthetic auto one");
      await run(page);
    } finally {
      expect(await page.evaluate(() => (window as any).__storageWrites)).toEqual([]);
      expect(requests).toEqual([]);
      expect(sockets).toEqual([]);
      expect(errors).toEqual([]);
    }
  } finally { await context.close(); }
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const feedback = (page: Page) => page.locator(".interactive-drill__feedback-region");
const poll = { timeout: 1_500, interval: 10 };
async function heading(page: Page, name: string) {
  await expect.poll(() => page.getByRole("heading", { name, exact: true }).count(), poll).toBe(1);
}
async function expectFeedback(page: Page, text: string) {
  await expect.poll(() => feedback(page).innerText(), poll).toContain(text);
}
async function tick(page: Page, milliseconds: number) {
  await page.clock.runFor(milliseconds);
  // React's scheduler uses MessageChannel, not the controlled page timer.
  await page.evaluate(() => new Promise<void>(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); channel.port2.close(); resolve(); };
    channel.port2.postMessage(null);
  }));
}
async function results(page: Page): Promise<DrillResult[]> {
  return page.evaluate(() => (window as any).__results);
}
async function activities(page: Page): Promise<DrillActivity[]> {
  return page.evaluate(() => (window as any).__activities);
}
async function chooseMode(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Choose a practice mode" })
    .getByRole("button", { name: new RegExp(`^${name}`) }).press("Enter");
}
async function swipe(page: Page, yes: boolean) {
  const target = page.locator(".interactive-drill__swipe");
  const base = { pointerId: 12, isPrimary: true, pointerType: "touch", button: 0 };
  await target.dispatchEvent("pointerdown", { ...base, clientX: 100, clientY: 100 });
  await target.dispatchEvent("pointerup", { ...base, clientX: yes ? 190 : 10, clientY: 105 });
}
const resultFor = (exampleId: string, correct: boolean): DrillResult => ({ exampleId, mode: "rapid-swipe", correct });

// For automatic transitions, feedback remains readable at 800ms and the next card is ready by 950ms.
// Ordinary mistakes wait for Next. No synthetic auto-grading, skipped cards, or automatic fresh rounds.
describe("InteractiveDrill rapid-swipe automatic advancement in Chromium", () => {
  it.each([true, false])("auto-advances ordinary answers around 900ms only when correct (correct: %s)", async correct => withDrill(async page => {
    if (correct) await swipe(page, true);
    else await button(page, "No").press("Enter");
    await expectFeedback(page, correct ? "Correct" : "Not quite");
    await expectFeedback(page, "Synthetic first explanation.");
    expect(await button(page, "Yes").isDisabled()).toBe(true);
    expect(await results(page)).toEqual([resultFor("auto-one", correct)]);
    // Repeated gestures while feedback is locked must not queue duplicate advances.
    await swipe(page, false);
    await tick(page, 800);
    await heading(page, "Synthetic auto one");
    await tick(page, 150);
    if (!correct) {
      await heading(page, "Synthetic auto one");
      await expectFeedback(page, "Not quite");
      await button(page, "Next activity →").press("Enter");
    }
    await heading(page, "Synthetic auto two");
    expect((await feedback(page).innerText()).trim()).toBe("");
    expect(await button(page, "No").isEnabled()).toBe(true);
    await tick(page, 1_000);
    await heading(page, "Synthetic auto two");
    expect(await results(page)).toEqual([resultFor("auto-one", correct)]);
    expect((await activities(page)).filter(event => event.action === "item_skipped")).toEqual([]);
    expect((await activities(page)).filter(event => event.action === "item_presented").map(event => event.itemId)).toEqual(["auto-one", "auto-two"]);
  }));

  it("records exactly one result per answered item in order, without skipping the middle card", async () => withDrill(async page => {
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic first explanation.");
    await tick(page, 950);
    await heading(page, "Synthetic auto two");
    await swipe(page, true); // Deliberately wrong on the false item.
    await expectFeedback(page, "Not quite");
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic auto three");
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic third explanation.");
    await tick(page, 1_950);
    await heading(page, "Synthetic auto three");
    expect(await results(page)).toEqual([resultFor("auto-one", true), resultFor("auto-two", false), resultFor("auto-three", true)]);
    expect((await activities(page)).filter(event => event.action === "item_skipped")).toEqual([]);
  }));

  it("keeps ordinary wrong feedback until manual Next, with no timer after pause/resume or visibility changes", async () => withDrill(async page => {
    const cycleVisibility = () => page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Reflect.deleteProperty(document, "hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await button(page, "Yes").press("Enter");
    await button(page, "Pause automatic next").press("Enter");
    await cycleVisibility();
    await tick(page, 950);
    await heading(page, "Synthetic auto one");
    await button(page, "Resume automatic next").press("Enter");
    await button(page, "Pause automatic next").waitFor();
    await tick(page, 950);
    await heading(page, "Synthetic auto two");

    // Count actual schedules: even a timeout whose callback does nothing is unwanted here.
    await page.evaluate(() => {
      const state = window as any;
      state.__advanceTimers = 0;
      window.setTimeout = new Proxy(window.setTimeout, {
        apply(target, receiver, args) {
          if (args[1] === 900) state.__advanceTimers++;
          return Reflect.apply(target, receiver, args);
        },
      });
    });
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Not quite");
    expect(await page.getByRole("button", { name: /automatic next/i }).count()).toBe(0);
    await cycleVisibility();
    await tick(page, 10_000);
    await heading(page, "Synthetic auto two");
    await expectFeedback(page, "The correct answer is No. Synthetic second explanation.");
    await swipe(page, false);
    expect(await page.evaluate(() => (window as any).__advanceTimers)).toBe(0);
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic auto three");
    expect(await results(page)).toEqual([resultFor("auto-one", true), resultFor("auto-two", false)]);
  }));

  it("cancels the old deadline when manual Next wins and gives the new answer its own full delay", async () => withDrill(async page => {
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic first explanation.");
    await tick(page, 850);
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic auto two");
    await button(page, "No").press("Enter");
    await expectFeedback(page, "Synthetic second explanation.");
    await tick(page, 100); // The first card's deadline has now passed.
    await heading(page, "Synthetic auto two");
    await expectFeedback(page, "Synthetic second explanation.");
    await tick(page, 850);
    await heading(page, "Synthetic auto three");
    await tick(page, 1_000);
    await heading(page, "Synthetic auto three");
    expect(await results(page)).toEqual([resultFor("auto-one", true), resultFor("auto-two", true)]);
    expect((await activities(page)).filter(event => event.action === "item_skipped")).toEqual([]);
  }));

  it("cancels pending advancement on a mode switch, including a quick switch back", async () => withDrill(async page => {
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic first explanation.");
    await tick(page, 400);
    await chooseMode(page, "Before/After");
    await heading(page, "Synthetic manual one");
    await tick(page, 200);
    await chooseMode(page, "Rapid Swipe");
    await heading(page, "Synthetic auto one");
    await tick(page, 1_350);
    await heading(page, "Synthetic auto one");
    expect((await feedback(page).innerText()).trim()).toBe("");
    expect(await button(page, "Yes").isEnabled()).toBe(true);
    expect(await results(page)).toEqual([resultFor("auto-one", true)]);
  }));

  it("does not deliver stale callbacks after unmount or advance a freshly mounted drill", async () => withDrill(async page => {
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic first explanation.");
    await tick(page, 400);
    await page.evaluate(() => (window as any).__unmountDrill());
    const before = { results: await results(page), activities: await activities(page) };
    await tick(page, 200);
    await page.evaluate(() => (window as any).__mountDrill());
    await heading(page, "Synthetic auto one");
    await tick(page, 1_350);
    await heading(page, "Synthetic auto one");
    expect(await results(page)).toEqual(before.results);
    expect((await activities(page)).slice(before.activities.length)).toEqual([
      { action: "started" }, { action: "item_presented", itemId: "auto-one" },
    ]);
    expect(await button(page, "Yes").isEnabled()).toBe(true);
  }));

  it.each([false, true])("keeps last-item feedback without automatic restart or new round (callback %s)", async withNewRound => withDrill(async page => {
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic auto two");
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic auto three");
    await swipe(page, true);
    await expectFeedback(page, "Synthetic third explanation.");
    await tick(page, 1_950);
    await heading(page, "Synthetic auto three");
    await expectFeedback(page, "Synthetic third explanation.");
    expect(await results(page)).toEqual([resultFor("auto-three", true)]);
    expect(await page.evaluate(() => (window as any).__newRounds)).toBe(0);
    expect(await button(page, withNewRound ? "Next round →" : "Start again").isEnabled()).toBe(true);
  }, { withNewRound }));

  it("leaves another mode manual after feedback", async () => withDrill(async page => {
    await chooseMode(page, "Before/After");
    await heading(page, "Synthetic manual one");
    await button(page, "Before").press("Enter");
    await expectFeedback(page, "Synthetic manual explanation.");
    await tick(page, 1_950);
    await heading(page, "Synthetic manual one");
    await expectFeedback(page, "Synthetic manual explanation.");
    await button(page, "Next activity →").press("Enter");
    await heading(page, "Synthetic manual two");
    expect(await results(page)).toEqual([{ exampleId: "manual-one", mode: "before-after", correct: true }]);
  }));

  it.each([true, false])("automatically continues timed-round %s correctness without mandatory Next", async correct => withDrill(async page => {
    await button(page, "Start 30-second round").press("Enter");
    await heading(page, "30-second round");
    await page.keyboard.press(correct ? "ArrowRight" : "ArrowLeft");
    await expectFeedback(page, "Synthetic first explanation.");
    expect(await results(page)).toEqual([resultFor("auto-one", correct)]);
    await tick(page, 800);
    await heading(page, "Synthetic auto one");
    await tick(page, 150);
    await heading(page, "Synthetic auto two");
    expect((await feedback(page).innerText()).trim()).toBe("");
    expect(await button(page, "No").isEnabled()).toBe(true);
    await tick(page, 1_000);
    await heading(page, "Synthetic auto two");
    expect(await results(page)).toEqual([resultFor("auto-one", correct)]);
    await button(page, "End round").press("Enter");
    await heading(page, "Round complete");
    expect(await page.locator(".interactive-drill__review li").count()).toBe(1);
  }, { timed: true }));

  it("cancels a timed feedback deadline when End round wins", async () => withDrill(async page => {
    await button(page, "Start 30-second round").press("Enter");
    await heading(page, "30-second round");
    await button(page, "Yes").press("Enter");
    await expectFeedback(page, "Synthetic first explanation.");
    await tick(page, 850);
    await button(page, "End round").press("Enter");
    await heading(page, "Round complete");
    await tick(page, 1_100);
    await heading(page, "Round complete");
    expect(await results(page)).toEqual([resultFor("auto-one", true)]);
    expect(await page.locator(".interactive-drill__review li").count()).toBe(1);
  }, { timed: true }));
  it.each([false, true])("does not steal external focus on automatic next (timed %s)", async timed => withDrill(async page => {
    if(timed) await button(page, "Start 30-second round").press("Enter");
    await button(page, "Yes").press("Enter"); await expectFeedback(page, "Synthetic first explanation.");
    await button(page, "Outside drill").focus(); await tick(page, 950);
    await heading(page, "Synthetic auto two"); expect(await button(page, "Outside drill").evaluate(x=>x===document.activeElement)).toBe(true);
  }, {timed}));
  it("rejects an arrow key between automatic transition and next prompt commit", async () => withDrill(async page => {
    await button(page, "Start 30-second round").press("Enter");
    await page.evaluate(()=>{const original=globalThis.setTimeout;globalThis.setTimeout=((fn:any, delay:any,...args:any[])=>original(()=>{fn(...args);if(delay===900) document.querySelector('section.interactive-drill__activity')?.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));},delay)) as any;});
    await button(page, "Yes").press("Enter"); await expectFeedback(page, "Synthetic first explanation."); await tick(page,950);
    await heading(page, "Synthetic auto two"); expect(await results(page)).toEqual([resultFor("auto-one",true)]);
  }, {timed:true}));

  it.each([false,true])("preserves focus moved after timeout but before commit (timed %s)",async timed=>withDrill(async page=>{
    if(timed) await button(page,"Start 30-second round").press("Enter");
    await page.evaluate(()=>{const original=globalThis.setTimeout;globalThis.setTimeout=((fn:any,delay:any,...args:any[])=>original(()=>{fn(...args);if(delay===900)(document.getElementById('outside') as HTMLElement).focus();},delay)) as any;});
    await button(page,"Yes").press("Enter");await expectFeedback(page,"Synthetic first explanation.");await tick(page,950);await heading(page,"Synthetic auto two");expect(await button(page,"Outside drill").evaluate(x=>x===document.activeElement)).toBe(true);
  },{timed}));

});
