import { simulateTabReturn } from "./fixtures/visibility";
import { expect, test, type Page } from "@playwright/test";

// Exercise the real page with controlled payment responses. No Stripe charge,
// email, customer account or database write is made by this suite.
const pending = {
  paid: true, email: "", productKey: "oit", requiresSignIn: true,
  unlockedExamTypes: [], accessToken: null, accessExpiresAt: null,
  fulfillmentPending: true,
};
const ready = { ...pending, fulfillmentPending: false };
const unavailable = { ...pending, paid: false, productKey: "", fulfillmentPending: false };

async function mockConfirmation(page: Page, response: (attempt: number) => object | "disconnect" | Promise<object | "disconnect">) {
  let calls = 0;
  await page.route("**/api/trpc/**", async route => {
    const names = new URL(route.request().url()).pathname.split("/api/trpc/")[1].split(",");
    const results = [];
    for (const name of names) {
      const value = name === "stripe.verifySession" ? await response(++calls)
        : name === "dashboardAuth.me" ? { email: null }
        : name === "access.auditMyEntitlements" ? { isManager: false, unlockedExamTypes: [], purchasedProductKeys: [], courses: [] }
        : null;
      if (value === "disconnect") return route.abort("failed");
      results.push({ result: { data: { json: value } } });
    }
    await route.fulfill({ json: results });
  });
  const now = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now);
  return () => calls;
}

async function openConfirmation(page: Page, productKey = "oit") {
  await page.goto(`/purchase-success?session_id=cs_test_confirmation&product=${productKey}`);
  await page.clock.runFor(1000);
  await new Promise(resolve => setTimeout(resolve, 250));
  await page.clock.runFor(1000);
}

const dedicatedUsProducts = [
  { productKey: "us-class1-water", label: "US Class I Water Treatment — Practice Quiz", path: "/us-class1-water" },
  { productKey: "us-class1-water-dist", label: "US Class I Water Distribution — Practice Quiz", path: "/us-class1-water-dist" },
  { productKey: "us-texas-class-d-water", label: "Texas Class D Water — Practice Quiz", path: "/us-texas-class-d-water" },
];

for (const product of dedicatedUsProducts) {
  test(`a completed ${product.productKey} purchase opens its own study path`, async ({ page }) => {
    await mockConfirmation(page, () => ({ ...ready, productKey: product.productKey }));
    await openConfirmation(page, product.productKey);
    await expect(page.getByRole("link", { name: `Sign in — ${product.label}` }))
      .toHaveAttribute("href", `/login/otp?next=${encodeURIComponent(product.path)}`);
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
  });
}

