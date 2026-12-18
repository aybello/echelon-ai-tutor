import { expect, test, type Page } from "@playwright/test";

async function seedUnsupportedPreference(page: Page) {
  await page.addInitScript(() => {
    // Do not re-seed on reload: an accidental overwrite must remain observable.
    if (localStorage.getItem("echelon_province") === null) localStorage.setItem("echelon_province", "ns");
    localStorage.setItem("echelon_province_dismissed", "true");
  });
}

test.describe("career map province preference provenance", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL || route.request().method() !== "GET") return route.abort();
      if (url.pathname.startsWith("/api/trpc/")) {
        const names = decodeURIComponent(url.pathname).split(",");
        return route.fulfill({ json: names.map(() => ({ result: { data: { json: null } } })) });
      }
      return route.continue();
    });
  });

  test("preserves ns on bare /career across two reloads and away/back until a deliberate choice", async ({ page }) => {
    await seedUnsupportedPreference(page);
    const map = page.locator(".cm-map");
    const province = map.getByRole("combobox", { name: "Province" });
    async function implicitOntario() {
      await expect(province).toHaveValue("on");
      await expect(page).toHaveURL(url => url.pathname === "/career" && url.searchParams.has("level") && !url.searchParams.has("province"));
      await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("ns");
    }
    await page.goto("/career");
    await implicitOntario();
    for (let reload = 0; reload < 2; reload++) {
      await page.reload();
      await implicitOntario();
    }
    await page.goto("/privacy");
    await expect(page).toHaveURL(/\/privacy/);
    await page.goBack();
    await implicitOntario();
    await map.getByRole("button", { name: "Timeline", exact: true }).click();
    await implicitOntario();
    await province.selectOption("bc");
    await expect(page).toHaveURL(/province=bc/);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("bc");
    await page.reload();
    await expect(province).toHaveValue("bc");
    await page.goto("/privacy");
    await page.goBack();
    await expect(province).toHaveValue("bc");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("bc");
  });

  test("preserves unrelated query, fragment and history while copied fallback links stay explicit", async ({ page }) => {
    await seedUnsupportedPreference(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Clipboard blocked"); } } });
    });
    await page.goto("/career?utm_source=repair&unrecognized=keep#saved");
    const map = page.locator(".cm-map");
    await expect(page).toHaveURL(url => url.searchParams.get("level") === "oit" && !url.searchParams.has("province"));
    await page.evaluate(() => history.replaceState({ ...history.state, careerRepair: "sentinel" }, "", location.href));
    await map.getByRole("button", { name: "Salary chart", exact: true }).click();
    await map.getByRole("button", { name: "Annual", exact: true }).click();
    await expect(page).toHaveURL(url => url.searchParams.get("utm_source") === "repair"
      && url.searchParams.get("unrecognized") === "keep" && url.hash === "#saved"
      && url.searchParams.get("pay") === "annual" && !url.searchParams.has("province"));
    expect(await page.evaluate(() => history.state.careerRepair)).toBe("sentinel");
    await map.getByRole("button", { name: "Copy link", exact: true }).click();
    const shared = new URL(await map.getByRole("textbox", { name: "Copy this map link" }).inputValue());
    expect(Object.fromEntries(shared.searchParams)).toEqual({ province: "on", level: "oit", view: "chart", pay: "annual" });
    expect(shared.hash).toBe("");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("ns");
    await page.reload();
    await expect(page).toHaveURL(url => !url.searchParams.has("province") && url.searchParams.get("pay") === "annual");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("ns");
  });

  for (const [value, id] of [["bc", "bc"], ["BC", "bc"], ["bC", "bc"], ["British Columbia", "bc"],
    ["bRiTiSh CoLuMbIa", "bc"], ["Ontario", "on"], ["oNtArIo", "on"]]) {
    test(`persists valid explicit province ${value} despite saved ns`, async ({ page }) => {
      await seedUnsupportedPreference(page);
      await page.goto(`/career?province=${encodeURIComponent(value)}`);
      const province = page.locator(".cm-map").getByRole("combobox", { name: "Province" });
      await expect(province).toHaveValue(id);
      await expect(page).toHaveURL(url => url.searchParams.get("province") === id);
      await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe(id);
      await page.reload();
      await expect(province).toHaveValue(id);
      await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe(id);
    });
  }

  for (const value of ["", "invalid", "ns", "Nova Scotia", "bc<script>"]) {
    test(`preserves saved ns rather than persisting invalid province ${value}`, async ({ page }) => {
      await seedUnsupportedPreference(page);
      await page.goto(`/career?province=${encodeURIComponent(value)}&utm_source=invalid#saved`);
      await expect(page.locator(".cm-map").getByRole("combobox", { name: "Province" })).toHaveValue("on");
      await expect(page).toHaveURL(url => !url.searchParams.has("province") && url.searchParams.get("utm_source") === "invalid" && url.hash === "#saved");
      await page.reload();
      await expect.poll(() => page.evaluate(() => localStorage.getItem("echelon_province"))).toBe("ns");
      await expect(page).toHaveURL(url => !url.searchParams.has("province"));
    });
  }

  test("supports map selections and checklist interaction with localStorage blocked", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("Storage blocked", "SecurityError"); } });
    });
    await page.goto("/career?province=bRiTiSh%20CoLuMbIa&level=level2&view=timeline&utm_source=blocked#saved");
    const map = page.locator(".cm-map");
    const province = map.getByRole("combobox", { name: "Province" });
    await expect(province).toHaveValue("bc");
    const first = map.getByRole("checkbox").first();
    await first.check();
    await expect(first).toBeChecked();
    await expect(map.locator(".cm-requirements")).toContainText("Storage unavailable");
    await page.reload();
    await expect(province).toHaveValue("bc");
    await expect(first).not.toBeChecked();
    await province.selectOption("ab");
    await expect(page).toHaveURL(url => url.searchParams.get("province") === "ab"
      && url.searchParams.get("utm_source") === "blocked" && url.hash === "#saved");
    await page.reload();
    await expect(province).toHaveValue("ab");
    await expect.poll(() => errors).toEqual([]);
  });
});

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
