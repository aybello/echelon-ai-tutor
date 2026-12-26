import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { organizationMembers, organizations, stripeEventLog, teamFlexLicences, teamFlexOrderItems, teamFlexOrders } from "../../drizzle/schema";
import { quoteUsFlex, usFlexPrice } from "../../shared/usFlex";
import { getDb } from "../db";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import type { TrpcContext } from "../_core/context";
import { usTeamRouter } from "../routers/usTeamRouter";
import { teamFlexRouter } from "../routers/teamFlexRouter";
import { orgRouter } from "../routers/orgRouter";
import { hasAccessToExam, resolveVerifiedIdentity } from "../_core/accessService";
import { hasWastewaterPass } from "../wastewaterCourses/access";
import { resolveAttemptAttribution } from "../teams/attemptAttribution";
import { handleFlexFullRefund } from "../teams/flexRefundDisputeHandlers";
import { addUtcCalendarMonths } from "../teams/flexLicenceService";
import { issueUsTeamProof } from "../teams/usTeamBuyer";
import { registerStripeWebhook } from "./webhook";
import { verifyUsFlexPayment } from "./usFlexPayment";

const mock = vi.hoisted(() => ({
  create: vi.fn(), retrieve: vi.fn(), inventory: vi.fn(), onboarding: vi.fn(), invitation: vi.fn(),
}));
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true, US_TEAM_FLEX_ENABLED: true, US_TEAM_TAX_POLICY: "stripe-automatic",
  currentUsTeamKeys: mock.inventory,
}));
vi.mock("../email", async original => ({
  ...await original<typeof import("../email")>(),
  sendManagerOnboardingEmail: mock.onboarding, sendCoursePassInvitationEmail: mock.invitation,
}));
vi.mock("../_core/notification", () => ({ notifyOwner: vi.fn().mockResolvedValue(true) }));
vi.mock("../analytics", async original => ({
  ...await original<typeof import("../analytics")>(), trackEvent: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./stripe", async () => {
  const { default: SDK } = await import("stripe");
  return { stripe: { webhooks: new SDK("sk_test_ci_placeholder").webhooks,
    checkout: { sessions: { create: mock.create, retrieve: mock.retrieve } } } };
});

const enabled = process.env.AUDIT_INTEGRATION_TEST_DB === "1";
if (enabled) assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL,
  url => url.port === "3306" && url.hostname === "127.0.0.1" && url.pathname === "/echelon_ci");
const sdk = new Stripe("sk_test_ci_placeholder");
const secret = "whsec_ci_placeholder";
const id = randomUUID();
const manager = "manager-" + id + "@example.invalid";
const operator = "operator-" + id + "@example.invalid";
const ctx = (studentEmail: string | null, host = "echelonpass.com") => ({
  studentEmail, user: null, req: { headers: { host, origin: "https://" + host }, cookies: {} },
  res: { setHeader: vi.fn() },
}) as unknown as TrpcContext;
const items = ["us-ww-treatment", "us-texas-class-d-water"].map(courseKey => ({ courseKey, quantity: 1 }));
const keys = items.map(i => i.courseKey);
const quote = quoteUsFlex(items, keys.map(k => usFlexPrice(k)!))!;
const buy = { managerEmail: manager, organizationName: "Test Water " + id, requestId: id, items,
  expectedTotalBeforeTaxCents: quote.total };
const usd = "usd", customer = "cus_" + id, intent = "pi_" + id, sessionId = "cs_" + id.replaceAll("-", "");
const total = quote.total + 653;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
let handler: (req: unknown, res: unknown) => Promise<unknown>;

