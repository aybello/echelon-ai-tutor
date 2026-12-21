import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { drizzle } from "drizzle-orm/mysql-proxy";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { getTrpcRateLimitPolicy } from "../trpcRateLimit";
import { OFFER_PROOF_COOKIE, REFERRAL_CODE_PATTERN } from "../../shared/referral";
import type { Database } from "./eventLedger";
import type { PaymentTransaction } from "./paymentState";
import { buyerHash, consumeOfferCode, issueOfferProof, referralBuyer, requestOfferCode } from "./referralIdentity";
import { createOfferCheckout, verifiedOfferEmail } from "./referralCheckout";
import { applyReferralReward, reverseReferralReward } from "./referralRewards";
import { createReferral, myReferral, qualifies } from "./referrals";
import { referralRouter } from "../routers/referralRouter";

const sendCode = vi.hoisted(() => vi.fn());
vi.mock("../email", () => ({ sendOtpEmail: sendCode }));

const buyer = "buyer@example.test";
const sender = "operator@example.test";
const code = "a".repeat(32);
const expiry = "2030-03-01 00:00:00";
const eligible = [21, null, sender, "oit", "Training", 4900, "cs_test_1", "pi_1", expiry];
const pending = [buyerHash(buyer), code, null, "pending", new Date().toISOString().slice(0, 19).replace("T", " ")];

function browser(email: string | null = null) {
  const cookies: Record<string, string> = {};
  const res = {
    setHeader: vi.fn(), cookie: vi.fn((name: string, value: string) => { cookies[name] = value; }),
    clearCookie: vi.fn((name: string) => { delete cookies[name]; }),
  };
  return { user: null, studentEmail: email, req: { cookies, headers: {} }, res } as unknown as TrpcContext;
}

// Compile real Drizzle queries and drive their row mapping with synthetic
// fixture rows. Database locking still needs the separate MySQL rehearsal.
function fixture(...reads: unknown[][][]) {
  const writes: { query: string; args: unknown[] }[] = [];
  const selects: string[] = [];
  const db = drizzle(async (query, args, op) => {
    if (op === "all") {
      selects.push(query);
      const rows = reads.shift();
      if (!rows) throw new Error("Unexpected read");
      return { rows };
    }
    writes.push({ query, args });
    return { rows: [{ affectedRows: 1, insertId: 1 }] };
  }) as unknown as Database;
  const tx = db as unknown as PaymentTransaction;
  db.transaction = async work => work(tx);
  return { db, tx, writes, selects };
}

const offer = {
  mode: "payment", metadata: { product_key: "oit", checkout_state: "OR", customer_email: buyer },
  automatic_tax: { enabled: true }, payment_intent_data: { description: "Training" },
  customer_email: buyer, allow_promotion_codes: true, after_expiration: { recovery: { enabled: true } },
} satisfies Stripe.Checkout.SessionCreateParams;
const session = {
  id: "cs_test_buyer", mode: "payment", currency: "cad", metadata: { ...offer.metadata, individual_offer: "referral-v1" },
  status: "complete", payment_status: "paid", amount_subtotal: 4900, amount_total: 4407,
  total_details: { amount_discount: 1000, amount_tax: 507, amount_shipping: 0 },
  payment_intent: "pi_buyer", customer_details: { email: buyer },
} as unknown as Stripe.Checkout.Session;
function provider(currency = "cad") {
  const coupon = { currency, valid: true, duration: "once", amount_off: 1000 };
  const open = { ...session, currency, status: "open", url: "https://checkout.example.test" };
  const create = vi.fn().mockResolvedValue(open);
  const retrieve = vi.fn().mockResolvedValue(open);
  const stripe = {
    coupons: { retrieve: vi.fn().mockResolvedValue(coupon) },
    customers: { create: vi.fn().mockResolvedValue({ email: buyer, id: "cus_test_buyer" }) },
    checkout: { sessions: { create, retrieve } },
  } as unknown as Stripe;
  return { stripe, create, retrieve, open, coupon };
}

