import { expect, test, type Page } from "@playwright/test";

// The US course-pass path on the real built site, with controlled server
// answers. No Stripe charge, email, account or database write is made: the
// checkout request is answered here and its destination is a local stub.
const COURSE = "tx-water-c-distribution";
const COURSE_PAGE = `/us/courses?country=US&state=TX&stream=water-distribution&usProduct=${COURSE}#course-prices`;
const CHECKOUT_URL = "https://checkout.example.test/synthetic-session";

type Server = {
  available?: boolean;
  course?: string;
  availabilityFails?: number;
  owned?: boolean;
  checkoutCalls: Array<Record<string, unknown>>;
};

const questions = Array.from({ length: 5 }, (_, index) => ({
  id: 9000 + index, module: "Hydraulics", difficulty: "medium", isCalc: false,
  question: `Synthetic distribution question ${index + 1}?`,
  options: ["Option A", "Option B", "Option C", "Option D"], correctIndex: 0,
  explanation: "Synthetic explanation.",
}));

async function serve(page: Page, server: Server) {
  await page.route("https://checkout.example.test/**", route => route.fulfill({ contentType: "text/html", body: "<h1>Synthetic checkout</h1>" }));
  await page.route("**/api/trpc/**", async route => {
    const names = new URL(route.request().url()).pathname.split("/api/trpc/")[1].split(",");
    const body = route.request().postDataJSON() as Record<string, { json?: Record<string, unknown> }> | null;
    const results = names.map((name, index) => {
      switch (name) {
        case "stripe.getCommercialAvailability":
          if ((server.availabilityFails ?? 0) > 0) { server.availabilityFails!--; return { error: { json: { message: "Synthetic outage", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }; }
          return { result: { data: { json: { products: server.available === false ? [] : [{ key: server.course ?? COURSE, questionCount: 500 }] } } } };
        case "stripe.checkAccess":
          return { result: { data: { json: { hasAccess: server.owned === true, isOwner: false } } } };
        case "stripe.createCheckoutSession":
          server.checkoutCalls.push(body?.[String(index)]?.json ?? {});
          return { result: { data: { json: { url: CHECKOUT_URL } } } };
        case "quiz.getBankMeta":
          return { result: { data: { json: { modules: ["Hydraulics"], totalQuestions: 500, moduleTargets: null, formulaLinks: null } } } };
        case "quiz.getRandomQuestions":
          return { result: { data: { json: { questions, total: 500, locked: true } } } };
        default:
          return { result: { data: { json: null } } };
      }
    });
    await route.fulfill({ json: results, status: results.some(result => "error" in result) ? 500 : 200 });
  });
}

const selectedCard = (page: Page) => page.locator("[data-selected-course]");
const buyButton = (page: Page) => selectedCard(page).getByRole("button", { name: /Buy course pass/ });

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`opens the chosen course first, ready to buy, at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const server: Server = { checkoutCalls: [] };
    await serve(page, server);
    await page.goto(COURSE_PAGE);
    await expect(selectedCard(page)).toBeVisible();
    await expect(page.locator("#us-selected-course")).toBeFocused();
    await expect(selectedCard(page)).toContainText("US$129");
    await expect(selectedCard(page)).toContainText("500 practice questions with worked solutions");
    await expect(buyButton(page)).toBeEnabled();
    // The chosen course appears once, not again lower in the list.
    await expect(page.locator(`[data-us-purchase="${COURSE}"]`)).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(server.checkoutCalls).toEqual([]);
  });
}

test("Arizona offers shared Class II collection at US$129 with the original course key", async ({ page }) => {
  const course = "wpi-class2-water-coll";
  const server: Server = { course, checkoutCalls: [] };
  await serve(page, server);
  await page.goto(`/us/courses?country=US&state=AZ&stream=wastewater-collection&usProduct=${course}#course-prices`);
  await expect(selectedCard(page)).toContainText("US$129");
  await expect(buyButton(page)).toContainText("US$129");
  await expect(page.locator("body")).not.toContainText(/CA\$|\bCAD\b|Canadian dollars/i);
  await buyButton(page).click();
  await page.waitForURL(CHECKOUT_URL);
  expect(server.checkoutCalls).toHaveLength(1);
  expect(server.checkoutCalls[0].productKey).toBe(course);
  expect(server.checkoutCalls[0]).not.toHaveProperty("currency");
  expect(server.checkoutCalls[0]).not.toHaveProperty("unitAmount");
});

