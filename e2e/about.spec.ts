import { expect, test } from "@playwright/test";

const updates = Array.from({ length: 4 }, (_, index) => ({
  id: index + 1,
  title: `Release ${index + 1}`,
  date: `January ${4 - index}, 2026`,
  updatedAt: `2026-01-0${4 - index}T12:00:00Z`,
  body: `Release notes for update ${index + 1}`,
  badge: index ? null : "New",
}));

for (const [width, language] of [[1365, "en"], [390, "fr"], [320, "en"]] as const) {
  test(`About shows the story, clarifier and updates in ${language} at ${width}px`, async ({ page, context, baseURL }) => {
    const french = language === "fr";
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(lang => localStorage.setItem("echelon-site-language", lang), language);
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL || route.request().method() !== "GET") return route.abort();
      if (!url.pathname.startsWith("/api/trpc/")) return route.continue();
      const names = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      return route.fulfill({ json: names.map(name => ({
        result: { data: { json: name === "changelog.list" ? updates : null } },
      })) });
    });
    await page.goto("/about");
    const main = page.locator("main.about-page");
    await expect(main.getByRole("heading", { level: 1 })).toHaveText(french
      ? "Pour les gens qui veillent sur l’eau."
      : "Built for the people behind clean water.");
    const finder = main.getByRole("link", { name: french ? "Trouver mon cours" : "Find your course" });
    await expect(finder).toHaveAttribute("href", french ? "/quebec#qc-certificats" : "/#find-course");
    await main.getByRole("link", { name: french ? "Notre histoire" : "Our story" }).click();
    await expect(page).toHaveURL(/\/about#our-story$/);
    await expect(main.getByText("Ay Bello", { exact: true })).toBeInViewport();
    await expect(main.locator("#our-story")).toContainText(french
      ? "maîtrise en génie (gestion de l’ingénierie)"
      : "Master of Engineering in Engineering Management");
    await expect(main.locator("#our-story")).not.toContainText(french
      ? "transformation numérique et innovation"
      : "Digital Transformation and Innovation");

    const diagram = main.getByRole("figure");
    const pins = diagram.getByRole("group").getByRole("button");
    await expect(pins).toHaveCount(4);
    await expect(pins.first()).toHaveAttribute("aria-pressed", "true");
    await pins.nth(1).click();
    await expect(diagram.locator("figcaption")).toContainText(french ? "Zone de décantation" : "Settling zone");
    await pins.last().press("Enter");
    await expect(diagram.locator("figcaption")).toContainText(french ? "Déversoir périphérique" : "Overflow weir");
    await diagram.getByRole("button", { name: french ? "Élément suivant" : "Next part" }).press("Enter");
    await expect(pins.first()).toHaveAttribute("aria-pressed", "true");
    await diagram.getByRole("button", { name: french ? "Élément précédent" : "Previous part" }).click();
    await expect(pins.last()).toHaveAttribute("aria-pressed", "true");
    await expect(main.getByRole("link", { name: /Equipment Lab|Explorer le labo/ })).toHaveAttribute("href", "/equipment-lab#clarifier");
    await expect(main.getByRole("link", { name: /Career map|Parcours de carrière/ })).toHaveAttribute("href", "/career");

    const entries = main.locator("details");
    await expect(entries).toHaveCount(3);
    const toggle = main.locator('[aria-controls="about-releases"]');
    await toggle.click();
    await expect(entries).toHaveCount(4);
    await entries.last().locator("summary").press("Enter");
    await expect(main.getByText("Release notes for update 4")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await toggle.click();
    await expect(entries).toHaveCount(3);

    await finder.click();
    await expect(page.locator(french ? "#qc-certificats" : "#find-course")).toBeAttached();
  });
}