beforeEach(() => {
  vi.stubEnv("INDIVIDUAL_REFERRALS_ENABLED", "true");
  vi.stubEnv("REFERRAL_COUPON_CAD", "cad_coupon");
  vi.stubEnv("REFERRAL_COUPON_USD", "usd_coupon");
  vi.spyOn(ENV, "cookieSecret", "get").mockReturnValue("test-only-not-for-production");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("referral eligibility and proof", () => {
  it("fails closed without configuration and keeps public responses anonymous", async () => {
    vi.stubEnv("REFERRAL_COUPON_USD", "");
    const caller = referralRouter.createCaller(browser());
    expect(await caller.check({ code })).toEqual({ status: "unavailable" });
    expect(await caller.mine()).toMatchObject({ eligible: false, enabled: false, code: null });
    await expect(verifiedOfferEmail(browser(buyer), code)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
  it("limits messages and guesses even on a batched request", () => {
    expect(getTrpcRateLimitPolicy("/api/trpc/referral.check,referral.requestCode")).toBe("contact");
    expect(getTrpcRateLimitPolicy("/api/trpc/referral.verifyCode")).toBe("auth");
  });
  it("generates an opaque link for an eligible individual and shows only aggregates", async () => {
    const { db, writes } = fixture([[...eligible, null]], [[code, 21, expiry]]);
    expect(await createReferral(db, sender)).toEqual({ code });
    expect(writes[0].args[0]).toMatch(REFERRAL_CODE_PATTERN);
    expect(await myReferral(fixture([[...eligible, code]], [[2]]).db, sender)).toEqual({
      enabled: true, eligible: true, course: "Training", code, referrals: 2, daysEarned: 60,
      expiresAt: "2030-03-01T00:00:00.000Z",
    });
    await expect(createReferral(fixture([]).db, sender)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
  it("rejects self referrals, aliases, matching accounts and prior customers", async () => {
    const tagged = (domain: string) => "test.operator+training@" + domain;
    const alias = (domain: string) => "testoperator@" + domain;
    expect(buyerHash(tagged("googlemail.com"))).toBe(buyerHash(alias("gmail.com")));
    expect(buyerHash(tagged("example.test"))).not.toBe(buyerHash(alias("example.test")));
    expect(await qualifies(fixture([eligible]).db, code, "operator+tag@example.test")).toBe(false);
    expect(await qualifies(fixture([[21, 9, ...eligible.slice(2)]]).db, code, buyer, 9)).toBe(false);
    expect(await qualifies(fixture([eligible], [[2]]).db, code, buyer)).toBe(false);
    expect(await qualifies(fixture([]).db, code, buyer)).toBe(false);
  });
  it("does not accept an input email or a different account as proof", async () => {
    await expect(verifiedOfferEmail(browser(), code, buyer)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(verifiedOfferEmail(browser(sender), code, buyer)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(verifiedOfferEmail({ ...browser(buyer), user: { email: sender } as never }, code))
      .rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(verifiedOfferEmail({ ...browser(), assessmentOnlySession: {} as never }, code))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("consumes an offer-bound OTP under lock, counts errors, and never issues a login", async () => {
    const ctx = browser(), hash = buyerHash(buyer);
    const sent = fixture([[hash, "", 0, "2000-01-01 00:00:00"]]);
    await requestOfferCode(sent.db, ctx, code, buyer, "fr");
    const otp = sendCode.mock.calls[0][0].code;
    const verifier = sent.writes[1].args[0];
    expect(verifier).not.toEqual(otp);
    expect(sendCode).toHaveBeenCalledWith(expect.objectContaining({ email: buyer, purpose: "individual-offer", locale: "fr" }));
    const row = [hash, verifier, 0, new Date().toISOString().slice(0, 19).replace("T", " ")];
    const bad = fixture([row]);
    await expect(consumeOfferCode(bad.db, "b".repeat(32), buyer, otp)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(bad.writes[0].args[0]).toBe(1);
    await expect(consumeOfferCode(fixture([[hash, verifier, 5, row[3]]]).db, code, buyer, otp))
      .rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    const good = fixture([row]);
    await consumeOfferCode(good.db, code, buyer, otp);
    expect(good.selects[0]).toContain("for update");
    expect(good.writes[0].args[0]).toBe("");
    await expect(consumeOfferCode(fixture([[hash, "", 0, row[3]]]).db, code, buyer, otp))
      .rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await issueOfferProof(ctx, code, buyer);
    expect(ctx.res.cookie).toHaveBeenCalledWith(OFFER_PROOF_COOKIE, expect.any(String),
      expect.objectContaining({ httpOnly: true, path: "/api/trpc", maxAge: 1_800_000 }));
    expect(await referralBuyer(ctx, code)).toBe(buyer);
    expect(await referralBuyer(ctx, "b".repeat(32))).toBeNull();
    await referralRouter.createCaller(ctx).dismiss();
    expect(await referralBuyer(ctx, code)).toBeNull();
  });
});

describe("verified discounted checkout", () => {
  it.each(["cad", "usd"] as const)("uses exactly one %s coupon with no stacking, no recovery, and locked email", async currency => {
    const { stripe, create } = provider(currency);
    const f = fixture([eligible], [], [pending], [eligible], []);
    await createOfferCheckout(f.db, stripe, offer, code, buyer, undefined, currency, 4900);
    expect(f.selects[2]).toContain("for update");
    expect(f.writes[1].args).toContain(session.id);
    const params = create.mock.calls[0][0];
    expect(params).toMatchObject({ customer: "cus_test_buyer", discounts: [{ coupon: currency + "_coupon" }],
      automatic_tax: { enabled: true }, metadata: { ...offer.metadata, individual_offer: "referral-v1" } });
    expect(params).not.toHaveProperty("allow_promotion_codes");
    expect(params).not.toHaveProperty("after_expiration");
    expect(params).not.toHaveProperty("customer_email");
  });
  it("repeats the same Stripe idempotency key and expiry after a timeout", async () => {
    const { stripe, create } = provider();
    const retry = () => createOfferCheckout(fixture([eligible], [], [pending], [eligible], []).db,
      stripe, offer, code, buyer, undefined, "cad", 4900);
    create.mockRejectedValueOnce(new Error("network"));
    await expect(retry()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    await retry();
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
    expect(create.mock.calls[0][1].idempotencyKey).toMatch(/^referral-session-/);
  });
  it("rejects mismatched coupons before creating a session", async () => {
    const { stripe, create, coupon } = provider();
    coupon.amount_off = 999;
    await expect(createOfferCheckout(fixture([eligible], []).db, stripe, offer, code, buyer, undefined, "cad", 4900))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(create).not.toHaveBeenCalled();
  });
  it("reuses an open checkout and never replaces a completed session pending its webhook", async () => {
    const { stripe, create, retrieve, open } = provider();
    const db = () => fixture([eligible], [], [[pending[0], code, session.id, "pending", expiry]], [eligible], []).db;
    expect(await createOfferCheckout(db(), stripe, offer, code, buyer, undefined, "cad", 4900)).toEqual(open);
    retrieve.mockResolvedValueOnce(session);
    await expect(createOfferCheckout(db(), stripe, offer, code, buyer, undefined, "cad", 4900))
      .rejects.toMatchObject({ code: "CONFLICT" });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("bonus transaction", () => {
  const claim = [buyerHash(buyer), code, session.id, "pending", expiry];
  const date = new Date("2026-11-30T00:00:00Z");
  it("extends an existing expiry exactly 30 days, never a second time on replay", async () => {
    const { tx, writes } = fixture([claim], [eligible], []);
    await applyReferralReward(tx, session, date);
    expect(writes[0].args).toEqual(["2030-03-31 00:00:00.000", 21]);
    expect(writes[1].query).toContain("stripe_event_log");
    expect(writes[2].args).toContain("awarded");
    const replay = fixture([[claim[0], code, session.id, "awarded", expiry]]);
    await applyReferralReward(replay.tx, session, date);
    expect(replay.writes).toHaveLength(0);
  });
  it("uses the same reward marker for expanded and unexpanded payment intents", async () => {
    const ordinary = fixture([claim], [eligible], []);
    const expanded = fixture([claim], [eligible], []);
    await applyReferralReward(ordinary.tx, session, date);
    await applyReferralReward(expanded.tx, {
      ...session, payment_intent: { id: "pi_buyer" } as Stripe.PaymentIntent,
    }, date);
    expect(expanded.writes[2].args).toContain("awarded");
    expect(expanded.writes[1].args[0]).toBe(ordinary.writes[1].args[0]);
  });
  it("leaves ordinary checkout alone and rejects a mismatched discount or buyer", async () => {
    const normal = fixture();
    await applyReferralReward(normal.tx, { ...session, metadata: {} }, date);
    expect(normal.writes).toHaveLength(0);
    for (const variant of [{ ...session, amount_total: 4900 }, { ...session, metadata: { ...session.metadata, customer_email: sender } }]) {
      const f = fixture([claim]);
      await applyReferralReward(f.tx, variant, date);
      expect(f.writes).toHaveLength(1);
      expect(f.writes[0].args).toContain("ineligible");
    }
  });
  it("reverses one bonus even when disabled and tolerates duplicate refunds or disputes", async () => {
    vi.stubEnv("INDIVIDUAL_REFERRALS_ENABLED", "");
    const { tx, writes } = fixture([[session.id]], [[buyerHash(buyer), 21, "2030-04-30 00:00:00"]]);
    await reverseReferralReward(tx, "pi_buyer");
    expect(writes[0].args).toEqual(["2030-03-31 00:00:00.000", 21]);
    expect(writes[1].args).toContain("reversed");
    const replay = fixture([[session.id]], []);
    await reverseReferralReward(replay.tx, "pi_buyer");
    expect(replay.writes).toHaveLength(0);
    const unrelated = fixture([]);
    await reverseReferralReward(unrelated.tx, "pi_other");
    expect(unrelated.selects).toHaveLength(1);
  });
});
