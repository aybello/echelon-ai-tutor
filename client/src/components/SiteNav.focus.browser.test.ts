import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";

let browser: Browser;
let script: string;
// Include the production layers that change header geometry and menu visibility.
const css = [
  "client/src/styles/FullSiteRedesign.css",
  "client/src/index.css",
  "client/src/mobile-layout-repairs.css",
  "client/src/components/StudyWorkspace.css",
  "client/src/components/USPageLayout.css",
].map(path => readFileSync(path, "utf8").replace(/^@import.*$/gm, "")).join("\n");

beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import SiteNav from './client/src/components/SiteNav';
      import { SiteLanguageProvider } from './client/src/lib/siteLanguage';
      const root = createRoot(document.getElementById('root'));
      window.renderFixture = (path = '/formulas-water1', show = true) => root.render(<>
        <a href='/before' id='before'>Before header</a>
        {show && <SiteLanguageProvider initial="en"><SiteNav currentPath={path} /></SiteLanguageProvider>}
        <main><button id='behind'>Page button</button><a href='/after' id='after'>Page link</a></main>
      </>);
      window.renderFixture(location.pathname === "/" ? undefined : location.pathname);` },
    plugins: [{ name: "mock-services", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents: args.path.endsWith("useAuth")
        ? "export const useAuth=()=>({user:null,isAuthenticated:false})"
        : "export const trpc={dashboardAuth:{me:{useQuery:()=>({data:null})}}}" }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(check: (page: Page) => Promise<void>, shellClass = "", path = "/") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: `<html><head><style>*{box-sizing:border-box}body{margin:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}${css}</style></head><body><div class="${shellClass}"><div id="root"></div></div><script>${script}</script></body></html>` })
    : route.abort());
  try {
    await page.goto("https://navigation.example.test" + path);
    await page.locator(".echelon-menu-button").waitFor();
    await check(page);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}

it("contains forward and backward focus, including programmatic focus, until Escape", async () => {
  await fixture(async page => {
    const trigger = page.locator(".echelon-menu-button");
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Explore Echelon" });
    const close = dialog.getByRole("button", { name: "Close navigation menu" });
    expect(await dialog.getAttribute("aria-modal")).toBe("true");
    expect(await close.evaluate(el => el === document.activeElement)).toBe(true);
    const last = dialog.getByRole("button", { name: "Français" });
    await page.keyboard.press("Shift+Tab");
    expect(await last.evaluate(el => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Tab");
    expect(await close.evaluate(el => el === document.activeElement)).toBe(true);
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    }
    await page.locator("#behind").evaluate((el: HTMLElement) => el.focus());
    expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    expect(await page.locator(".echelon-course-bar").getAttribute("inert")).not.toBeNull();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-menu-button"));
    expect(await trigger.getAttribute("aria-expanded")).toBe("false");
    await page.locator("#behind").focus();
    expect(await page.locator("#behind").evaluate(el => el === document.activeElement)).toBe(true);
  });
});

it.each(["", "echelon-system-shell", "us-page"])("disables global navigation pointer and focus interactions while the dialog is open (%s)", async shell => {
  await fixture(async page => {
    const trigger = page.locator(".echelon-menu-button");
    const nav = page.locator(".echelon-global-nav");
    const action = page.locator(".echelon-global-nav .echelon-account-link");
    await action.evaluate(el => el.addEventListener("click", event => { event.preventDefault(); (window as any).navClicks = ((window as any).navClicks || 0) + 1; }));
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Explore Echelon" });
    expect(await nav.getAttribute("inert")).not.toBeNull();
    expect(await dialog.evaluate(el => !!el.closest("[inert]"))).toBe(false);
    const cdp = await page.context().newCDPSession(page);
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: ".echelon-account-link" });
    const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId });
    expect(nodes[0].ignored).toBe(true);
    await cdp.detach();
    const box = await action.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + 2);
    expect(await page.evaluate(() => (window as any).navClicks || 0)).toBe(0);
    await dialog.getByRole("button", { name: "Close navigation menu" }).focus();
    await action.evaluate((el: HTMLElement) => el.focus());
    expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-menu-button"));
    expect(await nav.getAttribute("inert")).toBeNull();
    await action.click();
    expect(await page.evaluate(() => (window as any).navClicks)).toBe(1);
    await action.focus();
    expect(await action.evaluate(el => el === document.activeElement)).toBe(true);
  }, shell);
});

it.each(["", "echelon-system-shell", "us-page"])("keeps a desktop learning menu open on same-layout resizes and closes it when entering desktop from mobile (%s)", async shell => {
  await fixture(async page => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const desktopLinks = page.locator(".echelon-desktop-links");
    expect(await desktopLinks.isVisible()).toBe(true);
    const trigger = page.locator(".echelon-menu-button");
    expect(await trigger.isVisible()).toBe(true);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Explore Echelon" });
    const close = dialog.getByRole("button", { name: "Close navigation menu" });
    await close.focus();
    await page.evaluate(() => { (window as any).resizeCount = 0; window.addEventListener("resize", () => (window as any).resizeCount++); });
    const resize = async (width: number, height: number, count: number) => {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(expected => (window as any).resizeCount >= expected, count);
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    };
    for (const [width, height, count] of [[1280, 900, 1], [1440, 850, 2], [390, 844, 3], [400, 844, 4]]) {
      await resize(width, height, count);
      expect(await desktopLinks.isVisible()).toBe(width >= 1280);
      expect(await dialog.isVisible()).toBe(true);
      expect(await close.evaluate(el => el === document.activeElement)).toBe(true);
      expect(await page.locator(".echelon-global-nav").getAttribute("inert")).not.toBeNull();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    }
    await resize(1440, 900, 5);
    await dialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-brand"));
    expect(await desktopLinks.isVisible()).toBe(true);
    expect(await page.locator(".echelon-global-nav").getAttribute("inert")).toBeNull();
  }, shell);
});

it.each(["", "echelon-system-shell", "us-page"])("moves focus to visible desktop navigation after resizing an open learning menu (%s)", async shell => {
  await fixture(async page => {
    const trigger = page.locator(".echelon-menu-button");
    await trigger.click();
    await page.getByRole("dialog").getByRole("button", { name: "Close navigation menu" }).focus();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("dialog").waitFor({ state: "detached" });
    const brand = page.locator(".echelon-global-nav .echelon-brand");
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-brand"));
    expect(await brand.isVisible()).toBe(true);
    expect(await brand.evaluate(el => el === document.activeElement)).toBe(true);
    expect(await page.locator(".echelon-global-nav").getAttribute("inert")).toBeNull();
    // StudyWorkspace.css keeps the trigger visible on desktop; do not use it as the breakpoint.
    expect(await trigger.isVisible()).toBe(true);
    expect(await page.locator(".echelon-desktop-links").isVisible()).toBe(true);
  }, shell);
});

it("restores focus after close and backdrop, and releases resources on route change, resize and unmount", async () => {
  await fixture(async page => {
    const trigger = page.locator(".echelon-menu-button");
    await page.evaluate(() => { document.body.style.overflow = "auto"; });
    await trigger.click();
    await page.getByRole("dialog").getByRole("button", { name: "Close navigation menu" }).click();
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-menu-button"));
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("auto");
    await trigger.click();
    await page.locator(".echelon-menu-backdrop").click({ position: { x: 5, y: 500 } });
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-menu-button"));
    await trigger.click();
    await page.evaluate(() => (window as any).renderFixture('/teams'));
    await page.getByRole("dialog").waitFor({ state: "detached" });
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("auto");
    await trigger.click();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.setViewportSize({ width: 390, height: 844 });
    await trigger.click();
    await page.evaluate(() => (window as any).renderFixture('/teams', false));
    await page.locator(".echelon-site-header").waitFor({ state: "detached" });
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("auto");
    await page.locator("#behind").focus();
    expect(await page.locator("#behind").evaluate(el => el === document.activeElement)).toBe(true);
  });
});

for (const [path, state] of [["/us/jobs", "TX"], ["/us/courses", "WA"]]) {
  for (const width of [320, 1440]) {
    it(`preserves ${state} course finder and pricing when switching EN → FR → EN at ${width}px`, async () => {
      const query = `?state=${state}&stream=water-treatment`;
      await fixture(async page => {
        await page.setViewportSize({ width, height: 750 });
        const phone = width === 320;
        if (phone) await page.getByRole("button", { name: "Open navigation menu" }).click();
        const scope = page.locator(phone ? ".echelon-mobile-menu" : ".echelon-global-nav");
        const pricing = scope.locator(phone ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link");
        for (const lang of ["en", "fr", "en"]) {
          await scope.locator(`button[lang="${lang}"]`).click();
          const finder = scope.getByRole("link", { name: lang === "en" ? "Find my course" : "Trouver mon cours" });
          expect(await finder.getAttribute("href")).toBe("/us/courses" + query);
          expect(await pricing.textContent()).toBe(lang === "en" ? "Pricing" : "Tarifs");
          expect(await pricing.getAttribute("href")).toBe("/us/courses" + query + "#course-prices");
          expect(await scope.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        }
      }, "", path + query);
    });
  }
}

it("keeps expanded actions reachable at a 160 CSS pixel viewport (320 px at double zoom)", async () => {
  await fixture(async page => {
    await page.setViewportSize({ width: 160, height: 350 });
    const menu = page.locator(".echelon-menu-button");
    await menu.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    for (const summary of await dialog.locator("summary").all()) {
      await summary.focus();
      await page.keyboard.press("Enter");
    }
    await dialog.getByRole("button", { name: "Français" }).click();
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await dialog.evaluate(el => el.getBoundingClientRect().left)).toBeGreaterThanOrEqual(0);
    expect(await menu.evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(160);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.classList.contains("echelon-menu-button"));
  }, "echelon-system-shell", "/jobs");
});

it("keeps French desktop actions from overlapping navigation", async () => {
  await fixture(async page => {
    for (const width of [1161, 1280, 1360, 1440]) {
      await page.setViewportSize({ width, height: 840 });
      await page.locator('.echelon-global-nav button[lang="fr"]').click();
      const gaps = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const links = document.querySelector(".echelon-desktop-links")!;
        return [links.firstElementChild!.getBoundingClientRect().left - rect(".echelon-brand").right,
          rect(".echelon-nav-actions").left - links.lastElementChild!.getBoundingClientRect().right];
      });
      expect(Math.min(...gaps), `width ${width}`).toBeGreaterThanOrEqual(0);
    }
  }, "echelon-system-shell", "/jobs");
});

it("retains Québec certificates in the finder and pricing when the visitor changes language", async () => {
  await fixture(async page => {
    await page.locator(".echelon-menu-button").click();
    const dialog = page.getByRole("dialog");
    for (const lang of ["fr", "en"]) {
      await dialog.locator(`button[lang="${lang}"]`).click();
      expect(await dialog.locator(".echelon-mobile-finder").getAttribute("href")).toBe("/quebec#qc-certificats");
      expect(await dialog.locator(".echelon-mobile-pricing-link").getAttribute("href")).toBe("/quebec#qc-certificats");
      expect(await dialog.locator(".echelon-mobile-pricing-link").textContent()).toBe(lang === "fr" ? "Tarifs" : "Pricing");
    }
  }, "echelon-system-shell", "/quebec");
});
