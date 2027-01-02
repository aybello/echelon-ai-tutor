import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { resolve } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let html: string;
const url = "https://study.invalid/";

beforeAll(async () => {
  const result = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
        import {useLayoutEffect, useState} from "react"
        import {flushSync} from "react-dom"
        import {createRoot} from "react-dom/client"
        import {useStudyProgress} from "./client/src/powerEngineering/studyProgress"

        const root = createRoot(document.querySelector("main"))
        const ids = [9001,9002,9003,9004].map(n => ({id:"PE-4A-F-"+n,area:"A1"}))
        let mounts = 0
        function Child({progress}) {
          const [instance] = useState(() => ++mounts)
          useLayoutEffect(() => { window.current = progress })
          return <output>{instance}</output>
        }
        function Host({scope,study}) {
          const progress = useStudyProgress(scope,study)
          return <Child key={progress.key} progress={progress}/>
        }
        window.view = (ownerKey="a",mode="paid",layout="original",version="v1") => {
          const scope = {ownerKey,mode,paper:"4A",version}
          const deck = layout==="reverse" ? [...ids].reverse() : ids
          const groups = layout==="together" ? [ids] : [ids.slice(0,2),ids.slice(2)]
          const rounds = groups.map((pairs,i) => ({number:i+1,pairs}))
          flushSync(() => root.render(<Host scope={scope} study={{deck,rounds}}/>))
        }
        window.saveDeck = (index=2, target=window.current) => flushSync(() =>
          target.onFlashcards({index,revealed:true,reviewing:false,reviewLater:[ids[0].id]}))
        window.saveGame = (target=window.current) => flushSync(() =>
          target.onGame({roundIndex:1,picked:0,matched:[1],misses:[0]}))
        window.view()
      `,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "fixture.js",
    alias: { "@": resolve("client/src"), "@shared": resolve("shared") },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const js = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  html =
    "<!doctype html><main></main><script>" +
    js.replaceAll("</script", "<\\/script") +
    "</script>";
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
});

async function fixture(check: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  const errors: string[] = [];
  context.on("page", p => p.on("pageerror", e => errors.push(e.message)));
  try {
    await context.route("**/*", route =>
      route.request().url() === url
        ? route.fulfill({ contentType: "text/html", body: html })
        : route.abort()
    );
    const page = await context.newPage();
    await page.goto(url);
    await check(page);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
}

const saved = {
  flashcards: {
    index: 2,
    revealed: true,
    reviewing: false,
    reviewLater: ["PE-4A-F-9001"],
  },
  game: { roundIndex: 1, picked: 0, matched: [1], misses: [0] },
};
const progress = (page: Page) =>
  page.evaluate<typeof saved>(
    "({flashcards:window.current.flashcards,game:window.current.game})"
  );
const mount = (page: Page) => page.locator("output").innerText();

it("restores both tools after reload without a second tab replacing them", async () => {
  await fixture(async page => {
    const other = await page.context().newPage();
    await other.goto(url);
    await page.evaluate("window.saveDeck(); window.saveGame()");
    expect(await progress(page)).toEqual(saved);
    await other.evaluate("window.saveDeck(1)");
    await page.reload();
    expect(await progress(page)).toEqual(saved);
    await other.reload();
    expect(await progress(other)).toEqual({
      flashcards: { ...saved.flashcards, index: 1 },
    });
  });
});

it("discards delayed updates after switching learners and isolates preview and release", async () => {
  await fixture(async page => {
    await page.evaluate("window.saveGame(); window.saveDeck()");
    const initial = await mount(page);
    await page.evaluate("window.old=window.current; window.view('b')");
    expect(await mount(page)).not.toBe(initial);
    const before = await page.evaluate("JSON.stringify(sessionStorage)");
    await page.evaluate(
      "window.saveDeck(1,window.old); window.saveGame(window.old)"
    );
    expect(await progress(page)).toEqual({});
    expect(await page.evaluate("JSON.stringify(sessionStorage)")).toBe(before);
    await page.evaluate("window.view('a','preview')");
    expect(await progress(page)).toEqual({});
    await page.evaluate("window.view('a','paid','original','v2')");
    expect(await progress(page)).toEqual({});
    await page.evaluate("window.view()");
    expect(await progress(page)).toEqual(saved);
  });
});

it("does not apply saved indices to a reordered deck or regrouped rounds", async () => {
  await fixture(async page => {
    await page.evaluate("window.saveDeck(); window.saveGame()");
    const initial = await mount(page);
    await page.evaluate("window.view('a','paid','reverse')");
    expect(await mount(page)).not.toBe(initial);
    expect((await progress(page)).flashcards).toBeUndefined();
    await page.evaluate("window.view(); window.saveGame()");
    const restored = await mount(page);
    await page.evaluate("window.view('a','paid','together')");
    expect(await mount(page)).not.toBe(restored);
    expect((await progress(page)).game).toBeUndefined();
  });
});

it("warns and keeps both tools usable in memory when storage rejects writes", async () => {
  await fixture(async page => {
    await page.evaluate("Storage.prototype.setItem=()=>{throw Error()}");
    await page.evaluate("window.saveDeck(); window.saveGame()");
    expect(await page.evaluate("window.current.warning")).toBeTruthy();
    expect(await progress(page)).toEqual(saved);
    await page.evaluate("window.saveDeck(1)");
    expect(await progress(page)).toEqual({
      ...saved,
      flashcards: { ...saved.flashcards, index: 1 },
    });
  });
});

it("rejects damaged positions independently without erasing the other tool", async () => {
  await fixture(async page => {
    await page.evaluate(`window.saveDeck(); window.saveGame()
      sessionStorage.setItem(window.current.key + ":flashcards", JSON.stringify({
        ...window.current.flashcards, reviewing:true, index:1
      }))`);
    await page.reload();
    expect(await progress(page)).toEqual({ game: saved.game });
    expect(await page.evaluate("window.current.warning")).toBeTruthy();
    await page.evaluate(`window.saveDeck()
      sessionStorage.setItem(window.current.key + ":games", JSON.stringify({
        ...window.current.game, picked:1
      }))`);
    await page.reload();
    expect(await progress(page)).toEqual({ flashcards: saved.flashcards });
    expect(await page.evaluate("window.current.warning")).toBeTruthy();
    await page.evaluate("window.saveGame()");
    expect(await progress(page)).toEqual(saved);
    expect(await page.evaluate("window.current.warning")).toBeUndefined();
  });
});
