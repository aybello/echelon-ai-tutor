import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));
import { getDb } from "./db";
import { hiringOrders, hiringPayments, hiringTerms, purchases } from "../drizzle/schema";
import { REVENUE_SOURCE_CLASSIFICATIONS } from "../shared/revenueReporting";
import { adminRouter } from "./routers/admin";
import { createAuditSqlDatabase } from "./teams/auditSqlHarness";

let close: (() => void) | undefined;
afterEach(() => { close?.(); close = undefined; vi.mocked(getDb).mockReset(); });

/** Real production report queries against an in-memory SQL fixture. No MySQL,
 * Stripe SDK requests, sockets, migration or customer data is involved. */
describe("Hiring revenue source boundaries", () => {
  it("does not convert pre-payment prices, annual payment states or complimentary terms into cash", async () => {
    expect(REVENUE_SOURCE_CLASSIFICATIONS.hiringOrders.kind).toBe("configured_price");
    expect(REVENUE_SOURCE_CLASSIFICATIONS.hiringPayments.amountColumn).toBeNull();
    const fixture = createAuditSqlDatabase(); close = fixture.close;
    vi.mocked(getDb).mockResolvedValue(fixture.db as never);
    const caller = adminRouter.createCaller({
      user: { id: 1, role: "admin" }, studentEmail: null,
      req: { headers: {} }, res: {},
    } as never);
    await fixture.db.insert(purchases).values({
      email: "buyer@utility.example", productKey: "oit", productName: "Fixture purchase",
      amountCAD: 4900, stripeSessionId: "cs_fixture_purchase", stripePaymentIntentId: "pi_fixture_purchase",
    });
    const before = await caller.stats();
    const businessBefore = await caller.getBusinessRevenue();
    expect(before.totalRevenueCAD).toBe(49);
    for (const [index, status] of ["pending", "checkout_expired", "active", "cancelled"].entries()) {
      await fixture.db.insert(hiringOrders).values({
        id: `order_${index}`, orgId: 7, amountCents: 100000, currency: "cad", status,
        ownerEmail: "owner@utility.example", createdAtMs: 1,
      });
    }
    // One order can have several annual charges and adverse states, while its
    // configured price and default active state never become amount evidence.
    for (const [index, paymentState] of ["active", "active", "refunded", "disputed", "needs_review", "dispute_lost"].entries()) {
      await fixture.db.insert(hiringPayments).values({
        id: `ch_year_${index}`, orgId: 7, orderId: "order_2", invoiceId: `in_year_${index}`,
        subscriptionId: "sub_fixture", paymentIntentId: `pi_year_${index}`,
        paymentState, disputeIds: [], updatedAtMs: 1,
      });
    }
    await fixture.db.insert(hiringTerms).values({
      id: "pilot_fixture", orgId: 7, basis: "pilot", sourcePilotId: "pilot_fixture",
      startsAtMs: 1, endsAtMs: 2, quota: 1, used: 0, state: "active", paymentState: "active",
      createdByEmail: "admin@utility.example",
    });
    const after = await caller.stats();
    expect(after.totalRevenueCAD).toBe(before.totalRevenueCAD);
    expect(after.revenueBreakdown).toEqual(before.revenueBreakdown);
    expect(await caller.getBusinessRevenue()).toEqual(businessBefore);
  });
});
