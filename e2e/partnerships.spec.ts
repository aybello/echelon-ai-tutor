import { expect, test } from "@playwright/test";

for (const [width, language] of [[1440, "en"], [390, "fr"], [320, "en"]] as const) {
  test(`partnerships show the catalogue, project options and inquiry in ${language} at ${width}px`, async ({ page, baseURL, context }) => {
    const fr = language === "fr";
    const inquiries: Array<{ partnershipType: string; message: string }> = [];
    const products = [
      { key: "oit", questionCount: 1200 },
      { key: "oit", questionCount: 1200 },
      { key: "us-class1-water", questionCount: 200 },
    ];
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(lang => localStorage.setItem("echelon-site-language", lang), language);
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL || url.pathname.startsWith("/manus-storage/")) return route.abort();
      if (url.pathname === "/api/trpc/contact.partnership" && request.method() === "POST") {
        inquiries.push(request.postDataJSON()["0"].json);
        return route.fulfill({ json: [{ result: { data: { json: { success: true, receiptId: 42 } } } }] });
      }
      if (request.method() !== "GET") return route.abort();
      if (!url.pathname.startsWith("/api/trpc/")) return route.continue();
      const calls = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      return route.fulfill({ json: calls.map(name => ({
        result: { data: { json: name === "stripe.getCommercialAvailability" ? { products } : null } },
      })) });
    });

    await page.goto("/partnerships#training-examples");
    const main = page.locator(".partners-page");
    const playlist = main.locator("#training-examples");
    await expect(playlist.getByRole("heading", { level: 2 })).toBeInViewport();
    await expect(main.locator(".partners-facts strong").first()).toHaveText(fr ? "1 400" : "1,400");
    await expect(main.locator(".partners-facts li").nth(1)).toContainText(fr
      ? "Licences d’abonnement au Canada" : "Canadian subscription licences");
    await expect(main.locator(".partners-questions details").first()).toContainText(fr
      ? "Les abonnements d’équipe au Canada couvrent de 5 à 500 opérateurs."
      : "Canadian team subscriptions cover 5 to 500 operators.");
    await expect(main.locator(".partners-questions details").first()).toContainText(fr
      ? "Teams Flex à paiement unique" : "One-time Teams Flex Course Passes");
    await expect(main.locator(".partners-questions details").nth(1)).toContainText(fr ? "2 banques" : "2 operator exam banks");
    const videos = playlist.getByRole("button");
    await expect(videos).toHaveCount(4);
    await videos.last().press("Enter");
    await expect(videos.last()).toHaveAttribute("aria-pressed", "true");
    await expect(playlist.locator("video:visible")).toHaveCount(1);
    await expect(playlist.locator("video:visible")).toHaveAttribute("src", /Centrifuge/);
    await expect(playlist.locator("video:visible track")).toHaveAttribute("kind", "captions");

    const options = main.locator(".partners-choices").getByRole("button");
    await expect(options).toHaveCount(6);
    for (const button of await options.all()) {
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await options.nth(2).press("Enter");
    await main.locator("#partner-example a[href='#contact']").click();
    await expect(page).toHaveURL(/#contact$/);
    const form = main.locator("form");
    await expect(form.getByRole("combobox")).toHaveValue("College or University");
    await expect(form.getByLabel(fr ? "Votre nom" : "Your name")).toBeInViewport();
    const submit = form.getByRole("button");
    await submit.click();
    await expect(form.locator('[aria-invalid="true"]')).toHaveCount(4);
    await expect(form.locator("#partner-name")).toBeFocused();
    await form.locator("#partner-name").fill("Synthetic Inquiry");
    await form.locator("#partner-organization").fill("Example College");
    await form.locator("#partner-email").fill("inquiry@example.test");
    await form.locator("textarea").fill("    too short   ");
    await submit.click();
    await expect(form.locator("#error-message")).toBeVisible();
    expect(inquiries).toHaveLength(0);
    await form.locator("textarea").fill("  Prepare our water treatment students.  ");
    await submit.click();
    await expect(main.getByRole("status")).toContainText(fr ? "Demande reçue" : "Inquiry received");
    expect(inquiries).toHaveLength(1);
    expect(inquiries[0]).toMatchObject({ partnershipType: "College or University", message: "Prepare our water treatment students." });

    // A fresh visit through the investor link must work without a company name.
    await page.goto("/partnerships#investors");
    await page.reload();
    const investors = main.getByRole("button", { name: fr ? "Investisseurs" : "Investors", exact: true });
    await expect(investors).toHaveAttribute("aria-pressed", "true");
    await expect(investors).toBeInViewport();
    await expect(main.locator("#partner-example a[href='/about']")).toBeVisible();
    await main.locator("#partner-example a[href='#contact']").press("Enter");
    await expect(form.getByRole("combobox")).toHaveValue("Investor");
    await expect(form.locator("#partner-independent")).toBeVisible();
    await expect(form.locator("#partner-length")).toContainText(fr ? "confidentiels" : "confidential");
    await expect(form.locator("#partner-organization")).not.toHaveAttribute("required");
    await form.getByRole("combobox").selectOption("Municipal Utility");
    await expect(form.locator("#partner-organization")).toHaveAttribute("required", "");
    await expect(form.locator("#partner-independent")).toHaveCount(0);
    await form.getByRole("combobox").selectOption("Investor");
    await form.locator("#partner-name").fill("Synthetic Investor");
    await form.locator("#partner-email").fill("investor@example.test");
    await form.locator("textarea").fill("I’m interested in skilled trades training.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await submit.click();
    await expect(main.getByRole("status")).toBeVisible();
    expect(inquiries).toHaveLength(2);
    expect(inquiries[1]).toMatchObject({ partnershipType: "Investor", organization: "Independent", message: "I’m interested in skilled trades training." });
  });
}
