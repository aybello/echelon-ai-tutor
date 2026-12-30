import { test, expect, type Locator } from "@playwright/test";

// Keep this test independent of the backend, checkout, and all external services.
test.use({ serviceWorkers: "block", reducedMotion: "reduce" });
test.beforeEach(async ({ context, page }, testInfo) => {
  const localOrigin = new URL(testInfo.project.use.baseURL!).origin;
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== localOrigin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/__manus__/")) return route.abort();
    return route.continue();
  });
  await page.addInitScript(() => localStorage.setItem("echelon_province_dismissed", "true"));
});

async function style(locator: Locator) {
  return locator.evaluate(el => {
    const s = getComputedStyle(el);
    return { border: s.borderTopColor, width: s.borderTopWidth, background: s.backgroundColor, outline: s.outlineStyle, outlineWidth: s.outlineWidth, shadow: s.boxShadow };
  });
}
async function surroundingSurface(locator: Locator) {
  return locator.evaluate(el => {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const color = getComputedStyle(parent).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") return color;
    }
    throw new Error("No opaque surrounding surface found");
  });
}
function contrast(a: string, b: string) {
  const luminance = (color: string) => {
    const values = color.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("homepage contact has 3:1 idle boundaries and retains error and keyboard focus states", async ({ page }) => {
  await page.goto("/?province=ON#contact");
  const card = page.locator(".homepage-contact-card");
  const fields = card.locator("input, select, textarea");
  await expect(fields).toHaveCount(4);
  const cardBackground = await card.evaluate(el => getComputedStyle(el).backgroundColor);
  for (const field of await fields.all()) {
    const idle = await style(field);
    expect(parseFloat(idle.width)).toBeGreaterThan(0);
    expect(contrast(idle.border, idle.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(idle.border, cardBackground)).toBeGreaterThanOrEqual(3);
  }
  const name = fields.first();
  await name.focus();
  await expect(name).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
  expect(parseFloat((await style(name)).outlineWidth)).toBeGreaterThan(0);
  await card.getByRole("button", { name: /send message/i }).click(); // empty form: client-side validation only
  for (const field of await fields.all()) {
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveCSS("border-top-color", "rgb(179, 73, 73)");
  }
  await name.focus();
  await expect(name).toHaveCSS("border-top-color", "rgb(179, 73, 73)");
  expect(parseFloat((await style(name)).outlineWidth)).toBeGreaterThan(0);
  await name.fill("Test");
  await expect(name).toHaveAttribute("aria-invalid", "false");
  await expect(name).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
});

test("public input boundaries meet contrast and do not suppress focus or an explicit invalid border", async ({ page }) => {
  await page.goto("/partnerships");
  const form = page.locator(".public-redesign-partnerships form");
  const fields = form.locator('input:not([name="website"]), select, textarea');
  await expect(fields).toHaveCount(5);
  for (const field of await fields.all()) {
    const idle = await style(field);
    expect(parseFloat(idle.width)).toBeGreaterThan(0);
    expect(contrast(idle.border, idle.background)).toBeGreaterThanOrEqual(3);
    expect(contrast(idle.border, await surroundingSurface(field))).toBeGreaterThanOrEqual(3);
  }
  const input = fields.first();
  await input.focus();
  await expect(input).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
  expect(parseFloat((await style(input)).outlineWidth)).toBeGreaterThan(0);
  await input.blur();
  // Synthetic invalid state checks that the idle reset does not mask a component's own error border.
  await input.evaluate(el => { el.setAttribute("aria-invalid", "true"); (el as HTMLElement).style.borderColor = "rgb(185, 28, 28)"; });
  await expect(input).toHaveCSS("border-top-color", "rgb(185, 28, 28)");
  const checked = await form.evaluate(el => {
    const control = document.createElement("input");
    const rule = document.createElement("style");
    rule.textContent = ".selected-control-check { border: 1px solid rgb(20, 83, 45); }";
    document.head.append(rule);
    control.type = "checkbox";
    control.checked = true;
    control.className = "selected-control-check";
    control.style.setProperty("transition", "none", "important");
    control.style.appearance = "none";
    el.append(control);
    const color = getComputedStyle(control).borderTopColor;
    control.remove();
    rule.remove();
    return color;
  });
  expect(checked).toBe("rgb(20, 83, 45)");
});

test("pricing announces province selection, updates it by keyboard, and preserves visual state and navigation", async ({ page }) => {
  await page.goto("/pricing?province=ON");
  const pills = page.locator(".province-pill");
  const ontario = pills.filter({ hasText: "Ontario" });
  const bc = pills.filter({ hasText: "British Columbia" });
  await expect(ontario).toHaveAttribute("aria-pressed", "true");
  await expect(bc).toHaveAttribute("aria-pressed", "false");
  await expect(pills.locator('xpath=self::*[@aria-pressed="true"]')).toHaveCount(1);
  await expect(ontario).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
  await expect(ontario).toHaveCSS("background-color", "rgb(227, 239, 253)");
  await bc.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/province=BC/);
  await expect(bc).toHaveAttribute("aria-pressed", "true");
  await expect(ontario).toHaveAttribute("aria-pressed", "false");
  await expect(bc).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
  await expect(bc).toHaveCSS("background-color", "rgb(227, 239, 253)");
  const picker = page.locator("#individual-course-picker");
  const idle = await style(picker);
  expect(contrast(idle.border, idle.background)).toBeGreaterThanOrEqual(3);
  expect(contrast(idle.border, await surroundingSurface(picker))).toBeGreaterThanOrEqual(3);
  await picker.focus();
  await expect(picker).toHaveCSS("border-top-color", "rgb(23, 87, 184)");
  await page.reload();
  await expect(bc).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(ontario).toHaveAttribute("aria-pressed", "true");
  await expect(bc).toHaveAttribute("aria-pressed", "false");
});

// Text colour against the nearest solid surface behind it, as a reader sees it.
async function textContrast(locator: Locator) {
  const [color, background] = await locator.evaluate(el => {
    const solid = (value: string) => value !== "transparent" && !/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0(?:\.0+)?\s*\)/.test(value);
    for (let node: Element | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (solid(style.backgroundColor)) return [getComputedStyle(el).color, style.backgroundColor];
    }
    return [getComputedStyle(el).color, "rgb(255, 255, 255)"];
  });
  return contrast(color, background);
}

test("Incident Command headings stay readable on its light workspace", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/command");
  const title = page.getByRole("heading", { level: 1, name: "Echelon Command" });
  await expect(title).toBeVisible();
  expect(await textContrast(title)).toBeGreaterThanOrEqual(4.5);
  const headings = page.locator(".ec-workspace :is(h2, h3)");
  await expect(headings.first()).toBeVisible();
  expect(await headings.count()).toBeGreaterThanOrEqual(2);
  for (const heading of await headings.all()) {
    if (await heading.isVisible()) expect(await textContrast(heading), await heading.innerText()).toBeGreaterThanOrEqual(4.5);
  }
});

