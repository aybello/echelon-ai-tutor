import { purchaseEmailOutbox } from "../drizzle/schema";
import { ALL_PRODUCTS, productCurrency, productUnitAmountCents } from "./stripe/products";
/**
 * Purchase Flow Integration Tests
 * ─────────────────────────────────────────────────────────────────────────────
 * Covers the critical purchase flow:
 *   1. verifySession confirms payment while the signed webhook saves the purchase
 *   2. verifySession reports recorded webhook purchases idempotently
 *   3. verifySession reads customer_details.email when customer_email is null
 *   4. verifySession returns paid:false for unpaid sessions
 *   5. verifySession does not insert when email is missing
 *   6. getMyPurchases returns empty arrays when no email is provided
 *   7. checkAccess returns hasAccess:false when no purchase exists
 *   8. saveReferralSource completes without error
 *   9. Browser verification does not queue purchase email delivery
 *  10. No duplicate confirmation email when purchase already exists
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";

const mockCreateCheckoutSession = vi.hoisted(() => vi.fn());
const mockGetCommercialAvailability = vi.hoisted(() => vi.fn());
const mockPaymentSchemaReady = vi.hoisted(() => vi.fn());
const mockReceiptWrite = vi.hoisted(() => vi.fn());

vi.mock("./commercialAvailability", () => ({
  getCommercialAvailability: mockGetCommercialAvailability,
}));
vi.mock("./stripe/paymentSchemaReadiness", () => ({
  assertIndividualPaymentSchemaReady: mockPaymentSchemaReady,
}));

// ── Shared mutable Stripe session state ──────────────────────────────────────
// Tests mutate this object to control what Stripe returns.

const currentSession: Record<string, unknown> = {
  id: "cs_test_abc123",
  mode: "payment",
  payment_status: "paid",
  currency: "cad",
  customer_email: null,
  customer_details: { email: "buyer@example.com", phone: "+16135550100", name: "Test Buyer", address: null, tax_exempt: "none", tax_ids: [] },
  metadata: {
    product_key: "oit",
    product_name: "OIT Practice Pass",
    user_id: "",
    customer_email: "buyer@example.com",
    individual_access_policy: "individual-exam-pass-12-month-v1",
  },
  amount_subtotal: 4900,
  amount_total: 4900,
  payment_intent: "pi_test_xyz",
};

function setSession(overrides: Record<string, unknown>) {
  Object.assign(currentSession, {
    id: "cs_test_abc123",
    mode: "payment",
    payment_status: "paid",
    currency: "cad",
    customer_email: null,
    customer_details: { email: "buyer@example.com", phone: "+16135550100", name: "Test Buyer", address: null, tax_exempt: "none", tax_ids: [] },
    metadata: {
      product_key: "oit",
      product_name: "OIT Practice Pass",
      user_id: "",
      customer_email: "buyer@example.com",
      individual_access_policy: "individual-exam-pass-12-month-v1",
    },
    amount_subtotal: 4900,
    amount_total: 4900,
    payment_intent: "pi_test_xyz",
    livemode: false,
    created: 0,
    ...overrides,
  });
}

// ── In-memory DB mock ─────────────────────────────────────────────────────────

type PurchaseRow = {
  status?: string;
  id: number;
  userId: number | null;
  email: string;
  productKey: string;
  productName: string | null;
  amountCAD: number;
  stripeSessionId: string;
  stripePaymentIntentId: string | null;
  phone: string | null;
  referralSource: string | null;
  accessExpiresAt: Date | null;
  createdAt: Date;
};

let mockPurchases: PurchaseRow[] = [];
let nextId = 1;
let queuedEmails: unknown[] = [];

vi.mock("./db", () => ({
  getDb: vi.fn(async () => ({
    async transaction(work: (tx: any) => Promise<void>) { return work(this); },
    select: (projection?: Record<string, unknown>) => ({
      from: () => ({
        where: (cond: unknown) => ({
          limit: (n: number) => {
            // For duplicate check: return existing rows matching stripeSessionId
            // We approximate by returning all rows (tests control state)
            const rows = mockPurchases.slice(0, n);
            const result = projection ? rows.map(row => Object.fromEntries(
              Object.keys(projection).map(key => [key, row[key as keyof PurchaseRow]]),
            )) : rows;
            return Object.assign(Promise.resolve(result), { for: () => Promise.resolve(result) });
          },
          then: (resolve: (value: PurchaseRow[]) => unknown) => Promise.resolve(mockPurchases).then(resolve),
        }),
        orderBy: () => ({
          limit: (n: number) => Promise.resolve(mockPurchases.slice(0, n)),
        }),
        limit: (n: number) => Promise.resolve(mockPurchases.slice(0, n)),
      }),
    }),
    insert: (table: unknown) => ({
      values: (vals: Omit<PurchaseRow, "id" | "createdAt">) => {
        mockReceiptWrite("insert", table, vals);
        if (table === purchaseEmailOutbox) { queuedEmails.push(vals); return Promise.resolve(); }
        mockPurchases.push({
          id: nextId++,
          createdAt: new Date(),
        ...vals,
        referralSource: vals.referralSource ?? null,
        accessExpiresAt: vals.accessExpiresAt ?? null,
        } as PurchaseRow);
        return Promise.resolve();
      },
    }),
    update: () => ({
      set: (values: unknown) => {
        mockReceiptWrite("update", values);
        return { where: () => Promise.resolve() };
      },
    }),
    delete: () => ({
      where: (condition: unknown) => { mockReceiptWrite("delete", condition); return Promise.resolve(); },
    }),
  })),
}));

vi.mock("./email", () => ({
  sendPurchaseConfirmationEmail: vi.fn(async () => {}),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn(async () => true),
}));

// Mock the adapter so importing the router never requires a Stripe secret.
vi.mock("./stripe/stripe", () => ({
  stripe: {
    checkout: {
      sessions: {
        retrieve: vi.fn(async () => ({ ...currentSession })),
        list: vi.fn(async () => ({ data: [], has_more: false })),
        create: mockCreateCheckoutSession,
      },
    },
    paymentIntents: {
      retrieve: vi.fn(async () => ({
        status: "succeeded",
        latest_charge: { id: "ch_test_xyz", created: 1_789_684_600, paid: true },
      })),
    },
    balance: { retrieve: vi.fn(async () => ({ available: [] })) },
    webhooks: {
      constructEvent: vi.fn((body, sig, secret) => ({ ...currentSession, type: "checkout.session.completed" })),
    },
  },
}));

// ── Context helpers ───────────────────────────────────────────────────────────

function makeCtx(currency: "cad" | "usd" = "cad"): TrpcContext {
  const host = currency === "usd" ? "echelonpass.com" : "echeloninstitute.ca";
  return {
    user: null,
    studentEmail: null,
    req: { protocol: "https", headers: { host, origin: "https://" + host } } as TrpcContext["req"],
    res: { clearCookie: vi.fn(), cookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// ── Reset before each test ────────────────────────────────────────────────────

beforeEach(() => {
  mockPurchases = [];
  queuedEmails = [];
  nextId = 1;
  vi.clearAllMocks();
  mockCreateCheckoutSession.mockResolvedValue({ url: "https://checkout.stripe.test/cad" });
  mockGetCommercialAvailability.mockResolvedValue([{ key: "oit", questionCount: 400 }]);
  mockPaymentSchemaReady.mockResolvedValue(undefined);
  // Reset to default paid session
  setSession({});
});

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("stripe.createCheckoutSession", () => {
  it("creates new Individual Exam Pass sessions in CAD at the canonical CAD price", async () => {
    const result = await appRouter.createCaller(makeCtx()).stripe.createCheckoutSession({
      productKey: "oit",
    });

    expect(result).toEqual({ url: "https://checkout.stripe.test/cad" });
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({
      mode: "payment",
      line_items: [expect.objectContaining({
        price_data: expect.objectContaining({ currency: "cad", unit_amount: 4_900 }),
      })],
    }));
  });

  // Availability is mocked here to exercise charge construction, not to release products.
  it.each(ALL_PRODUCTS.map(product => [product.key, productUnitAmountCents(product), productCurrency(product)] as const))("requires Stripe phone collection for %s at its canonical amount and currency", async (key, price, currency) => {
    mockGetCommercialAvailability.mockResolvedValueOnce([{ key, questionCount: 400 }]);
    await appRouter.createCaller(makeCtx(currency)).stripe.createCheckoutSession({ productKey: key });
    expect(mockCreateCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({
      phone_number_collection: { enabled: true },
      mode: "payment",
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ currency, unit_amount: price }) })],
    }));
    const params = mockCreateCheckoutSession.mock.calls[0][0];
    expect(params.payment_intent_data).toEqual({ description: params.line_items[0].price_data.product_data.name });
    if (currency === "usd" || key.startsWith("qc-")) expect(params.after_expiration).toBeUndefined();
    else expect(params.after_expiration).toEqual({ recovery: { enabled: true, allow_promotion_codes: true } });
  });

  it("rechecks US availability on every new checkout instead of supplying an unguarded recovery link", async () => {
    const productKey = "tx-water-c-distribution";
    mockGetCommercialAvailability.mockResolvedValueOnce([{ key: productKey, questionCount: 250 }]);
    await appRouter.createCaller(makeCtx("usd")).stripe.createCheckoutSession({ productKey });
    expect(mockCreateCheckoutSession.mock.calls[0][0].after_expiration).toBeUndefined();
    mockGetCommercialAvailability.mockResolvedValueOnce([]);
    await expect(appRouter.createCaller(makeCtx("usd")).stripe.createCheckoutSession({ productKey }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);
  });

  it.each(["qc-opa", "qc-ord", "qc-ost", "qc-otufd", "qc-otund", "qc-oschv", "qc-ouca", "qc-odci", "qc-ocare", "qc-ocare-uv"] as const)("rechecks availability on every new checkout for %s instead of supplying an unguarded recovery link", async productKey => {
    mockGetCommercialAvailability.mockResolvedValueOnce([{ key: productKey, questionCount: 250 }]);
    await appRouter.createCaller(makeCtx()).stripe.createCheckoutSession({ productKey });
    expect(mockCreateCheckoutSession.mock.calls[0][0].after_expiration).toBeUndefined();
    mockGetCommercialAvailability.mockResolvedValueOnce([]);
    await expect(appRouter.createCaller(makeCtx()).stripe.createCheckoutSession({ productKey }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mockCreateCheckoutSession).toHaveBeenCalledTimes(1);
  });

  it("blocks checkout before Stripe when paid access cannot be durably recorded", async () => {
    mockPaymentSchemaReady.mockRejectedValueOnce(new Error("schema unavailable"));
    await expect(appRouter.createCaller(makeCtx()).stripe.createCheckoutSession({ productKey: "oit" }))
      .rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(mockCreateCheckoutSession).not.toHaveBeenCalled();
  });

  it("rejects a crafted USD currency payload before Stripe session creation", async () => {
    await expect(appRouter.createCaller(makeCtx()).stripe.createCheckoutSession({
      productKey: "oit",
      currency: "usd" as never,
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(mockCreateCheckoutSession).not.toHaveBeenCalled();
  });
});

describe("stripe.verifySession", () => {
  describe('current access from this receipt', () => {
    const owner = 'buyer@echelon.test';
    const t = Date.parse('2030-03-01T12:00:00Z');
    const sessionId = 'cs_test_abc123';
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(t);
      setSession({
        customer_email: owner,
        customer_details: { ...(currentSession.customer_details as object), email: owner },
        metadata: { product_key: 'oit', product_name: 'OIT Practice Pass', user_id: '', customer_email: owner, individual_access_policy: 'individual-exam-pass-12-month-v1' },
      });
    });
    afterEach(() => { vi.useRealTimers(); });

    const read = (studentEmail: string | null) => appRouter.createCaller({ ...makeCtx(), studentEmail }).stripe.verifySession({ sessionId });
    function record(accessExpiresAt: Date | null) {
      const row = { id: 1, userId: null, email: owner, productKey: 'oit', productName: 'OIT Practice Pass', amountCAD: 4900,
        stripeSessionId: sessionId, stripePaymentIntentId: 'pi_test_xyz', phone: null, referralSource: null,
        status: 'active', accessExpiresAt, createdAt: new Date(t) };
      mockPurchases.push(row);
      return row;
    }

    it.each([
      { status: 'active', ms: 1, current: true },
      { status: 'active', ms: 0, current: false },
      { status: 'active', ms: -1, current: false },
      { status: 'active', ms: null, current: true },
      { status: 'refunded', ms: null, current: false },
      { status: 'refunded', ms: 1, current: false },
      { status: 'disputed', ms: 1, current: false },
    ])('matching buyer: $status, expiry offset $ms', async ({ status, ms, current }) => {
      const row = record(null);
      row.status = status;
      row.accessExpiresAt = ms === null ? null : new Date(t + ms);
      const confirmation = await read(owner);
      if (status === 'active') expect(confirmation).toHaveProperty('receiptPurchaseId', row.id);
      else expect(confirmation).not.toHaveProperty('receiptPurchaseId');
      expect(confirmation).toMatchObject({ paid: true, fulfillmentPending: false, email: owner,
        requiresSignIn: false, purchaseCurrent: current, accessExpiresAt: row.accessExpiresAt,
        unlockedExamTypes: current ? ['oit'] : [], accessToken: null });
    });

    it.each([
      { label: 'anonymous', studentEmail: null, user: null },
      { label: 'mismatching OTP identity', studentEmail: 'other@echelon.test', user: null },
      { label: 'mismatching OAuth identity', studentEmail: null, user: { id: 2, email: 'other@echelon.test', role: 'user' } },
      { label: 'conflicting verified identities', studentEmail: owner, user: { id: 2, email: 'other@echelon.test', role: 'user' } },
    ])('does not disclose expiry or standing to $label across the expiry boundary', async viewer => {
      const row = record(new Date(t + 1));
      const visible = { paid: true, fulfillmentPending: false, productKey: 'oit', accessExpiresAt: null,
        requiresSignIn: true, email: '', unlockedExamTypes: [], purchaseCurrent: null, accessToken: null, adsConversion: null };
      const ctx = { ...makeCtx(), studentEmail: viewer.studentEmail, user: viewer.user } as TrpcContext;
      const { sendPurchaseConfirmationEmail } = await import('./email');
      for (const { status, ms } of [
        { status: 'active', ms: 1 }, { status: 'active', ms: 0 }, { status: 'active', ms: -1 },
        { status: 'active', ms: null }, { status: 'refunded', ms: 1 }, { status: 'disputed', ms: -1 },
      ]) {
        row.status = status;
        row.accessExpiresAt = ms === null ? null : new Date(t + ms);
        const stored = structuredClone(row);
        expect(await appRouter.createCaller(ctx).stripe.verifySession({ sessionId })).toEqual(visible);
        expect(mockPurchases).toEqual([stored]);
        expect(mockReceiptWrite).not.toHaveBeenCalled();
        expect(queuedEmails).toHaveLength(0);
        expect(sendPurchaseConfirmationEmail).not.toHaveBeenCalled();
        expect(ctx.res.cookie).not.toHaveBeenCalled();
      }
    });

    it('keeps a paid session without a row pending, not inactive', async () => {
      await expect(read(owner)).resolves.toMatchObject({ paid: true, fulfillmentPending: true, purchaseCurrent: null, unlockedExamTypes: [] });
    });
  });

  it("returns only actual paid amount/currency and opaque order ID after signed fulfillment when purchase measurement is configured", async () => {
    const originalLabel = process.env.GOOGLE_ADS_PURCHASE_LABEL;
    const originalStart = process.env.GOOGLE_ADS_PURCHASE_START_AT;
    process.env.GOOGLE_ADS_PURCHASE_LABEL = "SyntheticPurchase_123";
    process.env.GOOGLE_ADS_PURCHASE_START_AT = "2026-10-05T20:00:00Z";
    try {
      setSession({ livemode: true, created: Date.parse("2026-10-06T12:00:00Z") / 1000, amount_total: 3920 });
      const caller = appRouter.createCaller(makeCtx());
      const pending = await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });
      expect(pending.adsConversion).toBeNull();
      expect(mockPurchases).toHaveLength(0);
      mockPurchases.push({
        id: 1, userId: null, email: "buyer@example.com", productKey: "oit", productName: "OIT",
        amountCAD: 3920, stripeSessionId: "cs_test_abc123", stripePaymentIntentId: "pi_test_xyz",
        phone: "+16135550100", referralSource: null, accessExpiresAt: new Date("2027-10-06"), createdAt: new Date(),
      });
      const ready = await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });
      expect(ready.adsConversion).toEqual({ sendTo: "AW-18491909141/SyntheticPurchase_123", value: 39.2, currency: "CAD", transactionId: expect.stringMatching(/^echelon_[a-f0-9]{64}$/) });
      expect(JSON.stringify(ready.adsConversion)).not.toMatch(/buyer|16135550100|cs_test|pi_test/);
      expect(ready.accessToken).toBeNull(); expect(ready.email).toBe("");
      expect(mockPurchases).toHaveLength(1); expect(queuedEmails).toHaveLength(0);
      delete process.env.GOOGLE_ADS_PURCHASE_LABEL;
      expect((await caller.stripe.verifySession({ sessionId: "cs_test_abc123" })).adsConversion).toBeNull();
    } finally {
      if (originalLabel === undefined) delete process.env.GOOGLE_ADS_PURCHASE_LABEL;
      else process.env.GOOGLE_ADS_PURCHASE_LABEL = originalLabel;
      if (originalStart === undefined) delete process.env.GOOGLE_ADS_PURCHASE_START_AT;
      else process.env.GOOGLE_ADS_PURCHASE_START_AT = originalStart;
    }
  });

  it("waits for the signed webhook to record a new paid purchase", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });

    expect(result.paid).toBe(true);
    expect(result.email).toBe("");
    expect(result.requiresSignIn).toBe(true);
    expect(result.accessToken).toBeNull();
    expect(result.productKey).toBe("oit");
    expect(result.fulfillmentPending).toBe(true);
    expect(mockPurchases).toHaveLength(0);
  });

  it("reports a failure instead of presenting a database outage as pending fulfilment", async () => {
    vi.mocked(getDb).mockResolvedValueOnce(null as any);

    const result = await appRouter.createCaller(makeCtx()).stripe.verifySession({
      sessionId: "cs_test_database_outage",
    });

    expect(result).toMatchObject({ paid: false, fulfillmentPending: false });
    expect(mockPurchases).toHaveLength(0);
  });

  it("does not write a historical session from the browser confirmation path", async () => {
    setSession({
      metadata: {
        product_key: "oit",
        product_name: "OIT Practice Pass",
        user_id: "",
        customer_email: "buyer@example.com",
      },
    });

    await appRouter.createCaller(makeCtx()).stripe.verifySession({ sessionId: "cs_test_historical" });

    expect(mockPurchases).toHaveLength(0);
  });

  it("verifies a valid historical USD session without writing duplicate access or receipt records", async () => {
    setSession({
      currency: "usd",
      amount_subtotal: 3_500,
      amount_total: 3_500,
    });

    const result = await appRouter.createCaller(makeCtx()).stripe.verifySession({
      sessionId: "cs_test_historical_usd",
    });

    expect(result).toMatchObject({ paid: true, productKey: "oit", fulfillmentPending: true });
    expect(mockPurchases).toHaveLength(0);
    expect(queuedEmails).toHaveLength(0);
  });

  it("does not turn a copied checkout URL into a verified email session", async () => {
    for (const email of [null, "someone-else@example.com", "buyer@example.com"]) {
      const ctx = { ...makeCtx(), studentEmail: email };
      const result = await appRouter.createCaller(ctx).stripe.verifySession({ sessionId: "cs_test_abc123" });
      expect(ctx.res.cookie).not.toHaveBeenCalled();
      expect(result.accessToken).toBeNull();
      expect(result.requiresSignIn).toBe(email !== "buyer@example.com");
      expect(result.email).toBe(email === "buyer@example.com" ? email : "");
    }
  });

  it("does not insert a duplicate if the session is already in DB", async () => {
    // Pre-populate DB with the same session
    const recordedExpiry = new Date("2027-09-17T22:36:40.000Z");
    mockPurchases.push({
      id: 1, userId: null, email: "buyer@example.com", productKey: "oit",
      productName: "OIT Practice Pass", amountCAD: 14900,
      stripeSessionId: "cs_test_abc123", stripePaymentIntentId: "pi_test_xyz",
      phone: null, referralSource: null, accessExpiresAt: recordedExpiry, createdAt: new Date(),
    });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });

    expect(result.fulfillmentPending).toBe(false);
    expect(result.accessExpiresAt).toBeNull();
    expect(mockPurchases[0].accessExpiresAt).toEqual(recordedExpiry);
    // Should still only have 1 row and no browser-side duplicate.
    expect(mockPurchases).toHaveLength(1);
  });

  it("restores an already-recorded historical USD pass without duplicate access or receipt records", async () => {
    const recordedExpiry = new Date("2027-09-17T22:36:40.000Z");
    setSession({ currency: "usd", amount_subtotal: 3_500, amount_total: 3_500 });
    mockPurchases.push({
      id: 1, userId: null, email: "buyer@example.com", productKey: "oit",
      productName: "OIT Practice Pass", amountCAD: 3_500,
      stripeSessionId: "cs_test_abc123", stripePaymentIntentId: "pi_test_xyz",
      phone: null, referralSource: null, accessExpiresAt: recordedExpiry, createdAt: new Date(),
    });

    const result = await appRouter.createCaller({ ...makeCtx(), studentEmail: 'buyer@example.com' }).stripe.verifySession({
      sessionId: "cs_test_abc123",
    });

    expect(result).toMatchObject({ paid: true, fulfillmentPending: false, accessExpiresAt: recordedExpiry });
    expect(mockPurchases).toHaveLength(1);
    expect(queuedEmails).toHaveLength(0);
  });

  it("reads customer_details.email when customer_email is null", async () => {
    setSession({
      customer_email: null,
      customer_details: { email: "details@example.com", phone: null },
      metadata: {
        product_key: "oit",
        product_name: "OIT Practice Pass",
        user_id: "",
        customer_email: "details@example.com",
      },
    });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });

    expect(result.email).toBe("");
    expect(result.fulfillmentPending).toBe(true);
    expect(mockPurchases).toHaveLength(0);
  });

  it("returns paid:false and does not insert for unpaid sessions", async () => {
    setSession({ payment_status: "unpaid" });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.verifySession({ sessionId: "cs_test_unpaid" });

    expect(result.paid).toBe(false);
    expect(mockPurchases).toHaveLength(0);
  });

  it("does not insert when both customer_email and customer_details.email are null", async () => {
    setSession({
      customer_email: null,
      customer_details: null,
      metadata: { product_key: "oit", product_name: "OIT Practice Pass", user_id: "", customer_email: "" },
    });

    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.verifySession({ sessionId: "cs_test_noemail" });

    expect(result).toBeDefined();
    expect(mockPurchases).toHaveLength(0);
  });
});

describe("stripe.getMyPurchases", () => {
  it("throws UNAUTHORIZED when user is not logged in", async () => {
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.stripe.getMyPurchases()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("denies a pass at its exact recorded expiry boundary", async () => {
    vi.useFakeTimers();
    try {
      const cutoff = new Date("2027-09-21T14:30:00.000Z");
      vi.setSystemTime(cutoff);
      const ctx = {
        ...makeCtx(),
        user: { id: 1, email: "buyer@example.com", role: "user" },
      } as TrpcContext;

      mockPurchases.push({
        id: 1, userId: 1, email: "buyer@example.com", productKey: "oit",
        productName: "OIT Practice Pass", amountCAD: 4900,
        stripeSessionId: "cs_expiry_boundary", stripePaymentIntentId: "pi_expiry_boundary",
        phone: null, referralSource: null, accessExpiresAt: new Date(cutoff.getTime() + 1), createdAt: new Date(),
        status: "active",
      } as PurchaseRow);

      await expect(appRouter.createCaller(ctx).stripe.getMyPurchases()).resolves.toMatchObject({
        unlockedExamTypes: ["oit"],
      });

      mockPurchases[0].accessExpiresAt = cutoff;
      await expect(appRouter.createCaller(ctx).stripe.getMyPurchases()).resolves.toMatchObject({
        unlockedExamTypes: [],
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("stripe.checkAccess", () => {
  // OIT and OIT-WW are free exam types — always returns hasAccess:true regardless of login or purchase
  it("returns hasAccess:false for a guest checking OIT (now paid)", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.checkAccess({ examType: "oit" });
    expect(result.hasAccess).toBe(false);
  });

  it("returns hasAccess:false for OIT when user has no purchase (now paid)", async () => {
    // OIT is free — no purchase required
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.checkAccess({ examType: "oit" });
    expect(result.hasAccess).toBe(false);
  });

  it("returns hasAccess:false for a paid exam type when user has no purchase", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stripe.checkAccess({ examType: "class1-water" });
    expect(result.hasAccess).toBe(false);
  });
});

describe("post-checkout learner changes", () => {
  const sessionId = "cs_test_ref";
  const buyer = "buyer@example.com";
  beforeEach(() => {
    mockPurchases.push({
      id: 4, userId: null, email: buyer, productKey: "us-class1-water", productName: "US Class I",
      amountCAD: 12900, stripeSessionId: sessionId, stripePaymentIntentId: "pi_test",
      status: "active", phone: null, referralSource: null, accessExpiresAt: null, createdAt: new Date(),
    });
  });

  it("lets the verified buyer answer the referral question", async () => {
    const caller = appRouter.createCaller({ ...makeCtx("usd"), studentEmail: buyer });
    expect(await caller.stripe.saveReferralSource({ sessionId, referralSource: "Reddit" })).toEqual({ success: true });
    expect(mockReceiptWrite).toHaveBeenCalledWith("update", { referralSource: "Reddit" });
  });

  it.each([null, "other@example.com"])("does not let a receipt URL authorize writes for %s", async studentEmail => {
    const caller = appRouter.createCaller({ ...makeCtx("usd"), studentEmail });
    expect(await caller.stripe.saveReferralSource({ sessionId, referralSource: "Reddit" })).toEqual({ success: false });
    const examDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    expect(await caller.stripe.saveExamDate({ sessionId, examDate })).toEqual({ status: "purchase_not_found" });
    expect(mockReceiptWrite).not.toHaveBeenCalled();
  });
});

describe("purchase flow — confirmation email", () => {
  it("does not queue a confirmation email from the browser verification path", async () => {
    const { sendPurchaseConfirmationEmail } = await import("./email");

    const caller = appRouter.createCaller(makeCtx());
    await caller.stripe.verifySession({ sessionId: "cs_test_email" });

    // Browser verification never fulfills a purchase or queues email delivery.
    await new Promise(r => setTimeout(r, 10));
    expect(queuedEmails).toHaveLength(0);
    expect(sendPurchaseConfirmationEmail).not.toHaveBeenCalled();
  });

  it("does not send a confirmation email for an already recorded purchase", async () => {
    const { sendPurchaseConfirmationEmail } = await import("./email");

    // Pre-populate DB so the duplicate check finds a match
    mockPurchases.push({
      id: 1, userId: null, email: "buyer@example.com", productKey: "oit",
      productName: "OIT Practice Pass", amountCAD: 14900,
      stripeSessionId: "cs_test_abc123", stripePaymentIntentId: "pi_test_xyz",
      phone: null, referralSource: null, accessExpiresAt: null, createdAt: new Date(),
    });

    const caller = appRouter.createCaller(makeCtx());
    await caller.stripe.verifySession({ sessionId: "cs_test_abc123" });

    expect(sendPurchaseConfirmationEmail).not.toHaveBeenCalled();
  });
});
