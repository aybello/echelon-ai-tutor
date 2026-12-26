import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import type { Database } from "./eventLedger";
import { createUsTeamCheckout, matchesUsTeamCheckout, usTeamOrderFingerprint, usTeamOrderId } from "./usTeamCheckout";
import { usTeamFixture } from "./usTeamBilling.fixture";

// Single-order ledger. The Stripe stub can schedule the exact database state that
// another worker or a signed webhook committed while the response was in flight.
function checkout(fixture = usTeamFixture()) {
  const { input, price, session, metadata } = fixture;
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
  return { pay: (termMonths = order.termMonths) => createUsTeamCheckout(db, { ...order, termMonths }, sessions), row, create, retrieve, session, metadata };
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
  it("binds the US six-month quote to the same organization lock as annual payment", async () => {
    const f = usTeamFixture("all-access", 10, 6);
    const { pay, create, metadata, session } = checkout(f);
    expect(await pay()).toEqual({ url: session.url });
    expect(await pay()).toEqual({ url: session.url });
    await expect(pay(12)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(create).toHaveBeenCalledTimes(1);
    expect(metadata).toMatchObject({ term_months: "6", expected_total_cents: "424710",
      us_team_policy: "us-six-month-automatic-tax-v1" });
    expect(create.mock.calls[0][0]).toMatchObject({
      mode: "subscription", currency: "usd", automatic_tax: { enabled: true },
      metadata, subscription_data: { metadata },
      cancel_url: "https://echelonpass.com/us/teams?plan=six-month&seats=10#team-plans",
      line_items: [{ price: f.price.id, quantity: 10 }],
    });
    session.metadata.term_months = "12";
    await expect(pay()).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("preserves the stored annual fingerprint and changes only the charge identity for a cadence switch", () => {
    const order = { managerEmail: "operator@example.invalid", orgName: "Example Water",
      tier: "all-access" as const, priceId: "price_synthetic", seats: 10 };
    const prior = usTeamOrderFingerprint(order, "2026-09-21");
    expect(prior).toBe("d1b9b9c5eed70ead767a135dd2c20abb9ee1abb12866b20184e1ab86e8891381");
    expect(usTeamOrderFingerprint({ ...order, termMonths: 12 }, "2026-09-21")).toBe(prior);
    const changed = { ...order, termMonths: 6 as const };
    expect(usTeamOrderId(changed)).toBe(usTeamOrderId(order));
    expect(usTeamOrderFingerprint(changed, "2026-09-21")).not.toBe(prior);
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
