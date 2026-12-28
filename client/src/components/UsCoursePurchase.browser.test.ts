import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import Purchase from './client/src/components/UsCoursePurchase';
      function Harness(){React.useEffect(()=>{window.__rendered=true},[]);return <Purchase courseKey={window.__key} stateCode={window.__state} />;}
      createRoot(document.getElementById('root')).render(<Harness />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-checkout", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>({data:{hasAccess:Boolean(window.__owned)}})},
          getCommercialAvailability:{useQuery:()=>({data:window.__availability,isLoading:window.__loading,isError:window.__error,refetch:()=>{window.__refetches=(window.__refetches||0)+1;}})},
          createCheckoutSession:{useMutation:(options)=>({isPending:window.__pending,mutate:(input)=>{window.__calls.push(input);options.onError();}})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(width: number, key = "tx-water-c-distribution", availability: unknown = { products: [{ key: "tx-water-c-distribution" }] }, loading = false, error = false, pending = false, savedNsUrl?: string, selection?: { state: string; owned?: boolean; at?: string }) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto(savedNsUrl ?? "https://commerce.echelon.test/us/courses");
  if (selection?.at) await page.clock.setFixedTime(new Date(selection.at));
  if (savedNsUrl) await page.evaluate(() => localStorage.setItem("echelon_province", "ns"));
  await page.evaluate(({ key, availability, loading, error, pending, selection }) => {
    Object.assign(window, { __key: key, __availability: availability, __loading: loading, __error: error, __pending: pending,
      __state: selection?.state, __owned: selection?.owned, __calls: [] });
  }, { key, availability, loading, error, pending, selection });
  await page.addScriptTag({ content: script });
  await page.waitForFunction(() => Boolean((window as any).__rendered));
  return page;
}
describe("US native purchase control", { timeout: 20000 }, () => {
  it.each(["wpi-class2-water", "wpi-class3-water-coll", "us-class1-water"])("shows a count only when it applies to US practice for %s", async key => {
    const page = await mount(390, key, { products: [{ key, questionCount: 1284 }] });
    try {
      const text = await page.locator("body").innerText();
      if (key.startsWith("wpi-")) {
        expect(text).not.toContain("1,284");
        expect(text).toContain("US practice questions with worked solutions");
      } else {
        expect(text).toContain("1,284 practice questions with worked solutions");
      }
      expect(await page.getByRole("button", { name: /Buy course pass/ }).isEnabled()).toBe(true);
    } finally { await page.close(); }
  });
  it.each([
    ["https://echelonpass.com/us/courses", true],
    ["https://echelonpass.com/us/courses?country=US&province=NS", false],
    ["https://echeloninstitute.ca/us/courses?country=US", false],
  ] as const)("respects NS scope on %s with a saved province", async (url, available) => {
    const page = await mount(390, undefined, undefined, false, false, false, url);
    try {
      expect(await page.getByRole("button", { name: /Buy course pass/ }).count()).toBe(available ? 1 : 0);
      if (!available) expect(await page.getByRole("link", { name: "View Nova Scotia courses" }).getAttribute("href")).toBe("/pricing?province=NS");
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });
  it.each([
    ["abc-water-treatment", "MD"], ["abc-water-treatment", "NH"],
    ["abc-water-distribution", "NH"], ["abc-water-distribution", "VA"],
  ])("retains %s / %s through purchase and when reopening an owned pass", async (key, state) => {
    for (const owned of [false, true]) {
      const page = await mount(390, key, { products: [{ key }] }, false, false, false, undefined, { state, owned });
      try {
        if (owned) {
          expect(await page.getByRole("link", { name: /^Open / }).getAttribute("href")).toBe(`/us/practice/${key}?country=US&state=${state}`);
          expect(await page.getByRole("button", { name: /Buy course pass/ }).count()).toBe(0);
          expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
        } else {
          await page.getByRole("button", { name: "Buy course pass · US$129" }).click();
          expect(await page.evaluate(() => (window as any).__calls)).toEqual([
            { productKey: key, studyState: state, utmSource: "us-course-catalogue" },
          ]);
        }
      } finally { await page.close(); }
    }
  });
  it.each(["us-class1-water", "wpi-class2-water-dist", "wpi-class2-wastewater"])(
    "sends just the active public Missouri context when choosing %s without a referrer", async key => {
      const page = await mount(390, key, { products: [{ key }] }, false, false, false,
        "https://echelonpass.com/us/courses?country=US&state=MO&token=private",
        { state: "MO", at: "2027-01-01T06:00:00Z" });
      try {
        await page.getByRole("button", { name: /Buy course pass/ }).click();
        expect(await page.evaluate(() => (window as any).__calls)).toEqual([
          { productKey: key, studyState: "MO", utmSource: "us-course-catalogue" },
        ]);
      } finally { await page.close(); }
    },
  );

  it.each([
    ["ok-water-distribution", "water distribution", "Wastewater collection"],
    ["ok-wastewater-collection", "wastewater collection", "Water distribution"],
  ])("explains the combined Class T credential and the exact %s purchase before checkout", async (key, included, other) => {
    const page = await mount(320, key, { products: [{ key }] }, false, false, false, undefined, { state: "OK" });
    try {
      const scope = page.locator("[data-class-t-scope]");
      expect(await scope.innerText()).toContain("one Class T technician exam");
      expect(await scope.innerText()).toContain("covers " + included + " only");
      expect(await scope.innerText()).toContain(other + " practice is sold separately");
      expect(await scope.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      expect(await page.evaluate(() => (window as any).__calls.map((c: any) => c.productKey))).toEqual([key]);
    } finally { await page.close(); }
  });

  it.each([320, 390, 1280])("shows USD terms and starts only the selected product after a deliberate click at %ipx", async width => {
    const page = await mount(width);
    try {
      const buy = page.getByRole("button", { name: "Buy course pass · US$129" });
      await expect.poll(() => buy.count()).toBe(1);
      expect(await buy.isEnabled()).toBe(true);
      expect(await page.locator("body").innerText()).toContain("One course · 12 months from successful payment · one-time payment");
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: "tx-water-c-distribution", utmSource: "us-course-catalogue" }]);
      expect(await page.getByRole("alert").innerText()).toContain("Please try again");
    } finally { await page.close(); }
  });
  it.each([
    { data: undefined, loading: true, error: false },
    { data: { products: [] }, loading: false, error: false },
    { data: { products: [{ key: "tx-water-c-distribution" }] }, loading: false, error: true },
  ])("fails closed for unavailable or loading inventory", async ({ data, loading, error }) => {
    const page = await mount(390, "tx-water-c-distribution", data, loading, error);
    try {
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.waitFor(); expect(await buy.isDisabled()).toBe(true);
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    }
    finally { await page.close(); }
  });
  it("offers a retry that asks the server again when availability could not be checked", async () => {
    const page = await mount(390, "tx-water-c-distribution", undefined, false, true);
    try {
      expect(await page.getByRole("alert").innerText()).toContain("We could not check whether this course is available.");
      await page.getByRole("button", { name: "Try again" }).click();
      expect(await page.evaluate(() => (window as any).__refetches)).toBe(1);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });
  it("disables repeated submission while checkout is pending", async () => {
    const page = await mount(390, "tx-water-c-distribution", { products: [{ key: "tx-water-c-distribution" }] }, false, false, true);
    try { const buy = page.getByRole("button", { name: "Opening checkout…" }); await buy.waitFor(); expect(await buy.isDisabled()).toBe(true); expect(await page.evaluate(() => (window as any).__calls)).toEqual([]); }
    finally { await page.close(); }
  });
  it("sends a learner who already owns the course to it instead of offering a second purchase", async () => {
    const owned = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      owned.setDefaultTimeout(2500);
      await owned.route("**/*", route => route.request().isNavigationRequest()
        ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
      await owned.goto("https://commerce.echelon.test/us/courses");
      await owned.evaluate(() => Object.assign(window, { __key: "tx-water-c-distribution", __availability: { products: [{ key: "tx-water-c-distribution" }] }, __loading: false, __error: false, __pending: false, __calls: [], __owned: true }));
      await owned.addScriptTag({ content: script });
      await owned.waitForFunction(() => Boolean((window as any).__rendered));
      expect(await owned.locator("body").innerText()).toContain("You already have this course pass.");
      expect(await owned.getByRole("button", { name: /Buy course pass/ }).count()).toBe(0);
      expect(await owned.getByRole("link", { name: /^Open / }).getAttribute("href")).toBe("/us/practice/tx-water-c-distribution");
      expect(await owned.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await owned.close(); }
  });

  it.each([
    ["abc-water-treatment", "US$129"],
    ["us-class1-water", "US$129"],
    ["us-class1-water-dist", "US$129"],
    ["us-texas-class-d-water", "US$129"],
    ["wpi-class2-water", "US$129"],
  ])("uses the exact US offer for %s without sending client prices", async (key, price) => {
    const page = await mount(320, key, { products: [{ key }] });
    try {
      const buy = page.getByRole("button", { name: `Buy course pass · ${price}`, exact: true });
      expect(await buy.isEnabled()).toBe(true);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: key, utmSource: "us-course-catalogue" }]);
    } finally { await page.close(); }
  });

  it.each(["future-us-bank", "oit", "class1-water", "wpi-class1-water"])("never renders a buy control for a held or unrelated product %s", async key => {
    const page = await mount(390, key, { products: [{ key }] });
    try { await page.waitForFunction(() => Boolean((window as any).__rendered)); expect(await page.getByRole("button").count()).toBe(0); } finally { await page.close(); }
  });
});
