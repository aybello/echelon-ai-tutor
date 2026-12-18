import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  lookup: vi.fn(),
  retrieve: vi.fn(),
  db: vi.fn(),
}));
vi.mock("../db", () => ({ getDb: m.db }));
vi.mock("../stripe/stripe", () => ({
  stripe: { checkout: { sessions: { retrieve: m.retrieve } } },
}));
vi.mock("./resolveManagerOrganization", () => ({
  managerEmailForContext: (ctx: any) => ctx.studentEmail ?? "",
}));
import { readFlexCheckoutStatus } from "./flexCheckoutStatus";
const input = { orderId: 901, sessionId: "cs_fixture" };
const ctx = { user: null, studentEmail: "manager@echelon.test" };
describe("specific Flex checkout authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.db.mockResolvedValue({
      select: () => ({ from: () => ({ where: () => ({ limit: m.lookup }) }) }),
    });
    m.lookup.mockResolvedValue([
      {
        id: 901,
        organizationId: 41,
        stripeCheckoutSessionId: "cs_fixture",
        status: "pending",
        currency: "cad",
        totalBeforeTaxCents: 79300,
      },
    ]);
    m.retrieve.mockResolvedValue({
      metadata: { type: "team_flex", teamFlexOrderId: "901" },
      currency: "cad",
      amount_subtotal: 79300,
      payment_status: "unpaid",
      status: "open",
    });
  });
  it("returns no order data to a guest, even with valid URL references", async () => {
    await expect(
      readFlexCheckoutStatus({ ...ctx, studentEmail: null }, input)
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(m.db).not.toHaveBeenCalled();
    expect(m.retrieve).not.toHaveBeenCalled();
  });
  it("returns the same not-found boundary for another manager's order", async () => {
    m.lookup.mockResolvedValue([]);
    await expect(readFlexCheckoutStatus(ctx, input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(m.retrieve).not.toHaveBeenCalled();
  });
  it("does not accept a substituted checkout session", async () => {
    await expect(
      readFlexCheckoutStatus(ctx, { ...input, sessionId: "cs_other" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(m.retrieve).not.toHaveBeenCalled();
  });
  it("never says paid merely because a session appears in the URL", async () => {
    expect(await readFlexCheckoutStatus(ctx, input)).toEqual({
      state: "payment_pending",
      orderId: 901,
    });
  });
  it("requires review when Stripe amounts do not match the stored order", async () => {
    m.retrieve.mockResolvedValue({
      metadata: { type: "team_flex", teamFlexOrderId: "901" },
      currency: "cad",
      amount_subtotal: 1,
      payment_status: "paid",
    });
    expect(await readFlexCheckoutStatus(ctx, input)).toEqual({
      state: "needs_review",
      orderId: 901,
    });
  });
});
