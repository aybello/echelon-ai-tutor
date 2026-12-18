import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
const m = vi.hoisted(() => ({
  lookup: vi.fn(),
  list: vi.fn(),
  alert: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  quantity: 7,
  org: {} as any,
  manager: true,
}));
vi.mock("../db", () => ({
  getDb: async () => ({
    select: () => ({
      from: (table: any) => {
        const name = getTableName(table);
        const rows = () =>
          name === "team_flex_licences"
            ? [{ quantity: m.quantity }]
            : name === "organizations"
              ? [m.org]
              : name === "organization_members"
                ? m.manager
                  ? [{ id: 1 }]
                  : []
                : [];
        const query = {
          where: () =>
            name === "team_flex_orders"
              ? { limit: m.lookup }
              : Object.assign(Promise.resolve(rows()), {
                  limit: async () => rows(),
                }),
          innerJoin: () => query,
        };
        return query;
      },
    }),
    insert: m.insert,
    update: m.update,
  }),
}));
vi.mock("stripe", () => ({
  default: vi
    .fn()
    .mockImplementation(() => ({ checkout: { sessions: { list: m.list } } })),
}));
vi.mock("../teams/flexPaymentAlerts", () => ({
  reportFlexPaymentFailure: m.alert,
}));
import { runReconciliation } from "./reconcile";
describe("paid Flex observation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = "sk_test_ci_placeholder";
    m.alert.mockResolvedValue(undefined);
    m.quantity = 7;
    m.manager = true;
    m.org = {
      status: "active",
      billingType: "course-pass",
      onboardingEmailSentAt: new Date(),
    };
    m.list.mockResolvedValue({
      data: [
        {
          id: "cs_fixture",
          payment_status: "paid",
          metadata: { type: "team_flex", teamFlexOrderId: "901" },
        },
      ],
      has_more: false,
    });
    m.lookup.mockResolvedValue([
      {
        id: 901,
        status: "paid",
        paidAt: new Date(),
        stripeCheckoutSessionId: "cs_fixture",
        organizationId: 41,
        managerEmail: "manager@echelon.test",
        totalLicences: 7,
      },
    ]);
  });
  it("does not silently skip a paid order just because product_key is absent", async () => {
    m.lookup.mockResolvedValue([
      {
        id: 901,
        status: "recovery_sent",
        stripeCheckoutSessionId: "cs_fixture",
      },
    ]);
    const result = await runReconciliation();
    expect(result.errors).toEqual([
      "cs_fixture: paid checkout has order state recovery_sent; owner review required",
    ]);
    expect(m.alert).toHaveBeenCalledWith(
      expect.anything(),
      901,
      "cs_fixture",
      expect.any(String)
    );
    expect(m.insert).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
  it("reports a missing order without automatically granting licences", async () => {
    m.lookup.mockResolvedValue([]);
    expect((await runReconciliation()).errors).toHaveLength(1);
    expect(m.alert).toHaveBeenCalledOnce();
    expect(m.insert).not.toHaveBeenCalled();
  });
  it("never restores a refunded order", async () => {
    m.lookup.mockResolvedValue([{ id: 901, status: "refunded" }]);
    expect((await runReconciliation()).errors).toEqual([]);
    expect(m.alert).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
  it("does not flag complete setup", async () => {
    expect((await runReconciliation()).errors).toEqual([]);
    expect(m.alert).not.toHaveBeenCalled();
  });
  it.each(["inventory", "organization", "manager", "onboarding"])(
    "reports incomplete %s without changing access",
    async part => {
      if (part === "inventory") m.quantity = 6;
      if (part === "organization") m.org.status = "pending";
      if (part === "manager") m.manager = false;
      if (part === "onboarding") m.org.onboardingEmailSentAt = null;
      expect((await runReconciliation()).errors).toHaveLength(1);
      expect(m.alert).toHaveBeenCalledOnce();
      expect(m.insert).not.toHaveBeenCalled();
      expect(m.update).not.toHaveBeenCalled();
    }
  );
});