test("fits a 320px screen without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await serve(page, { checkoutCalls: [] });
  await page.goto(COURSE_PAGE);
  await expect(buyButton(page)).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a double tap starts exactly one checkout for the chosen course", async ({ page }) => {
  const server: Server = { checkoutCalls: [] };
  await serve(page, server);
  await page.goto(COURSE_PAGE);
  await buyButton(page).dblclick();
  await page.waitForURL(CHECKOUT_URL);
  expect(server.checkoutCalls).toHaveLength(1);
  expect(server.checkoutCalls[0]).toMatchObject({ productKey: COURSE });
  // The server, not the page, decides price and currency.
  expect(server.checkoutCalls[0]).not.toHaveProperty("currency");
  expect(server.checkoutCalls[0]).not.toHaveProperty("unitAmount");
});

test("a course that is not on sale cannot be bought and says so", async ({ page }) => {
  const server: Server = { available: false, checkoutCalls: [] };
  await serve(page, server);
  await page.goto(COURSE_PAGE);
  await expect(selectedCard(page)).toContainText("not available to buy right now");
  await expect(buyButton(page)).toBeDisabled();
  await buyButton(page).click({ force: true });
  expect(server.checkoutCalls).toEqual([]);
});

test("a failed availability check offers a retry that recovers", async ({ page }) => {
  const server: Server = { availabilityFails: 3, checkoutCalls: [] };
  await serve(page, server);
  await page.goto(COURSE_PAGE);
  await expect(selectedCard(page).getByRole("alert")).toContainText("could not check");
  await expect(buyButton(page)).toBeDisabled();
  server.availabilityFails = 0;
  await selectedCard(page).getByRole("button", { name: "Try again" }).click();
  await expect(buyButton(page)).toBeEnabled();
});

test("a learner who already owns the course is sent to it, not asked to pay", async ({ page }) => {
  const server: Server = { owned: true, checkoutCalls: [] };
  await serve(page, server);
  await page.goto(COURSE_PAGE);
  await expect(selectedCard(page)).toContainText("You already have this course pass.");
  await expect(buyButton(page)).toHaveCount(0);
  await expect(selectedCard(page).getByRole("link", { name: /^Open / })).toHaveAttribute("href", `/us/practice/${COURSE}?country=US&state=TX`);
});

test("coming back from a cancelled payment returns to the same chosen course", async ({ page }) => {
  // individualCheckoutCancelPath sends a cancelled checkout to the course-pass page.
  await serve(page, { checkoutCalls: [] });
  await page.goto(COURSE_PAGE);
  await expect(selectedCard(page)).toContainText("Texas");
  await expect(selectedCard(page).locator("h3")).toHaveText(/Distribution/);
  await expect(buyButton(page)).toBeEnabled();
});

test("the in-quiz offer opens over the quiz and closes back to the same question", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const server: Server = { checkoutCalls: [] };
  await serve(page, server);
  await page.goto(`/us/practice/${COURSE}?country=US&state=TX`);
  // Questions are shuffled, so note whichever one is showing.
  const anyQuestion = page.getByText(/^Synthetic distribution question \d\?$/);
  await expect(anyQuestion).toBeVisible();
  const shown = (await anyQuestion.innerText()).trim();
  const question = page.getByText(shown, { exact: true });
  const unlock = page.getByRole("button", { name: "Unlock all questions" });
  await unlock.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Buy course pass/ })).toBeEnabled();
  // The buy control must look like a button here too, not plain text.
  expect(await dialog.getByRole("button", { name: /Buy course pass/ }).evaluate(el => getComputedStyle(el).backgroundColor)).toBe("rgb(23, 87, 184)");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(unlock).toBeFocused();
  await expect(question).toBeVisible();
  expect(server.checkoutCalls).toEqual([]);
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`Pricing and the free questions both open the electrician price box at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await serve(page, { course: "tx-journeyman-electrician", checkoutCalls: [] });
    const pass = page.locator("#exam-pass");
    const priceBoxIsInView = async () => {
      await expect(page).toHaveURL(/\/courses\/tx-journeyman-electrician#exam-pass$/);
      await expect(pass).toContainText("US$99");
      await expect.poll(async () => (await pass.boundingBox())!.y).toBeLessThan(viewport.height / 3);
      expect((await pass.boundingBox())!.y).toBeGreaterThanOrEqual(0);
    };
    await page.goto("/pricing?country=US");
    const trades = page.getByRole("navigation", { name: "Choose your trade" });
    await expect(trades.getByRole("link", { name: /Water & wastewater/ })).toHaveAttribute("aria-current", "true");
    await trades.getByRole("link", { name: /Electrician.*US\$99/ }).click();
    await priceBoxIsInView();
    await page.goBack();
    await expect(trades).toBeVisible();
    await page.goto("/us/texas-electrician");
    await page.getByRole("link", { name: "Unlock all questions" }).first().click();
    await priceBoxIsInView();
  });
}
