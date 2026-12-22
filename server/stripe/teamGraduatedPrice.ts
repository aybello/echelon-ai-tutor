/**
 * Resolves the Stripe Price used for Echelon Teams subscriptions.
 *
 * Subscriptions use graduated volume pricing. A price is scoped to its stream
 * tier as well as its list price, so a one-stream checkout can never reuse an
 * All Streams Stripe product merely because the numeric price matches.
 */

import type Stripe from "stripe";
import { createHash } from "node:crypto";
import { CATALOGUE_VERSION, TEAMS_SIX_MONTH_ALL_ACCESS_CENTS, getGraduatedStripeTiers, type GraduatedBand } from "../../shared/pricingCatalogue";
import { getUsTeamBasePriceUsdCents, US_TEAM_VOLUME_BANDS, type TeamStreamTier, type TeamTermMonths, TEAM_STREAM_TIER_LABELS } from "../../shared/teamPricing";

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

/** Stripe returns the unbounded tier as null, rather than the create value "inf". */
function matchesGraduatedTiers(price: Stripe.Price, expected: ReturnType<typeof buildGraduatedTiers>): boolean {
  if (price.transform_quantity != null || !Array.isArray(price.tiers) || price.tiers.length !== expected.length) return false;
  return price.tiers.every((tier, index) => {
    const wanted = expected[index];
    const upper = wanted.up_to === "inf" ? null : wanted.up_to;
    const decimalMatches = (value: unknown, amount: number) => value == null ||
      (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value) && Number(value) === amount);
    return tier.up_to === upper && tier.unit_amount === wanted.unit_amount &&
      decimalMatches(tier.unit_amount_decimal, wanted.unit_amount) &&
      (tier.flat_amount == null || tier.flat_amount === 0) && decimalMatches(tier.flat_amount_decimal, 0);
  });
}

/** Check actual graduated rates as well as the human-readable Stripe labels. */
export function assertUsTeamPrice(price: Stripe.Price, tier: TeamStreamTier, version: string = CATALOGUE_VERSION): void {
  const cents = getUsTeamBasePriceUsdCents(tier);
  const key = buildLookupKey(tier, cents, version, "usd", US_TEAM_VOLUME_BANDS);
  if (!price.id || price.currency !== "usd" || price.lookup_key !== key ||
      price.recurring?.interval !== "year" || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed" || price.tax_behavior !== "exclusive" ||
      price.billing_scheme !== "tiered" || price.tiers_mode !== "graduated" ||
      price.metadata?.list_price_cents !== String(cents) || price.metadata?.stream_tier !== tier ||
      price.metadata?.catalogue_version !== version || price.metadata?.term_months !== "12" ||
      price.metadata?.discount_model !== "graduated" ||
      !matchesGraduatedTiers(price, buildGraduatedTiers(cents, US_TEAM_VOLUME_BANDS))) {
    throw new Error("US Teams annual price does not match the offer");
  }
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
  if (termMonths === 6 && (tier !== "all-access" || currency !== "cad" || listPriceCents !== TEAMS_SIX_MONTH_ALL_ACCESS_CENTS)) {
    throw new RangeError("Six-month pricing requires Canadian All Streams.");
  }
  const lookupKey = buildLookupKey(tier, listPriceCents, CATALOGUE_VERSION, currency, bands, termMonths);
  if (termMonths === 6 && lookupKey !== buildLookupKey("all-access", TEAMS_SIX_MONTH_ALL_ACCESS_CENTS, CATALOGUE_VERSION, "cad", undefined, 6)) {
    throw new RangeError("Six-month pricing requires the Canadian graduated bands.");
  }
  const cached = cachedPriceIds.get(lookupKey);
  if (cached) return cached;

  const { stripe } = await import("./stripe");
  const reuse = (price: Stripe.Price) => {
    if (currency === "usd") assertUsTeamPrice(price, tier);
    if (termMonths === 6 && (price.recurring?.interval !== "month" || price.recurring.interval_count !== 6 ||
        price.currency !== "cad" || price.billing_scheme !== "tiered" || price.tiers_mode !== "graduated" ||
        price.tax_behavior !== "exclusive" || price.lookup_key !== lookupKey ||
        price.metadata?.list_price_cents !== String(listPriceCents) ||
        price.metadata?.catalogue_version !== CATALOGUE_VERSION || price.metadata?.stream_tier !== tier ||
        price.metadata?.term_months !== "6" || price.metadata?.discount_model !== "graduated" ||
        !matchesGraduatedTiers(price, buildGraduatedTiers(listPriceCents, bands)))) {
      throw new Error("The saved Teams price does not match the six-month offer.");
    }
    cachedPriceIds.set(lookupKey, price.id);
    return price.id;
  };
  // Keep the historical Canadian annual request unchanged.
  const listParams: Stripe.PriceListParams = {
    lookup_keys: [lookupKey], active: true, limit: 1,
    ...(termMonths === 6 || currency === "usd" ? { expand: ["data.tiers"] } : {}),
  };
  const existing = await stripe.prices.list(listParams);
  if (existing.data.length > 0) {
    return reuse(existing.data[0]);
  }

  const tiers = buildGraduatedTiers(listPriceCents, bands) as unknown as Stripe.PriceCreateParams.Tier[];
  try {
    const price = await stripe.prices.create({
      currency,
      ...(currency === "usd" ? { expand: ["tiers"] } : {}),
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
    if (currency === "usd") return reuse(price);
    cachedPriceIds.set(lookupKey, price.id);
    return price.id;
  } catch (error) {
    const retry = await stripe.prices.list(listParams);
    if (retry.data.length > 0) {
      return reuse(retry.data[0]);
    }
    throw error;
  }
}

// Keep the historical API for callers that only issue annual plans.
export const getOrCreateTeamAnnualPrice = getOrCreateTeamPrice;
