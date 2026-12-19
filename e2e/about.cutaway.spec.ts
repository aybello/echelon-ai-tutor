import { expect, test } from "@playwright/test";

for (const failure of ["context-loss", "chunk-failure"] as const) {
  test(`About cutaway retains teaching controls after ${failure}`, async ({ page, context, baseURL }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL || request.method() !== "GET") return route.abort();
      if (failure === "chunk-failure" && /\/cutaway-[^/]+\.js$/.test(url.pathname)) return route.abort();
      if (!url.pathname.startsWith("/api/trpc/")) return route.continue();
      const names = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      return route.fulfill({ json: names.map(() => ({ result: { data: { json: null } } })) });
    });
    await page.goto("/about#our-story");
    const figure = page.locator(".about-example");
    await figure.scrollIntoViewIfNeeded();
    const canvas = figure.locator("canvas");
    if (failure === "context-loss") {
      await expect(canvas).toHaveAttribute("tabindex", "0");
      await expect(figure.getByRole("button", { name: "Play animation", exact: true })).toBeVisible();
      const before = await canvas.screenshot();
      await canvas.press("ArrowLeft");
      await canvas.press("ArrowLeft");
      await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
      await figure.getByRole("button", { name: "Reset view", exact: true }).click();
      await figure.getByRole("button", { name: "Play animation", exact: true }).click();
      await figure.getByRole("button", { name: "Pause animation", exact: true }).click();
      await canvas.dispatchEvent("webglcontextlost");
    }
    await expect(canvas).toHaveAttribute("aria-hidden", "true");
    await expect(figure.locator("img")).toBeVisible();
    await expect.poll(() => figure.locator("img").evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
    await figure.getByRole("button", { name: "Next part", exact: true }).click();
    await expect(figure.locator("figcaption")).toContainText("Settling zone");
    await figure.getByRole("button", { name: "4. Overflow weir", exact: true }).press("Enter");
    await expect(figure.locator("figcaption")).toContainText("Overflow weir");
    await expect(page.locator("#about-flow")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
