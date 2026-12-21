import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { Express, Request, Response } from "express";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import Stripe from "stripe";
import { purchaseEmailOutbox, purchases } from "../../drizzle/schema";
import { referralClaims } from "../../drizzle/referralsSchema";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import type { TrpcContext } from "../_core/context";
import { referralRouter } from "../routers/referralRouter";
import { stripeRouter } from "../routers/stripeRouter";
import type { Database } from "./eventLedger";
import { registerStripeWebhook } from "./webhook";
import { processIndividualDispute } from "./paymentState";
import { processRefund } from "./processRefund";

const enabled = process.env.AUDIT_INTEGRATION_TEST_DB === "1";
const url = process.env.DATABASE_URL;
if (enabled) assertAuditIntegrationDatabaseTarget(url, u =>
  u.pathname === "/echelon_ci" && u.port === "3306" && u.username === "referral_test");

const stubs = vi.hoisted(() => ({
  db: vi.fn(), create: vi.fn(), retrieve: vi.fn(), otp: vi.fn(), intent: vi.fn(),
}));
vi.mock("../db", () => ({ getDb: stubs.db }));
vi.mock("../email", () => ({ sendOtpEmail: stubs.otp, sendOrgPaymentConfirmationEmail: vi.fn(), sendManagerOnboardingEmail: vi.fn(), sendPurchaseConfirmationEmail: vi.fn() }));
vi.mock("../_core/notification", () => ({ notifyOwner: vi.fn(async () => true) }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn(async () => {}), hashAnalyticsEmail: () => "fixture", hashAnalyticsAnonymousId: vi.fn() }));
vi.mock("../abandonedCheckout", () => ({ markAbandonedCheckoutRecovered: vi.fn(async () => {}) }));
vi.mock("../commercialAvailability", async importOriginal => ({
  ...await importOriginal<typeof import("../commercialAvailability")>(),
  getCommercialAvailability: vi.fn(async () => [{ key: "oit" }]),
}));
vi.mock("./stripe", async () => {
  const { default: SDK } = await import("stripe");
  return { stripe: { webhooks: SDK.webhooks,
    customers: { create: async ({ email }: { email: string }) => ({ id: "cus_test_buyer", email }) },
    coupons: { retrieve: async () => ({ valid: true, duration: "once", currency: "cad", amount_off: 1000 }) },
    checkout: { sessions: { create: stubs.create, retrieve: stubs.retrieve } },
    paymentIntents: { retrieve: stubs.intent },
  } };
});

const owner = "operator@example.test";
const buyer = "buyer@example.test";
const secret = "whsec_synthetic_offer";
const paidAt = Date.parse("2027-01-01T12:00:00Z");
const expiry = new Date("2027-06-01T12:00:00Z");
const extended = new Date("2027-07-01T12:00:00Z");
let connection: mysql.Connection | undefined;
let db: Database;