for (const width of [1280, 390]) {
  test(`delayed fulfillment pauses honestly and manual recheck opens the course at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const calls = await mockConfirmation(page, n => n <= 6 ? pending : ready);
    await openConfirmation(page);
    await expect(page.getByRole("status")).toContainText("checking for your course access automatically");
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toHaveCount(0);
    if (width === 1280) {
      await new Promise(resolve => setTimeout(resolve, 2200));
      expect(calls()).toBe(1);
    }
    for (let n = 2; n <= 6; n++) {
      await page.clock.runFor(2100);
      await expect.poll(calls).toBe(n);
      await expect(page.getByRole("status")).toContainText(n === 6 ? "Automatic checks have paused" : "checking for your course access automatically");
    }
    await page.clock.runFor(60_000);
    expect(calls()).toBe(6);
    await expect(page.getByRole("status")).toContainText("do not need to purchase again");
    await page.getByRole("button", { name: "Check access again" }).click();
    await page.clock.runFor(1000);
    await expect(page.getByRole("link", { name: /Sign in — OIT — Water Treatment — Practice Quiz/ })).toHaveAttribute("href", "/login/otp?next=%2Fquiz");
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
    await page.clock.runFor(20_000);
    expect(calls()).toBe(7);
  });
}

test("automatic checks stop as soon as fulfillment is recorded", async ({ page }) => {
  const calls = await mockConfirmation(page, n => n === 1 ? pending : ready);
  await openConfirmation(page);
  await expect(page.getByRole("status")).toContainText("checking for your course access automatically");
  await page.clock.runFor(2100);
  await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
  await page.clock.runFor(20_000);
  expect(calls()).toBe(2);
});

for (const failure of ["disconnect", "server-unavailable"] as const) {
  test(`a ${failure} after confirmed payment preserves payment status and supports retry`, async ({ page }) => {
    await mockConfirmation(page, n => n === 1 ? pending : n === 2 ? (failure === "disconnect" ? "disconnect" : unavailable) : ready);
    await openConfirmation(page);
    await expect(page.getByRole("status")).toContainText("checking for your course access automatically");
    await page.clock.runFor(2100);
    await expect(page.getByRole("status")).toContainText("Automatic checks have paused");
    await expect(page.getByRole("heading", { name: "Payment Successful!" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toHaveCount(0);
    await page.getByRole("button", { name: "Check access again" }).click();
    await page.clock.runFor(1000);
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
  });
}

test("initial confirmation failure offers recheck without sending a charged customer back to buy", async ({ page }) => {
  await mockConfirmation(page, n => n === 1 ? unavailable : ready);
  await openConfirmation(page);
  await expect(page.getByText("If Stripe charged your card, do not purchase again.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Return to Pricing" })).toHaveCount(0);
  await page.getByRole("button", { name: "Check access again" }).click();
  await page.clock.runFor(1000);
  await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
});

test("slow confirmation requests cannot overlap or exhaust retries in the background", async ({ page }) => {
  let release!: (value: object) => void;
  const slow = new Promise<object>(resolve => { release = resolve; });
  const calls = await mockConfirmation(page, n => n === 1 ? pending : slow);
  await openConfirmation(page);
  await expect(page.getByRole("status")).toContainText("checking for your course access automatically");
  await page.clock.runFor(2100);
  await expect.poll(calls).toBe(2);
  await page.clock.runFor(60_000);
  expect(calls()).toBe(2);
  release(ready);
  await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
});

// Install after the synthetic RPC handler. Observe each batched operation,
// block external traffic, and require every billing POST to verify the same
// return session. Checkout creation or a direct provider request fails the test.
async function auditCheckoutReturn(page: Page) {
  const checks: unknown[] = [];
  const purchases: string[] = [];
  await page.route("**/*", route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== (process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000")) {
      if (/(^|\.)stripe\.com$/.test(url.hostname)) purchases.push(url.hostname);
      return route.abort();
    }
    if (url.pathname.startsWith("/api/trpc/")) {
      const names = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      names.forEach((name, index) => {
        if (name === "stripe.verifySession") checks.push(req.postDataJSON()?.[index]?.json);
        else if (/checkout/i.test(name) || (name.startsWith("stripe.") && req.method() === "POST")) purchases.push(name);
      });
    } else if (/^\/api\/.*(stripe|payment|checkout|purchase)/i.test(url.pathname)) {
      purchases.push(url.pathname);
      return route.abort();
    }
    return route.fallback();
  });
  return (expected: number) => {
    expect(purchases).toEqual([]);
    expect(checks).toEqual(Array.from({ length: expected }, () => ({ sessionId: "cs_test_confirmation" })));
  };
}

test("checkout return verifies the original session across a tab switch, reload and Back/Forward", async ({ page }) => {
  let recorded = false;
  const calls = await mockConfirmation(page, () => recorded ? ready : pending);
  const verifyOnly = await auditCheckoutReturn(page);
  await page.route("**/__checkout-handoff", route => route.fulfill({ contentType: "text/html", body: "<title>Local handoff</title>" }));
  await page.goto("/__checkout-handoff");
  await openConfirmation(page);
  const setup = page.getByRole("button", { name: "Continue to Study Setup" });
  await expect(page.getByRole("status")).toContainText("do not need to purchase again");
  await expect(setup).toHaveCount(0);
  const other = await page.context().newPage();
  await other.bringToFront();
  await page.bringToFront();
  await other.close();
  await simulateTabReturn(page);
  await page.clock.runFor(2100);
  await expect.poll(calls).toBe(2);
  await expect(page.getByRole("status")).toContainText("checking for your course access automatically");

  await page.reload();
  await expect.poll(async () => { await page.clock.runFor(100); return calls(); }).toBe(3);
  await expect(page.getByRole("status")).toContainText("do not need to purchase again");
  await expect(setup).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveTitle("Local handoff");
  recorded = true;
  await page.goForward();
  await expect.poll(async () => { await page.clock.runFor(100); return calls(); }).toBe(4);
  await expect(setup).toBeVisible();
  await expect(page.getByRole("link", { name: /Sign in — OIT .*Practice Quiz/ })).toHaveAttribute("href", "/login/otp?next=%2Fquiz");
  await page.clock.runFor(20_000);
  verifyOnly(4);
});

test("checkout return queues one status retry across a dropped response, offline double tap and reconnect", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: (value: object) => void;
  const held = new Promise<object>(resolve => { release = resolve; });
  const calls = await mockConfirmation(page, n => n === 1 ? pending : n === 2 ? "disconnect" : held);
  const verifyOnly = await auditCheckoutReturn(page);
  await openConfirmation(page);
  await expect(page.getByRole("status")).toContainText("checking for your course access automatically");
  await page.clock.runFor(2100);
  await expect(page.getByRole("status")).toContainText("Automatic checks have paused");
  await page.context().setOffline(true);
  try {
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await page.getByRole("button", { name: "Check access again" }).dblclick();
    await page.clock.runFor(10_000);
    await expect(page.getByRole("status")).toContainText("do not need to purchase again");
    await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toHaveCount(0);
    verifyOnly(2);
  } finally { await page.context().setOffline(false); }
  await expect.poll(async () => { await page.clock.runFor(100); return calls(); }).toBe(3);
  await page.clock.runFor(20_000);
  verifyOnly(3);
  release(ready);
  await expect(page.getByRole("button", { name: "Continue to Study Setup" })).toBeVisible();
  await page.clock.runFor(20_000);
  verifyOnly(3);
});
