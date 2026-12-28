import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

// The offer opens over a quiz that keeps its own state. The harness stands in
// for that quiz with a counter and a chosen answer, so the test can prove that
// opening and closing the offer leaves them exactly as they were.
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React, {useState} from 'react'; import {createRoot} from 'react-dom/client';
      import UsQuizOffer from './client/src/components/UsQuizOffer';
      function Quiz(){
        const [answered,setAnswered]=useState(3); const [choice,setChoice]=useState('B');
        React.useEffect(()=>{window.__mounts=(window.__mounts||0)+1},[]);
        return <main>
          <p data-quiz-state>{answered} answered · choice {choice}</p>
          <button type="button" onClick={()=>setAnswered(answered+1)}>Answer</button>
          <UsQuizOffer courseKey={window.__key} search={location.search} onOpenChange={open=>window.__open.push(open)} />
        </main>;
      }
      createRoot(document.getElementById('root')).render(<Quiz />); window.__rendered=true;` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline", setup(builder) {
      // Bundle the real router so language hooks observe the fixture's URL.
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>({data:{hasAccess:Boolean(window.__owned)}})},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:window.__key}]},isLoading:false,isError:false,refetch(){}})},
          createCheckoutSession:{useMutation:(options)=>({isPending:false,mutate:(input)=>{window.__calls.push(input);options.onError();}})}
        }};` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(width: number, key = "tx-water-c-distribution", search = "?state=TX",
  address = "https://commerce.echelon.test/tx-water-c-distribution") {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto(address + search);
  await page.evaluate(key => Object.assign(window, { __key: key, __calls: [], __open: [] }), key);
  await page.addScriptTag({ content: script });
  await page.waitForFunction(() => Boolean((window as any).__rendered));
  return page;
}

describe("US in-quiz course offer", { timeout: 20000 }, () => {
  for (const width of [320, 390, 1280]) it(`opens over the quiz, closes back to the same place and returns focus at ${width}px`, async () => {
    const page = await mount(width);
    try {
      await page.getByRole("button", { name: "Answer" }).click();
      const unlock = page.getByRole("button", { name: "Unlock all questions" });
      await unlock.click();
      const dialog = page.getByRole("dialog", { name: /Unlock/ });
      await dialog.waitFor();
      // Opening the offer starts no checkout.
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
      expect(await dialog.getByRole("button", { name: "Buy course pass · US$129" }).isEnabled()).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const box = await dialog.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(await dialog.getByRole("link", { name: "See full course details" }).getAttribute("href"))
        .toBe("/us/courses?country=US&state=TX&stream=water-distribution&usProduct=tx-water-c-distribution#course-prices");

      await dialog.getByRole("button", { name: "Back to my free quiz" }).click();
      await dialog.waitFor({ state: "detached" });
      expect(await page.locator("[data-quiz-state]").innerText()).toBe("4 answered · choice B");
      expect(await page.evaluate(() => (window as any).__mounts)).toBe(1);
      // Focus comes back once the closing animation ends.
      await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim()), { timeout: 2000 }).toBe("Unlock all questions");
      expect(await page.evaluate(() => (window as any).__open)).toEqual([true, false]);
    } finally { await page.close(); }
  });

  it("closes with Escape without touching the quiz", async () => {
    const page = await mount(390);
    try {
      await page.getByRole("button", { name: "Unlock all questions" }).click();
      await page.getByRole("dialog").waitFor();
      // Keyboard focus moves into the offer when it opens.
      await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[role=dialog]")))).toBe(true);
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect(await page.locator("[data-quiz-state]").innerText()).toBe("3 answered · choice B");
      // Focus comes back once the closing animation ends.
      await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim()), { timeout: 2000 }).toBe("Unlock all questions");
    } finally { await page.close(); }
  });

  it("records the quiz as the source and starts one checkout for this course only", async () => {
    const page = await mount(390);
    try {
      await page.getByRole("button", { name: "Unlock all questions" }).click();
      const buy = page.getByRole("dialog").getByRole("button", { name: "Buy course pass · US$129" });
      await buy.click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([{ productKey: "tx-water-c-distribution", utmSource: "us-quiz-offer" }]);
      expect(await page.getByRole("dialog").getByRole("alert").innerText()).toContain("Please try again");
    } finally { await page.close(); }
  });

  it.each([
    ["MD", "abc-water-treatment", 390],
    ["NH", "abc-water-treatment", 1280],
    ["NH", "abc-water-distribution", 390],
    ["VA", "abc-water-distribution", 1280],
  ] as const)("retains %s when unlocking the %s quiz without a referrer", async (state, key, width) => {
    const page = await mount(width, key, "?country=US&state=" + state, "https://echelonpass.com/us/practice/" + key);
    try {
      expect(await page.evaluate(() => document.referrer)).toBe("");
      await page.getByRole("button", { name: "Unlock all questions" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Buy course pass · US$129" }).click();
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([
        { productKey: key, utmSource: "us-quiz-offer", studyState: state },
      ]);
      expect(await dialog.locator("[data-course-fit]").innerText()).not.toContain("Select a state");
    } finally { await page.close(); }
  });

  it.each(["?country=US&state=VA", "?country=US&state=MD&state=NH"])(
    "does not attach a guide for an unrelated or ambiguous treatment route %s", async search => {
      const key = "abc-water-treatment";
      const page = await mount(390, key, search, "https://echelonpass.com/us/practice/" + key);
      try {
        await page.getByRole("button", { name: "Unlock all questions" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Buy course pass · US$129" }).click();
        expect(await page.evaluate(() => (window as any).__calls)).toEqual([
          { productKey: key, utmSource: "us-quiz-offer" },
        ]);
      } finally { await page.close(); }
    },
  );

  it.each([
    ["ny-water-treatment", "IA", 390],
    ["ny-water-distribution", "D", 1280],
  ] as const)("keeps the owned New York %s grade in the quiz dialog", async (key, grade, width) => {
    const path = "/us/practice/" + key;
    const page = await mount(width, key, "?country=US&state=NY&grade=" + grade + "&token=ignored", "https://echelonpass.com" + path);
    try {
      await page.evaluate(() => Object.assign(window, { __owned: true }));
      await page.getByRole("button", { name: "Unlock all questions" }).click();
      const dialog = page.getByRole("dialog");
      expect(await dialog.getByRole("link", { name: /^Open / }).getAttribute("href"))
        .toBe(path + "?country=US&state=NY&grade=" + grade);
      expect(await dialog.getByRole("link", { name: "See full course details" }).getAttribute("href"))
        .toBe("/us/courses?country=US&state=NY&stream=" + key.slice(3) + "&usProduct=" + key + "&grade=" + grade + "#course-prices");
      expect(await page.evaluate(() => (window as any).__calls)).toEqual([]);
    } finally { await page.close(); }
  });

  it("renders nothing for a course that is not a released US course pass", async () => {
    const page = await mount(390, "class1-water");
    try { expect(await page.getByRole("button", { name: "Unlock all questions" }).count()).toBe(0); }
    finally { await page.close(); }
  });
});
