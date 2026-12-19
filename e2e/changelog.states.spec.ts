import { expect, test } from "@playwright/test";

const entry = { id: 1, title: "Synthetic equipment release", date: "December 18, 2026", updatedAt: "2026-12-18T12:00:00Z", body: "A synthetic training update.", badge: "New" };

for (const mode of ["empty", "retry"] as const) {
  test(`changelog preserves its ${mode} state and navigation`, async ({ page, context, baseURL }) => {
    let reads = 0;
    let serviceRecovered = false;
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL || request.method() !== "GET") return route.abort();
      if (!url.pathname.startsWith("/api/trpc/")) return route.continue();
      const names = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      const results = names.map(name => {
        if (name !== "changelog.list") return { result: { data: { json: null } } };
        reads++;
        if (mode === "retry" && !serviceRecovered) return { error: { json: { message: "Synthetic unavailable", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: name } } } };
        return { result: { data: { json: mode === "empty" ? [] : [entry] } } };
      });
      return route.fulfill({ json: results });
    });
    await page.goto("/changelog");
    const main = page.locator(".changelog-page");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Platform updates");
    if (mode === "empty") {
      await expect(main.getByText("No updates have been published yet.")).toBeVisible();
      await expect(main.getByRole("searchbox")).toHaveCount(0);
    } else {
      const retry = main.getByRole("button", { name: "Try again", exact: true });
      await expect(retry).toBeVisible({ timeout: 15000 });
      const failedReads = reads;
      serviceRecovered = true;
      await retry.click();
      await expect.poll(() => reads).toBeGreaterThan(failedReads);
      await expect(main.locator("details")).toHaveCount(1);
      await main.getByRole("searchbox").fill(" EQUIPMENT ");
      await expect(main.locator("details")).toHaveCount(1);
    }
    await expect(main.locator('a[href="/pricing"]')).toBeVisible();
    await main.locator('a[href="/about"]').click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator("#about-title")).toBeVisible();
    expect(errors).toEqual([]);
  });
}
