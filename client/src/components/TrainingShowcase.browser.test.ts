import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let css: string;
beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import TrainingShowcase from './client/src/components/TrainingShowcase';
      import { SiteLanguageProvider } from './client/src/lib/siteLanguage';
      createRoot(document.getElementById('root')).render(
        <SiteLanguageProvider>
          <video id="unrelated"/>
          <TrainingShowcase compact={location.search.includes('compact')}/>
        </SiteLanguageProvider>
      );` },
    alias: { "@": `${process.cwd()}/client/src` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

for (const width of [320, 390, 1440]) {
  it(`keeps native video controls and inquiry links usable at ${width}px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await context.route("**/*", route => route.request().resourceType() === "document"
      ? route.fulfill({ contentType: "text/html", body: `<html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>${script}</script></body></html>` })
      : route.abort());
    await page.goto("https://training-showcase.echelon.test/");
    await page.waitForSelector(".training-showcase video");
    expect(await page.locator(".training-showcase video").count()).toBe(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const dimensions = await page.locator(".training-showcase video").evaluateAll(videos => videos.map(element => {
      const video = element as HTMLVideoElement, rect = video.getBoundingClientRect();
      return { controls: video.controls, inline: video.playsInline, preload: video.preload, width: rect.width, height: rect.height };
    }));
    expect(dimensions.every(video => video.controls && video.inline && video.preload === "none" && video.width > 200 && video.height > 100)).toBe(true);
    const pauseResult = await page.evaluate(() => {
      const videos = [...document.querySelectorAll<HTMLVideoElement>("video")];
      const paused: number[] = [];
      videos.forEach((video, index) => {
        Object.defineProperty(video, "paused", { configurable: true, value: false });
        video.pause = () => { paused.push(index); };
      });
      videos[1].dispatchEvent(new Event("play"));
      return paused;
    });
    expect(pauseResult).toEqual([2, 3, 4]);
    await page.locator(".training-showcase video").first().dispatchEvent("error");
    await page.getByRole("link", { name: "Open video: R.C. Harris Water Treatment Plant", exact: true }).waitFor();
    expect(await page.getByRole("status").textContent()).toContain("could not be loaded");
    await page.locator(".training-showcase video").first().dispatchEvent("loadeddata");
    expect(await page.getByRole("status").count()).toBe(0);
    expect(await page.getByRole("link", { name: "Talk about your plant or equipment", exact: true }).getAttribute("href")).toBe("#contact");
    expect(await page.getByRole("link", { name: "Discuss your equipment project", exact: true }).getAttribute("href")).toBe("#contact");
    expect(errors).toEqual([]);
    await context.close();
  }, 30000);
}

it("features only the two Peel walkthroughs on the compact homepage showcase", async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  await context.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: `<html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>${script}</script></body></html>` })
    : route.abort());
  await page.goto("https://training-showcase.echelon.test/?compact");
  await page.waitForSelector(".training-showcase video");
  expect(await page.locator(".training-showcase video").count()).toBe(2);
  await expect(page.getByRole("link", { name: "Explore 22 Canadian plant tours" }).getAttribute("href")).resolves.toBe("/plant-tours");
  expect(await page.locator(".training-showcase__card h3").allTextContents()).toEqual([
    "Arthur P. Kennedy Water Treatment Plant", "Peel Region Wastewater Treatment",
  ]);
  expect(await page.getByRole("link", { name: "Talk about your plant or equipment", exact: true }).getAttribute("href")).toBe("/partnerships#contact");
  expect(await page.getByRole("link", { name: "Discuss your equipment project", exact: true }).getAttribute("href")).toBe("/partnerships#contact");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.evaluate(() => localStorage.setItem("echelon-site-language", "fr"));
  await page.reload();
  const gallery = page.getByRole("link", { name: "Voir les 22 visites en 3D au Canada" });
  expect(await gallery.getAttribute("href")).toBe("/plant-tours");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await context.close();
}, 30000);