for (const width of [390, 1280]) {
  test(`the FAQ page leaves the site header's sign-in button readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/faq");
    const account = page.locator(".echelon-site-header .echelon-account-link");
    await expect(account).toBeVisible();
    await expect(account).toHaveCSS("color", "rgb(255, 255, 255)");
    expect(await textContrast(account)).toBeGreaterThanOrEqual(4.5);
    // The page's own links keep the page link colour.
    await expect(page.getByRole("link", { name: "Email Echelon" })).toHaveCSS("color", "rgb(23, 87, 184)");
  });
}

for (const path of ["/process", "/wastewater"]) {
  test(`${path} keeps its controls and labels readable on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const lab = page.getByRole("link", { name: /3D process lab/ });
    await expect(lab).toBeVisible();
    expect(await textContrast(lab)).toBeGreaterThanOrEqual(4.5);
    // A visitor is not told about study hours they cannot record.
    await expect(page.getByText(/record study hours|study-hours/i)).toHaveCount(0);
    // The process map is a list of full-size buttons, with nothing wider than the screen.
    const steps = page.locator(".snake-map__step");
    await expect(steps).toHaveCount(7);
    for (const step of await steps.all()) expect((await step.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const measure = () => page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      smallest: Math.min(...Array.from(document.querySelectorAll<HTMLElement>(".process-main *, .ww-main *"))
        .filter(el => el.offsetParent !== null && Array.from(el.childNodes).some(node => node.nodeType === 3 && node.textContent!.trim().length > 1))
        .map(el => parseFloat(getComputedStyle(el).fontSize))),
    }));
    const map = await measure();
    expect(map.overflow).toBeLessThanOrEqual(0);
    expect(map.smallest).toBeGreaterThanOrEqual(12);
    await page.getByRole("button", { name: /Full Overview/ }).click();
    await expect(page.getByText("KEY POINTS").first()).toBeVisible();
    const overview = await measure();
    expect(overview.overflow).toBeLessThanOrEqual(0);
    expect(overview.smallest).toBeGreaterThanOrEqual(12);
  });
}

