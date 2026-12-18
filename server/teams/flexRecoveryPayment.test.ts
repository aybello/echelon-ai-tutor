import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName } from "drizzle-orm";
const m = vi.hoisted(() => ({
  order: {} as any,
  org: {} as any,
  licences: [] as any[],
  send: vi.fn(),
  grant: vi.fn(),
  updates: [] as any[],
}));
vi.mock("../db", () => ({ getDb: async () => db }));
vi.mock("../email", () => ({ sendManagerOnboardingEmail: m.send }));
vi.mock("../routers/orgRouter", () => ({ grantSeat: m.grant }));
vi.mock("../_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));
vi.mock("../_core/env", () => ({
  ENV: { appBaseUrl: "https://echelon.test" },
}));
vi.mock("./flexLicenceService", () => ({
  addUtcCalendarMonths: () => new Date("2027-12-18T00:00:00Z"),
}));
const items = [
  { id: 10, courseKey: "class1-ww", termMonths: 6, quantity: 3 },
  { id: 11, courseKey: "class2-ww", termMonths: 6, quantity: 3 },
  { id: 12, courseKey: "class3-ww", termMonths: 6, quantity: 1 },
];
const db: any = {
  select: () => ({
    from: (table: any) => ({
      where: () => {
        const rows =
          getTableName(table) === "team_flex_orders"
            ? [m.order]
            : getTableName(table) === "organizations"
              ? [m.org]
              : items;
        return Object.assign(Promise.resolve(rows), {
          limit: async () => rows,
        });
      },
    }),
  }),
  transaction: async (work: any) => work(db),
  execute: vi.fn(),
  insert: () => ({
    values: async (value: any) => {
      m.licences.push(value);
    },
  }),
  update: (table: any) => ({
    set: (value: any) => ({
      where: async () => {
        m.updates.push({ table: getTableName(table), value });
        Object.assign(
          getTableName(table) === "team_flex_orders" ? m.order : m.org,
          value
        );
      },
    }),
  }),
};
import { fulfilFlexOrder } from "./fulfilFlexOrder";
const session = {
  id: "cs_fixture",
  payment_intent: "pi_fixture",
  amount_total: 89609,
  amount_subtotal: 79300,
  amount_tax: 10309,
  currency: "cad",
  customer: "cus_fixture",
  payment_status: "paid",
};
describe("Flex payment after recovery reminder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.licences = [];
    m.updates = [];
    m.order = {
      id: 901,
      organizationId: 41,
      managerEmail: "manager@echelon.test",
      totalLicences: 7,
      totalBeforeTaxCents: 79300,
      currency: "cad",
      status: "recovery_sent",
    };
    m.org = {
      id: 41,
      name: "Synthetic utility",
      status: "pending",
      billingType: "course-pass",
      tier: "course-pass",
      seatsTotal: 0,
    };
    m.send.mockResolvedValue(undefined);
    m.grant.mockResolvedValue(undefined);
  });
  it("creates exactly seven six-month licences, activates the manager and stores tax after a legacy reminder", async () => {
    expect(await fulfilFlexOrder(session, 901)).toMatchObject({
      success: true,
      licencesCreated: 7,
    });
    expect(m.order).toMatchObject({
      status: "paid",
      taxCents: 10309,
      totalPaidCents: 89609,
    });
    expect(m.licences).toHaveLength(7);
    expect(
      m.licences.every(
        l => l.status === "unused" && l.termMonths === 6 && !l.startsAt
      )
    ).toBe(true);
    expect(m.grant).toHaveBeenCalledOnce();
    expect(m.send).toHaveBeenCalledOnce();
    expect(await fulfilFlexOrder(session, 901)).toMatchObject({
      success: true,
      licencesCreated: 0,
      alreadyFulfilled: true,
    });
    expect(m.licences).toHaveLength(7);
    expect(m.send).toHaveBeenCalledOnce();
  });
  it("retries only manager onboarding after email failure, not licence creation", async () => {
    m.send.mockRejectedValueOnce(new Error("synthetic SMTP failure"));
    await expect(fulfilFlexOrder(session, 901)).rejects.toThrow(
      "synthetic SMTP failure"
    );
    expect(m.order.status).toBe("paid");
    expect(m.licences).toHaveLength(7);
    expect((await fulfilFlexOrder(session, 901)).success).toBe(true);
    expect(m.licences).toHaveLength(7);
    expect(m.send).toHaveBeenCalledTimes(2);
  });
  it.each([
    "refunded",
    "partially_refunded",
    "disputed",
    "reconciliation_needed",
    "expired",
    "payment_failed",
  ])("cannot reactivate a %s order", async status => {
    m.order.status = status;
    expect((await fulfilFlexOrder(session, 901)).success).toBe(false);
    expect(m.licences).toHaveLength(0);
    expect(m.grant).not.toHaveBeenCalled();
  });
  it.each([
    { currency: "usd" },
    { amount_subtotal: 1 },
    { payment_status: "unpaid" },
  ])("does not grant licences on invalid payment %j", async change => {
    expect(
      (await fulfilFlexOrder({ ...session, ...change }, 901)).success
    ).toBe(false);
    expect(m.licences).toHaveLength(0);
    expect(m.send).not.toHaveBeenCalled();
  });
});
