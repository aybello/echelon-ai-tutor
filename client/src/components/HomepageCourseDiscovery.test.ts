import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let css: string;

beforeAll(async () => {
  // Bundle the actual wrapper, CourseFinder, registry and wouter. No app server,
  // auth providers, service credentials, requests or database are needed.
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    outfile: "homepage-course-discovery-harness.js",
    alias: {
      "@": `${process.cwd()}/client/src`,
      "@shared": `${process.cwd()}/shared`,
    },
    define: { "process.env.NODE_ENV": '"test"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import HomepageCourseDiscovery from './client/src/components/HomepageCourseDiscovery';
        import CourseFinder from './client/src/components/CourseFinder';
        import { SiteLanguageProvider } from './client/src/lib/siteLanguage';
        window.selections = [];
        window.provinceSelections = [];
        const Component = window.baseline ? CourseFinder : HomepageCourseDiscovery;
        createRoot(document.getElementById('root')).render(
          <SiteLanguageProvider initial={window.language}>
            <Component initialProvince={window.initialProvince}
              onProvinceSelected={province => window.provinceSelections.push(province)}
              onCourseSelected={selection => window.selections.push(selection)} />
          </SiteLanguageProvider>
        );
      `,
    },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => {
  await browser?.close();
});

async function render({
  width = 1280,
  search = "",
  initialProvince = null,
  baseline = false,
  language = "en",
}: {
  width?: number;
  search?: string;
  initialProvince?: string | null;
  baseline?: boolean;
  language?: "en" | "fr";
} = {}) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  page.on("pageerror", error => console.error("Discovery render error:", error.message));
  page.setDefaultTimeout(2500);
  await page.route("**/*", route => {
    if (route.request().resourceType() === "document" && route.request().url().startsWith("https://discovery.echelon.test/")) {
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><html><head></head><body><div id="root"></div></body></html>' });
    }
    return route.abort();
  });
  await page.goto(`https://discovery.echelon.test/${search}`);
  await page.evaluate(values => Object.assign(window, values), { baseline, initialProvince, language });
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: script });
  await page.getByLabel("1. Province").waitFor();
  return page;
}

async function selections(page: Page) {
  return page.evaluate(() => (window as unknown as {
    selections: { courseKey: string; examFamily: string }[];
  }).selections);
}

