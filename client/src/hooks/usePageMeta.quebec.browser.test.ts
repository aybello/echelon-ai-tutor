import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { injectQuebecPreparationIntoTemplate } from "../../../server/pageSsr";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {usePageMeta} from './client/src/hooks/usePageMeta';
      function App(){usePageMeta({title:'Québec',description:'En préparation.',locale:'fr',noindex:!window.location.search.includes('active=1')});return <p id="mounted">En préparation.</p>}
      createRoot(document.getElementById('root')).render(<App/>);
    ` },
    plugins: [{ name: "location-only", setup(b) {
      b.onResolve({filter:/^wouter$/},()=>({path:"wouter",namespace:"fixture"}));
      b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:"export const useLocation=()=>[window.location.pathname,()=>{}];"}));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch(process.env.ECHELON_SYSTEM_CHROMIUM === "1"
    ? { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] } : {});
}, 30000);
afterAll(async () => { await browser?.close(); });

describe("staged Quebec metadata after React mounts", () => {
  for (const host of ["echeloninstitute.ca", "www.echeloninstitute.ca", "echelonpass.com"]) {
    it(`matches the initial noindex/follow response on ${host}`, async () => {
      const page = await browser.newPage();
      const html = injectQuebecPreparationIntoTemplate('<html lang="en"><head><title>Default</title></head><body><div id="root"></div></body></html>', host);
      await page.route("**/*",route=>route.fulfill({status:200,contentType:"text/html",headers:{"X-Robots-Tag":"noindex, follow"},body:html}));
      const response = await page.goto(`https://${host}/quebec`);
      expect(response?.headers()["x-robots-tag"]).toBe("noindex, follow");
      await page.addScriptTag({content:script});
      await page.waitForFunction(()=>document.title==="Québec | Echelon Institute");
      expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, follow");
      expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca/quebec");
      expect(await page.locator('meta[property="og:url"]').getAttribute("content")).toBe("https://echeloninstitute.ca/quebec");
      expect(await page.locator('html').getAttribute("lang")).toBe("fr-CA");
      await page.close();
    });
  }
  for (const path of ["/account", "/quebec/pratique/qc-opa"]) {
    it(`keeps ${path} blocked without a canonical`, async () => {
      const page = await browser.newPage();
      await page.route("**/*",route=>route.fulfill({status:200,contentType:"text/html",body:'<html><head></head><body><div id="root"></div></body></html>'}));
      await page.goto(`https://echeloninstitute.ca${path}`);
      await page.addScriptTag({content:script});
      await page.waitForFunction(()=>document.title==="Québec | Echelon Institute");
      expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, nofollow");
      expect(await page.locator('link[rel="canonical"]').count()).toBe(0);
      await page.close();
    });
  }
});


describe("active Quebec metadata after React mounts", () => {
  for (const host of ["echeloninstitute.ca", "www.echeloninstitute.ca", "echelonpass.com", "www.echelonpass.com"]) {
    it(`indexes the French landing only on the Canadian site: ${host}`, async () => {
      const page = await browser.newPage();
      await page.route("**/*", route => route.fulfill({status:200,contentType:"text/html",body:'<html lang="en"><head><title>Default</title></head><body><div id="root"></div></body></html>'}));
      await page.goto(`https://${host}/quebec?active=1`);
      await page.addScriptTag({content:script});
      await page.waitForFunction(()=>document.title==="Québec | Echelon Institute");
      expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe(host.includes("echelonpass") ? "noindex, follow" : "index, follow");
      expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca/quebec");
      expect(await page.locator('html').getAttribute("lang")).toBe("fr-CA");
      await page.close();
    });
  }
});
