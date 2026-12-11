import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import Partnerships from './client/src/pages/Partnerships';
      createRoot(document.getElementById('root')).render(<Partnerships />);
    ` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-partnership", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/lib\/trpc|@\/_core\/hooks\/useAuth|@\/hooks\/usePageMeta|@\/components\/(?:LandingNav|TrainingShowcase))$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents:
        args.path === "@/lib/trpc" ? `export const trpc={contact:{partnership:{useMutation:()=>({mutateAsync:async()=>{window.__submissions++;return {success:true,receiptId:1}}})}}};`
        : args.path.includes("useAuth") ? "export const useAuth=()=>({isAuthenticated:false});"
        : args.path.includes("usePageMeta") ? "export const usePageMeta=()=>{};"
        : "export default ()=>null;",
      }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });

describe("Partnership inquiry accessible labels", () => {
  it.each([320, 390, 1280])("names every real control and focuses it by its visible label at %ipx", async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(1500);
    await page.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><html><body><div id="root"></div><script>window.__submissions=0</script></body></html>' })
      : route.abort("blockedbyclient"));
    try {
      await page.goto("https://partnership.echelon.test/partnerships");
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: "Send Partnership Inquiry", exact: true }).waitFor();
      for (const label of ["Your Name *", "Organization *", "Work Email *", "Partnership Type", "Message *"]) {
        const field = page.getByLabel(label, { exact: true });
        expect(await field.count(), `${label} must programmatically name one field`).toBe(1);
        await page.locator("label").filter({ hasText: label }).click();
        expect(await field.evaluate(element => document.activeElement === element), `${label} click must focus its field`).toBe(true);
      }
      await page.getByLabel("Your Name *", { exact: true }).fill("Synthetic Owner");
      await page.getByLabel("Organization *", { exact: true }).fill("Synthetic Utility");
      await page.getByLabel("Work Email *", { exact: true }).fill("owner@echelon.test");
      await page.getByLabel("Partnership Type", { exact: true }).selectOption("Municipal Utility");
      await page.getByLabel("Message *", { exact: true }).fill("Synthetic unsubmitted inquiry for accessibility testing.");
      expect(await page.evaluate(() => (window as any).__submissions)).toBe(0);
      expect(await page.locator('label[aria-hidden="true"] input[name="website"][tabindex="-1"]').count()).toBe(1);
    } finally { await page.close(); }
  }, 15000);
});
