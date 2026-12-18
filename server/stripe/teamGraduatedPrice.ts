/**
 * Resolves the Stripe Price used for Echelon Teams subscriptions.
 *
 * Subscriptions use graduated volume pricing. A price is scoped to its stream
 * tier as well as its list price, so a one-stream checkout can never reuse an
 * All Streams Stripe product merely because the numeric price matches.
 */

import type Stripe from "stripe";
import { createHash } from "node:crypto";
import { stripe } from "./stripe";
import { CATALOGUE_VERSION, getGraduatedStripeTiers, type GraduatedBand } from "../../shared/pricingCatalogue";
import { type TeamStreamTier, type TeamTermMonths, TEAM_STREAM_TIER_LABELS } from "../../shared/teamPricing";

export function buildLookupKey(
  tier: TeamStreamTier,
  listPriceCents: number,
  version: string = CATALOGUE_VERSION,
  currency: "cad" | "usd" = "cad",
  bands?: readonly GraduatedBand[],
  termMonths: TeamTermMonths = 12,
): string {
  // Currency is part of the key so a USD price can never alias a CAD price that
  // happens to share the same numeric amount.
  const currencySuffix = currency === "cad" ? "" : `_${currency}`;
  const tiers = getGraduatedStripeTiers(listPriceCents, bands);
  const standard = getGraduatedStripeTiers(listPriceCents);
  const bandSuffix = JSON.stringify(tiers) === JSON.stringify(standard) ? "" : `_b${createHash("sha256").update(JSON.stringify(tiers)).digest("hex").slice(0, 16)}`;
  const suffix = currencySuffix + bandSuffix;
  const cadence = termMonths === 6 ? "6mo" : "annual";
  return `echelon_teams_${cadence}_${tier}_${listPriceCents}${suffix}_${version.replace(/-/g, "")}`;
}

export function buildGraduatedTiers(
  listPriceCents: number,
  bands?: readonly GraduatedBand[],
): Array<{ up_to: number | "inf"; unit_amount: number }> {
  return getGraduatedStripeTiers(listPriceCents, bands);
}

const cachedPriceIds = new Map<string, string>();

/** Test seam that clears the per-tier Stripe Price cache. */
export function resetTeamPriceCache(): void {
  cachedPriceIds.clear();
}

/**
 * Find or create the durable recurring Price for a selected stream tier.
 * Stripe lookup-key uniqueness makes concurrent creation safe: a loser reads
 * the winner's price after a failed create attempt.
 */
export async function getOrCreateTeamPrice(
  tier: TeamStreamTier,
  listPriceCents: number,
  currency: "cad" | "usd" = "cad",
  bands?: readonly GraduatedBand[],
  termMonths: TeamTermMonths = 12,
): Promise<string> {
  if (termMonths === 6 && (tier !== "all-access" || currency !== "cad")) {
    throw new RangeError("Six-month pricing requires Canadian All Streams.");
  }
  const lookupKey = buildLookupKey(tier, listPriceCents, CATALOGUE_VERSION, currency, bands, termMonths);
  const cached = cachedPriceIds.get(lookupKey);
  if (cached) return cached;

  const reuse = (price: Stripe.Price) => {
    if (termMonths === 6 && (price.recurring?.interval !== "month" || price.recurring.interval_count !== 6 ||
        price.currency !== "cad" || price.billing_scheme !== "tiered" || price.tiers_mode !== "graduated" ||
        price.tax_behavior !== "exclusive" || price.metadata.list_price_cents !== String(listPriceCents))) {
      throw new Error("The saved Teams price does not match the six-month offer.");
    }
    cachedPriceIds.set(lookupKey, price.id);
    return price.id;
  };
  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  if (existing.data.length > 0) {
    return reuse(existing.data[0]);
  }

  const tiers = buildGraduatedTiers(listPriceCents, bands) as unknown as Stripe.PriceCreateParams.Tier[];
  try {
    const price = await stripe.prices.create({
      currency,
      recurring: termMonths === 6 ? { interval: "month", interval_count: 6 } : { interval: "year" },
      tax_behavior: "exclusive",
      billing_scheme: "tiered",
      tiers_mode: "graduated",
      tiers,
      lookup_key: lookupKey,
      product_data: {
        name: `Echelon for Teams — ${TEAM_STREAM_TIER_LABELS[tier]} (${termMonths === 6 ? "every 6 months" : "annual"}, per operator)`,
      },
      metadata: {
        catalogue_version: CATALOGUE_VERSION,
        stream_tier: tier,
        term_months: String(termMonths),
        list_price_cents: String(listPriceCents),
        discount_model: "graduated",
      },
    });
    cachedPriceIds.set(lookupKey, price.id);
    return price.id;
  } catch (error) {
    const retry = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    if (retry.data.length > 0) {
      return reuse(retry.data[0]);
    }
    throw error;
  }
}

// Keep the historical API for callers that only issue annual plans.
export const getOrCreateTeamAnnualPrice = getOrCreateTeamPrice;
