import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type BrowserContext } from "@playwright/test";
import { build } from "esbuild";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { usMetaLink } from "../../../shared/metaCampaigns";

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
      import {getMarketingAttribution} from './client/src/lib/marketingAnalytics';
      if (window.__next) {
        getMarketingAttribution();
        history.replaceState({}, "", window.__next);
      }
      createRoot(document.getElementById('root')).render(<Purchase courseKey={window.__key || "${productKey}"} stateCode={window.__state || "MO"} />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-context-transport", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>({data:{hasAccess:false}})},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:window.__key || '${productKey}'}]}})},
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

describe("US wastewater pass campaign attribution", () => {
  it.each([
    ["treatment", "", "us-ny-operators"],
    ["collection", "", "us-ny-operators"],
    ["treatment", "&utm_source=meta&utm_medium=paid_social&utm_campaign=ny_ww_treatment", undefined],
    ["treatment", "&utm_source=meta&utm_medium=paid_social&utm_campaign=ny_ww_treatment&gclid=other", undefined],
    ["collection", "&utm_source=google&utm_medium=cpc&utm_campaign=ny_ww_collection", undefined],
    ["treatment", "&utm_source=meta&utm_medium=paid_social&utm_campaign=unknown", undefined],
  ] as const)("keeps the approved payload for %s %s", async (stream, query, expected) => {
    const page = await context.newPage();
    try {
      page.setDefaultTimeout(4500);
      await page.goto(usMetaLink("US-NY")! + "&fbclid=never-store");
      const key = "us-ww-" + stream;
      const next = "/us/courses?state=NY&stream=wastewater-" + stream + "&usProduct=" + key + query;
      await page.evaluate(({ key, next }) => {
        localStorage.clear();
        Object.assign(window, { __state: "NY", __key: key, __next: next, __calls: [] });
      }, { key, next });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      const calls = await page.evaluate(() => (window as any).__calls);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({ productKey: key, studyState: "NY" });
      expect(calls[0].analyticsContext?.metaAd).toBe(expected);
      if (!expected) expect(calls[0]).not.toHaveProperty("analyticsContext");
      if (query.includes("gclid")) expect(calls[0]).not.toHaveProperty("utmCampaign");
      else if (query.includes("ny_ww_")) expect(calls[0].utmCampaign).toBe("ny_ww_" + stream);
      expect(JSON.stringify(calls)).not.toMatch(/fbclid|never-store|visitorId/);
    } finally { await page.close(); }
  });
});
