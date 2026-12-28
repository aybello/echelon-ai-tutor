import { describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { extractAbandonedCheckout } from "./abandonedCheckout";
import {
  buildAbandonedCheckoutCopy,
  formatCheckoutPrice,
} from "./abandonedCheckoutEmail";
import {
  MAX_CART_AGE_MS,
  RECOVERY_DELAY_MS,
  isDueForRecovery,
  resolveRecoveryTarget,
  runAbandonedCheckoutRecovery,
} from "./jobs/abandonedCheckoutRecovery";

const getDatabase = vi.hoisted(() => vi.fn());
vi.mock("./db", () => ({ getDb: getDatabase }));

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const QUEBEC_KEYS = [
  "qc-opa", "qc-ord", "qc-ost", "qc-otufd", "qc-otund",
  "qc-oschv", "qc-ouca", "qc-odci", "qc-ocare", "qc-ocare-uv",
];

function expiredSession(overrides: Record<string, any> = {}) {
  return {
    id: "cs_test_abc123",
    mode: "payment",
    currency: "cad",
    amount_total: 29900,
    customer_details: { email: "Operator@Example.com" },
    metadata: {
      product_key: "class4-water",
      product_name: "Class 4 Water Treatment Exam Pass",
    },
    after_expiration: {
      recovery: { url: "https://checkout.stripe.com/c/pay/recover_abc" },
    },
    ...overrides,
  };
}

describe("abandoned checkout extraction", () => {
  it("captures the buyer, the course and the link back to the same cart", () => {
    const record = extractAbandonedCheckout(expiredSession());
    expect(record).not.toBeNull();
    expect(record!.email).toBe("operator@example.com");
    expect(record!.productKey).toBe("class4-water");
    expect(record!.amountCents).toBe(29900);
    expect(record!.recoveryUrl).toBe(
      "https://checkout.stripe.com/c/pay/recover_abc"
    );
  });

  it.each([null, { email: "buyer@example.org" }])("keeps checkout-only referral addresses out of follow-up (%j)", details => {
    const metadata = {
      product_key: "class4-water", customer_email: "buyer@example.org", individual_offer: "referral-v1",
    };
    for (const after_expiration of [undefined, expiredSession().after_expiration]) {
      expect(extractAbandonedCheckout(expiredSession({ metadata, customer_details: details, after_expiration }))).toBeNull();
    }
  });

  it.each([
    { currency: "USD", metadata: { product_key: "wpi-class1-water" } },
    { currency: "cad", metadata: { product_key: "wpi-class1-water", checkout_site: "US" } },
    { currency: "cad", metadata: { product_key: "wpi-class1-water", checkout_state: "AK" } },
    { currency: undefined, metadata: { product_key: "us-ww-treatment" } },
    { currency: undefined, metadata: { product_key: "wpi-class1-water", currency: "usd" } },
  ])("does not send US cart %j through Canadian recovery", cart => {
    expect(extractAbandonedCheckout(expiredSession(cart))).toBeNull();
  });

  it("preserves a Canadian WPI checkout even when Stripe did not supply a link", () => {
    const record = extractAbandonedCheckout(expiredSession({
      metadata: { product_key: "wpi-class1-water", currency: "cad" }, after_expiration: null,
    }));
    expect(record).toMatchObject({ productKey: "wpi-class1-water", currency: "cad", recoveryUrl: null });
  });

  it.each([
    { metadata: { product_key: "qc-not-a-course" } },
    { metadata: { product_key: "qc-opa-aqueduc" } },
    { currency: "usd", metadata: { product_key: "qc-opa" } },
    { currency: "eur", metadata: { product_key: "qc-ost" } },
    { metadata: { product_key: "qc-ord", currency: "usd" } },
    { metadata: { product_key: "qc-otufd", checkout_site: "US" } },
    { metadata: { product_key: "qc-otund", checkout_state: "NY" } },
  ])("keeps invalid or US Quebec carts out of recovery (%j)", cart => {
    expect(extractAbandonedCheckout(expiredSession(cart))).toBeNull();
  });

  it("excludes legacy USD and US-only queue entries before selecting addresses", async () => {
    const query = vi.fn(async (_sql: string, _args: unknown[]) => ({ rows: [] }));
    getDatabase.mockResolvedValueOnce(drizzle(query));
    const send = vi.fn();
    await runAbandonedCheckoutRecovery(send);
    expect(send).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledOnce();
    const [sql, args] = query.mock.calls[0]!;
    expect(sql).toContain("`currency` = ?");
    expect(sql).toContain("`productKey` in (");
    expect(args).toContain("cad");
    expect(args).toContain("wpi-class1-water");
    expect(args).not.toContain("us-ww-treatment");
    expect(args).not.toContain("tx-water-a");
  });

  it("never duplicates the team recovery path", () => {
    expect(
      extractAbandonedCheckout(
        expiredSession({ metadata: { teamFlexOrderId: "12", product_key: "x" } })
      )
    ).toBeNull();
    expect(
      extractAbandonedCheckout(
        expiredSession({
          metadata: { type: "team_flex_extension", product_key: "x" },
        })
      )
    ).toBeNull();
    expect(
      extractAbandonedCheckout(
        expiredSession({ metadata: { type: "team_hiring_addon", product_key: "x" } })
      )
    ).toBeNull();
  });

  it("drops sessions we cannot act on", () => {
    // No email means nobody to contact.
    expect(
      extractAbandonedCheckout(
        expiredSession({ customer_details: {}, customer_email: null, metadata: { product_key: "class4-water" } })
      )
    ).toBeNull();
    // No product means we cannot name what they were buying.
    expect(
      extractAbandonedCheckout(expiredSession({ metadata: {} }))
    ).toBeNull();
    // A test address must never be emailed as a customer.
    expect(
      extractAbandonedCheckout(
        expiredSession({ customer_details: { email: "probe@echelon.test" } })
      )
    ).toBeNull();
  });

  it("falls back through the email sources Stripe may populate", () => {
    const viaCustomerEmail = extractAbandonedCheckout(
      expiredSession({ customer_details: {}, customer_email: "buyer@example.com" })
    );
    expect(viaCustomerEmail!.email).toBe("buyer@example.com");

    const viaMetadata = extractAbandonedCheckout(
      expiredSession({
        customer_details: {},
        customer_email: null,
        metadata: { product_key: "class4-water", customer_email: "metadata-buyer@example.org" },
      })
    );
    expect(viaMetadata!.email).toBe("metadata-buyer@example.org");
  });

  it("refuses a recovery link that is not an https Stripe URL", () => {
    const record = extractAbandonedCheckout(
      expiredSession({ after_expiration: { recovery: { url: "javascript:alert(1)" } } })
    );
    expect(record!.recoveryUrl).toBeNull();
  });
});

describe("recovery timing", () => {
  const base = {
    optOut: false,
    recoveryEmailSentAt: null,
    recoveredAt: null,
  };

  it("waits before sending so a learner who simply reopened the tab is not interrupted", () => {
    const now = new Date("2026-10-10T12:00:00Z");
    expect(
      isDueForRecovery({
        ...base,
        abandonedAt: new Date(now.getTime() - 1 * HOUR),
        now,
      })
    ).toBe(false);
    expect(
      isDueForRecovery({
        ...base,
        abandonedAt: new Date(now.getTime() - RECOVERY_DELAY_MS - 1000),
        now,
      })
    ).toBe(true);
  });

  it("sends exactly one email and never a second", () => {
    const now = new Date("2026-10-10T12:00:00Z");
    expect(
      isDueForRecovery({
        ...base,
        recoveryEmailSentAt: new Date(now.getTime() - DAY),
        abandonedAt: new Date(now.getTime() - 2 * DAY),
        now,
      })
    ).toBe(false);
  });

  it("stays silent for opt-outs and recovered carts", () => {
    const now = new Date("2026-10-10T12:00:00Z");
    const abandonedAt = new Date(now.getTime() - 2 * DAY);
    expect(isDueForRecovery({ ...base, optOut: true, abandonedAt, now })).toBe(false);
    expect(
      isDueForRecovery({ ...base, recoveredAt: new Date(), abandonedAt, now })
    ).toBe(false);
  });

  it("does not surprise someone weeks later", () => {
    const now = new Date("2026-10-10T12:00:00Z");
    expect(
      isDueForRecovery({
        ...base,
        abandonedAt: new Date(now.getTime() - MAX_CART_AGE_MS - DAY),
        now,
      })
    ).toBe(false);
  });
});

describe("recovery target", () => {
  it.each(["class4-water", ...QUEBEC_KEYS])("prefers the Stripe link that reopens the same %s cart", productKey => {
    const target = resolveRecoveryTarget({
      productKey,
      productName: "Class 4 Water Treatment Exam Pass",
      amountCents: 29900,
      currency: "cad",
      recoveryUrl: "https://checkout.stripe.com/c/pay/recover_abc",
    });
    expect(target.checkoutUrl).toBe("https://checkout.stripe.com/c/pay/recover_abc");
    expect(target.priceLabel).toBe("CA$299");
    expect(target.productName).toBe("Class 4 Water Treatment Exam Pass");
  });

  it.each(QUEBEC_KEYS)("recovers %s at its exact Canadian practice page without a Stripe link", productKey => {
    const record = extractAbandonedCheckout(expiredSession({
      metadata: { product_key: productKey },
      amount_total: 9900,
      after_expiration: null,
    }));
    expect(record).toMatchObject({ productKey, currency: "cad", recoveryUrl: null });
    const target = resolveRecoveryTarget(record!);
    expect(target.checkoutUrl).toBe(`https://echeloninstitute.ca/quebec/pratique/${productKey}`);
    expect(target.priceLabel).toBe("CA$99");
    expect(target.productName).not.toBe("Echelon Exam Pass");
  });

  it("does not invent a Quebec study route for an unknown key", () => {
    const target = resolveRecoveryTarget({
      productKey: "qc-not-a-course",
      productName: null,
      amountCents: 0,
      currency: "cad",
      recoveryUrl: null,
    });
    expect(target.checkoutUrl).toBe("https://echeloninstitute.ca/pricing?course=qc-not-a-course");
  });

  it.each(["class4-water", "wpi-class1-water"])("preserves the selected %s pricing fallback when Stripe gave no link", productKey => {
    const target = resolveRecoveryTarget({
      productKey,
      productName: null,
      amountCents: 0,
      currency: "cad",
      recoveryUrl: null,
    });
    expect(target.checkoutUrl).toBe(`https://echeloninstitute.ca/pricing?course=${productKey}`);
    expect(target.productName).not.toBe("");
  });
});

describe("recovery email copy", () => {
  it("states the price and what the learner gets, without false urgency", () => {
    const copy = buildAbandonedCheckoutCopy({
      productName: "Class 4 Water Treatment Exam Pass",
      priceLabel: "CA$299",
    });
    const body = copy.paragraphs.join(" ");
    expect(copy.subject).toContain("Class 4 Water Treatment Exam Pass");
    expect(body).toContain("CA$299");
    expect(body).toContain("12 months");
    // No fake scarcity or expiry pressure.
    expect(body.toLowerCase()).not.toContain("expires in");
    expect(body.toLowerCase()).not.toContain("last chance");
    expect(body.toLowerCase()).not.toContain("hurry");
  });

  it("keeps prose free of em dashes", () => {
    const copy = buildAbandonedCheckoutCopy({
      productName: "Class 4 Water Treatment Exam Pass",
      priceLabel: "CA$299",
    });
    for (const p of [...copy.paragraphs, copy.subject, copy.cta]) {
      expect(p).not.toContain("—");
    }
  });

  it("formats whole and fractional prices the way checkout showed them", () => {
    expect(formatCheckoutPrice(29900, "cad")).toBe("CA$299");
    expect(formatCheckoutPrice(6950, "cad")).toBe("CA$69.50");
    expect(formatCheckoutPrice(9900, "usd")).toBe("US$99");
  });
});
