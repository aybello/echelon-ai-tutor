import { expect, test } from "@playwright/test";

test("Jobs recovers a vanished last page and exposes exactly one selected province", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL ?? "http://127.0.0.1:3000").origin;
  const requestedPages: number[] = [];
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.origin !== origin) return route.abort("blockedbyclient");
    if (url.pathname.startsWith("/api/trpc/")) {
      const procedures = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
      const inputs = JSON.parse(url.searchParams.get("input") ?? "{}");
      return route.fulfill({ json: procedures.map((name, index) => {
        let value: unknown = null;
        if (name === "jobs.listJobs") {
          const input = inputs[index]?.json ?? {};
          const page = input.page ?? 1;
          requestedPages.push(page);
          // Page 2 existed when the user clicked Next, but its final job has
          // expired by the time the request completes. Page 1 still has jobs.
          const initial = requestedPages.length === 1;
          value = { jobs: page === 1 ? [{ id: 42, title: "Retained Fixture Operator", company: "Synthetic Authority", location: "Toronto, ON", province: "ON", jobType: "full-time", sourceUrl: "https://employer.example.test/posting", sourceName: "Fixture", description: null, postedAt: null, isFeatured: 0 }] : [], total: initial ? 21 : 20, page, pageSize: 20, totalPages: initial ? 2 : 1 };
        }
        if (name === "jobs.stats") value = { total: 21, isStale: false, lastRefreshedAt: null };
        return { result: { data: { json: value } } };
      }) });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/jobs");
  const all = page.getByRole("button", { name: "All Provinces", exact: true });
  const ontario = page.getByRole("button", { name: "Ontario", exact: true });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('button[aria-pressed="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect.poll(() => requestedPages.slice(0, 3)).toEqual([1, 2, 1]);
  await expect(page.getByRole("button", { name: /Retained Fixture Operator/ })).toBeVisible();
  await expect(page.getByText("No postings found", { exact: true })).toHaveCount(0);
  await ontario.click();
  await expect(ontario).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('button[aria-pressed="true"]')).toHaveCount(1);
});

// Use the real query fields and preserved employer URL. No posting is opened.
test("French mobile search combines location, keyword and province, keeps ATS links and resets", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => localStorage.setItem("echelon-site-language", "fr"));
  const origin = new URL(baseURL ?? "http://127.0.0.1:3000").origin;
  const sourceUrl = "https://example.test/vacancy?Page=JOB&Action=A&SiteId=2&JobOpeningId=414&PostingSeq=1";
  const vacancy = { id: 42, title: "Fixture Operator", company: "Synthetic Authority", location: "Kelowna", province: "BC", sourceUrl, postedAt: null };
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.origin !== origin) return route.abort("blockedbyclient");
    if (url.pathname.startsWith("/api/trpc/")) {
      const procedures = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
      const inputs = JSON.parse(url.searchParams.get("input") ?? "{}");
      return route.fulfill({ json: procedures.map((name, index) => {
        let value: unknown = null;
        if (name === "jobs.listJobs") {
          const { page, province, keyword, location } = inputs[index].json;
          const selected = page === 1 && province === "BC" && keyword === "Operator" && location === "Kelowna";
          value = { jobs: selected ? [vacancy] : [], total: Number(selected), page, pageSize: 20, totalPages: Number(selected) };
        }
        if (name === "jobs.stats") value = { isStale: true, refreshedSourceCount: 1, expectedSourceCount: 3 };
        return { result: { data: { json: value } } };
      }) });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
  await page.goto("/jobs");
  await page.getByText("État des sources", { exact: true }).click();
  await expect(page.getByText(/Sources vérifiées lors.*1 sur 3/)).toBeVisible();
  const province = page.getByRole("combobox", { name: "Province" });
  const keyword = page.getByRole("searchbox", { name: "Poste ou employeur" });
  await province.selectOption("BC");
  await keyword.fill(" Operator ");
  await page.getByRole("searchbox", { name: "Ville ou région" }).fill("Kelowna");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.getByRole("link", { name: "Voir la carte des carrières" })).toHaveAttribute("href", "/career?province=bc");
  await expect(page.getByRole("link", { name: "Emplois de CivicInfo BC" })).toHaveAttribute("href", "https://www.civicinfo.bc.ca/careers");
  await page.getByRole("button", { name: /Fixture Operator/ }).click();
  await expect(page.getByRole("link", { name: "Voir l'offre complète" })).toHaveAttribute("href", sourceUrl);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  await expect(keyword).toBeFocused();
  await expect(keyword).toHaveValue("");
  await expect(province).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Aucune offre trouvée" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const [layout, width, height] of [["phone", 390, 844], ["desktop", 1280, 900]] as const) {
  test(`Back and Forward restore each search and only its own posting (${layout})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route("**/api/trpc/**", route => {
      const url = new URL(route.request().url());
      const names = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
      const inputs = JSON.parse(url.searchParams.get("input") ?? "{}");
      return route.fulfill({ json: names.map((name, index) => {
        const province = inputs[index]?.json?.province;
        const job = { id: province === "BC" ? 2 : 1, title: `${province ?? "National"} Operator`, company: "Synthetic Authority", location: null, province: province ?? "ON", salary: null, jobType: null, sourceUrl: "https://example.test/job", sourceName: null, description: "Synthetic duties", postedAt: null, isFeatured: 0 };
        const value = name === "jobs.listJobs" ? { jobs: [job], total: 1, page: 1, pageSize: 20, totalPages: 1 } : null;
        return { result: { data: { json: value } } };
      }) });
    });
    const choose = async (value: string, label: string) => layout === "phone"
      ? page.getByRole("combobox", { name: "Province" }).selectOption(value)
      : page.getByRole("button", { name: label, exact: true }).click();
    await page.goto("/jobs");
    await choose("ON", "Ontario");
    await page.getByRole("button", { name: /ON Operator/ }).waitFor();
    await choose("BC", "British Columbia");
    await page.getByRole("button", { name: /BC Operator/ }).click();
    const posting = page.getByRole("dialog");
    await expect(posting.getByText("BC Operator")).toBeVisible();

    // A posting has its own entry. Back first closes it on the same search.
    await page.goBack();
    await expect(page).toHaveURL(/province=BC/);
    await expect(posting).toHaveCount(0);
    await expect(page.getByRole("button", { name: /BC Operator/ })).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/province=ON/);
    await expect(posting).toHaveCount(0);
    await expect(page.getByRole("button", { name: /ON Operator/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /1 posting · Ontario/ })).toBeVisible();
    // Traverse the existing entries before a new posting replaces forward history.
    await page.goForward();
    await expect(page).toHaveURL(/province=BC/);
    await expect(posting).toHaveCount(0);
    await expect(page.getByRole("button", { name: /BC Operator/ })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/province=BC/);
    await expect(posting.getByText("BC Operator")).toBeVisible();

    // Jump straight to a different search using the browser history menu.
    await page.evaluate(() => history.go(-2));
    await expect(page).toHaveURL(/province=ON/);
    await expect(posting).toHaveCount(0);
    await page.getByRole("button", { name: /ON Operator/ }).click();
    await expect(posting.getByText("ON Operator")).toBeVisible();
    await page.goBack();
    await expect(posting).toHaveCount(0);
    await expect(page.getByRole("button", { name: /ON Operator/ })).toBeFocused();
    await page.goForward();
    await expect(page).toHaveURL(/province=ON/);
    await expect(posting.getByText("ON Operator")).toBeVisible();
  });
}
