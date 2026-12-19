import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let css: string;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "pump-fixture.js",
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {_roots} from '@react-three/fiber';
      import HomepagePump from './client/src/components/HomepagePump';
      import './client/src/components/HomepageShowcase.css';
      window.pumpTurntableAngle = () => Array.from(_roots.values())[0]?.store.getState()
        .scene.getObjectByName('homepage-pump-turntable')?.rotation.y;
      createRoot(document.getElementById('root')).render(<div className='homepage-showcase'><HomepagePump active={true}/></div>);
    ` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function render(width: number, unsupported = false) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  if (unsupported) await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind === "webgl2") return null;
      return Reflect.apply(getContext, this, [kind, ...args]);
    } as typeof getContext;
  });
  await context.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id='root'></div></body></html>` })
    : route.abort());
  await page.goto("https://pump.echelon.test/");
  await page.evaluate(() => {
    (window as unknown as { sawFlatPump: boolean }).sawFlatPump = false;
    new MutationObserver(() => {
      if (document.querySelector(".pump-diagram")) (window as unknown as { sawFlatPump: boolean }).sawFlatPump = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.addScriptTag({ content: script });
  return { context, page, errors };
}

for (const width of [320, 390, 1440]) {
  it(`shows real 3D without a flat-pump flash and preserves part controls at ${width}px`, async () => {
    const { context, page, errors } = await render(width);
    try {
      await page.waitForSelector('[data-pump-state="ready"]', { timeout: 20000 });
      expect(await page.locator(".pump-preview canvas").count()).toBe(1);
      expect(await page.locator(".pump-diagram").count()).toBe(0);
      expect(await page.evaluate(() => (window as unknown as { sawFlatPump: boolean }).sawFlatPump)).toBe(false);
      expect(await page.locator('[role="status"]').count()).toBe(0);
      expect(await page.getByRole("button", { name: "Play animation", exact: true }).isVisible()).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await page.getByRole("button", { name: "Next part", exact: true }).click();
      expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
      expect(await page.getByRole("link", { name: "Open in Equipment Lab" }).getAttribute("href")).toBe("/equipment-lab/centrifugal-pump?part=casing");
      await page.getByRole("button", { name: "Previous part", exact: true }).click();
      expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Impeller");
      await page.locator("canvas").dispatchEvent("webglcontextlost");
      await page.waitForSelector('[data-pump-state="unavailable"]');
      expect(await page.locator(".pump-diagram").count()).toBe(1);
      await page.getByRole("button", { name: "Next part", exact: true }).click();
      expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  }, 30000);
}

it("shows a selectable diagram only when WebGL is genuinely unsupported", async () => {
  const { context, page, errors } = await render(390, true);
  try {
    await page.waitForSelector('[data-pump-state="unavailable"]');
    expect(await page.locator(".pump-diagram").count()).toBe(1);
    expect(await page.locator(".pump-preview canvas").count()).toBe(0);
    await page.getByRole("button", { name: "Next part", exact: true }).click();
    expect(await page.locator(".pump-preview__row strong").textContent()).toBe("Volute casing");
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 30000);

it("rotates the pump body, pauses at the current angle and stops offscreen", async () => {
  const { context, page, errors } = await render(1440);
  try {
    await page.waitForSelector('[data-pump-state="ready"]', { timeout: 20000 });
    const stage = page.locator(".pump-preview__stage");
    expect(await stage.getAttribute("data-pump-motion")).toBe("paused");
    const readAngle = () => page.evaluate(() =>
      (window as unknown as { pumpTurntableAngle: () => number }).pumpTurntableAngle());
    const initialAngle = await readAngle();
    expect(Number.isFinite(initialAngle)).toBe(true);
    const box = (await page.locator("canvas").boundingBox())!;
    // This right-hand region contains the motor and skid, not the impeller.
    // Its real rendered pixels must move too when the whole pump rotates.
    const clip = { x: box.x + box.width * 0.58, y: box.y + box.height * 0.28, width: box.width * 0.25, height: box.height * 0.5 };
    const before = await page.screenshot({ clip });
    await page.getByRole("button", { name: "Play animation", exact: true }).click();
    await page.waitForSelector('[data-pump-motion="running"]');
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: "Pause animation", exact: true }).click();
    await page.waitForSelector('[data-pump-motion="paused"]');
    // The control has a native title tooltip. Move off it before comparing the
    // canvas region so a delayed tooltip cannot masquerade as pump movement.
    await page.mouse.move(0, 0);
    // React updates the button before the canvas presents its last moving frame.
    // Wait for that paint even when software WebGL takes longer than 150 ms.
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }));
    const pausedAngle = await readAngle();
    expect(pausedAngle).toBeGreaterThan(initialAngle);
    // Check the actual turntable stops, independent of software-GPU presentation.
    await page.waitForTimeout(250);
    expect(await readAngle()).toBe(pausedAngle);
    let paused = await page.screenshot({ clip });
    await expect.poll(async () => {
      const next = await page.screenshot({ clip });
      const settled = next.equals(paused);
      paused = next;
      return settled;
    }, { interval: 250, timeout: 5000 }).toBe(true);
    expect(paused.equals(before)).toBe(false);
    await page.waitForTimeout(250);
    expect((await page.screenshot({ clip })).equals(paused)).toBe(true);
    expect(await readAngle()).toBe(pausedAngle);
    await page.getByRole("button", { name: "Play animation", exact: true }).click();
    await page.evaluate(() => { document.body.style.minHeight = "2400px"; window.scrollTo(0, 1500); });
    await page.waitForSelector('[data-pump-motion="paused"]');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForSelector('[data-pump-motion="running"]');
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 30000);