test("the first Tab stop skips the menu and lands on the page's own heading", async ({ page }) => {
  await page.goto("/pricing");
  const heading = page.getByRole("heading", { level: 1 }).first();
  await heading.waitFor();
  const address = page.url();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content", exact: true });
  await expect(skip).toBeFocused();
  // Clipped to nothing until it has focus, then on screen and large enough to read.
  const box = (await skip.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThan(100);
  await page.keyboard.press("Enter");
  await expect(heading).toBeFocused();
  // The address keeps its own #section for the links that rely on one.
  expect(page.url()).toBe(address);
  // The next Tab carries on from the page, not from the menu again.
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".echelon-site-header"))).toBe(false);
  await page.mouse.click(5, 300);
  expect((await skip.boundingBox())!.height).toBeLessThanOrEqual(1);
});

for (const [layout, width, height] of [["phone", 390, 844], ["desktop", 1280, 900]] as const) {
  test(`skipping the menu on US Courses keeps the state and stream choices ahead (${layout})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/us/courses?country=US");
    const heading = page.getByRole("heading", { level: 1 }).first();
    await heading.waitFor();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();
    // The next stop is the first choice on the page, not something further down.
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const first = document.querySelector<HTMLElement>(".us-page select, .us-page a[href], .us-page button, .us-page input");
      return first === document.activeElement;
    })).toBe(true);
  });

  test(`skipping the menu on a paid course lands on the paywall, not the preview behind it (${layout})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route("**/api/trpc/**", route => {
      const names = decodeURIComponent(new URL(route.request().url()).pathname.split("/api/trpc/")[1]).split(",");
      const results = names.map(name => ({ result: { data: { json: name === "stripe.checkAccess" ? { hasAccess: false } : name === "quiz.getBankMeta" ? { totalQuestions: 500 } : null } } }));
      return route.fulfill({ json: new URL(route.request().url()).searchParams.has("batch") ? results : results[0] });
    });
    await page.goto("/us/games/fl-water-treatment-c");
    const gate = page.getByRole("dialog");
    await expect(gate).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const skip = page.getByRole("link", { name: "Skip to content", exact: true });
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(gate).toBeFocused();
    expect(await page.evaluate(() => !document.activeElement?.closest("[inert]"))).toBe(true);
  });
}

test("French pages say they are French, and name an English-only course as English", async ({ page }) => {
  // Start in French once. Later in this test the visitor switches to English.
  await page.addInitScript(() => { if (!localStorage.getItem("echelon-site-language")) localStorage.setItem("echelon-site-language", "fr"); });
  // Teams sets no page language of its own. It used to tell browsers it was English.
  await page.goto("/teams");
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr-CA");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Aller au contenu", exact: true })).toBeFocused();

  // A French menu over an English course: one line says the course is in English.
  await page.goto("/formulas-water1?course=class1-water");
  const course = page.locator(".echelon-course-bar .echelon-course-copy small");
  await expect(course).toContainText("cours en anglais");

  // In English there is nothing to explain.
  await page.evaluate(() => localStorage.setItem("echelon-site-language", "en"));
  await page.reload();
  await expect(course).toBeVisible();
  await expect(course).not.toContainText("cours en anglais");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a wrong address shows the site menu and two ways on", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page Not Found");
  await expect(page.locator(".echelon-site-header")).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to the home page", exact: true })).toHaveAttribute("href", "/");
  const finder = page.getByRole("link", { name: "Find your course", exact: true }).last();
  await expect(finder).toHaveAttribute("href", "/#find-course");
  expect((await finder.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("the jobs search lives in the page address and Back returns to the previous search", async ({ page }) => {
  await page.goto("/jobs?province=on");
  // An older province link still selects the province.
  await expect(page.getByRole("button", { name: "Ontario", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Job title or employer").fill("treatment operator");
  await page.getByLabel("City or region").fill("Thunder Bay");
  await page.getByRole("button", { name: /Search jobs/ }).click();
  await expect(page).toHaveURL(/\/jobs\?province=ON&q=treatment\+operator&where=Thunder\+Bay$/);
  await page.getByRole("button", { name: "Alberta", exact: true }).click();
  await expect(page).toHaveURL(/province=AB/);
  await page.goBack();
  await expect(page).toHaveURL(/province=ON&q=treatment\+operator/);
  await expect(page.getByRole("button", { name: "Ontario", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Job title or employer")).toHaveValue("treatment operator");
  // A shared link opens the same search.
  await page.goto("/jobs?q=pump&where=Sudbury&province=BC");
  await expect(page.getByLabel("Job title or employer")).toHaveValue("pump");
  await expect(page.getByLabel("City or region")).toHaveValue("Sudbury");
  await expect(page.getByRole("button", { name: "British Columbia", exact: true })).toHaveAttribute("aria-pressed", "true");
});