describe("HomepageCourseDiscovery actual render", () => {
  for (const width of [390, 1440]) {
    it(`separates Limited System Surface Water from OIT and opens the matching quiz at ${width}px`, async () => {
      const page = await render({ width, initialProvince: "on" });
      try {
        await page.getByLabel("2. System").selectOption("water-treatment");
        const level = page.getByLabel("3. Level");
        expect(await level.getByRole("option", { name: "Operator-in-Training (OIT)", exact: true }).count()).toBe(1);
        expect(await level.getByRole("option", { name: "Limited System Surface Water", exact: true }).count()).toBe(1);
        await level.selectOption({ label: "Limited System Surface Water" });
        expect(await level.inputValue()).toBe("limited-surface-water");
        expect(await page.locator(".course-finder-result strong").innerText()).toBe("Limited System Surface Water");
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/limited-surface-water?province=ON");
        expect(await page.getByRole("link", { name: "View access plans" }).getAttribute("href")).toBe("/pricing?product=limited-surface-water&province=ON");
        await level.selectOption({ label: "Operator-in-Training (OIT)" });
        expect(await level.inputValue()).toBe("oit");
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/quiz?province=ON");
        await page.goBack();
        expect(await level.inputValue()).toBe("limited-surface-water");
        expect(await level.locator("option:checked").innerText()).toBe("Limited System Surface Water");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      } finally { await page.close(); }
    });
  }

  for (const width of [390, 1440]) {
    it(`defaults to Canada, with one heading and separate trade/team links at ${width}px`, async () => {
      const page = await render({ width, initialProvince: "on" });
      try {
        expect(await page.getByRole("heading", { name: "What’s your trade?", exact: true }).count()).toBe(1);
        // Water starts chosen, and it is the one card that is not a link.
        expect(await page.getByRole("list", { name: "Trades" }).locator('[aria-current="true"]').innerText()).toContain("Water & wastewater");
        const tabs = page.getByRole("tablist", { name: "Exam country" });
        expect(await tabs.getByRole("tab").allTextContents()).toEqual(["Canada", "United States"]);
        expect(await page.getByRole("tab", { name: "Canada", selected: true }).count()).toBe(1);
        const canada = page.getByRole("tabpanel", { name: "Canada", exact: true });
        expect(await canada.isVisible()).toBe(true);
        expect(await page.getByLabel("1. Province").inputValue()).toBe("on");
        expect(await page.getByLabel("2. System").isEnabled()).toBe(true);
        expect(await page.getByLabel("3. Level").isDisabled()).toBe(true);
        expect(await page.getByRole("link", { name: "Looking for a US exam?" }).count()).toBe(0);
        expect(await page.getByRole("link", { name: /Electrician/ }).count()).toBe(1);
        expect(await page.getByRole("link", { name: /Electrician.*Red Seal.*Across Canada/ }).getAttribute("href")).toBe("/courses/electrician-309a");
        expect(await page.getByRole("link", { name: /Machinist.*429A.*Free/ }).getAttribute("href")).toBe("/machinist-429a");
        expect(await canada.locator(".homepage-course-discovery__trade").count()).toBe(2);
        const provinceTop = (await page.getByLabel("1. Province").boundingBox())!.y;
        for (const link of await canada.locator(".homepage-course-discovery__trade").all()) {
          expect((await link.boundingBox())!.y).toBeLessThan(provinceTop);
        }
        expect((await page.locator(".homepage-course-discovery__trade").allTextContents()).join(' ')).not.toMatch(/games/i);
        const employerLane = page.locator(".homepage-course-discovery__team");
        expect(await employerLane.getByRole("link").count()).toBe(1);
        expect(await employerLane.getByRole("link", { name: "Training a team?" }).getAttribute("href")).toBe("/teams");
        expect(await employerLane.locator('a[href*="pricing"], a[href*="individual"]').count()).toBe(0);
        const selectedTab = page.getByRole("tab", { name: "Canada" });
        expect(await selectedTab.evaluate(el => getComputedStyle(el).backgroundColor)).toBe("rgb(23, 87, 184)");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        const tabControls = await selectedTab.getAttribute("aria-controls");
        expect(await canada.getAttribute("id")).toBe(tabControls);
      } finally {
        await page.close();
      }
    });
  }

  it("supports keyboard country tabs with the same three-step selector", async () => {
    const page = await render({ search: "?province=BC&track=water-treatment&product=wpi-class1-water&utm_source=fixture" });
    try {
      const originalUrl = page.url();
      await page.getByRole("tab", { name: "Canada" }).focus();
      await page.keyboard.press("End");
      const usTab = page.getByRole("tab", { name: "United States", selected: true });
      expect(await usTab.evaluate(el => el === document.activeElement)).toBe(true);
      const us = page.getByRole("tabpanel", { name: "United States", exact: true });
      expect(await us.isVisible()).toBe(true);
      expect(await us.getAttribute("id")).toBe(await usTab.getAttribute("aria-controls"));
      expect(await us.getByRole("combobox").count()).toBe(3);
      expect(await us.getByRole("link", { name: /Electrician.*Texas.*Journeyman/ }).getAttribute("href")).toBe("/courses/tx-journeyman-electrician");
      expect(await us.locator(".homepage-course-discovery__trade").count()).toBe(1);
      expect(await us.getByLabel("1. State").isEnabled()).toBe(true);
      expect(await us.getByLabel("2. System").isDisabled()).toBe(true);
      expect(await us.getByLabel("3. Level").isDisabled()).toBe(true);
      const switched = new URL(page.url());
      expect(switched.searchParams.get("finderCountry")).toBe("us");
      switched.searchParams.delete("finderCountry");
      expect(switched.href).toBe(originalUrl);
      expect(await selections(page)).toEqual([]);
      await page.keyboard.press("ArrowRight");
      expect(await page.getByRole("tab", { name: "Canada", selected: true }).count()).toBe(1);
      expect(await page.getByLabel("3. Level").inputValue()).toBe("wpi-class1-water");
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("Home");
      expect(await page.getByRole("tab", { name: "Canada", selected: true }).count()).toBe(1);
    } finally { await page.close(); }
  });

  for (const width of [390, 1440]) {
    it(`uses identical controls and a direct quiz CTA for both countries at ${width}px`, async () => {
      const page = await render({ width, initialProvince: "on" });
      try {
        await page.getByLabel("2. System").selectOption("water-treatment");
        await page.getByLabel("3. Level").selectOption("class1-water");
        const caControls = await page.getByRole("combobox").evaluateAll(elements => elements.map(el => {
          const style = getComputedStyle(el);
          return [style.height, style.borderRadius, style.fontSize, style.backgroundColor];
        }));
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/class1-water?province=ON");
        await page.getByRole("tab", { name: "United States" }).click();
        // California has a course for every treatment grade.
        await page.getByLabel("1. State").selectOption("CA");
        await page.getByLabel("2. System").selectOption("water-treatment");
        expect(await page.getByLabel("3. Level").locator("option").count()).toBe(6);
        await page.getByLabel("3. Level").selectOption("ca-water-treatment-t3");
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/us/practice/ca-water-treatment-t3?country=US&state=CA");
        // Delaware has one live water treatment course, so it is the answer
        // straight away, with no level menu to fill in.
        await page.getByLabel("1. State").selectOption("DE");
        await page.getByLabel("2. System").selectOption("water-treatment");
        expect(await page.locator("[data-finder-single-level]").innerText()).not.toBe("");
        expect(await page.getByLabel("3. Level").count()).toBe(0);
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/us/practice/de-water-treatment?country=US&state=DE");
        // Texas has several levels, so the level menu is required.
        await page.getByLabel("1. State").selectOption("TX");
        await page.getByLabel("2. System").selectOption("water-treatment");
        expect(await page.getByRole("link", { name: "Try this course" }).count()).toBe(0);
        await page.getByLabel("3. Level").selectOption("tx-water-c");
        const usControls = await page.getByRole("combobox").evaluateAll(elements => elements.map(el => {
          const style = getComputedStyle(el);
          return [style.height, style.borderRadius, style.fontSize, style.backgroundColor];
        }));
        expect(usControls).toEqual(caControls);
        expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toMatch(/^\/[^?]*tx-water-c[^?]*\?country=US&state=TX$/);
        expect(await selections(page)).toEqual([{ courseKey: "class1-water", examFamily: "ontario" }]);
        expect(await page.evaluate(() => (window as unknown as { provinceSelections: string[] }).provinceSelections)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.getByRole("tab", { name: "Canada", exact: true }).click();
        expect(await page.getByLabel("3. Level").inputValue()).toBe("class1-water");
        await page.getByLabel("1. Province").selectOption("bc");
        await page.getByRole("tab", { name: "United States" }).click();
        expect(await page.getByLabel("1. State").inputValue()).toBe("TX");
        expect(await page.getByLabel("3. Level").inputValue()).toBe("tx-water-c");
        await page.getByLabel("1. State").selectOption("PA");
        expect(await page.getByLabel("2. System").inputValue()).toBe("");
        expect(await page.getByLabel("3. Level").isDisabled()).toBe(true);
        expect(await page.getByRole("link", { name: "Try this course" }).count()).toBe(0);
        await page.goBack();
        expect(await page.getByLabel("1. State").inputValue()).toBe("TX");
        expect(await page.getByLabel("3. Level").inputValue()).toBe("tx-water-c");
      } finally { await page.close(); }
    });
  }

  for (const width of [320, 390, 1280]) it(`distinguishes independent water practice from a free wastewater guide at ${width}px`, async () => {
    const page = await render({ width });
    try {
      await page.getByRole("tab", { name: "United States" }).click();
      // Maryland has a local guide with optional shared practice. New York
      // retains a free grade guide when live pass inventory is unavailable.
      await page.getByLabel("1. State").selectOption("MD");
      await page.getByLabel("2. System").selectOption("water-treatment");
      const none = page.locator("[data-finder-none]");
      expect(await none.count()).toBe(0);
      expect(await page.locator(".course-finder-result").innerText()).toContain("Multi-state practice");
      expect(await page.locator(".course-finder-result").innerText()).not.toContain("Maryland exam preparation");
      expect(await page.getByRole("link", { name: "Study plan and free exercises" }).getAttribute("href"))
        .toBe("/us/courses?state=MD&stream=water-treatment&lesson=abc-water-treatment");
      expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toContain("state=MD");
      expect(await page.getByRole("link", { name: "View access plans" }).getAttribute("href"))
        .toContain("state=MD&stream=water-treatment&usProduct=abc-water-treatment");
      await page.getByLabel("1. State").selectOption("NY");
      await page.getByLabel("2. System").selectOption("wastewater-treatment");
      expect(await none.count()).toBe(0);
      expect(await page.getByRole("link", { name: "View the full study pass" }).count()).toBe(0);
      const guide = page.getByRole("link", { name: "Open the free grade guide" });
      expect(await guide.getAttribute("href")).toBe("/us/courses?state=NY&stream=wastewater-treatment");
      expect(await page.getByLabel("3. Level").count()).toBe(0);
      expect(await page.getByRole("link", { name: "Try this course" }).count()).toBe(0);
      expect(await page.getByRole("link", { name: "View access plans" }).count()).toBe(0);
      // Since the December 17 release every state has at least one course, so
      // Colorado (formerly the no-course example) now offers its system menu.
      await page.getByLabel("1. State").selectOption("CO");
      expect(await page.getByLabel("2. System").count()).toBe(1);
      await page.getByLabel("2. System").selectOption("water-treatment");
      expect(await page.locator("[data-finder-none]").count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    } finally { await page.close(); }
  });

  it("offers free NEWEA collection practice in New England and keeps independent courses primary", async () => {
    const page = await render({ width: 320 });
    try {
      await page.getByRole("tab", { name: "United States" }).click();
      const practice = page.getByRole("link", { name: "Try free NEWEA practice" });
      for (const state of ["CT", "MA", "ME", "RI", "VT", "NH"]) {
        await page.getByLabel("1. State").selectOption(state);
        expect(await practice.count()).toBe(0);
        await page.getByLabel("2. System").selectOption("wastewater-collection");
        expect(await practice.getAttribute("href")).toBe(`/us/courses?state=${state}&stream=wastewater-collection&grade=I#newea-practice`);
        const paid = state === "VT" || state === "NH";
        expect(await practice.getAttribute("class")).toBe(paid ? "workspace-text-link" : "workspace-primary");
        expect(await page.getByRole("link", { name: "View access plans" }).count()).toBe(paid ? 1 : 0);
        expect(await page.getByRole("link", { name: "Try this course" }).count()).toBe(paid ? 1 : 0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      }
      await page.getByLabel("2. System").selectOption("wastewater-treatment");
      expect(await practice.count()).toBe(0);
      await page.getByLabel("1. State").selectOption("NY");
      await page.getByLabel("2. System").selectOption("wastewater-collection");
      expect(await practice.count()).toBe(0);
      expect(await page.getByRole("link", { name: "Open the free grade guide" }).getAttribute("href"))
        .toBe("/us/courses?state=NY&stream=wastewater-collection");
    } finally { await page.close(); }
  });

  it("labels NEWEA practice in French and identifies the language of the questions", async () => {
    const page = await render({ width: 320, language: "fr", search: "?state=ME&stream=wastewater-collection" });
    try {
      await page.getByRole("tab", { name: "États-Unis" }).click();
      expect(await page.getByRole("link", { name: "Essayer les exercices gratuits de la NEWEA" }).getAttribute("href"))
        .toBe("/us/courses?state=ME&stream=wastewater-collection&grade=I#newea-practice");
      expect(await page.locator(".course-finder-result").innerText()).toContain("questions en anglais");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    } finally { await page.close(); }
  });

  it("sends 'View access plans' to the chosen US course pass", async () => {
    const page = await render({ width: 390 });
    try {
      await page.getByRole("tab", { name: "United States" }).click();
      await page.getByLabel("1. State").selectOption("TX");
      await page.getByLabel("2. System").selectOption("water-distribution");
      await page.getByLabel("3. Level").selectOption("tx-water-c-distribution");
      expect(await page.getByRole("link", { name: "View access plans" }).getAttribute("href"))
        .toBe("/us/courses?country=US&state=TX&stream=water-distribution&usProduct=tx-water-c-distribution#course-prices");
      // Changing system clears the old level.
      await page.getByLabel("2. System").selectOption("wastewater-collection");
      expect(await page.getByLabel("3. Level").inputValue()).toBe("");
      expect(new URL(page.url()).searchParams.has("usProduct")).toBe(false);
    } finally { await page.close(); }
  });

  it("does not consume modified keyboard shortcuts in the country tabs", async () => {
    const page = await render();
    try {
      await page.getByRole("tab", { name: "United States" }).click();
      const before = page.url();
      for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
        const prevented = await page.getByRole("tab", { name: "United States" }).evaluate((tab, key) => {
          const event = new KeyboardEvent("keydown", { key: "ArrowLeft", [key]: true, bubbles: true, cancelable: true });
          tab.dispatchEvent(event);
          return event.defaultPrevented;
        }, modifier);
        expect(prevented, modifier).toBe(false);
        expect(page.url()).toBe(before);
        expect(await page.getByRole("tab", { name: "United States", selected: true }).count()).toBe(1);
      }
    } finally { await page.close(); }
  });

  it("preserves the existing Canadian URL, course links and exactly-once selection callbacks", async () => {
    const observed = [];
    for (const baseline of [true, false]) {
      const page = await render({ baseline, initialProvince: "on", search: "?utm_source=fixture&utm_campaign=course-discovery" });
      try {
        await page.getByLabel("1. Province").selectOption("bc");
        await page.getByLabel("2. System").selectOption("water-treatment");
        await page.getByLabel("3. Level").selectOption("wpi-class1-water");
        const href = await page.getByRole("link", { name: "Try this course" }).getAttribute("href");
        const pricing = await page.getByRole("link", { name: "View access plans" }).getAttribute("href");
        const url = page.url();
        expect(await selections(page)).toEqual([{ courseKey: "wpi-class1-water", examFamily: "western" }]);
        if (!baseline) {
          await page.getByRole("tab", { name: "United States" }).click();
          await page.getByRole("tab", { name: "Canada" }).click();
          const restored = new URL(page.url());
          expect(restored.searchParams.get("finderCountry")).toBe("canada");
          restored.searchParams.delete("finderCountry");
          expect(restored.href).toBe(url);
          expect(await page.getByLabel("3. Level").inputValue()).toBe("wpi-class1-water");
        }
        observed.push({ url, href, pricing, selections: await selections(page) });
      } finally {
        await page.close();
      }
    }
    expect(observed[1]).toEqual(observed[0]);
    expect(observed[1].url).toContain("?province=BC&track=water-treatment&product=wpi-class1-water");
    expect(observed[1].href).toBe("/wpi-class1-water?province=BC");
    expect(observed[1].pricing).toBe("/pricing?product=wpi-class1-water&province=BC");
  });

  it("honours URL province over the initial prop and resets downstream choices using CourseFinder", async () => {
    const page = await render({ initialProvince: "on", search: "?province=NS&track=water-treatment&product=wpi-class1-water" });
    try {
      expect(await page.getByLabel("1. Province").inputValue()).toBe("ns");
      expect(await page.getByRole("link", { name: "Official exam guidance" }).isVisible()).toBe(true);
      expect(await selections(page)).toEqual([]);
      await page.getByLabel("1. Province").selectOption("on");
      expect(await page.getByLabel("2. System").inputValue()).toBe("");
      expect(await page.getByLabel("3. Level").isDisabled()).toBe(true);
      await page.getByLabel("2. System").selectOption("water-treatment");
      await page.getByLabel("3. Level").selectOption("class1-water");
      expect(await selections(page)).toEqual([{ courseKey: "class1-water", examFamily: "ontario" }]);
      expect(await page.getByRole("link", { name: "Try this course" }).getAttribute("href")).toBe("/class1-water?province=ON");
    } finally {
      await page.close();
    }
  });

  it("saves explicit province selections once without treating country switches or defaults as choices", async () => {
    const page = await render({ initialProvince: "on" });
    const choices = () => page.evaluate(() => (window as unknown as { provinceSelections: string[] }).provinceSelections);
    try {
      expect(await choices()).toEqual([]);
      await page.getByRole("tab", { name: "United States" }).click();
      await page.getByRole("tab", { name: "Canada" }).click();
      expect(await choices()).toEqual([]);
      await page.getByLabel("1. Province").selectOption("bc");
      expect(await choices()).toEqual(["bc"]);
      await page.getByLabel("2. System").selectOption("water-treatment");
      expect(await choices()).toEqual(["bc"]);
    } finally { await page.close(); }
  });

  it("does not leak duplicate-row suppression or blue wrapper styles to standalone CourseFinder", async () => {
    const page = await render({ baseline: true });
    try {
      expect(await page.getByRole("heading", { name: "Find your course" }).isVisible()).toBe(true);
      expect(await page.getByRole("link", { name: "Looking for a US exam?" }).isVisible()).toBe(true);
      expect(await page.getByRole("link", { name: "Red Seal electrician" }).isVisible()).toBe(true);
    } finally {
      await page.close();
    }
  });
});
