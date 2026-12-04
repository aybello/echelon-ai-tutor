import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { resolve } from "node:path";

let browser: Browser;
beforeAll(async () => { browser = await chromium.launch({ headless: true, args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"] }); });
afterAll(async () => { await browser?.close(); });

async function sanitizeInBrowser(input: string, templates = false) {
  const page = await browser.newPage();
  await page.route("**/*", route => route.abort());
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ path: resolve("node_modules/dompurify/dist/purify.js") });
  const result = await page.evaluate(({ input, templates }) => {
    const purifier = (window as unknown as { DOMPurify: { version: string; sanitize: (input: string, options?: Record<string, boolean>) => string } }).DOMPurify;
    const clean = purifier.sanitize(input, templates ? { SAFE_FOR_TEMPLATES: true } : undefined);
    const host = document.createElement("div");
    host.innerHTML = clean;
    return { version: purifier.version, clean, text: host.textContent, html: host.innerHTML, unsafe: !!host.querySelector("script,[onerror],[onload],[onclick],[href^='javascript:']") };
  }, { input, templates });
  await page.close();
  return result;
}

describe("DOMPurify patched runtime security", () => {
  it("loads the actual patched dependency", async () => {
    expect((await sanitizeInBrowser("<p>Study safely.</p>")).version).toBe("3.5.0");
  });

  it("preserves normal blog and lesson headings, lists and tables under the existing default configuration", async () => {
    const result = await sanitizeInBrowser("<h2>Water treatment</h2><p>Practise <strong>daily</strong>.</p><ul><li>Screening</li></ul><table><tr><td>Flow</td><td>25 L/s</td></tr></table>");
    expect(result.html).toContain("<h2>Water treatment</h2>");
    expect(result.html).toContain("<strong>daily</strong>");
    expect(result.html).toContain("<li>Screening</li>");
    expect(result.html).toContain("<td>25 L/s</td>");
    expect(result.unsafe).toBe(false);
  });

  it("removes scripts, handler attributes and javascript URLs under the app's default configuration", async () => {
    const result = await sanitizeInBrowser('<p onclick="bad()">Safe text</p><script>bad()</script><img src="x" onerror="bad()"><a href="javascript:bad()">Read</a>');
    expect(result.unsafe).toBe(false);
    expect(result.text).toContain("Safe text");
    expect(result.clean).not.toMatch(/<script|onerror=|onclick=|javascript:/i);
  });

  it.each([
    "<form><div>{</form><form>{constructor.constructor('alert(1)')()}</form>}",
    "<b><i>}<x></x>}{</i>{constructor.constructor('alert(1)')()}</b>}",
  ])("does not reassemble a live template expression after reparsing the advisory shape", async input => {
    const result = await sanitizeInBrowser(input, true);
    expect(result.clean).not.toMatch(/\{\{|\}\}/);
    expect(result.text).not.toMatch(/\{\{|\}\}/);
    expect(result.unsafe).toBe(false);
  });
});
