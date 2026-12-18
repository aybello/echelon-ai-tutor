import { basename } from "node:path";
import { build } from "esbuild";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let assets: Map<string, string>;
let scenePath: string;
let css: string;
const origin = "https://pump-loading.echelon.test";
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, splitting: true,
    format: "esm", jsx: "automatic", outdir: "/pump-loading-fixture",
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, {useState} from 'react'; import {createRoot} from 'react-dom/client';
      import HomepagePump from './client/src/components/HomepagePump';
      import './client/src/components/HomepageShowcase.css';
      function Fixture() {
        const [active, setActive] = useState(!location.search.includes('inactive'));
        window.activatePump = () => setActive(true);
        return <div className='homepage-showcase' style={{marginTop: 1400}}><HomepagePump active={active}/></div>;
      }
      createRoot(document.getElementById('root')).render(<Fixture/>);
    ` },
  });
  assets = new Map(result.outputFiles.map(file => [`/${basename(file.path)}`, file.text]));
  scenePath = [...assets.keys()].find(file => /\/HomepagePumpScene-.*\.js$/.test(file))!;
  if (!scenePath) throw Error("Missing real split scene chunk");
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(options: { inactive?: boolean; failChunk?: boolean } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  const errors: string[] = [], sceneRequests: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (new URL(request.url()).pathname === scenePath) sceneRequests.push(request.url()); });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (route.request().resourceType() === "document") return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script type="module" src="/stdin.js"></script></body></html>` });
    if (options.failChunk && url.pathname === scenePath) return route.fulfill({ status: 503, body: "Fixture scene download failure" });
    const body = assets.get(url.pathname);
    return body == null ? route.abort() : route.fulfill({ contentType: "text/javascript", body });
  });
  await page.goto(origin + (options.inactive ? "/?inactive=1" : "/"));
  await page.locator('[data-pump-state="loading"]').waitFor();
  return { context, page, errors, sceneRequests };
}

it("downloads the active pump before intersection, then reuses it for the first real frame", async () => {
  const { context, page, errors, sceneRequests } = await fixture();
  try {
    await expect.poll(() => sceneRequests.length, { timeout: 5000 }).toBe(1);
    expect((await page.locator('.pump-preview__stage').boundingBox())!.y).toBeGreaterThan(900);
    expect(await page.locator(".pump-preview canvas").count()).toBe(0);
    expect(await page.locator(".pump-diagram").count()).toBe(0);
    await page.locator(".pump-preview__stage").scrollIntoViewIfNeeded();
    await page.waitForSelector('[data-pump-state="ready"]', { timeout: 20000 });
    expect(sceneRequests).toHaveLength(1);
    expect(await page.locator(".pump-preview canvas").count()).toBe(1);
    expect(await page.locator(".pump-diagram").count()).toBe(0);
    await page.getByRole("button", { name: "Next part", exact: true }).click();
    expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 30000);

it("does not download an inactive pump until the preview is selected", async () => {
  const { context, page, errors, sceneRequests } = await fixture({ inactive: true });
  try {
    await page.waitForTimeout(200);
    expect(sceneRequests).toHaveLength(0);
    await page.evaluate(() => (window as unknown as { activatePump: () => void }).activatePump());
    await expect.poll(() => sceneRequests.length, { timeout: 5000 }).toBe(1);
    expect(await page.locator(".pump-preview canvas").count()).toBe(0);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 15000);

it("handles an early chunk failure and keeps the selectable compatibility fallback", async () => {
  const { context, page, errors, sceneRequests } = await fixture({ failChunk: true });
  try {
    await expect.poll(() => sceneRequests.length, { timeout: 5000 }).toBe(1);
    await page.waitForTimeout(100);
    expect(errors).toEqual([]);
    expect(await page.locator(".pump-diagram").count()).toBe(0);
    await page.locator(".pump-preview__stage").scrollIntoViewIfNeeded();
    await page.waitForSelector('[data-pump-state="unavailable"]');
    expect(await page.locator(".pump-diagram").count()).toBe(1);
    await page.getByRole("button", { name: "Next part", exact: true }).click();
    expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 15000);
