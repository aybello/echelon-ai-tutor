import { basename } from "node:path";
import { readFileSync, mkdirSync } from "node:fs";
import { build } from "esbuild";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let assets: Map<string, string>;
let scenePath: string;
let css: string;
const origin = "https://pump-poster.echelon.test";
const posterPath = "/images/homepage-pump-first-frame-v1.webp";
const poster = readFileSync(`${process.cwd()}/client/public${posterPath}`);

beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, splitting: true,
    format: "esm", jsx: "automatic", outdir: "/pump-poster-fixture",
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, {useState} from 'react'; import {createRoot} from 'react-dom/client';
      import HomepagePump from './client/src/components/HomepagePump';
      import './client/src/components/HomepageShowcase.css';
      function Fixture() {
        const [active, setActive] = useState(!location.search.includes('inactive'));
        window.activatePump = () => setActive(true);
        return <div className='homepage-showcase'><HomepagePump active={active}/></div>;
      }
      createRoot(document.getElementById('root')).render(<Fixture/>);
    ` },
  });
  assets = new Map(result.outputFiles.map(file => [`/${basename(file.path)}`, file.text]));
  scenePath = [...assets.keys()].find(file => /\/HomepagePumpScene-.*\.js$/.test(file))!;
  if (!scenePath) throw Error("Missing real split scene chunk");
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(),
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(options: { width?: number; inactive?: boolean; failPoster?: boolean; motion?: boolean } = {}) {
  const context = await browser.newContext({ viewport: { width: options.width || 390, height: 900 },
    reducedMotion: options.motion ? "no-preference" : "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  const errors: string[] = [], sceneRequests: string[] = [], posterRequests: string[] = [];
  let release!: () => void;
  const heldScene = new Promise<void>(resolve => { release = resolve; });
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    (window as unknown as { sawFlatPump: boolean }).sawFlatPump = false;
    new MutationObserver(() => {
      if (document.querySelector(".pump-diagram")) (window as unknown as { sawFlatPump: boolean }).sawFlatPump = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (route.request().resourceType() === "document") return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script type="module" src="/stdin.js"></script></body></html>` });
    if (url.pathname === posterPath) {
      posterRequests.push(url.pathname);
      return options.failPoster ? route.fulfill({ status: 503, body: "Fixture image failure" })
        : route.fulfill({ contentType: "image/webp", body: poster });
    }
    if (url.pathname === scenePath) { sceneRequests.push(url.pathname); await heldScene; }
    const body = assets.get(url.pathname);
    return body == null ? route.abort() : route.fulfill({ contentType: "text/javascript", body });
  });
  await page.goto(origin + (options.inactive ? "/?inactive=1" : "/"));
  await page.locator('[data-pump-state="loading"]').waitFor();
  return { context, page, release, errors, sceneRequests, posterRequests };
}

