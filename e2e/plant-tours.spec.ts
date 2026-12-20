import { test, expect } from "@playwright/test";

test("find a tour by process, seek, read the lesson, and return to the filtered list", async ({ page }) => {
  await page.goto("/plant-tours?edition=interactive");
  const cards = page.locator(".pt-card");
  await expect(cards).toHaveCount(22);
  await page.getByRole("searchbox", { name: "Search tours" }).fill("struvite");
  await expect(cards).toHaveCount(1);
  await cards.getByRole("button").click();
  await expect(page).toHaveURL(/tour=saskatoon-recovery/);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Pause", exact: true }).click();
  await dialog.getByRole("button", { name: /Crystallization/ }).click();
  await expect(dialog.locator("h3")).toHaveText("Give crystals room to grow");
  await expect(dialog.locator(".pt-caption")).toHaveText("Thickening separates that nutrient-rich liquid from the solids.");
  await expect.poll(() => dialog.locator("audio").evaluate(el => (el as HTMLAudioElement).currentTime)).toBeCloseTo(31.583, 1);
  await dialog.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => dialog.locator("audio").evaluate(el => (el as HTMLAudioElement).currentTime), { timeout: 15000 }).toBeGreaterThan(38.892);
  await expect(dialog.locator(".pt-caption")).toContainText("magnesium");
  await dialog.getByRole("button", { name: "Pause", exact: true }).click();
  await dialog.getByText("English transcript").click();
  await expect(dialog.locator("details[open]")).toContainText("fertilizer");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(cards).toHaveCount(1);
  await expect(cards.getByRole("button")).toBeFocused();
  await cards.getByRole("button").press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close tour" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(cards.getByRole("button")).toBeFocused();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(cards).toHaveCount(22);
});

test("French mobile direct links preserve chapters and stills without 3D or sound", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("echelon-site-language", "fr");
    const get = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (kind: string, ...args: unknown[]) {
        return kind === "webgl2" ? null : Reflect.apply(get, this, [kind, ...args]);
      },
    });
  });
  await page.route("**/plant-tours/audio/*", route =>
    route.fulfill({ status: 404, body: "Audio unavailable" })
  );
  await page.goto("/plant-tours?tour=quebec-gas&edition=interactive");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".pt-equipment img")).toBeVisible();
  await expect(dialog.getByRole("status")).toContainText("Le son est indisponible");
  await dialog.getByRole("button", { name: "Chapitre suivant" }).click();
  await expect(dialog.locator('[aria-current="step"]')).toContainText("02");
  await expect(dialog.locator(".pt-equipment img")).toHaveAttribute("src", /pump.webp$/);
  const start = Number(await dialog.getByRole("slider").inputValue());
  await page.unroute("**/plant-tours/audio/*");
  await dialog.getByRole("button", { name: "Réessayer la narration" }).click();
  await expect(dialog.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(dialog.getByRole("status")).toHaveCount(0);
  await expect
    .poll(() => dialog.locator("audio").evaluate(el => (el as HTMLAudioElement).currentTime))
    .toBeGreaterThan(start + 0.2);
  await expect(dialog.locator('[aria-current="step"]')).toContainText("02");
  expect(await dialog.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Fermer la visite" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("featured image opens by keyboard, renders real 3D controls and returns focus", async ({ page }, testInfo) => {
  const renderingErrors: string[] = [];
  page.on("pageerror", error => renderingErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /shader|WebGL|GL_INVALID|THREE/i.test(message.text())) renderingErrors.push(message.text());
  });
  await page.goto("/plant-tours?edition=interactive");
  const featured = page.locator("button.pt-feature-visual");
  await featured.focus();
  await featured.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Pause", exact: true }).click();
  const canvas = dialog.locator(".pt-equipment canvas");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  await dialog.getByRole("button", { name: "Rotate left", exact: true }).click();
  await dialog.getByRole("button", { name: "Zoom in", exact: true }).click();
  await dialog.getByRole("button", { name: "Reset view", exact: true }).click();
  await canvas.screenshot({ path: testInfo.outputPath("featured-real-3d.png") });
  await dialog.getByRole("button", { name: "Close tour" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(featured).toBeFocused();
  expect(renderingErrors).toEqual([]);
});
