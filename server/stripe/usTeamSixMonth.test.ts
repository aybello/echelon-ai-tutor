import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { stripeRouter } from "../routers/stripeRouter";
import { usTeamFixture } from "./usTeamBilling.fixture";
import { resetTeamPriceCache } from "./teamGraduatedPrice";

const mocks = vi.hoisted(() => ({
  enabled: true, approved: true, getDb: vi.fn(), offer: vi.fn(), list: vi.fn(), create: vi.fn(),
}));
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true, canSellUsTeamTier: mocks.offer,
  get US_TEAM_TAX_POLICY() { return mocks.approved ? "stripe-automatic" : null; },
  get US_TEAM_SIX_MONTH_ENABLED() { return mocks.enabled; },
}));
vi.mock("../db", () => ({ getDb: mocks.getDb }));
vi.mock("./stripe", () => ({ stripe: {
  prices: { list: mocks.list }, checkout: { sessions: { create: mocks.create } },
} }));

function customer(studentEmail: string | null, host = "echelonpass.com") {
  return stripeRouter.createCaller({
    user: null, studentEmail, req: { headers: { host, origin: "https://" + host } }, res: {},
  } as TrpcContext);
}

describe("US six-month subscription checkout", () => {
  const fixture = usTeamFixture("all-access", 10, 6);
  const buyer = customer(fixture.input.managerEmail);
  const order = { ...fixture.input, expectedTotalBeforeTaxCents: 424710 };
  beforeEach(() => {
    vi.clearAllMocks();
    resetTeamPriceCache();
    mocks.enabled = mocks.approved = true;
    const row: Record<string, unknown> = {};
    const tx = {
      select: () => ({ from: () => ({ where: () => ({ limit: () => ({ for: () => [{ ...row }] }) }) }) }),
      insert: () => ({ values: (values: object) => ({ onDuplicateKeyUpdate: () => Object.assign(row, values, { id: 1 }) }) }),
      update: () => ({ set: (values: object) => ({ where: () => Object.assign(row, values) }) }),
    };
    mocks.getDb.mockResolvedValue({ transaction: async (work: (tx: unknown) => unknown) => work(tx) });
    mocks.offer.mockResolvedValue(true);
    mocks.list.mockResolvedValue({ data: [fixture.price] });
    mocks.create.mockResolvedValue(fixture.session);
  });
  it("requires the separate release, region, automatic tax, verified manager, live catalogue and exact quote", async () => {
    mocks.enabled = false;
    await expect(buyer.createTeamCheckout(order)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    mocks.enabled = true;
    mocks.approved = false;
    await expect(buyer.createTeamCheckout(order)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    mocks.approved = true;
    await expect(customer(null).createTeamCheckout(order)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(customer(order.managerEmail, "echeloninstitute.ca").createTeamCheckout(order)).rejects.toThrow();
    await expect(buyer.createTeamCheckout({ ...order, tier: "stream-water" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    for (const expectedTotalBeforeTaxCents of [undefined, 424709, 424711, 741510]) {
      await expect(buyer.createTeamCheckout({ ...order, expectedTotalBeforeTaxCents })).rejects.toMatchObject({ code: "CONFLICT" });
    }
    for (const seats of [1, 501]) await expect(buyer.createTeamCheckout({ ...order, seats })).rejects.toThrow();
    expect(mocks.getDb).not.toHaveBeenCalled();
    mocks.offer.mockResolvedValueOnce(false);
    await expect(buyer.createTeamCheckout(order)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("uses the exact six-month USD price, billing cadence and tax policy", async () => {
    await expect(buyer.createTeamCheckout(order)).resolves.toEqual({ url: fixture.session.url });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      currency: "usd", line_items: [{ quantity: 10, price: fixture.price.id }], automatic_tax: { enabled: true },
      allow_promotion_codes: false, metadata: fixture.metadata, subscription_data: { metadata: fixture.metadata },
    });
  });
  it("keeps existing annual clients working when the new subscription release is closed", async () => {
    mocks.enabled = false;
    const annual = usTeamFixture("all-access", 2);
    mocks.list.mockResolvedValueOnce({ data: [annual.price] });
    mocks.create.mockResolvedValueOnce(annual.session);
    await expect(customer(annual.input.managerEmail).createTeamCheckout(annual.input)).resolves.toEqual({ url: annual.session.url });
    expect(mocks.create.mock.calls[0][0].metadata).toMatchObject({ term_months: "12", expected_total_cents: "149800" });
  });
});
