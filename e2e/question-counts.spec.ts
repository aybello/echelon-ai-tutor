import { expect, test, type Page } from "@playwright/test";
import snapshot from "../shared/operatorQuestionCounts.json" with { type: "json" };
import { resolveCourseKey } from "../shared/courseRegistry";

// Each snapshot entry is one active bank (checked by operatorInventory.test).
// Add the synthetic change independently of the UI's inventory aggregation.
const entries = Object.entries(snapshot.counts);
const total = entries.reduce((sum, [, n]) => sum + n, 0);
const us = entries.reduce((sum, [key, n]) =>
  sum + (resolveCourseKey(key)?.provinceOrRegion === "united-states" ? n : 0), 0);
const canada = total - us;
const en = (n: number) => n.toLocaleString("en-CA");
const fr = (n: number) => n.toLocaleString("fr-CA");
const asOf = new Date(snapshot.asOf).toLocaleDateString("en-CA", { dateStyle: "long", timeZone: "UTC" });

async function mockCounts(page: Page, baseURL: string | undefined, counts: Record<string, number>) {
  const products = Object.entries(counts).map(([key, questionCount]) => ({ key, questionCount }));
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL || request.method() !== "GET" || url.pathname.startsWith("/manus-storage/")) {
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/trpc/")) return route.continue();
    const calls = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
    return route.fulfill({ json: calls.map(name => ({
      result: { data: { json: name === "stripe.getCommercialAvailability" ? { products } : null } },
    })) });
  });
}

test("one new OIT question updates the course, Canada, catalogue, pricing and FAQ", async ({ page, baseURL }) => {
  await mockCounts(page, baseURL, { ...snapshot.counts, oit: snapshot.counts.oit + 1 });
  await page.goto("/?province=ON&product=oit#find-course");
  const banner = page.locator(".homepage-course-discovery__inventory");
  await expect(banner).toContainText(`${en(total + 1)} operator practice questions`);
  await expect(banner).toContainText(`${en(canada + 1)} for Canada · ${en(us)} for the US`);
  await expect(page.locator(".course-finder-result")).toContainText(`${en(snapshot.counts.oit + 1)} practice questions`);
  const faq = page.locator(".homepage-faq-list");
  await faq.getByRole("button", { name: /How many practice questions/ }).click();
  await expect(faq).toContainText(`${en(total + 1)} practice questions across ${entries.length} operator exam banks`);
  for (const path of ["/canada/ontario", "/courses/oit", "/oit"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("main")).toContainText(`${en(snapshot.counts.oit + 1)} practice questions`);
  }
  await page.goto("/pricing?province=ON&product=oit");
  await expect(page.locator(".pricing-page")).toContainText(`${en(snapshot.counts.oit + 1)} verified practice questions`);
  await expect(page.locator(".pricing-page")).toContainText("Plus applicable tax, calculated at checkout.");
  await page.goto("/faq");
  const main = page.locator(".public-redesign-faq");
  await expect(main).toContainText(`${en(total + 1)} practice questions`);
  await expect(main).toContainText("15 free practice questions");
});

test("mobile French totals count a changed US bank once", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => localStorage.setItem("echelon-site-language", "fr"));
  await mockCounts(page, baseURL, { ...snapshot.counts, "us-class1-water": snapshot.counts["us-class1-water"] + 2 });
  await page.goto("/?province=ON&product=oit#find-course");
  const banner = page.locator(".homepage-course-discovery__inventory");
  await expect(banner).toContainText(`${fr(total + 2)} questions de pratique`);
  await expect(banner).toContainText(`${fr(canada)} pour le Canada · ${fr(us + 2)} pour les États-Unis`);
  await expect(page.locator(".course-finder-result")).toContainText(`${fr(snapshot.counts.oit)} questions de pratique`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/pricing?province=ON&product=oit");
  await expect(page.locator(".pricing-page")).toContainText("Taxes applicables en sus, calculées au paiement.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/faq");
  await expect(page.locator(".public-redesign-faq")).toContainText(`${fr(total + 2)} questions de pratique`);
});

test("dated inventory remains visible without a feed and math stays a subset", async ({ page, baseURL }) => {
  await mockCounts(page, baseURL, {});
  await page.goto("/?province=ON&product=oit#find-course");
  const banner = page.locator(".homepage-course-discovery__inventory");
  await expect(banner).toContainText(`${en(total)} operator practice questions`);
  await expect(banner).toContainText(`As of ${asOf}`);
  await page.goto("/wpi");
  await expect(page.locator("body")).toContainText("16,107");
  await expect(page.locator("body")).toContainText("Practice questions across 16 WPI banks");
  await page.goto("/math-practice");
  await expect(page.locator(".math-stats")).toContainText("3,615");
  await expect(page.locator(".math-count")).toHaveCount(19);
  const mathTotal = await page.locator(".math-count").evaluateAll(cards =>
    cards.reduce((sum, card) => sum + parseInt(card.textContent ?? "", 10), 0));
  expect(mathTotal).toBe(3615);
  await page.goto("/pricing?province=ON&product=oit");
  await expect(page.locator(".pricing-page")).toContainText("No course is currently open for purchase");
});
