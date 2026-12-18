import { expect, test } from "@playwright/test";

for (const width of [1365, 390, 320]) {
  test(`career map keeps track, checklist and wage sources consistent at ${width}px`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width, height: 844 });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL || route.request().method() !== "GET") return route.abort();
      if (url.pathname.startsWith("/api/trpc/")) {
        const names = decodeURIComponent(url.pathname).split(",");
        return route.fulfill({ json: names.map(() => ({ result: { data: { json: null } } })) });
      }
      return route.continue();
    });
    const map = page.locator(".cm-map");
    const button = (name: string) => map.getByRole("button", { name, exact: true });
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const track = map.getByRole("combobox", { name: "Track" });
    const province = map.getByRole("combobox", { name: "Province" });

    await page.goto("/career?province=on&track=water&utm_source=example");
    await map.getByRole("button", { name: /Class 4 Operator/ }).press("Enter");
    await expect(map.locator(".cm-metrics")).toContainText("$30.67–$38.04");
    await expect(map.locator(".cm-registry")).toContainText("713 credential holders");
    const first = map.getByRole("checkbox").first();
    await first.check();
    await page.reload();
    await expect(first).toBeChecked();
    await expect(page).toHaveURL(/utm_source=example/);
    await track.selectOption("wastewater");
    await expect(first).not.toBeChecked();
    await expect(map.locator(".cm-registry")).toContainText("660 credential holders");
    await expect(map.locator(".cm-courses a")).toHaveCount(2);
    await fits();

    await button("Salary chart").click();
    await expect(map.locator(".cm-selected")).toContainText("Median $39.60");
    await expect(map.locator(".cm-postings")).toContainText("Level 3 or 4");
    await button("Annual").click();
    await expect(page).toHaveURL(/pay=annual/);
    await page.reload();
    await expect(map.locator(".cm-selected")).toContainText("$82,368");
    await map.locator(".cm-regions summary").click();
    await expect(map.locator("tbody tr")).toHaveCount(11);
    await expect(map.locator("tbody")).toContainText("Toronto");
    await fits();

    await track.selectOption("wqa");
    await expect(map.locator(".cm-chart")).toHaveCount(0);
    await expect(map.locator(".cm-registry")).toContainText("576 credential holders");
    await button("Compare operator wages").click();
    await expect(track).toHaveValue("all");
    await track.selectOption("wqa");
    await province.selectOption("bc");
    await expect(track).toHaveValue("all");
    await expect(track.locator('option[value="wqa"]')).toHaveCount(0);
    await expect(map.locator(".cm-postings")).toContainText("$48.89");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("bc");
    await button("Timeline").click();
    await map.locator(".cm-timeline").getByRole("button", { name: /Level IV/ }).click();
    await expect(map.locator("#cm-level-name")).toBeFocused();
    await expect(map.locator(".cm-requirements")).toContainText("7,200 hours");
    await fits();

    await button("Employers").click();
    await expect(map.locator('a[href="/teams"]')).toBeVisible();
    await expect(map.locator('a[href="/partnerships"]')).toBeVisible();
    await expect(map.locator('a[href="/pricing"]')).toHaveCount(0);
    await expect(map.locator(".cm-courses")).toHaveCount(0);
    await fits();
  });
}
