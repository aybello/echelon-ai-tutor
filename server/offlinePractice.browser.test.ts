import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { offlineAssets } from "./offlinePracticeBuild";
import { packs } from "../client/src/offline/exercises";

it("installs the public workbook only, resumes offline, grades and clears progress", async () => {
  const files = await offlineAssets(process.cwd());
  const requests: string[] = [];
  const server = createServer((req, res) => {
    const path = req.url!.slice(1);
    const source = files.get(path);
    if (!source) { res.writeHead(404).end(); return; }
    requests.push(path);
    res.setHeader("Content-Type", path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : "text/html");
    res.end(source);
  });
  const browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
  try {
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No port");
    const origin = "http://127.0.0.1:" + address.port;
    const page = await browser.newPage({ viewport: { width: 320, height: 720 } });
    page.setDefaultTimeout(5000);
    const url = origin + "/offline-practice/index.html";
    await page.goto(url);
    await page.getByRole("button", { name: "Save for offline use" }).click();
    await page.getByText("Saved for offline use.", {exact:false}).waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true);
    await page.getByRole("button", { name: /20 m³/ }).first().click();
    await page.locator(".practice-action-buttons button").click();
    await page.locator(".practice-action-buttons button").click();
    const cached = await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0]);
      return (await cache.keys()).map(req => new URL(req.url).pathname);
    });
    expect(cached).toHaveLength(3);
    expect(cached.every(path => path.startsWith("/offline-practice/") && !path.endsWith("worker.js"))).toBe(true);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(origin + "/offline-practice/");
    await page.context().setOffline(true);
    // Chromium's worker update fetch is independent of the page's offline flag.
    // Take the origin down too, so neither the page nor its worker can use it.
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    });
    const calls = requests.length;
    const updateRejected = await page.evaluate(async () => {
      try {
        await (await navigator.serviceWorker.ready).update();
        return false;
      } catch {
        return true;
      }
    });
    expect(updateRejected).toBe(true);
    await page.reload();
    await page.getByText("Weir loading", { exact:true }).waitFor();
    expect(requests, `Unexpected offline requests: ${JSON.stringify(requests.slice(calls))}`).toHaveLength(calls);
    await page.getByRole("button", { name: "Clear progress and restart" }).click();
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    await page.getByRole("button", { name: "Français" }).click();
    await page.getByText("Charge hydraulique superficielle", {exact:true}).waitFor();
    for (const pack of packs) {
      await page.getByRole("button", { name: pack.title[1], exact: true }).click();
      for (const item of pack.questions) {
        await page.locator(".qs-option").nth(item.key).click();
        await page.locator(".practice-action-buttons button").click();
        await page.locator(".practice-action-buttons button").click();
      }
      await page.getByText("8/8 bonnes réponses").waitFor();
    }
    await page.reload();
    await page.getByText("8/8 correct").waitFor();
    expect(await page.getByRole("button", { name: "Wastewater" }).getAttribute("aria-pressed")).toBe("true");
    expect(requests, `Unexpected offline requests: ${JSON.stringify(requests.slice(calls))}`).toHaveLength(calls);
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}, 30_000);

it("keeps all 32 public questions distinct, bilingual and correctly keyed", () => {
  const keys = [
    [1, 3, 0, 2, 2, 0, 1, 3], [2, 0, 3, 1, 0, 2, 1, 3],
    [1, 2, 0, 3, 1, 0, 2, 3], [2, 0, 3, 1, 0, 3, 1, 2],
  ];
  expect(packs.map(pack => pack.questions.map(q => q.key))).toEqual(keys);
  for (const i of [0, 1]) {
    const all = packs.flatMap(pack => pack.questions);
    expect(new Set(all.map(q => q.prompt[i])).size).toBe(32);
    for (const q of all) {
      expect(q.explanation[i].length).toBeGreaterThan(25);
      expect(new Set(q.options.map(value => value[i])).size).toBe(4);
      expect(q.options[q.key][i]).toBeTruthy();
    }
  }
});
