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
      builder.onResolve({ filter: /^@\/lib\/trpc$|^wouter$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => args.path === "wouter"
        ? { loader: "tsx", resolveDir: process.cwd(), contents: `import React from 'react'; export const Link=({href,children,...props})=><a href={href} {...props}>{children}</a>;` }
        : { loader: "js", contents: `
        export const trpc={stripe:{
          checkAccess:{useQuery:()=>({data:{hasAccess:Boolean(window.__owned)}})},
          getCommercialAvailability:{useQuery:()=>({data:{products:[{key:window.__key}]},isLoading:false,isError:false,refetch(){}})},
          createCheckoutSession:{useMutation:(options)=>({isPending:false,mutate:(input)=>{window.__calls.push(input);options.onError();}})}
        }};` });
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(width: number, key = "tx-water-c-distribution", search = "?state=TX") {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><div id="root"></div>' }) : route.abort());
  await page.goto(`https://commerce.echelon.test/tx-water-c-distribution${search}`);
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

  it("renders nothing for a course that is not a released US course pass", async () => {
    const page = await mount(390, "class1-water");
    try { expect(await page.getByRole("button", { name: "Unlock all questions" }).count()).toBe(0); }
    finally { await page.close(); }
  });
});
