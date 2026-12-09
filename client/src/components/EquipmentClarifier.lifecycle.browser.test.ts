import { afterAll, beforeAll, expect, it } from "vitest";
import {
  chromium,
  expect as browserExpect,
  type Browser,
} from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(),
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
      import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
      import EquipmentClarifierThreeLab from './client/src/components/EquipmentClarifierThreeLab';
      function Fixture(){const [three,setThree]=useState(true);return <><button onClick={()=>setThree(value=>!value)}>{three?'Diagram view':'3D model'}</button>{three?<EquipmentClarifierThreeLab/>:<p>Diagram ready</p>}</>}
      createRoot(document.getElementById('root')).render(<Fixture/>);`,
    },
    alias: {
      "@": `${process.cwd()}/client/src`,
      "@shared": `${process.cwd()}/shared`,
    },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-background-networking",
      "--disable-component-update",
      "--no-first-run",
      "--enable-unsafe-swiftshader",
    ],
  });
}, 30000);
afterAll(async () => {
  await browser?.close();
});

for (const phone of [false, true])
  it(`tears down real 3D labels safely when switching to Diagram — ${phone ? "phone" : "desktop"}`, async () => {
    const context = await browser.newContext({
      viewport: phone
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      isMobile: phone,
      hasTouch: phone,
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const errors: string[] = [],
      unexpected: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const url = "https://clarifier-lifecycle.echelon.test/";
    await context.route("**/*", route => {
      if (
        route.request().url() === url &&
        route.request().isNavigationRequest()
      )
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}section{width:100%}[data-testid="equipment-clarifier-viewport"]{height:380px;position:relative}canvas{display:block}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
        });
      unexpected.push(route.request().url());
      return route.abort("blockedbyclient");
    });
    try {
      await page.goto(url);
      for (let cycle = 0; cycle < 6; cycle++) {
        await browserExpect(
          page.getByText("Effluent →", { exact: true })
        ).toBeVisible({ timeout: 15000 });
        await page
          .getByRole("button", { name: "Diagram view", exact: true })
          .click();
        await browserExpect(
          page.getByText("Diagram ready", { exact: true })
        ).toBeVisible();
        // Observe the deferred secondary-root cleanup, not only the first React commit.
        await page.evaluate(
          () =>
            new Promise(resolve =>
              requestAnimationFrame(() => requestAnimationFrame(resolve))
            )
        );
        expect(errors, `cycle ${cycle} browser exceptions`).toEqual([]);
        if (cycle < 5)
          await page
            .getByRole("button", { name: "3D model", exact: true })
            .click();
      }
      expect(unexpected, "No external resources").toEqual([]);
    } finally {
      await context.close();
    }
  }, 60000);