for (const width of [320, 390, 1440]) {
  it(`shows the captured pump while its real chunk is held, then hands off at ${width}px`, async () => {
    const { context, page, release, errors, sceneRequests, posterRequests } = await fixture({ width });
    try {
      const image = page.locator(".pump-preview__poster img");
      await image.waitFor({ timeout: 3000 });
      await page.waitForFunction(() => {
        const img = document.querySelector<HTMLImageElement>(".pump-preview__poster img");
        return img?.complete && img.naturalWidth === 2608;
      });
      await expect.poll(() => sceneRequests.length).toBe(1);
      expect(posterRequests).toHaveLength(1);
      expect(await image.getAttribute("fetchpriority")).toBe("high");
      expect(await image.getAttribute("loading")).toBe("eager");
      expect(await page.locator(".pump-preview__loading-ring").count()).toBe(0);
      expect(await page.locator("canvas").count()).toBe(0);
      expect(await page.locator(".pump-diagram").count()).toBe(0);
      expect(await page.locator('.pump-preview__motion').count()).toBe(0);
      const box = (await page.locator(".pump-preview__poster").boundingBox())!;
      const before = await page.screenshot({ clip: box });
      release();
      await page.waitForSelector('[data-pump-state="ready"]', { timeout: 20000 });
      expect(await page.locator(".pump-preview__poster").count()).toBe(0);
      expect(await page.locator('[role="status"]').count()).toBe(0);
      const afterBox = (await page.locator(".pump-preview__canvas").boundingBox())!;
      expect(afterBox).toEqual(box);
      expect(await page.locator("canvas").isVisible()).toBe(true);
      expect(await page.evaluate(() => (window as unknown as { sawFlatPump: boolean }).sawFlatPump)).toBe(false);
      expect(await page.getByRole("button", { name: "Play animation", exact: true }).isVisible()).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      const after = await page.screenshot({ clip: afterBox });
      // Optional private evidence, never a public snapshot or self-approved baseline.
      if (process.env.PUMP_POSTER_EVIDENCE_DIR) {
        mkdirSync(process.env.PUMP_POSTER_EVIDENCE_DIR, { recursive: true });
        const { writeFileSync } = await import("node:fs");
        writeFileSync(`${process.env.PUMP_POSTER_EVIDENCE_DIR}/${width}-poster.png`, before);
        writeFileSync(`${process.env.PUMP_POSTER_EVIDENCE_DIR}/${width}-canvas.png`, after);
      }
      await page.getByRole("button", { name: "Next part", exact: true }).click();
      expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
      expect(await page.getByRole("link", { name: "Open in Equipment Lab" }).getAttribute("href")).toBe("/equipment-lab/centrifugal-pump?part=casing");
      expect(sceneRequests).toHaveLength(1);
      expect(errors).toEqual([]);
    } finally { release(); await context.close(); }
  }, 30000);
}

it("does not download a poster or scene until an inactive preview is selected", async () => {
  const { context, page, release, sceneRequests, posterRequests, errors } = await fixture({ inactive: true });
  try {
    await page.waitForTimeout(200);
    expect(posterRequests).toHaveLength(0);
    expect(sceneRequests).toHaveLength(0);
    await page.evaluate(() => (window as unknown as { activatePump: () => void }).activatePump());
    await page.locator(".pump-preview__poster img").waitFor();
    await expect.poll(() => sceneRequests.length).toBe(1);
    await expect.poll(() => posterRequests.length).toBe(1);
    expect(errors).toEqual([]);
  } finally { release(); await context.close(); }
}, 15000);

it("recovers from a failed poster without a broken image and still loads the real pump", async () => {
  const { context, page, release, errors } = await fixture({ failPoster: true });
  try {
    await page.locator(".pump-preview__loading-ring").waitFor();
    expect(await page.locator(".pump-preview__poster img").count()).toBe(0);
    expect(await page.locator(".pump-diagram").count()).toBe(0);
    release();
    await page.waitForSelector('[data-pump-state="ready"]', { timeout: 20000 });
    expect(await page.locator('[role="status"]').count()).toBe(0);
    expect(await page.locator("canvas").isVisible()).toBe(true);
    expect(errors).toEqual([]);
  } finally { release(); await context.close(); }
}, 30000);

it("starts automatic rotation only after the visible image hands off to the real first frame", async () => {
  const { context, page, release, errors } = await fixture({ motion: true });
  try {
    await page.locator(".pump-preview__poster img").waitFor();
    expect(await page.locator(".pump-preview__stage").getAttribute("data-pump-motion")).toBe("paused");
    release();
    await page.waitForSelector('[data-pump-state="ready"][data-pump-motion="running"]', { timeout: 20000 });
    await page.getByRole("button", { name: "Pause animation", exact: true }).click();
    await page.waitForSelector('[data-pump-motion="paused"]');
    expect(errors).toEqual([]);
  } finally { release(); await context.close(); }
}, 30000);
