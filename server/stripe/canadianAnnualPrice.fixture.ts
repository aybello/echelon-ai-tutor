import Stripe from "stripe";

/** Synthetic Stripe response, independent of the live price catalogue. */
export function canadianAnnualPrice() {
  return {
    id: "price_cad_599", active: true, currency: "cad",
    lookup_key: "echelon_teams_annual_all-access_59900_20260921",
    recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
    billing_scheme: "tiered", tiers_mode: "graduated", tax_behavior: "exclusive",
    metadata: {
      list_price_cents: "59900", stream_tier: "all-access", catalogue_version: "2026-09-21",
      term_months: "12", discount_model: "graduated",
    },
    tiers: [
      { up_to: 9, unit_amount: 59_900 },
      { up_to: 24, unit_amount: 53_910 },
      { up_to: 49, unit_amount: 50_915 },
      { up_to: null, unit_amount: 47_920 },
    ].map(tier => ({
      ...tier, unit_amount_decimal: Stripe.Decimal.from(tier.unit_amount), flat_amount_decimal: Stripe.Decimal.zero,
    })),
  };
}
