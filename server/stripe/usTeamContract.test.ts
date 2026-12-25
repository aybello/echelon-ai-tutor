import { describe, expect, it } from "vitest";
import { verifyUsTeamPayment } from "./usTeamContract";
import { usTeamFixture } from "./usTeamBilling.fixture";
import { formatTeamPayment } from "./teamBillingDocuments";

type Fixture = ReturnType<typeof usTeamFixture>;
function verify(f: Fixture, now?: number) {
  return verifyUsTeamPayment(f.sub as any, f.invoice as any, f.price as any, f.payments as any, now);
}
describe("US annual Teams payment proof", () => {
  it("uses the server's exact USD annual graduated tiers and amount including tax", () => {
    const f = usTeamFixture();
    expect(f.price.tiers.map(t => [t.up_to, t.unit_amount])).toEqual([
      [9, 44900], [24, 40410], [49, 38165], [99, 35920], [249, 33675], [null, 31430],
    ]);
    expect(verify(f)).toMatchObject({ subtotal: 444510, tax: 26671 });
    expect(formatTeamPayment(f.invoice.currency, f.invoice.amount_paid)).toEqual("US$4711.81");
    expect(formatTeamPayment("cad", 50000)).toEqual("CA$500.00");
    expect(() => formatTeamPayment("eur", 50000)).toThrow();
    expect(verify(usTeamFixture("all-access", 2)).subtotal).toBe(149800);
    expect(verify(usTeamFixture("stream-water-dist", 2)).subtotal).toBe(89800);
    expect(verify(usTeamFixture("stream-wastewater", 2)).subtotal).toBe(89800);
    expect(verify(usTeamFixture("stream-wastewater-coll", 2)).subtotal).toBe(89800);
  });
  it("accepts split lines for one item and a complete zero-tax computation", () => {
    const f = usTeamFixture();
    f.invoice.lines.data = [{ ...f.line, amount: 44900 * 9, quantity: 9 }, { ...f.line, amount: 40410, quantity: 1 }];
    f.invoice.total_taxes = [];
    f.invoice.amount_paid = f.invoice.amount_due = f.invoice.total = f.subtotal;
    f.payments.data[0].amount_paid = f.intent.amount = f.intent.amount_received = f.charge.amount = f.charge.amount_captured = f.subtotal;
    expect(verify(f, f.start * 1000).tax).toBe(0);
    expect(() => verify(f, f.start * 1000 - 1)).toThrow();
    expect(() => verify(f, f.end * 1000)).toThrow();
  });
  const mutations: Record<string, (f: Fixture) => void> = {
    "unpaid subscription": f => { f.sub.status = "incomplete"; },
    "Canadian order": f => { f.metadata.subscription_province = "ontario"; },
    "unexpected term": f => { f.metadata.term_months = "6"; },
    "different tier": f => { f.metadata.subscription_tier = "stream-water-dist"; },
    "unknown policy": f => { f.metadata.us_team_policy = ""; },
    "wrong seat count": f => { f.item.quantity++; },
    "tier price changed": f => { f.price.tiers[1].unit_amount--; },
    "Canadian currency": f => { f.price.currency = "cad"; },
    "monthly price": f => { f.price.recurring.interval = "month"; },
    "expired invoice": f => { f.sub.latest_invoice = "in_other"; },
    "wrong customer": f => { f.invoice.customer = "cus_other"; },
    "unpaid invoice": f => { f.invoice.status = "open"; },
    "wrong currency": f => { f.invoice.currency = "cad"; },
    "wrong gross amount": f => { f.invoice.amount_paid--; },
    "wrong net amount": f => { f.invoice.subtotal--; },
    "missing tax": f => { f.invoice.total_taxes = []; },
    "incomplete tax": f => { f.invoice.automatic_tax.status = "failed"; },
    "inclusive tax": f => { f.invoice.total_taxes[0].tax_behavior = "inclusive"; },
    "non-annual term": f => { f.item.current_period_end--; f.line.period.end--; },
    "unrelated item": f => { f.line.parent.subscription_item_details.subscription_item = "si_other"; },
    "proration": f => { f.line.parent.subscription_item_details.proration = true; },
    "truncated invoice lines": f => { f.invoice.lines.has_more = true; },
    "duplicate item": f => { f.invoice.lines.data.push(f.line); },
    "partial allocation": f => { f.payments.data[0].amount_paid--; },
    "ambiguous payment": f => { f.payments.has_more = true; },
    "wrong invoice": f => { f.payments.data[0].invoice = "in_other"; },
    "mixed price environment": f => { f.price.livemode = true; },
    "mixed payment environment": f => { f.payments.data[0].livemode = true; },
    "mixed intent environment": f => { f.intent.livemode = true; },
    "wrong intent amount": f => { f.intent.amount++; },
    "failed intent": f => { f.intent.status = "requires_payment_method"; },
    "disputed charge": f => { f.charge.disputed = true; },
    "refunded charge": f => { f.charge.amount_refunded = 100; },
    "uncaptured charge": f => { f.charge.captured = false; },
  };
  it.each(Object.entries(mutations))("rejects %s", (_, mutate) => {
    const f = usTeamFixture();
    mutate(f);
    expect(() => verify(f)).toThrow();
  });
});
