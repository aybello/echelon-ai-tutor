import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { practiceVisual, type PracticeVisual } from "../lib/practiceVisual";

let browser: Browser;
let script: string;
const visuals = new Map<string, PracticeVisual>();
for (const bank of ["water", "wastewater"]) {
  const rows = JSON.parse(readFileSync(`content/oit/questions/oit-${bank}-500.json`, "utf8"));
  for (const row of rows) {
    const visual = practiceVisual(row, row.correctIndex);
    if (visual) visuals.set(visual.title, visual);
  }
}

beforeAll(async () => {
  expect(visuals.size).toBe(7);
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import PracticeVisualGuide from './client/src/components/PracticeVisualGuide';
      createRoot(document.getElementById('root')).render(<PracticeVisualGuide visual={window.diagramFixture}/>);
    ` },
    loader: { ".css": "empty" },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true,
    ...(process.env.UI_TEST_CHROMIUM_PATH ? { executablePath: process.env.UI_TEST_CHROMIUM_PATH } : {}) });
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function openFixture(visual: PracticeVisual, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const context = await browser.newContext({ reducedMotion });
  await context.route("**/*", route => route.request().url().startsWith("https://diagram.echelon.test/")
    ? route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }) : route.abort());
  const page = await context.newPage();
  await page.goto("https://diagram.echelon.test/");
  await page.evaluate(value => { (window as any).diagramFixture = value; }, visual);
  await page.addScriptTag({ content: script });
  return { page, context };
}

describe("actual calculation diagram controls in an isolated browser", () => {
  for (const [title, visual] of visuals) {
    it(`opens, controls and closes the actual ${title} component`, async () => {
      const { page, context } = await openFixture(visual);
      try {
        const toggle = page.getByRole("button", { name: `Explore diagram · ${title}` });
        expect(await toggle.getAttribute("aria-expanded")).toBe("false");
        expect(await page.locator(".pv-graphics").count()).toBe(0);
        await toggle.click();
        expect(await page.getByRole("button", { name: `Hide diagram · ${title}` }).getAttribute("aria-expanded")).toBe("true");
        expect(await page.locator(".pv-equation").textContent()).toContain(visual.answer);
        expect(await page.locator(".pv-graphics").isVisible()).toBe(true);
        const supportsFlow = visual.model.kind !== "removal" &&
          (visual.model.kind !== "pipe" || visual.model.flow != null);
        if (supportsFlow) {
          await page.getByRole("button", { name: "Pause flow", exact: true }).click();
          expect(await page.getByRole("button", { name: "Play flow", exact: true }).isVisible()).toBe(true);
          expect(await page.locator(".pv-stream").count()).toBe(0);
          await page.getByRole("button", { name: "Play flow", exact: true }).click();
          expect(await page.getByRole("button", { name: "Pause flow", exact: true }).isVisible()).toBe(true);
        } else {
          expect(await page.getByRole("button", { name: /(?:Play|Pause) flow/ }).count()).toBe(0);
        }
        const sliders = page.locator('input[type="range"]');
        for (let index = 0; index < await sliders.count(); index++) {
          const slider = sliders.nth(index);
          const previous = await slider.inputValue();
          await slider.press("Home");
          await slider.press("ArrowRight");
          expect(await slider.inputValue()).not.toBe(previous);
        }
        await page.getByRole("button", { name: `Hide diagram · ${title}` }).click();
        expect(await page.locator(".pv-graphics").count()).toBe(0);
        expect(await page.getByRole("button", { name: `Explore diagram · ${title}` }).getAttribute("aria-expanded")).toBe("false");
      } finally { await context.close(); }
    });
  }
  for (const title of ["Detention time", "Filter loading rate"]) {
    it(`respects reduced motion before explicit playback for ${title}`, async () => {
      const visual = visuals.get(title)!;
      const { page, context } = await openFixture(visual, "reduce");
      try {
        await page.getByRole("button", { name: `Explore diagram · ${title}` }).click();
        expect(await page.getByRole("button", { name: "Play flow", exact: true }).isVisible()).toBe(true);
        expect(await page.locator(".pv-stream").count()).toBe(0);
        await page.getByRole("button", { name: "Play flow", exact: true }).click();
        expect(await page.getByRole("button", { name: "Pause flow", exact: true }).isVisible()).toBe(true);
        await page.getByRole("button", { name: "Pause flow", exact: true }).click();
        expect(await page.locator(".pv-stream").count()).toBe(0);
      } finally { await context.close(); }
    });
  }
});
