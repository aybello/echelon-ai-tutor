import { describe, expect, it, vi } from "vitest";
import { purchases, subscriptions, teamFlexOrders } from "../drizzle/schema";
import { adminRouter } from "./routers/admin";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => mocks);
vi.mock("./analyticsAggregates", async original => ({
  ...await original<typeof import("./analyticsAggregates")>(),
  getAllProductKpiJourneyEvents: async () => [],
  getExactAnalyticsEventCounts: async () => new Map(),
}));
vi.mock("./examResultsReport", async original => ({
  ...await original<typeof import("./examResultsReport")>(), readExamOutcomeRows: async () => [],
}));
vi.mock("./paidCourseActivation", async original => ({
  ...await original<typeof import("./paidCourseActivation")>(), readPaidCourseEvidence: async () => [],
}));

function order(currency: string, status: string, cents: number, stripeId: string | null = null) {
  return { managerEmail: "manager@example.test", currency, status, subtotalCents: cents, beforeTaxCents: cents,
    paidCents: status === "paid" ? cents : null, amountCents: status === "paid" ? cents : null,
    licences: 2, stripeId, recoveryDelivered: 0 };
}

function caller(orders: ReturnType<typeof order>[]) {
  mocks.getDb.mockResolvedValue({ select(fields: Record<string, unknown> = {}) {
    let table: unknown;
    const query = {
      from(t: unknown) { table = t; return query; },
      innerJoin() { return query; }, where() { return query; }, orderBy() { return query; },
      then(resolve: (value: unknown[]) => void, reject: (error: unknown) => void) {
        const rows = table === teamFlexOrders
          ? orders.filter(row => !fields.amountCents || row.status === "paid").map(row =>
              Object.fromEntries(Object.entries(row).filter(([key]) => key in fields)))
          : fields.cnt ? [{ cnt: 0, avg: 0 }]
          : table === subscriptions && fields.total ? [{ total: 2000 }]
          : table === purchases && fields.totalUSD ? [{ total: 4900, totalUSD: 12900 }]
          : table === purchases && fields.paymentIntentId ? [{ paymentIntentId: "ch_test_abcdefghijklmnop", sessionId: null }]
          : [];
        return Promise.resolve(rows).then(resolve, reject);
      },
    };
    return query;
  } });
  return adminRouter.createCaller({ req: {} as never, res: {} as never, user: { id: 1, role: "admin" } as never, studentEmail: null });
}

describe("Flex reporting preserves the order currency", () => {
  it("keeps both pre-tax offers separate, including cents, for unpaid and failed orders", async () => {
    const api = caller([order("cad", "pending", 10000), order("usd", "pending", 24640),
      order("USD", "checkout_failed", 1001), order("cad", "recovery_sent", 1275), order("usd", "paid", 999)]);
    const { teamPipeline } = await api.getProductKpis();
    expect(teamPipeline).toMatchObject({ ordersAwaitingPayment: 4, ordersFollowedUp: 1, ordersPaid: 1,
      valueAwaitingPaymentCAD: 112.75, valueAwaitingPaymentUSD: 256.41 });
  });

  it("keeps recorded payments distinct from quotes and preserves the order ledger currency", async () => {
    const api = caller([order("cad", "pending", 10000), order("usd", "pending", 24640),
      order("cad", "paid", 9912), order("usd", "paid", 8999),
      { ...order("usd", "paid", 1234), managerEmail: "mock@echelon.test" }]);
    const ledger = await api.getBusinessRevenue();
    expect(ledger).toMatchObject({ paidOrders: 2, licencesSold: 4, abandonedOrders: 2,
      abandonedValueCAD: 100, abandonedValueUSD: 246.40, paidRevenueCAD: 99.12, paidRevenueUSD: 89.99 });
    expect(ledger.orders.map(row => row.currency)).toEqual(["cad", "usd", "cad", "usd"]);
  });

  it("keeps the CAD mirror deduction and adds USD Flex to only the USD headline", async () => {
    const api = caller([order("cad", "paid", 1200, "pi_test_abcdefghijklmnop"), order("cad", "paid", 1100),
      order("usd", "paid", 24640), { ...order("usd", "paid", 1500), managerEmail: "mock@echelon.test" }]);
    const stats = await api.stats();
    expect(stats).toMatchObject({ totalRevenueCAD: 80, totalRevenueUSD: 375.40,
      revenueBreakdown: { purchasesUSD: 129, teamFlexGrossCAD: 23, teamFlexAlreadyCountedCAD: 12, teamFlexAddedCAD: 11,
        teamFlexGrossUSD: 246.40, teamFlexAlreadyCountedUSD: 0, teamFlexAddedUSD: 246.40 } });
  });
});
