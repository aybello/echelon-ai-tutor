import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import type { Database } from "./eventLedger";
import { createUsTeamCheckout, matchesUsTeamCheckout } from "./usTeamCheckout";
import { usTeamFixture } from "./usTeamBilling.fixture";

// Single-order ledger. The Stripe stub can schedule the exact database state that
// another worker or a signed webhook committed while the response was in flight.
function checkout() {
  const { input, price, session, metadata } = usTeamFixture();
  const row: Record<string, unknown> = {};
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ limit: () => ({ for: () => [{ ...row }] }) }) }) }),
    insert: () => ({
      values: (values: object) => ({
        onDuplicateKeyUpdate: () => { if (!row.id) Object.assign(row, values, { id: 1 }); },
      }),
    }),
    update: () => ({ set: (values: object) => ({ where: () => Object.assign(row, values) }) }),
  };
  const db = { transaction: (work: (t: typeof tx) => unknown) => work(tx) } as unknown as Database;
  const create = vi.fn().mockResolvedValue(session);
  const retrieve = vi.fn().mockResolvedValue(session);
  const sessions = { create, retrieve } as unknown as Stripe["checkout"]["sessions"];
  const order = { ...input, priceId: price.id };
  return { pay: () => createUsTeamCheckout(db, order, sessions), row, create, retrieve, session, metadata };
}

describe("US Teams hosted checkout", () => {
  it("reuses the open annual USD session and permits a new attempt only after confirmed expiry", async () => {
    const { pay, create, retrieve, session, metadata, row } = checkout();
    expect(await pay()).toEqual({ url: session.url });
    expect(await pay()).toEqual({ url: session.url });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({
      currency: "usd", customer_email: metadata.manager_email, metadata, subscription_data: { metadata },
      automatic_tax: { enabled: true }, adaptive_pricing: { enabled: false },
    });
    retrieve.mockResolvedValueOnce({ ...session, status: "expired", subscription: null });
    create.mockResolvedValueOnce({ ...session, id: "cs_new", metadata: { ...metadata, us_team_attempt: "2" } });
    await pay();
    expect(row).toMatchObject({ stripeObjectId: "cs_new", attemptCount: 2 });
    expect(create.mock.calls.map(([, o]) => o.idempotencyKey)).toEqual([
      metadata.us_team_order + ".1", metadata.us_team_order + ".2",
    ]);
  });
  it("handles a completed Checkout when Stripe supplies email through customer details", () => {
    const { input, price, session } = usTeamFixture();
    const completed = { ...session, status: "complete", customer_email: null,
      customer_details: { email: input.managerEmail } } as unknown as Stripe.Checkout.Session;
    expect(matchesUsTeamCheckout(completed, { ...input, priceId: price.id }, 1)).toBe(true);
  });
  it.each([
    ["buyer", (s) => { s.customer_email = "other@example.invalid"; }],
    ["tax", (s) => { s.automatic_tax.enabled = false; }],
    ["tier", (s) => { s.metadata.subscription_tier = "stream-water-dist"; }],
    ["payment", (s) => { s.payment_status = "paid"; }],
    ["currency", (s) => { s.currency = "cad"; }],
    ["seats", (s) => { s.metadata.seats = "500"; }],
    ["amount", (s) => { s.amount_subtotal--; }],
  ] as Array<[string, (s: ReturnType<typeof usTeamFixture>["session"]) => void]>)(
    "rejects a changed %s on both creation and reuse", async (_, mutate) => {
      for (const reuse of [false, true]) {
        const { pay, session, create } = checkout();
        if (reuse) await pay();
        mutate(session);
        await expect(pay()).rejects.toMatchObject({ code: "CONFLICT" });
        expect(create).toHaveBeenCalledTimes(1);
      }
    },
  );
  it.each([{ status: "us_paid" }, { attemptCount: 2 }, { stripeObjectId: "cs_other" }])(
    "does not disclose a stale payable URL after another worker committed %j", async change => {
      const { pay, row, create, session } = checkout();
      create.mockImplementationOnce(async () => {
        Object.assign(row, change);
        return session;
      });
      await expect(pay()).rejects.toMatchObject({ code: "CONFLICT" });
      expect(row).toMatchObject(change);
    },
  );
  it("accepts an identical session already committed by a concurrent retry", async () => {
    const { pay, row, create, session } = checkout();
    create.mockImplementationOnce(async () => {
      row.stripeObjectId = session.id;
      return session;
    });
    expect(await pay()).toEqual({ url: session.url });
  });
});
