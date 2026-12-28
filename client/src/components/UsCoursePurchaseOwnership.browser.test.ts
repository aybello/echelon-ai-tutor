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
      import {QueryClient,QueryClientProvider,onlineManager} from '@tanstack/react-query';
      const client=new QueryClient();
      if(window.__ownership.cachedDenial){
        client.setQueryData(['access',window.__product],{hasAccess:false});
        onlineManager.setOnline(!window.__ownership.offline);
        window.__reconnect=()=>onlineManager.setOnline(true);
      }
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><Purchase courseKey={window.__product} stateCode={window.__state} /></QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-ownership-transport", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", resolveDir: process.cwd(), contents: `
        import React from 'react';
        import {useQuery} from '@tanstack/react-query';
        export const trpc={stripe:{
          checkAccess:{useQuery:({examType,accessToken}, options)=>{
            window.__proof=accessToken;
            if(window.__ownership.tokenOwner) return {data:{hasAccess:accessToken==='synthetic-owner'}};
            if(window.__ownership.cachedDenial){
              return useQuery({...options,queryKey:['access',examType],queryFn:()=>new Promise(resolve=>{window.__finish=resolve})});
            }
            const [value,setValue]=React.useState(window.__ownership);
            window.__resolveOwnership=setValue;
            return {...value,refetch:()=>{window.__retries++;setValue({data:{hasAccess:!!window.__ownership.confirmAfterConflict},isLoading:false,isError:false});}};
          }},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:window.__product}]},isLoading:false,isError:false})},
          createCheckoutSession:{useMutation:options=>({isPending:false,mutate:input=>{
            window.__calls.push(input);
            if(window.__ownership.conflict) options.onError({data:{code:'CONFLICT'}},input);
          }})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(ownership: unknown, product = "tx-water-c-distribution", state?: string, search = "", token?: string) {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto("https://ownership.echelon.test/us/courses" + search);
  await page.evaluate(value => { Object.assign(window, value); },
    { __ownership: ownership, __product: product, __state: state, __calls: [], __retries: 0 });
  if (token) await page.evaluate(value => localStorage.setItem("echelon_access_token", value), token);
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
  it.each([true, false])("rechecks US ownership after a conflict, confirmed: %s", async confirmAfterConflict => {
    const page = await mount({ data: { hasAccess: false }, conflict: true, confirmAfterConflict });
    try {
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.click();
      expect(await page.evaluate(() => (window as any).__retries)).toBe(1);
      if (confirmAfterConflict) {
        await page.getByRole("link", { name: /^Open / }).waitFor({ timeout: 4000 });
        expect(await buy.count()).toBe(0);
      } else {
        await page.getByText(/Checkout could not open/).waitFor({ timeout: 4000 });
        expect(await page.getByRole("link", { name: /^Open / }).count()).toBe(0);
      }
      expect(await page.evaluate(() => (window as any).__calls.length)).toBe(1);
    } finally { await page.close(); }
  });

  it("checks the saved US pass token and keeps it out of the course link", async () => {
    const page = await mount({ tokenOwner: true }, undefined, "TX", "", "synthetic-owner");
    try {
      await page.locator("#root > *").first().waitFor({ state: "attached" });
      expect(await page.evaluate(() => (window as any).__proof)).toBe("synthetic-owner");
      const open = page.getByRole("link", { name: /^Open / });
      expect(await open.getAttribute("href")).not.toContain("synthetic-owner");
      expect(await page.getByRole("button", { name: /Buy course pass/ }).count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });

  it.each(["treatment", "collection"])("uses only verified sessions for the %s study pass", async stream => {
    const key = "us-ww-" + stream;
    const page = await mount({ data: { hasAccess: false } }, key, "NY", `?state=NY&stream=wastewater-${stream}&usProduct=${key}`, "synthetic-other");
    try {
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      expect(await page.evaluate(() => (window as any).__proof)).toBeUndefined();
      const [call] = await page.evaluate(() => (window as any).__calls);
      expect(call.productKey).toBe(key);
      expect(call).not.toHaveProperty("accessToken");
    } finally { await page.close(); }
  });

  it.each(["valid", "oversized", "blank"])("sends only a bounded %s token for the US offer", async kind => {
    const token = kind === "valid" ? "synthetic-other" : kind === "blank" ? "  " : "é".repeat(4100);
    const page = await mount({ data: { hasAccess: false } }, undefined, "TX", "", token);
    try {
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      const expected = kind === "valid" ? token : undefined;
      expect(await page.evaluate(() => (window as any).__proof)).toBe(expected);
      const [call] = await page.evaluate(() => (window as any).__calls);
      expect(call.accessToken).toBe(expected);
      expect(JSON.stringify(call.analyticsContext ?? {})).not.toContain(token);
    } finally { await page.close(); }
  });
  it.each([false, true])("rechecks a cached denial before checkout (offline at first: %s)", async offline => {
    const page = await mount({ cachedDenial: true, offline });
    try {
      const buy = page.getByRole("button", { name: /Buy course pass/ });
      await buy.waitFor();
      expect(await buy.isDisabled()).toBe(true);
      await buy.evaluate(button => (button as HTMLButtonElement).click());
      if (offline) await page.evaluate(() => (window as any).__reconnect());
      await page.waitForFunction(() => !!(window as any).__finish);
      expect(await buy.isDisabled()).toBe(true);
      await page.evaluate(() => (window as any).__finish({ hasAccess: true }));
      await page.getByRole("link", { name: /^Open / }).waitFor();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });

  it.each([{}, { hasAccess: false, isOwner: true }, { hasAccess: false, recoveryOwner: "prior" }])(
    "requires a complete and consistent response before offering checkout %j", async data => {
      const page = await mount({ data });
      try {
        const buy = page.getByRole("button", { name: /Buy course pass/ });
        await buy.waitFor();
        expect(await buy.isDisabled()).toBe(true);
        await page.getByRole("button", { name: "Check access again" }).click();
        await expect.poll(() => buy.isEnabled()).toBe(true);
        expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      } finally { await page.close(); }
    },
  );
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
