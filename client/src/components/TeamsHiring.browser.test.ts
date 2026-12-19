import { build } from "esbuild";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let script: string;
let css: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outdir: "out",
    alias: { "@": process.cwd() + "/client/src" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { TeamsHiring } from "./client/src/components/TeamsHiring";
      import { SiteLanguageProvider } from "./client/src/lib/siteLanguage";
      import "./client/src/styles/TeamsRedesign.css";
      createRoot(document.body.appendChild(document.createElement("div"))).render(
        <SiteLanguageProvider><div className="teams-redesign teams-redesign--public">
          <main className="teams-redesign__content"><TeamsHiring /></main>
        </div></SiteLanguageProvider>
      );
    ` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
}, 20000);
afterAll(async () => browser?.close());

it.each(["en-CA", "fr-CA"])("keeps the hiring sample local and keyboard accessible in %s", async locale => {
  const page = await browser.newPage({ locale, viewport: { width: 320, height: 840 } });
  const requests: string[] = [];
  try {
    await page.route("**/*", route => { requests.push(route.request().url()); return route.abort(); });
    await page.setContent("<!doctype html><style>*{box-sizing:border-box} body{margin:0}</style><body></body>");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    const section = page.locator("#hiring");
    expect(await section.getByRole("link").getAttribute("href")).toBe("/team?view=hiring");
    const copy = await section.innerText();
    expect(copy).toContain(locale === "fr-CA" ? "quota" : "separate Hiring allowance");
    expect(copy).toContain("Flex");
    expect(copy).toMatch(/80\s*%/);
    const prompts = new Set<string>();
    for (const button of await section.getByRole("button").all()) {
      await button.press("Enter");
      expect(await button.getAttribute("aria-pressed")).toBe("true");
      expect(await section.locator('[aria-pressed="true"]').count()).toBe(1);
      prompts.add(await section.locator('[aria-live="polite"]').innerText());
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
    expect(prompts.size).toBe(3);
    expect(requests).toEqual([]);
  } finally { await page.close(); }
}, 12000);
