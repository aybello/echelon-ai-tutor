/**
 * Resolves the Stripe Price used for Echelon Teams Annual plans.
 *
 * Annual plans use graduated volume pricing. A price is scoped to its stream
 * tier as well as its list price, so a one-stream checkout can never reuse an
 * All Streams Stripe product merely because the numeric price matches.
 */

import type Stripe from "stripe";
import { createHash } from "node:crypto";
import { stripe } from "./stripe";
import { CATALOGUE_VERSION, getGraduatedStripeTiers, type GraduatedBand } from "../../shared/pricingCatalogue";
import { type TeamStreamTier, TEAM_STREAM_TIER_LABELS } from "../../shared/teamPricing";

export function buildLookupKey(
  tier: TeamStreamTier,
  listPriceCents: number,
  version: string = CATALOGUE_VERSION,
  currency: "cad" | "usd" = "cad",
  bands?: readonly GraduatedBand[],
): string {
  // Currency is part of the key so a USD price can never alias a CAD price that
  // happens to share the same numeric amount.
  const currencySuffix = currency === "cad" ? "" : `_${currency}`;
  const tiers = getGraduatedStripeTiers(listPriceCents, bands);
  const standard = getGraduatedStripeTiers(listPriceCents);
  const bandSuffix = JSON.stringify(tiers) === JSON.stringify(standard) ? "" : `_b${createHash("sha256").update(JSON.stringify(tiers)).digest("hex").slice(0, 16)}`;
  const suffix = currencySuffix + bandSuffix;
  return `echelon_teams_annual_${tier}_${listPriceCents}${suffix}_${version.replace(/-/g, "")}`;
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
 * Find or create the durable annual Price for a selected stream tier.
 * Stripe lookup-key uniqueness makes concurrent creation safe: a loser reads
 * the winner's price after a failed create attempt.
 */
export async function getOrCreateTeamAnnualPrice(
  tier: TeamStreamTier,
  listPriceCents: number,
  currency: "cad" | "usd" = "cad",
  bands?: readonly GraduatedBand[],
): Promise<string> {
  const lookupKey = buildLookupKey(tier, listPriceCents, CATALOGUE_VERSION, currency, bands);
  const cached = cachedPriceIds.get(lookupKey);
  if (cached) return cached;

  const existing = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  if (existing.data.length > 0) {
    cachedPriceIds.set(lookupKey, existing.data[0].id);
    return existing.data[0].id;
  }

  const tiers = buildGraduatedTiers(listPriceCents, bands) as unknown as Stripe.PriceCreateParams.Tier[];
  try {
    const price = await stripe.prices.create({
      currency,
      recurring: { interval: "year" },
      billing_scheme: "tiered",
      tiers_mode: "graduated",
      tiers,
      lookup_key: lookupKey,
      product_data: {
        name: `Echelon for Teams — ${TEAM_STREAM_TIER_LABELS[tier]} (annual, per operator)`,
      },
      metadata: {
        catalogue_version: CATALOGUE_VERSION,
        stream_tier: tier,
        list_price_cents: String(listPriceCents),
        discount_model: "graduated",
      },
    });
    cachedPriceIds.set(lookupKey, price.id);
    return price.id;
  } catch (error) {
    const retry = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    if (retry.data.length > 0) {
      cachedPriceIds.set(lookupKey, retry.data[0].id);
      return retry.data[0].id;
    }
    throw error;
  }
}
