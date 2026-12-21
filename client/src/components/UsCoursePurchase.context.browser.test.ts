import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type BrowserContext } from "@playwright/test";
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const origin = "https://echelonpass.com";
const productKey = "wpi-class2-water-dist";
let context: BrowserContext;
let profile: string;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import Purchase from './client/src/components/UsCoursePurchase';
      createRoot(document.getElementById('root')).render(<Purchase courseKey="${productKey}" stateCode="MO" />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-context-transport", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>({data:{hasAccess:false}})},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:'${productKey}'}]}})},
          createCheckoutSession:{useMutation:()=>({isPending:false,mutate:input=>window.__calls.push(input)})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  profile = mkdtempSync(join(tmpdir(), "checkout-repair-chromium-"));
  context = await chromium.launchPersistentContext(profile, {
    headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? "/usr/bin/chromium",
    viewport: { width: 390, height: 844 },
  });
  // Every navigation is synthetic; neither the real site nor a payment API is contacted.
  await context.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
}, 30000);
afterAll(async () => {
  await context?.close();
  if (profile) rmSync(profile, { recursive: true, force: true });
});

const invalidPaths = [
  "/us/courses?country=CA&state=MO&usProduct=" + productKey,
  "/us/courses?country=CA&country=US&state=MO&usProduct=" + productKey,
  "/us/courses?country=US&country=CA&state=MO",
  "/us/courses?country=US&country=US&state=MO",
  "/us/courses?state=MO&state=MO",
  "/us/courses?country=US&state=MO&state=AZ",
  "/us/courses?country=US&state=MO&province=BC",
  "/us/courses?country=US&state=MO&province=AB",
  "/us/courses?country=US&state=AZ",
  "/us/states/missouri?country=CA",
  "/us/states/missouri?state=MO&state=MO",
  "/pricing?country=US&state=MO&province=BC&province=BC",
  "/pricing?state=MO",
];
const validPaths = [
  "/us/courses?country=US&state=MO&token=private",
  "/us/courses?state=MO&usProduct=" + productKey,
  "/us/courses",
  "/us/courses/?state=MO",
  "/us/states/missouri",
  "/us/states/missouri/?state=AZ",
  "/pricing?country=US&state=MO&province=BC",
];

describe("US purchase hint uses the public current URL in a persistent Chromium context", () => {
  it.each([false, true].flatMap(withReferer => [
    ...invalidPaths.map(path => ({ path, withReferer, expected: false })),
    ...validPaths.map(path => ({ path, withReferer, expected: true })),
  ]))("validates $path (Referer=$withReferer, MO=$expected)", async ({ path, withReferer, expected }) => {
    const page = await context.newPage();
    try {
      page.setDefaultTimeout(2500);
      await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
      await page.goto(origin + path, withReferer ? { referer: origin + path } : undefined);
      expect(await page.evaluate(() => document.referrer)).toBe(withReferer ? origin + path : "");
      await page.evaluate(() => { localStorage.clear(); (window as any).__calls = []; });
      await page.addScriptTag({ content: script });
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await expect.poll(() => buy.isEnabled()).toBe(true);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([
        { productKey, utmSource: "us-course-catalogue", ...(expected ? { studyState: "MO" } : {}) },
      ]);
    } finally { await page.close(); }
  });

  it("revalidates current location at the deliberate tap, not a stale rendered URL", async () => {
    const page = await context.newPage();
    try {
      await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
      await page.goto(origin + "/us/courses?country=US&state=MO");
      await page.evaluate(() => { localStorage.clear(); (window as any).__calls = []; });
      await page.addScriptTag({ content: script });
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.waitFor();
      await page.evaluate(() => history.replaceState(null, "", "/us/courses?country=CA&country=US&state=MO"));
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey, utmSource: "us-course-catalogue" }]);
    } finally { await page.close(); }
  });
});
