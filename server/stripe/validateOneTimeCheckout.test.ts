/**
 * Tests for validateOneTimeCheckout — the canonical Stripe purchase validator.
 * Verifies that only legitimate one-time payment sessions are accepted.
 */
import { describe, it, expect } from "vitest";
import { validateOneTimeCheckout } from "./validateOneTimeCheckout";
import { ALL_PRODUCTS } from "../../shared/products";
import { LEGACY_INDIVIDUAL_USD_PRICES, POST_CUTOVER_CAD_ONLY_PRODUCTS } from "./legacyUsdCheckout";
import type Stripe from "stripe";

// Use the first product from the catalogue for tests
const PRODUCT = ALL_PRODUCTS[0]; // "oit" — priceCAD: 4900

function makeSession(overrides: Partial<Stripe.Checkout.Session> = {}): Stripe.Checkout.Session {
  return {
    id: "cs_test_abc123",
    object: "checkout.session",
    mode: "payment",
    payment_status: "paid",
    currency: "cad",
    amount_subtotal: PRODUCT.priceCAD,
    amount_total: PRODUCT.priceCAD,
    metadata: {
      product_key: PRODUCT.key,
      product_name: PRODUCT.name,
      customer_email: "operator@example.com",
    },
    customer_details: {
      email: "operator@example.com",
      name: "Test Operator",
      phone: null,
      address: null,
      tax_exempt: "none",
      tax_ids: [],
    },
    customer_email: null,
    payment_intent: "pi_test_xyz",
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

describe("validateOneTimeCheckout", () => {
  it("keeps currency coverage private, complete and mutually exclusive", () => {
    // Every catalogue product is exactly one of three categories:
    //   (a) native-USD  — currency "usd", carries priceUSD (US state banks)
    //   (b) post-cutover CAD-only — listed, never had a USD session
    //   (c) pre-cutover CAD — restorable from the private historical USD allowlist
    const cadNativeKeys = ALL_PRODUCTS
      .filter((product) => (product.currency ?? "cad") === "cad")
      .map((product) => product.key);
    const usdNativeKeys = ALL_PRODUCTS
      .filter((product) => product.currency === "usd")
      .map((product) => product.key);

    // Pre-cutover CAD products (excluding the explicit post-cutover CAD-only
    // list) must all remain restorable from the historical USD allowlist.
    expect(Object.keys(LEGACY_INDIVIDUAL_USD_PRICES).sort()).toEqual(
      cadNativeKeys
        .filter((key) => !POST_CUTOVER_CAD_ONLY_PRODUCTS.includes(key))
        .sort(),
    );

    // Every post-cutover CAD-only product exists, is CAD-native, and never
    // carries a historical USD subtotal.
    for (const key of POST_CUTOVER_CAD_ONLY_PRODUCTS) {
      expect(cadNativeKeys).toContain(key);
      expect(LEGACY_INDIVIDUAL_USD_PRICES[key]).toBeUndefined();
    }

    // Native-USD products each carry a positive USD price, are never in the
    // CAD-era historical allowlist, and are never the CAD-only list.
    expect(usdNativeKeys.length).toBeGreaterThan(0);
    for (const key of usdNativeKeys) {
      const product = ALL_PRODUCTS.find((item) => item.key === key)!;
      expect(product.priceUSD).toBeTypeOf("number");
      expect((product.priceUSD ?? 0) > 0).toBe(true);
      expect(LEGACY_INDIVIDUAL_USD_PRICES[key]).toBeUndefined();
      expect(POST_CUTOVER_CAD_ONLY_PRODUCTS).not.toContain(key);
    }
  });

  it("accepts a paid one-time session with a known canonical product and catalogue subtotal", () => {
    const result = validateOneTimeCheckout(makeSession());
    expect(result.productKey).toBe(PRODUCT.key);
    expect(result.email).toBe("operator@example.com");
    expect(result.currency).toBe("cad");
    expect(result.amountPaidCents).toBe(PRODUCT.priceCAD);
    expect(result.paymentIntentId).toBe("pi_test_xyz");
  });

  it("accepts Limited Surface Water only at the approved CA$49 catalogue price, never as a legacy USD purchase", () => {
    const productKey = "limited-surface-water";
    const session = makeSession({
      metadata: { product_key: productKey },
      currency: "cad",
      amount_subtotal: 4_900,
      amount_total: 4_900,
    });
    expect(validateOneTimeCheckout(session)).toMatchObject({ productKey, currency: "cad", amountPaidCents: 4_900 });
    expect(() => validateOneTimeCheckout({ ...session, currency: "usd", amount_subtotal: 3_500, amount_total: 3_500 })).toThrow("unsupported historical USD price");
    expect(() => validateOneTimeCheckout({ ...session, amount_subtotal: 3_500 })).toThrow("does not match the product catalogue");
  });

  it("rejects a subscription Checkout session even when payment_status is paid", () => {
    const session = makeSession({ mode: "subscription" });
    expect(() => validateOneTimeCheckout(session)).toThrow("not a one-time purchase checkout");
  });

  it("rejects a Teams Checkout session with no product_key", () => {
    const session = makeSession({ metadata: {} });
    expect(() => validateOneTimeCheckout(session)).toThrow("missing canonical product metadata");
  });

  it("rejects a caller-selected product because verifySession has no productKey input", () => {
    // The validator derives product from metadata only — no client input accepted
    const session = makeSession({ metadata: { product_key: "unknown-product-key" } });
    expect(() => validateOneTimeCheckout(session)).toThrow("unknown product");
  });

  it("rejects an unknown metadata product_key", () => {
    const session = makeSession({ metadata: { product_key: "not-a-real-product" } });
    expect(() => validateOneTimeCheckout(session)).toThrow("unknown product");
  });

  it("rejects a mismatched amount_subtotal", () => {
    const session = makeSession({ amount_subtotal: PRODUCT.priceCAD - 100 });
    expect(() => validateOneTimeCheckout(session)).toThrow("does not match the product catalogue");
  });

  it("accepts a valid historical USD session without restoring USD to the catalogue", () => {
    const result = validateOneTimeCheckout(makeSession({
      currency: "usd",
      amount_subtotal: 3_500,
      amount_total: 3_500,
    }));
    expect(result.currency).toBe("usd");
    expect(result.amountPaidCents).toBe(3_500);
  });

  it("rejects an unsupported historical USD subtotal", () => {
    expect(() => validateOneTimeCheckout(makeSession({
      currency: "usd",
      amount_subtotal: 3_600,
      amount_total: 3_600,
    }))).toThrow("does not match the product catalogue");
  });

  it("accepts a native-USD US state-bank session at its USD catalogue price", () => {
    const usProduct = ALL_PRODUCTS.find((p) => p.currency === "usd" && p.key === "tx-water-a")!;
    const result = validateOneTimeCheckout(makeSession({
      currency: "usd",
      amount_subtotal: usProduct.priceUSD!,
      amount_total: usProduct.priceUSD!,
      metadata: { product_key: usProduct.key, product_name: usProduct.name, customer_email: "operator@example.com" },
    }));
    expect(result.currency).toBe("usd");
    expect(result.amountPaidCents).toBe(usProduct.priceUSD);
    expect(result.productKey).toBe("tx-water-a");
  });

  it("rejects a native-USD product paid in CAD", () => {
    const usProduct = ALL_PRODUCTS.find((p) => p.currency === "usd" && p.key === "tx-water-a")!;
    expect(() => validateOneTimeCheckout(makeSession({
      currency: "cad",
      amount_subtotal: usProduct.priceUSD!,
      amount_total: usProduct.priceUSD!,
      metadata: { product_key: usProduct.key, product_name: usProduct.name, customer_email: "operator@example.com" },
    }))).toThrow("currency does not match the product");
  });

  it("rejects a native-USD session with a wrong USD subtotal", () => {
    const usProduct = ALL_PRODUCTS.find((p) => p.currency === "usd" && p.key === "tx-water-a")!;
    expect(() => validateOneTimeCheckout(makeSession({
      currency: "usd",
      amount_subtotal: usProduct.priceUSD! - 100,
      amount_total: usProduct.priceUSD! - 100,
      metadata: { product_key: usProduct.key, product_name: usProduct.name, customer_email: "operator@example.com" },
    }))).toThrow("does not match the product catalogue");
  });

  it("accepts a lower amount_total when amount_subtotal matches and a promotion was applied", () => {
    const session = makeSession({
      amount_subtotal: PRODUCT.priceCAD,
      amount_total: PRODUCT.priceCAD - 500, // discount applied
    });
    const result = validateOneTimeCheckout(session);
    expect(result.amountPaidCents).toBe(PRODUCT.priceCAD - 500);
    expect(result.productKey).toBe(PRODUCT.key);
  });

  it("uses server-derived email from customer_details, not client-supplied metadata", () => {
    const session = makeSession({
      customer_details: {
        email: "real@example.com",
        name: null,
        phone: null,
        address: null,
        tax_exempt: "none",
        tax_ids: [],
        business_name: null,
        individual_name: null,
      },
      metadata: {
        product_key: PRODUCT.key,
        customer_email: "fixture-18@example.com", // should be ignored
      },
    });
    const result = validateOneTimeCheckout(session);
    expect(result.email).toBe("real@example.com");
  });
  it.each(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"])("preserves %s USD sales and previously issued CAD sessions", key => {
    const metadata = { product_key: key };
    const usd = makeSession({ metadata, currency: "usd", amount_subtotal: 12900, amount_total: 9900 });
    expect(validateOneTimeCheckout(usd)).toMatchObject({ currency: "usd", amountPaidCents: 9900, productKey: key });
    expect(() => validateOneTimeCheckout({ ...usd, amount_subtotal: 14900 })).toThrow(/amount does not match/);
    const cad = { ...usd, currency: "cad", amount_subtotal: 14900, amount_total: 14900 };
    expect(validateOneTimeCheckout(cad)).toMatchObject({ currency: "cad", amountPaidCents: 14900 });
    expect(() => validateOneTimeCheckout({ ...cad, amount_subtotal: 12900 })).toThrow(/amount does not match/);
  });

  it.each(["qc-opa", "qc-ord", "qc-ost", "qc-otufd", "qc-otund", "qc-oschv", "qc-ouca", "qc-odci", "qc-ocare", "qc-ocare-uv"])("accepts only the approved CA$99 currency and subtotal for %s", key => {
    const metadata = { product_key: key, customer_email: "operator@example.com" };
    const session = makeSession({ metadata, currency: "cad", amount_subtotal: 9900, amount_total: 9900 });
    expect(validateOneTimeCheckout(session)).toMatchObject({ productKey: key, currency: "cad", amountPaidCents: 9900 });
    expect(() => validateOneTimeCheckout({ ...session, amount_subtotal: 4900 })).toThrow(/amount does not match/);
    expect(() => validateOneTimeCheckout({ ...session, currency: "usd" })).toThrow(/unsupported historical USD/);
  });

  it.each([false, true])("preserves exact former Florida Level 3 USD payments with a pricing marker: %s", marked => {
    const metadata = { product_key: "fl-water-distribution-l3", ...(marked ? {
      individual_pricing: "us-usd-v1", checkout_site: "US", currency: "usd",
    } : {}) };
    const previous = makeSession({ metadata, currency: "usd", amount_subtotal: 17900, amount_total: 17900 });
    expect(validateOneTimeCheckout(previous)).toMatchObject({ productKey: metadata.product_key, currency: "usd", amountPaidCents: 17900 });
    const current = { ...previous, amount_subtotal: 12900, amount_total: 12900 };
    expect(validateOneTimeCheckout(current)).toMatchObject({ currency: "usd", amountPaidCents: 12900 });
    expect(ALL_PRODUCTS.find(product => product.key === metadata.product_key)?.priceUSD).toBe(12900);
    for (const subtotal of [7900, 12899, 12901, 17899, 17901, 22900]) {
      expect(() => validateOneTimeCheckout({ ...previous, amount_subtotal: subtotal })).toThrow(/amount does not match/);
    }
    expect(() => validateOneTimeCheckout({ ...previous, currency: "cad" })).toThrow(/currency does not match/);
    expect(() => validateOneTimeCheckout({ ...previous, payment_status: "unpaid" })).toThrow(/has not completed/);
    expect(() => validateOneTimeCheckout({ ...previous, metadata: { ...metadata, individual_pricing: "unsupported", checkout_site: "US" } })).toThrow(/unknown product/);
  });

  it("does not apply Florida's former USD subtotal to any unrelated product", () => {
    expect(() => validateOneTimeCheckout(makeSession({
      metadata: { product_key: "fl-water-treatment-c" }, currency: "usd", amount_subtotal: 17900, amount_total: 17900,
    }))).toThrow(/amount does not match/);
  });

  it.each(["fl-water-distribution-l3", "fl-water-treatment-c"])("rejects absent USD subtotals for %s", productKey => {
    for (const subtotal of [null, undefined]) {
      expect(() => validateOneTimeCheckout(makeSession({
        metadata: { product_key: productKey }, currency: "usd", amount_subtotal: subtotal,
      }))).toThrow(/amount does not match/);
    }
  });

});