describe.skipIf(!enabled)("US Flex paid pass isolation", () => {
  beforeAll(async () => {
    if (process.env.ECHELON_TEST_DATABASE !== "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE") throw Error("Disposable database required");
    db = (await getDb())!;
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    registerStripeWebhook({ post: (_path: string, _raw: unknown, fn: typeof handler) => { handler = fn; } } as any);
    mock.inventory.mockResolvedValue(keys);
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    if (!db) return;
    const orders = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.managerEmail, manager));
    for (const order of orders) {
      await db.delete(teamFlexLicences).where(eq(teamFlexLicences.organizationId, order.organizationId));
      await db.delete(teamFlexOrderItems).where(eq(teamFlexOrderItems.orderId, order.id));
      await db.delete(organizationMembers).where(eq(organizationMembers.orgId, order.organizationId));
      await db.delete(stripeEventLog).where(eq(stripeEventLog.orgId, order.organizationId));
      await db.delete(teamFlexOrders).where(eq(teamFlexOrders.id, order.id));
    }
    await db.delete(organizations).where(eq(organizations.managerEmail, manager));
  });
  it("blocks a stale cart, wrong market, identity mismatch and withdrawn course before charging", async () => {
    const owner = usTeamRouter.createCaller(ctx(manager));
    await expect(usTeamRouter.createCaller(ctx(null)).flexCheckout(buy)).rejects.toThrow();
    await expect(usTeamRouter.createCaller(ctx(operator)).flexCheckout(buy)).rejects.toThrow();
    await expect(usTeamRouter.createCaller(ctx(manager, "echeloninstitute.ca")).flexCheckout(buy)).rejects.toThrow();
    await expect(owner.flexCheckout({ ...buy, expectedTotalBeforeTaxCents: quote.total - 1 })).rejects.toThrow();
    mock.inventory.mockResolvedValueOnce([keys[0]]);
    await expect(owner.flexCheckout(buy)).rejects.toThrow();
    expect(mock.create).not.toHaveBeenCalled();
  });
  it("binds a mixed invoice to its owner and issues one six-month pass per paid unit, even on replay", async () => {
    const owner = usTeamRouter.createCaller(ctx(manager));
    const open = { id: sessionId, payment_status: "unpaid", status: "open", url: "https://checkout.stripe.com/example",
      amount_subtotal: quote.total, currency: usd, mode: "payment", automatic_tax: { enabled: true } };
    mock.create.mockImplementation(async ({ metadata }) => ({ ...open, metadata }));
    const result = await usTeamRouter.createCaller(ctx(null)).flexCheckout({ ...buy, managerProof: await issueUsTeamProof(manager) });
    const [request] = mock.create.mock.calls[0];
    expect(request).toMatchObject({ mode: "payment", currency: "usd", automatic_tax: { enabled: true },
      customer_email: manager, adaptive_pricing: { enabled: false }, invoice_creation: { enabled: true } });
    expect(request.success_url).toContain("https://echelonpass.com/team?flex_order_id=");
    expect(request.line_items.map((i: any) => i.price_data.unit_amount)).toEqual(quote.lines.map(q => q.unitCents));
    mock.retrieve.mockResolvedValue({ ...open, metadata: request.metadata });
    expect(await owner.flexCheckout(buy)).toEqual(result);
    expect(mock.create).toHaveBeenCalledTimes(1);
    await expect(owner.flexCheckout({ ...buy, organizationName: "Different" })).rejects.toThrow();
    const orders = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.managerEmail, manager));
    expect(orders).toHaveLength(1);
    const [order] = orders;
    const orgId = order.organizationId;
    const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
    const stored = await db.select().from(teamFlexOrderItems).where(eq(teamFlexOrderItems.orderId, order.id));
    const licences = () => db.select().from(teamFlexLicences).where(eq(teamFlexLicences.organizationId, orgId));
    expect(org).toMatchObject({ status: "pending", seatsTotal: 0, province: "united-states" });
    expect(await licences()).toHaveLength(0);
    const charge = { id: "ch_" + id, customer, paid: true, captured: true, status: "succeeded", amount: total,
      amount_captured: total, amount_refunded: 0, currency: usd, payment_intent: intent, livemode: false, refunded: false, disputed: false };
    const session = { ...open, status: "complete", payment_status: "paid", amount_total: total, metadata: request.metadata,
      customer, customer_email: manager, livemode: false, automatic_tax: { enabled: true, status: "complete" },
      total_details: { amount_tax: 653, amount_discount: 0, amount_shipping: 0 }, payment_intent: intent };
    const live: any = { ...session, payment_intent: { id: intent, customer, currency: usd, status: "succeeded", amount: total,
      amount_received: total, livemode: false, latest_charge: charge } };
    const event = { ...session, amount_tax: 653 };
    for (const change of [{ currency: "cad" }, { id: "cs_wrong" }, { amount_total: total - 1 }, { automatic_tax: { status: "failed" } },
      { customer_email: operator }, { customer_details: { email: operator } },
      { metadata: { ...request.metadata, us_flex_cart: "changed" } },
      { payment_intent: { ...live.payment_intent, latest_charge: { ...charge, disputed: true } } }])
      expect(() => verifyUsFlexPayment(order, stored, org, { ...live, ...change }, event)).toThrow();
    mock.retrieve.mockResolvedValue(live);
    for (let n = 0; n < 2; n++) {
      const payload = JSON.stringify({ id: "evt_" + randomUUID(), type: "checkout.session.completed", object: "event",
        livemode: false, data: { object: session } });
      const signature = sdk.webhooks.generateTestHeaderString({ payload, secret });
      const res = { statusCode: 200, json() {}, send() {}, status(code: number) { this.statusCode = code; return this; } };
      await handler({ body: Buffer.from(payload), headers: { "stripe-signature": signature } }, res);
      expect(res.statusCode).toBe(200);
    }
    expect(mock.onboarding).toHaveBeenCalledOnce();
    expect(await licences()).toHaveLength(2);
    const mg = teamFlexRouter.createCaller(ctx(manager)), op = teamFlexRouter.createCaller(ctx(operator));
    const receipt = { sessionId, orderId: order.id };
    expect(await mg.checkoutStatus(receipt)).toMatchObject({ state: "ready", orgId });
    await expect(op.checkoutStatus(receipt)).rejects.toThrow();
    const overview = await orgRouter.createCaller(ctx(manager)).getOrgOverview({ orgId });
    expect(overview).toMatchObject({ billingType: "course-pass", seatsTotal: 0, allowedCourseKeys: [] });
    const [pass] = (await mg.listLicences({ orgId })).filter(p => p.courseKey === keys[0]);
    const licenceId = pass.id;
    await expect(mg.changeCourse({ licenceId, orgId, newCourseKey: keys[1] })).rejects.toThrow(/team support/);
    await mg.inviteLicence({ licenceId, operatorEmail: operator, orgId });
    const url = new URL(mock.invitation.mock.calls[0][0].claimUrl);
    expect(url.origin).toBe("https://echelonpass.com");
    const token = url.searchParams.get("token")!;
    await expect(mg.claimInvitation({ token })).rejects.toThrow();
    await op.claimInvitation({ token });
    const learner = resolveVerifiedIdentity(ctx(operator));
    expect(await hasWastewaterPass(learner, keys[0])).toBe(false);
    const activation = await op.activateLicence({ licenceId });
    expect(activation.accessEndsAt).toEqual(addUtcCalendarMonths(activation.startsAt, 6));
    expect(await hasWastewaterPass(learner, keys[0])).toBe(true);
    expect(await hasAccessToExam(learner, keys[1])).toBe(false);
    expect(await hasAccessToExam(resolveVerifiedIdentity(ctx(manager)), keys[0])).toBe(false);
    expect(await resolveAttemptAttribution({ studentEmail: operator, userId: null }, keys[0])).toEqual({
      orgId, organizationMemberId: null, flexLicenceId: licenceId,
    });
    expect(await handleFlexFullRefund(intent)).toBe(true);
    expect(await hasWastewaterPass(learner, keys[0])).toBe(false);
  });
});
