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
      window.pumpModelScreenshot = () => {
        const state = Array.from(_roots.values())[0].store.getState();
        // Render the current real scene without advancing Fiber's frame callbacks.
        // Read immediately: WebGL need not preserve its drawing buffer after paint.
        state.gl.render(state.scene, state.camera);
        const canvas = state.gl.domElement;
        const body = document.createElement('canvas');
        body.width = Math.round(canvas.width * 0.25);
        body.height = Math.round(canvas.height * 0.5);
        body.getContext('2d').drawImage(canvas,
          canvas.width * 0.58, canvas.height * 0.28, canvas.width * 0.25, canvas.height * 0.5,
          0, 0, body.width, body.height);
        return { full: canvas.toDataURL('image/png'), body: body.toDataURL('image/png') };
      };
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
    // This right-hand region contains the motor and skid, not the impeller.
    // Its real rendered pixels must move too when the whole pump rotates.
    // Read the real renderer, not the DOM compositor: the translucent canvas over
    // CSS gradients/blur intermittently changes by 1–2 RGB values while paused,
    // even when both the model framebuffer and turntable angle are unchanged.
    const screenshot = () => page.evaluate(() =>
      (window as unknown as { pumpModelScreenshot: () => { full: string; body: string } }).pumpModelScreenshot());
    const before = await screenshot();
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
    let paused = await screenshot();
    await expect.poll(async () => {
      const next = await screenshot();
      const settled = next.full === paused.full;
      paused = next;
      return settled;
    }, { interval: 250, timeout: 5000 }).toBe(true);
    expect(paused.body).not.toBe(before.body);
    await page.waitForTimeout(250);
    expect(await screenshot()).toEqual(paused);
    expect(await readAngle()).toBe(pausedAngle);
    await page.getByRole("button", { name: "Play animation", exact: true }).click();
    await page.waitForSelector('[data-pump-motion="running"]');
    await page.waitForTimeout(250);
    expect(await readAngle()).toBeGreaterThan(pausedAngle);
    expect((await screenshot()).body).not.toBe(paused.body);
    await page.evaluate(() => { document.body.style.minHeight = "2400px"; window.scrollTo(0, 1500); });
    await page.waitForSelector('[data-pump-motion="paused"]');
    await page.evaluate(() => new Promise<void>(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    }));
    const offscreenAngle = await readAngle();
    const offscreen = await screenshot();
    await page.waitForTimeout(250);
    expect(await readAngle()).toBe(offscreenAngle);
    expect(await screenshot()).toEqual(offscreen);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForSelector('[data-pump-motion="running"]');
    await page.waitForTimeout(250);
    expect(await readAngle()).toBeGreaterThan(offscreenAngle);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 30000);