function client(studentEmail: string | null) {
  const cookies: Record<string, string> = {};
  const ctx = {
    studentEmail, user: null, req: { headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" }, cookies },
    res: { setHeader: vi.fn(), cookie: (name: string, value: string) => { cookies[name] = value; } },
  } as unknown as TrpcContext;
  return { offer: referralRouter.createCaller(ctx), checkout: stripeRouter.createCaller(ctx) };
}

async function deliver(session: object, key = secret) {
  const post = vi.fn();
  registerStripeWebhook({ post } as unknown as Express);
  const handler = post.mock.calls[0]![2] as (req: Request, res: Response) => Promise<unknown>;
  const payload = JSON.stringify({ id: "evt_test_offer", type: "checkout.session.completed", data: { object: session } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: key });
  const res = { statusCode: 200, status(n: number) { this.statusCode = n; return this; }, json: vi.fn(), send: vi.fn() };
  await handler({ body: Buffer.from(payload), headers: { "stripe-signature": signature } } as unknown as Request,
    res as unknown as Response);
  return res.statusCode;
}

describe.skipIf(!enabled)("referral payment on isolated MySQL", () => {
  beforeEach(async () => {
    connection = await mysql.createConnection(url!);
    // Session-scoped shadows use the migrated schema and indexes. Closing this
    // connection discards every synthetic customer, code, payment and event.
    for (const table of ["purchases", "stripe_event_log", "purchase_email_outbox", "product_analytics_events",
      "referral_claims", "referral_links", "referral_verifications"]) {
      const [[spec]] = await connection.query<mysql.RowDataPacket[]>("SHOW CREATE TABLE ??", [table]);
      await connection.query(spec!["Create Table"].replace(/^CREATE TABLE /, "CREATE TEMPORARY TABLE "));
    }
    db = drizzle(connection);
    stubs.db.mockResolvedValue(db);
    stubs.intent.mockResolvedValue({ status: "succeeded", latest_charge: { paid: true, created: paidAt / 1000 } });
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    vi.stubEnv("INDIVIDUAL_REFERRALS_ENABLED", "true");
    vi.stubEnv("REFERRAL_COUPON_CAD", "test_cad");
    vi.stubEnv("REFERRAL_COUPON_USD", "test_usd");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(paidAt + 60_000);
    await db.insert(purchases).values({ productKey: "oit", productName: "Training", amountCAD: 4900,
      email: owner, accessExpiresAt: expiry, stripePaymentIntentId: "pi_test_sender", stripeSessionId: "cs_test_sender" });
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    vi.useRealTimers();
    await connection?.end();
    connection = undefined;
  });

  it.each(["dispute", "partial_refund", "full_refund"] as const)("credits once and reverses once for %s", async reason => {
    const referrer = client(owner).offer;
    const { code } = await referrer.create();
    expect(await referrer.create()).toEqual({ code });
    expect(await referrer.check({ code })).toEqual({ status: "ineligible" });
    const guest = client(null);
    expect(await guest.offer.check({ code })).toEqual({ status: "sign_in" });
    await guest.offer.requestCode({ code, email: buyer });
    const proof = { code, email: buyer, otp: stubs.otp.mock.lastCall![0].code };
    await guest.offer.verifyCode(proof);
    await expect(guest.offer.verifyCode(proof)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(await guest.offer.check({ code })).toEqual({ status: "available" });
    const open = { id: "cs_test_offer", url: "https://checkout.example.test", currency: "cad", status: "open",
      amount_subtotal: 4900, total_details: { amount_tax: 507, amount_discount: 1000, amount_shipping: 0 } };
    stubs.create.mockResolvedValue(open);
    const order = { productKey: "oit", referralCode: code };
    stubs.create.mockRejectedValueOnce(new Error("Synthetic provider timeout"));
    await expect(guest.checkout.createCheckoutSession(order)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    const [reserved] = await db.select().from(referralClaims);
    expect(reserved).toMatchObject({ code, status: "pending", sessionId: null });
    await guest.checkout.createCheckoutSession(order);
    expect(stubs.create.mock.calls[1]).toEqual(stubs.create.mock.calls[0]);
    const options = stubs.create.mock.lastCall![0];
    expect(options).toMatchObject({ customer: "cus_test_buyer", discounts: [{ coupon: "test_cad" }] });
    stubs.retrieve.mockResolvedValue({ ...open, metadata: options.metadata, cancel_url: options.cancel_url });
    expect(await guest.checkout.createCheckoutSession(order)).toEqual({ url: open.url });
    expect(stubs.create).toHaveBeenCalledTimes(2);

    const paid = { ...open, object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid",
      metadata: options.metadata, payment_intent: "pi_test_buyer", amount_total: 4407, customer_details: { email: buyer } };
    expect(await deliver(paid, "whsec_invalid")).toBe(400);
    expect(await deliver({ ...paid, payment_status: "unpaid" })).toBe(200);
    expect(await referrer.mine()).toMatchObject({ referrals: 0, expiresAt: expiry.toISOString() });
    expect(await deliver(paid)).toBe(200);
    expect(await deliver(paid)).toBe(200);
    expect(await db.select({ id: purchases.id }).from(purchases)).toHaveLength(2);
    expect(await db.select().from(purchaseEmailOutbox)).toHaveLength(1);
    expect(await referrer.mine()).toMatchObject({ referrals: 1, daysEarned: 30, expiresAt: extended.toISOString() });
    expect(await guest.offer.check({ code })).toEqual({ status: "ineligible" });
    await expect(guest.checkout.createCheckoutSession(order)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });

    vi.stubEnv("INDIVIDUAL_REFERRALS_ENABLED", "false");
    const revoke = () => reason === "dispute" ? processIndividualDispute(db, paid.payment_intent)
      : processRefund(db, { stripeEventId: "evt_refund", stripePaymentIntentId: paid.payment_intent,
        stripeChargeId: "ch_test_buyer", refundKind: reason });
    await revoke();
    await revoke();
    vi.stubEnv("INDIVIDUAL_REFERRALS_ENABLED", "true");
    expect(await referrer.mine()).toMatchObject({ referrals: 0, daysEarned: 0, expiresAt: expiry.toISOString() });
    expect(await db.select().from(referralClaims)).toMatchObject([{ status: "reversed" }]);
    expect(await guest.offer.check({ code })).toEqual({ status: "ineligible" });
  });
});
