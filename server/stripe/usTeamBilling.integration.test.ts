import { canadianAnnualPrice } from "./canadianAnnualPrice.fixture";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import Stripe from "stripe";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { organizations, organizationMembers, organizationTermUsage, stripeEventLog, subscriptions } from "../../drizzle/schema";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { usTeamRouter } from "../routers/usTeamRouter";
import { stripeRouter } from "../routers/stripeRouter";
import { runUsTeamLearnerChecks } from "../teams/usTeamStudy.fixture";
import { issueUsTeamProof } from "../teams/usTeamBuyer";
import { registerStripeWebhook } from "./webhook";
import { usTeamFixture } from "./usTeamBilling.fixture";
import { resetTeamPriceCache } from "./teamGraduatedPrice";

const adapter = vi.hoisted(() => ({
  offer: vi.fn(), checkout: vi.fn(), session: vi.fn(), sessions: vi.fn(),
  priceList: vi.fn(), price: vi.fn(), charge: vi.fn(), sub: vi.fn(), invoice: vi.fn(), allocations: vi.fn(),
  onboarding: vi.fn(), receipt: vi.fn(), portal: vi.fn(),
}));
vi.mock("../commercialAvailability", async importOriginal => ({
  ...await importOriginal<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true, US_TEAM_SIX_MONTH_ENABLED: true, US_TEAM_TAX_POLICY: "stripe-automatic", canSellUsTeamTier: adapter.offer,
}));
vi.mock("../email", async importOriginal => ({
  ...await importOriginal<typeof import("../email")>(),
  sendManagerOnboardingEmail: adapter.onboarding, sendOrgPaymentConfirmationEmail: adapter.receipt,
  sendTeamEnrollmentEmail: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../analytics", async importOriginal => ({
  ...await importOriginal<typeof import("../analytics")>(), trackEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../_core/notification", () => ({ notifyOwner: vi.fn().mockResolvedValue(true) }));
vi.mock("./stripe", async () => {
  const { default: SDK } = await import("stripe");
  return { stripe: {
    webhooks: new SDK("sk_test_ci_placeholder").webhooks,
    checkout: { sessions: { create: adapter.checkout, retrieve: adapter.session, list: adapter.sessions } },
    charges: { retrieve: adapter.charge },
    prices: { list: adapter.priceList, retrieve: adapter.price },
    subscriptions: { retrieve: adapter.sub }, invoices: { retrieve: adapter.invoice },
    invoicePayments: { list: adapter.allocations }, billingPortal: { sessions: { create: adapter.portal } },
  } };
});

const enabled = process.env.AUDIT_INTEGRATION_TEST_DB === "1";
if (enabled) assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL,
  url => url.port === "3306" && url.hostname === "127.0.0.1" && url.pathname === "/echelon_ci");
const sdk = new Stripe("sk_test_ci_placeholder");
const secret = "whsec_ci_placeholder";
let handler: (req: Request, res: Response) => Promise<unknown>;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
const eventIds = new Set<string>();
const fixture = usTeamFixture();
const six = usTeamFixture("all-access", 10, 6);
const { input, session, metadata, price } = fixture;
const caller = (email: string | null, host = "echelonpass.com") => stripeRouter.createCaller({
  user: null, studentEmail: email, req: { headers: { host, origin: "https://" + host } }, res: {},
} as TrpcContext);
const owner = caller(input.managerEmail);
const status = (studentEmail: string | null, sessionId = session.id) => usTeamRouter.createCaller({
  user: null, studentEmail, req: { headers: { host: "echelonpass.com" } }, res: { setHeader: vi.fn() },
} as unknown as TrpcContext).checkoutStatus({ sessionId });
const eventId = () => "evt_" + randomUUID();

async function deliver(type: string, object: unknown, id = eventId(), valid = true) {
  eventIds.add(id);
  const payload = JSON.stringify({ id, type, object: "event", livemode: false, data: { object } });
  const signature = sdk.webhooks.generateTestHeaderString({ payload, secret: valid ? secret : "whsec_wrong" });
  const res: any = { statusCode: 200, json() {}, send() {}, status(code: number) { this.statusCode = code; return this; } };
  await handler({ body: Buffer.from(payload), headers: { "stripe-signature": signature } } as unknown as Request, res);
  return res.statusCode;
}
const orgRows = (subscriptionId = fixture.sub.id) => db.select().from(organizations).where(eq(organizations.stripeSubscriptionId, subscriptionId));
function live(term: ReturnType<typeof fixture.term>) {
  adapter.sub.mockResolvedValue(term.sub);
  adapter.invoice.mockResolvedValue(term.invoice);
  adapter.allocations.mockResolvedValue(term.payments);
  adapter.charge.mockResolvedValue(term.charge);
}

describe.skipIf(!enabled)("US employer signed checkout to actual course access", () => {
  beforeAll(async () => {
    if (process.env.ECHELON_TEST_DATABASE !== "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE") {
      throw new Error("Disposable database required");
    }
    db = (await getDb())!;
    if (!db) throw new Error("Missing isolated MySQL database");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    registerStripeWebhook({ post: (_path: string, _raw: unknown, fn: typeof handler) => { handler = fn; } } as any);
    adapter.offer.mockResolvedValue(true);
    adapter.priceList.mockResolvedValue({ data: [price] });
    adapter.price.mockResolvedValue(price);
    adapter.session.mockResolvedValue(session);
    adapter.sessions.mockResolvedValue({ data: [session], has_more: false });
    adapter.portal.mockResolvedValue({ url: "https://billing.example.invalid/" });
    live(fixture);
  });
  afterAll(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    if (!db) return;
    for (const org of [...await orgRows(), ...await orgRows(six.sub.id)]) {
      await db.delete(organizationMembers).where(eq(organizationMembers.orgId, org.id));
      await db.delete(organizationTermUsage).where(eq(organizationTermUsage.orgId, org.id));
      await db.delete(stripeEventLog).where(eq(stripeEventLog.orgId, org.id));
      await db.delete(organizations).where(eq(organizations.id, org.id));
    }
    await db.delete(stripeEventLog).where(inArray(stripeEventLog.stripeEventId, [...eventIds, metadata.us_team_order, six.metadata.us_team_order]));
  });

  it("enforces region, sign-in, inventory and term before Stripe", async () => {
    const canada = caller(input.managerEmail, "echeloninstitute.ca");
    await expect(canada.createTeamCheckout(input)).rejects.toThrow();
    await expect(canada.createTeamCheckout({ ...input, province: "ontario", seats: 4 })).rejects.toThrow(/5 to 500/);
    await expect(owner.createTeamCheckout({ ...input, province: "ontario" })).rejects.toThrow();
    await expect(owner.createTeamCheckout({ ...input, seats: 1 })).rejects.toThrow();
    await expect(owner.createTeamCheckout({ ...input, termMonths: 6 })).rejects.toThrow();
    await expect(caller(null).createTeamCheckout(input)).rejects.toThrow(/Sign in/);
    const mismatchedHost = stripeRouter.createCaller({
      user: null, studentEmail: input.managerEmail, req: { headers: {
        host: "echeloninstitute.ca", origin: "https://echelonpass.com",
      } }, res: {},
    } as TrpcContext);
    await expect(mismatchedHost.createTeamCheckout(input)).rejects.toThrow();
    await expect(caller("wrong@example.invalid").createTeamCheckout(input)).rejects.toThrow(/Sign in/);
    adapter.offer.mockResolvedValueOnce(false);
    await expect(owner.createTeamCheckout(input)).rejects.toThrow();
    expect(adapter.priceList).not.toHaveBeenCalled();
    expect(adapter.checkout).not.toHaveBeenCalled();
  });

  it("opens two-seat US and five-seat Canadian checkouts at their own annual currencies", async () => {
    const small = usTeamFixture("all-access", 2);
    eventIds.add(small.metadata.us_team_order);
    const trial = caller(small.input.managerEmail);
    resetTeamPriceCache();
    adapter.priceList.mockResolvedValueOnce({ data: [small.price] }).mockResolvedValueOnce({ data: [canadianAnnualPrice()] });
    adapter.checkout.mockResolvedValueOnce(small.session).mockResolvedValueOnce({ url: "https://checkout.example.invalid/ca" });
    await trial.createTeamCheckout(small.input);
    expect(adapter.checkout.mock.calls[0][0]).toMatchObject({
      currency: "usd", line_items: [{ price: small.price.id, quantity: 2 }], metadata: { expected_total_cents: "149800" },
    });
    await caller(small.input.managerEmail, "echeloninstitute.ca").createTeamCheckout({
      ...small.input, province: "ontario", seats: 5, expectedTotalBeforeTaxCents: 299500,
    });
    expect(adapter.checkout.mock.calls[1][0]).toMatchObject({
      line_items: [{ price: "price_cad_599", quantity: 5 }], metadata: { expected_total_cents: "299500" },
    });
    adapter.checkout.mockClear();
  });

  it("recovers the same payable session on ambiguous and concurrent retries, then binds a signed paid invoice", async () => {
    resetTeamPriceCache();
    const payableKeys = new Set<string>();
    let lose = true;
    adapter.checkout.mockImplementation(async (_params, options) => {
      payableKeys.add(options.idempotencyKey);
      if (lose) { lose = false; throw new Error("Synthetic lost response"); }
      return session;
    });
    const proof = await issueUsTeamProof(input.managerEmail);
    await expect(caller(null).createTeamCheckout({ ...input, managerProof: proof })).rejects.toThrow(/lost response/);
    await expect(owner.createTeamCheckout({ ...input, seats: 9 })).rejects.toThrow(/already exists/);
    const urls = await Promise.all([owner.createTeamCheckout(input), owner.createTeamCheckout(input)]);
    expect(urls).toEqual([{ url: session.url }, { url: session.url }]);
    expect(payableKeys.size).toBe(1);
    expect(adapter.checkout.mock.calls[0][0]).toMatchObject({
      line_items: [{ price: price.id, quantity: 10 }], mode: "subscription",
      currency: "usd", automatic_tax: { enabled: true }, adaptive_pricing: { enabled: false },
      allow_promotion_codes: false, metadata, subscription_data: { metadata },
    });
    expect(adapter.checkout.mock.calls[0][0]).toEqual(adapter.checkout.mock.calls[1][0]);
    expect(await deliver("customer.subscription.created", fixture.sub)).toBe(200);
    session.status = "complete"; session.payment_status = "paid";
    expect(await deliver("checkout.session.completed", session)).toBe(200);
    const paid = "invoice.payment_succeeded";
    expect(await status(null)).toEqual({ state: "sign-in" });
    expect(await status(input.managerEmail)).toEqual({ state: "pending" });
    const id = eventId();
    expect(await deliver(paid, fixture.invoice, id, false)).toBe(400);
    fixture.invoice.amount_paid--;
    expect(await deliver(paid, fixture.invoice, id)).toBe(503);
    fixture.invoice.amount_paid++;
    adapter.charge.mockResolvedValueOnce({ ...fixture.charge, captured: false });
    expect(await deliver(paid, fixture.invoice, id)).toBe(503);
    adapter.sessions.mockResolvedValueOnce({ data: [{ ...session, customer_email: "other@example.invalid" }], has_more: false });
    expect(await deliver(paid, fixture.invoice, id)).toBe(503);
    expect(await orgRows()).toHaveLength(0);
    adapter.receipt.mockRejectedValueOnce(new Error("Synthetic interrupted delivery"));
    expect(await deliver(paid, fixture.invoice, id)).toBe(503);
    expect(await deliver(paid, fixture.invoice, id)).toBe(200);
    expect(await deliver(paid, fixture.invoice, id)).toBe(200);
    expect(await deliver(paid, fixture.invoice)).toBe(200);
    expect(adapter.onboarding).toHaveBeenCalledTimes(1);
    expect(adapter.onboarding).toHaveBeenCalledWith(expect.objectContaining({
      dashboardUrl: "https://echelonpass.com/account?next=/team",
    }));
    expect(adapter.receipt).toHaveBeenCalledTimes(2);
    expect(adapter.receipt).toHaveBeenLastCalledWith(expect.objectContaining({ amountFormatted: "US$4711.81" }));
    const rows = await orgRows();
    expect(rows).toHaveLength(1);
    const [org] = rows;
    expect(await status("other@example.invalid")).toEqual({ state: "pending" });
    expect(await status(input.managerEmail)).toEqual({ state: "ready", orgId: org.id });
    expect(org).toMatchObject({ province: "united-states", tier: input.tier, billingType: "stripe-us-12m",
      seatsTotal: 10, managerEmail: input.managerEmail, status: "active", termEnd: new Date(fixture.end * 1000) });
    const members = await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, org.id));
    expect(members).toMatchObject([{ email: input.managerEmail, role: "manager", status: "assigned" }]);
    expect(await db.select().from(subscriptions).where(eq(subscriptions.orgId, org.id))).toHaveLength(0);
    await expect(owner.createTeamCheckout(input)).rejects.toThrow(/already exists/);
    await expect(owner.updateTeamSeats({ orgId: org.id, seats: 11 })).rejects.toThrow();
    const billing = { scope: "team" as const, orgId: org.id };
    await expect(caller("other@example.invalid").createBillingPortalSession(billing)).rejects.toThrow();
    await expect(caller(input.managerEmail, "echeloninstitute.ca").createBillingPortalSession(billing)).rejects.toThrow();
    await owner.createBillingPortalSession(billing);
    expect(adapter.portal).toHaveBeenCalledTimes(1);
    expect(adapter.portal).toHaveBeenCalledWith({ customer: fixture.sub.customer, return_url: "https://echelonpass.com/team" });
    await runUsTeamLearnerChecks(db, org);
    const renewal = fixture.term(fixture.end, false);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((fixture.end + 60) * 1000);
    live(renewal);
    renewal.sub.status = "past_due";
    expect(await deliver("invoice.payment_failed", renewal.invoice)).toBe(200);
    expect((await orgRows())[0]).toMatchObject({ status: "past_due", termEnd: org.termEnd });
    expect(await status(input.managerEmail)).toEqual({ state: "pending" });
    renewal.sub.status = "active";
    expect(await deliver("customer.subscription.updated", renewal.sub)).toBe(200);
    expect((await orgRows())[0].status).toBe("past_due");
    expect(await deliver(paid, renewal.invoice)).toBe(200);
    expect(await deliver("invoice.payment_failed", fixture.invoice)).toBe(200);
    expect(await deliver(paid, fixture.invoice)).toBe(200);
    expect((await orgRows())[0]).toMatchObject({ status: "active", termStart: org.termEnd, termEnd: new Date(renewal.end * 1000) });
    expect(adapter.receipt).toHaveBeenCalledTimes(3);
    live(fixture);
    fixture.charge.disputed = true;
    expect(await deliver("charge.dispute.created", {
      id: "dp_previous", payment_intent: fixture.intent.id, charge: fixture.charge.id, status: "needs_response",
    })).toBe(200);
    expect((await orgRows())[0].status).toBe("active");
    fixture.charge.refunded = true;
    fixture.charge.amount_refunded = fixture.total;
    expect(await deliver("charge.refunded", fixture.charge)).toBe(200);
    expect((await orgRows())[0].status).toBe("active"); // previous term only
    live(renewal);
    renewal.charge.disputed = true;
    expect(await deliver("charge.dispute.created", {
      id: "dp_current", payment_intent: renewal.intent.id, charge: renewal.charge.id, status: "needs_response",
    })).toBe(200);
    expect((await orgRows())[0].status).toBe("past_due");
    expect(await deliver(paid, renewal.invoice)).toBe(503);
    expect((await orgRows())[0].status).toBe("past_due");
    renewal.charge.refunded = true;
    renewal.charge.amount_refunded = fixture.total;
    expect(await deliver("charge.refunded", renewal.charge)).toBe(200);
    expect((await orgRows())[0].status).toBe("past_due");
    renewal.sub.status = "canceled";
    expect(await deliver("customer.subscription.deleted", renewal.sub)).toBe(200);
    expect(await deliver(paid, renewal.invoice)).toBe(200);
    expect((await orgRows())[0].status).toBe("cancelled");
    expect((await db.select().from(organizationMembers).where(eq(organizationMembers.orgId, org.id)))[0].status).toBe("revoked");
  }, 30000);

  it("grants and renews US All Streams on six-month invoices and suspends the reversed term", async () => {
    vi.useRealTimers();
    resetTeamPriceCache();
    const buyer = caller(six.input.managerEmail);
    const order = { ...six.input, expectedTotalBeforeTaxCents: 424710 };
    const read = () => orgRows(six.sub.id);
    adapter.priceList.mockResolvedValue({ data: [six.price] });
    adapter.price.mockResolvedValue(six.price);
    adapter.checkout.mockResolvedValue(six.session);
    adapter.session.mockResolvedValue(six.session);
    adapter.sessions.mockResolvedValue({ data: [six.session], has_more: false });
    live(six);
    await expect(buyer.createTeamCheckout(six.input)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(buyer.createTeamCheckout(order)).resolves.toEqual({ url: six.session.url });
    expect(adapter.checkout.mock.lastCall![0]).toMatchObject({
      currency: "usd", automatic_tax: { enabled: true }, line_items: [{ price: six.price.id, quantity: 10 }],
      metadata: six.metadata, subscription_data: { metadata: six.metadata },
    });
    six.session.status = "complete";
    six.session.payment_status = "paid";
    expect(await deliver("checkout.session.completed", six.session)).toBe(200);
    expect(await deliver("customer.subscription.created", six.sub)).toBe(200);
    expect(await read()).toHaveLength(0);
    const paid = "invoice.payment_succeeded";
    six.line.parent.subscription_item_details.proration = true;
    expect(await deliver(paid, six.invoice)).toBe(503);
    expect(await read()).toHaveLength(0);
    six.line.parent.subscription_item_details.proration = false;
    const id = eventId();
    expect(await deliver(paid, six.invoice, id)).toBe(200);
    expect(await deliver(paid, six.invoice, id)).toBe(200);
    const rows = await read();
    expect(rows).toHaveLength(1);
    const org = rows[0];
    expect(org).toMatchObject({ province: "united-states", tier: "all-access", billingType: "stripe-us-6m",
      seatsTotal: 10, status: "active", termStart: new Date(six.start * 1000), termEnd: new Date(six.end * 1000) });
    expect(await status(six.input.managerEmail, six.session.id)).toEqual({ state: "ready", orgId: org.id });
    expect(adapter.receipt).toHaveBeenLastCalledWith(expect.objectContaining({
      amountFormatted: "US$4501.93", tierLabel: expect.stringContaining("every six months"),
    }));
    await expect(buyer.updateTeamSeats({ orgId: org.id, seats: 11 })).rejects.toThrow();
    await runUsTeamLearnerChecks(db, org);

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((six.end + 60) * 1000);
    const renewal = six.term(six.end, false);
    live(renewal);
    renewal.sub.status = "past_due";
    expect(await deliver("invoice.payment_failed", renewal.invoice)).toBe(200);
    expect((await read())[0]).toMatchObject({ status: "past_due", termEnd: org.termEnd });
    renewal.sub.status = "active";
    expect(await deliver(paid, renewal.invoice)).toBe(200);
    expect((await read())[0]).toMatchObject({ status: "active", billingType: "stripe-us-6m",
      termStart: org.termEnd, termEnd: new Date(renewal.end * 1000) });
    renewal.charge.refunded = true;
    renewal.charge.amount_refunded = six.total;
    expect(await deliver("charge.refunded", renewal.charge)).toBe(200);
    expect((await read())[0].status).toBe("past_due");
    expect(await deliver(paid, renewal.invoice)).toBe(503);
    renewal.sub.status = "canceled";
    expect(await deliver("customer.subscription.deleted", renewal.sub)).toBe(200);
    expect((await read())[0].status).toBe("cancelled");
  }, 30000);
});
