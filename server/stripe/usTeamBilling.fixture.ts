import { randomUUID } from "node:crypto";
import { CATALOGUE_VERSION } from "../../shared/pricingCatalogue";
import { getUsTeamBasePriceUsdCents, getUsTeamTotalPriceUsdCents, US_TEAM_VOLUME_BANDS, type TeamStreamTier, type TeamTermMonths } from "../../shared/teamPricing";
import { buildGraduatedTiers, buildLookupKey } from "./teamGraduatedPrice";
import { usTeamPolicy, usTeamOrderId } from "./usTeamCheckout";

export function usTeamFixture(tier: TeamStreamTier = "stream-water", seats = 10, termMonths: TeamTermMonths = 12) {
  const id = randomUUID();
  const orgName = "Synthetic US Utility";
  const managerEmail = `synthetic-${id}@example.invalid`;
  const input = { orgName, tier, managerEmail, seats, province: "united-states" as const, termMonths };
  const base = getUsTeamBasePriceUsdCents(tier, termMonths);
  const subtotal = getUsTeamTotalPriceUsdCents(tier, seats, termMonths);
  const tax = Math.round(subtotal * 0.06);
  const total = subtotal + tax;
  const customer = "cus_" + id;
  const price = {
    id: "price_" + id, livemode: false, currency: "usd", tax_behavior: "exclusive", tiers_mode: "graduated", billing_scheme: "tiered",
    lookup_key: buildLookupKey(tier, base, CATALOGUE_VERSION, "usd", US_TEAM_VOLUME_BANDS, termMonths),
    recurring: { interval: termMonths === 6 ? "month" : "year", interval_count: termMonths === 6 ? 6 : 1, usage_type: "licensed" },
    metadata: { list_price_cents: String(base), catalogue_version: CATALOGUE_VERSION, stream_tier: tier,
      term_months: String(termMonths), discount_model: "graduated" },
    tiers: buildGraduatedTiers(base, US_TEAM_VOLUME_BANDS).map(t => ({ ...t, up_to: t.up_to === "inf" ? null : t.up_to })),
  };
  const metadata = {
    type: "org", subscription_province: "united-states", subscription_tier: tier, term_months: String(termMonths),
    org_name: orgName, manager_email: managerEmail, seats: String(seats), pricing_model: "graduated",
    catalogue_version: CATALOGUE_VERSION, expected_total_cents: String(subtotal), us_team_policy: usTeamPolicy(termMonths),
    us_team_order: usTeamOrderId(input), us_team_attempt: "1",
  };
  const session = {
    id: "cs_" + id, url: "https://checkout.example.invalid/" + id, customer, mode: "subscription", metadata,
    customer_email: managerEmail, automatic_tax: { enabled: true },
    status: "open", payment_status: "unpaid", currency: "usd", amount_subtotal: subtotal, amount_total: total,
    subscription: "sub_" + id, livemode: false,
  };
  const start = Math.floor(Date.now() / 1000) - 600;
  function term(start: number, initial = true) {
    const endDate = new Date(start * 1000);
    const month = (endDate.getUTCMonth() + termMonths) % 12;
    endDate.setUTCMonth(endDate.getUTCMonth() + termMonths);
    if (endDate.getUTCMonth() !== month) endDate.setUTCDate(0);
    const end = endDate.getTime() / 1000;
    const item = { id: "si_" + id, price, quantity: seats, current_period_start: start, current_period_end: end };
    const invoiceId = "in_" + start + id;
    const sub = { id: session.subscription, customer, metadata, status: "active", collection_method: "charge_automatically",
      currency: "usd", automatic_tax: { enabled: true }, items: { has_more: false, data: [item] },
      latest_invoice: invoiceId, livemode: false };
    const line = { parent: { subscription_item_details: { subscription: sub.id, subscription_item: item.id, proration: false } },
      pricing: { price_details: { price: price.id } }, currency: "usd", quantity: seats, amount: subtotal, period: { start, end } };
    const invoice = { id: invoiceId, customer, parent: { subscription_details: { subscription: sub.id, metadata } },
      status: "paid", currency: "usd", livemode: false, collection_method: "charge_automatically",
      billing_reason: initial ? "subscription_create" : "subscription_cycle",
      automatic_tax: { enabled: true, status: "complete" }, total_taxes: [{ tax_behavior: "exclusive", amount: tax }],
      subtotal, total, amount_due: total, amount_paid: total, amount_remaining: 0,
      lines: { has_more: false, data: [line] }, hosted_invoice_url: "https://invoice.stripe.com/synthetic" };
    const charge = { customer, id: "ch_" + invoiceId, amount: total, amount_captured: total, payment_intent: "pi_" + invoiceId,
      status: "succeeded", paid: true, captured: true, currency: "usd", amount_refunded: 0, refunded: false, disputed: false, livemode: false };
    const intent = { id: charge.payment_intent, customer, livemode: false, amount: total, amount_received: total, status: "succeeded", currency: "usd", latest_charge: charge };
    const payments = { has_more: false, data: [{ status: "paid", livemode: false, invoice: invoiceId, amount_paid: total, currency: "usd",
      payment: { type: "payment_intent", payment_intent: intent } }] };
    return { item, line, invoice, sub, intent, payments, charge, start, end };
  }
  return { input, price, metadata, session, subtotal, tax, total, term, ...term(start) };
}
