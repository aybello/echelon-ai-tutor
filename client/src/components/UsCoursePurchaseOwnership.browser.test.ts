import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import Purchase from './client/src/components/UsCoursePurchase';
      createRoot(document.getElementById('root')).render(<Purchase courseKey={window.__product} stateCode={window.__state} />);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-ownership-transport", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", resolveDir: process.cwd(), contents: `
        import React from 'react';
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>{
            const [value,setValue]=React.useState(window.__ownership);
            window.__resolveOwnership=setValue;
            return {...value,refetch:()=>{window.__retries++;setValue({data:{hasAccess:false},isLoading:false,isError:false});}};
          }},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:'tx-water-c-distribution'}]},isLoading:false,isError:false})},
          createCheckoutSession:{useMutation:()=>({isPending:false,mutate:input=>window.__calls.push(input)})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(ownership: unknown, product = "tx-water-c-distribution", state?: string, search = "") {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto("https://ownership.echelon.test/us/courses" + search);
  await page.evaluate(value => { Object.assign(window, value); },
    { __ownership: ownership, __product: product, __state: state, __calls: [], __retries: 0 });
  await page.addScriptTag({ content: script });
  return page;
}

describe("US ownership check before purchase", () => {
  it("does not offer a duplicate checkout while ownership loads, then opens the owned course", async () => {
    const page = await mount({ data: undefined, isLoading: true, isError: false });
    try {
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.waitFor();
      expect(await buy.isDisabled()).toBe(true);
      await buy.click({ force: true });
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      await page.evaluate(() => (window as any).__resolveOwnership({ data: { hasAccess: true }, isLoading: false, isError: false }));
      await page.getByRole("link", { name: /^Open / }).waitFor();
      expect(await page.getByRole("button", { name: /Buy course pass/ }).count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });
  it.each([
    ["water-distribution", "&stream=water-distribution"],
    ["water-treatment", ""],
    ["wastewater-collection", ""],
    ["water-distribution&stream=water-treatment", ""],
  ])("keeps only an unambiguous combined-course distribution selection on Open (%s)", async (stream, suffix) => {
    const page = await mount({ data: { hasAccess: true } }, "il-water-supply", "IL", `?state=IL&stream=${stream}&token=private`);
    try {
      expect(await page.getByRole("link", { name: /^Open / }).getAttribute("href"))
        .toBe("/us/practice/il-water-supply?country=US&state=IL" + suffix);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });

  it("retries an ownership failure before enabling a deliberate server-priced checkout", async () => {
    const page = await mount({ data: undefined, isLoading: false, isError: true });
    try {
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.waitFor();
      expect(await buy.isDisabled()).toBe(true);
      await page.getByRole("button", { name: "Check access again" }).click();
      await expect.poll(() => buy.isEnabled()).toBe(true);
      expect(await page.evaluate(() => (window as any).__retries)).toBe(1);
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: "tx-water-c-distribution", utmSource: "us-course-catalogue" }]);
    } finally { await page.close(); }
  });
});

it.each([
  ["ny-water-treatment", "water-treatment", "iia", "/us/practice/ny-water-treatment?country=US&state=NY&grade=IIA"],
  ["ny-water-distribution", "water-distribution", "D", "/us/practice/ny-water-distribution?country=US&state=NY&grade=D"],
  ["us-ww-treatment", "wastewater-treatment", "3a", "/us/wastewater/treatment?state=NY&tab=practice&grade=3A"],
  ["us-ww-collection", "wastewater-collection", "4", "/us/wastewater/collection?state=NY&tab=practice&grade=4"],
  ["us-ww-collection", "wastewater-collection", "2A", "/us/wastewater/collection?state=NY&tab=practice"],
  ["ny-water-treatment", "water-distribution", "C", "/us/practice/ny-water-treatment?country=US&state=NY"],
  ["ny-water-treatment", "water-treatment", "IB&grade=IIB", "/us/practice/ny-water-treatment?country=US&state=NY"],
])("returns the owner to %s with only a matching %s grade %s", async (key, stream, grade, expected) => {
  const page = await mount({ data: { hasAccess: true } }, key, "NY", `?state=NY&stream=${stream}&grade=${grade}&usProduct=${key}`);
  try {
    expect(await page.getByRole("link", { name: /^Open / }).getAttribute("href", { timeout: 4000 })).toBe(expected);
    expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
  } finally { await page.close(); }
});

it.each([
  [undefined, "?state=KS&stream=water-distribution", ""],
  ["TX", "?country=US&country=CA&state=TX&stream=water-distribution", "&state=TX"],
  ["TX", "?country=US&state=TX&stream=water-distribution", "&state=TX&stream=water-distribution"],
] as const)("limits Texas Class D owned links to matching state context %s %s", async (state, search, suffix) => {
  const page = await mount({ data: { hasAccess: true } }, "us-texas-class-d-water", state, search);
  try {
    expect(await page.getByRole("link", { name: /^Open / }).getAttribute("href"))
      .toBe("/us-texas-class-d-water?country=US" + suffix);
    expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
  } finally { await page.close(); }
});

it.each([
  ["CT", "I", "&grade=I"],
  ["ME", "II", "&grade=II"],
  ["MA", "III", "&grade=III"],
  ["RI", "IV", "&grade=IV"],
  ["MA", "III&grade=III", ""],
  ["ME", "II&editionGrade=II", ""],
  ["CT", "I&state=MA", ""],
  ["RI", "IV&country=CA", ""],
])("opens an owned %s collection pass with only its valid regional grade %s", async (state, grade, suffix) => {
  const key = "us-ww-collection";
  const query = `?state=${state}&stream=wastewater-collection&grade=${grade}&usProduct=${key}`;
  const page = await mount({ data: { hasAccess: true } }, key, state, query);
  try {
    expect(await page.getByRole("link", { name: /^Open / }).getAttribute("href", { timeout: 4000 }))
      .toBe(`/us/wastewater/collection?state=${state}&tab=practice${suffix}`);
    expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
  } finally { await page.close(); }
});
