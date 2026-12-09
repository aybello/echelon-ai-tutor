import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, expect as browserExpect, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";

let browser: Browser;
let script: string;
let css: string;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import ClarifierLab from './client/src/components/ClarifierLab';
      createRoot(document.getElementById('root')).render(<ClarifierLab/>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const require = createRequire(import.meta.url);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const source = await readFile("client/src/components/ClarifierLab.tsx", "utf8");
  const classes = Array.from(new Set(source.match(/[A-Za-z0-9_\-:[\]().,%/#]+/g) ?? []));
  const sheet = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
  css = sheet.build(classes);
  browser = await chromium.launch({ headless: true, args: ["--disable-background-networking", "--no-first-run"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

for (const width of [320, 390, 1440]) {
  it(`allows direct Diagram hotspot clicks without control-row interception at ${width}px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors: string[] = [], unexpected: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const url = "https://clarifier-hit-targets.echelon.test/";
    await context.route("**/*", route => {
      if (route.request().url() === url && route.request().isNavigationRequest()) return route.fulfill({
        contentType: "text/html", body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
      });
      unexpected.push(route.request().url());return route.abort("blockedbyclient");
    });
    try {
      await page.goto(url);
      const module = page.getByRole("region", { name: "Interactive circular clarifier learning module", exact: true });
      // Require actual responsive utilities, not an unstyled zero-geometry fixture.
      const svg = module.getByRole("img", { name: "Interactive circular clarifier illustration", exact: true });
      await browserExpect(svg).toHaveCSS("width", /px$/);
      const frame = await svg.boundingBox();
      expect(frame?.width).toBeGreaterThan(width < 600 ? 250 : 600);
      const hopper = module.locator('g[role="button"][aria-label="Sludge hopper"]');
      await hopper.click({ timeout: 3000 });
      await browserExpect(module.getByRole("heading", { name: "Sludge Hopper", exact: true })).toBeVisible();
      for (const [on, off] of [["Flow animation on", "Flow animation off"], ["Water shown", "Water hidden"], ["Solids shown", "Solids hidden"]]) {
        await module.getByRole("button", { name: on, exact: true }).click();
        await browserExpect(module.getByRole("button", { name: off, exact: true })).toHaveAttribute("aria-pressed", "false");
        await module.getByRole("button", { name: off, exact: true }).click();
        await browserExpect(module.getByRole("button", { name: on, exact: true })).toHaveAttribute("aria-pressed", "true");
      }
      expect(errors).toEqual([]);expect(unexpected).toEqual([]);
    } finally { await context.close(); }
  }, 15000);
}
