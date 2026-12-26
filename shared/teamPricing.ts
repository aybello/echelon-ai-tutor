/**
 * Echelon Teams subscription pricing.
 *
 * This module is the subscription pricing source used by the public calculator,
 * Stripe Checkout, and organization provisioning. It deliberately separates
 * stream subscriptions from the Teams Flex Course Pass product.
 *
 * National pricing:
 * - All streams: CA$329 per named operator every six months
 * - One stream: CA$449 per named operator, per year
 * - All streams: CA$599 per named operator, per year
 *
 * United States pricing in USD per named operator
 * - All streams every six months $429
 * - Annual one stream $449 or All Streams $749
 *
 * Volume discounts are graduated, not retroactive. Each licence keeps the
 * price for its own band, so crossing a threshold never lowers the price of
 * licences already counted in the order.
 */

import {
  TEAMS_SIX_MONTH_ALL_ACCESS_CENTS,
  TEAMS_ALL_ACCESS_PRICE_CENTS,
  VOLUME_BANDS,
  calculateGraduatedTotal,
  getMarginalUnitPrice,
  type GraduatedBand,
} from "./pricingCatalogue";

export type TeamRegion = "ontario" | "western" | "nova-scotia" | "united-states";

export const TEAM_REGION_VALUES = ["ontario", "western", "nova-scotia", "united-states"] as const;

export const TEAM_REGION_LABELS: Record<TeamRegion, string> = {
  ontario: "Ontario (MOECP / OWWCO)",
  western: "Western Canada (WPI)",
  "nova-scotia": "Nova Scotia (NSECC)",
  "united-states": "United States",
};

export function isTeamRegion(value: unknown): value is TeamRegion {
  return typeof value === "string" && (TEAM_REGION_VALUES as readonly string[]).includes(value);
}

/** Canadian team regions use their own pricing, catalogue and checkout. */
export type CanadianTeamRegion = Exclude<TeamRegion, "united-states">;

export const CANADIAN_TEAM_REGION_VALUES = ["ontario", "western", "nova-scotia"] as const;

export function isCanadianTeamRegion(value: unknown): value is CanadianTeamRegion {
  return typeof value === "string" && (CANADIAN_TEAM_REGION_VALUES as readonly string[]).includes(value);
}

/**
 * Nova Scotia prepares operators with the shared WPI exam family, so its team
 * orders resolve against western course keys while keeping its own region
 * identity for pricing display, analytics and certified-class scope. The
 * United States region resolves against the dedicated US state-bank family.
 */
export function teamRegionExamFamily(region: TeamRegion): "ontario" | "western" | "us-state" {
  if (region === "ontario") return "ontario";
  if (region === "united-states") return "us-state";
  return "western";
}

/** Sale currency for a team region: USD for the United States, CAD otherwise. */
export function teamRegionCurrency(region: TeamRegion): "cad" | "usd" {
  return region === "united-states" ? "usd" : "cad";
}

export type TeamStreamTier =
  | "stream-water"
  | "stream-wastewater"
  | "stream-water-dist"
  | "stream-wastewater-coll"
  | "all-access";

export const TEAM_STREAM_TIER_LABELS: Record<TeamStreamTier, string> = {
  "stream-water": "Water Treatment",
  "stream-wastewater": "Wastewater Treatment",
  "stream-water-dist": "Water Distribution",
  "stream-wastewater-coll": "Wastewater Collection",
  "all-access": "All Streams",
};

export const TEAM_STREAM_TIER_DESCRIPTIONS: Record<TeamStreamTier, string> = {
  "stream-water": "Water treatment, entry level through Class 4",
  "stream-wastewater": "Wastewater treatment, entry level through Class 4",
  "stream-water-dist": "Water distribution, entry level through Class 4",
  "stream-wastewater-coll": "Wastewater collection, entry level through Class 4",
  "all-access": "All four streams, every released level",
};

/** Display labels only; stream keys, prices and entitlements are unchanged. */
export function getTeamStreamLabel(region: string, tier: TeamStreamTier): string {
  return region === "ontario" && tier === "stream-water-dist"
    ? "Water Distribution and Supply"
    : TEAM_STREAM_TIER_LABELS[tier];
}

export function getTeamStreamDescription(region: string, tier: TeamStreamTier): string {
  if (region === "ontario" && tier === "stream-water-dist") {
    return "Water distribution and supply, entry level through Class 4";
  }
  // Nova Scotia certifies distribution and collection to Class III only, so the
  // team selector states the real ceiling instead of the national default.
  if (region === "nova-scotia") {
    if (tier === "stream-water-dist") return "Water distribution, Class I through Class III";
    if (tier === "stream-wastewater-coll") return "Wastewater collection, Class I through Class III";
    if (tier === "all-access") return "All four streams, every Nova Scotia certified level";
  }
  return TEAM_STREAM_TIER_DESCRIPTIONS[tier];
}

const NATIONAL_TEAM_BASE_PRICE: Record<TeamStreamTier, number> = {
  "stream-water": 44900,
  "stream-wastewater": 44900,
  "stream-water-dist": 44900,
  "stream-wastewater-coll": 44900,
  "all-access": TEAMS_ALL_ACCESS_PRICE_CENTS,
};

/**
 * US team pricing, in USD cents. One stream US$449; all streams US$749. The
 * all-streams gap is deliberately wider than the national CAD plan so that
 * All-Streams is a real upgrade decision, not an automatic add-on. Charged in
 * USD (see teamRegionCurrency).
 */
export const US_TEAM_BASE_PRICE_USD: Record<TeamStreamTier, number> = {
  "stream-water": 44900,
  "stream-wastewater": 44900,
  "stream-water-dist": 44900,
  "stream-wastewater-coll": 44900,
  "all-access": 74900,
};

/**
 * US team volume bands extend the national 10/15/20% ladder with deeper
 * self-serve enterprise discounts (25% at 100+, 30% at 250+), so large US
 * utilities and state agencies get the better price instantly, with no sales
 * negotiation — a deliberate market-entry choice to capture share.
 */
export const US_TEAM_VOLUME_BANDS: readonly GraduatedBand[] = [
  { min: 1,   max: 9,        rate: 0 },
  { min: 10,  max: 24,       rate: 0.10 },
  { min: 25,  max: 49,       rate: 0.15 },
  { min: 50,  max: 99,       rate: 0.20 },
  { min: 100, max: 249,      rate: 0.25 },
  { min: 250, max: Infinity, rate: 0.30 },
];

/** The graduated discount bands that apply to a team region. */
export function teamBandsForRegion(region: TeamRegion): readonly GraduatedBand[] {
  return region === "united-states" ? US_TEAM_VOLUME_BANDS : VOLUME_BANDS;
}

export const TEAM_BASE_PRICE: Record<TeamRegion, Record<TeamStreamTier, number>> = {
  ontario: { ...NATIONAL_TEAM_BASE_PRICE },
  western: { ...NATIONAL_TEAM_BASE_PRICE },
  "nova-scotia": { ...NATIONAL_TEAM_BASE_PRICE },
  "united-states": { ...US_TEAM_BASE_PRICE_USD },
};

export const US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS = 42_900;

export function getUsTeamBasePriceUsdCents(tier: TeamStreamTier, termMonths: TeamTermMonths = 12): number {
  return getTeamBasePriceCents("united-states", tier, termMonths);
}

export function getUsTeamTotalPriceUsdCents(tier: TeamStreamTier, seats: number, termMonths: TeamTermMonths = 12): number {
  return getTeamTotalPriceCents("united-states", tier, seats, termMonths);
}

export function getUsTeamEffectiveSeatPriceUsdCents(tier: TeamStreamTier, seats: number, termMonths: TeamTermMonths = 12): number {
  return getTeamEffectiveSeatPriceCents("united-states", tier, seats, termMonths);
}

/** Currency-aware price label for a team amount in cents. */
export function formatTeamPriceUSD(cents: number): string {
  return `US$${(cents / 100).toFixed(0)}`;
}

export const TEAM_VOLUME_TIERS = VOLUME_BANDS.map((band) => ({
  min: band.min,
  max: band.max === Infinity ? null : band.max,
  discountPct: Math.round(band.rate * 100),
  label: band.max === Infinity ? `${band.min}+ licences` : `${band.min}-${band.max} licences`,
})) as ReadonlyArray<{
  readonly min: number;
  readonly max: number | null;
  readonly discountPct: number;
  readonly label: string;
}>;

export type TeamVolumeTier = (typeof TEAM_VOLUME_TIERS)[number];

export function getTeamVolumeTier(seats: number): TeamVolumeTier {
  if (!Number.isInteger(seats) || seats < 1 || seats > 500) {
    throw new RangeError("Team licence count must be an integer from 1 to 500.");
  }
  const tier = TEAM_VOLUME_TIERS.find(
    (candidate) => seats >= candidate.min && (candidate.max === null || seats <= candidate.max),
  );
  if (!tier) throw new Error(`No Teams volume tier exists for ${seats} licences.`);
  return tier;
}

export type TeamTermMonths = 6 | 12;

export function supportsTeamTerm(region: TeamRegion, tier: TeamStreamTier, termMonths: TeamTermMonths): boolean {
  return termMonths === 12 || (termMonths === 6 && isTeamRegion(region) && tier === "all-access");
}

export function getTeamBasePriceCents(region: TeamRegion, tier: TeamStreamTier, termMonths: TeamTermMonths = 12): number {
  if (!supportsTeamTerm(region, tier, termMonths)) {
    throw new RangeError("Six-month team subscriptions require All Streams.");
  }
  if (termMonths === 6) return region === "united-states" ? US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS : TEAMS_SIX_MONTH_ALL_ACCESS_CENTS;
  return TEAM_BASE_PRICE[region][tier];
}

export function getTeamTotalPriceCents(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
  termMonths: TeamTermMonths = 12,
): number {
  getTeamVolumeTier(seats);
  return calculateGraduatedTotal(getTeamBasePriceCents(region, tier, termMonths), seats, teamBandsForRegion(region)).totalCents;
}

export function getTeamEffectiveSeatPriceCents(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
  termMonths: TeamTermMonths = 12,
): number {
  if (seats <= 0) return getTeamBasePriceCents(region, tier, termMonths);
  return Math.round(getTeamTotalPriceCents(region, tier, seats, termMonths) / seats);
}

export function getTeamMarginalSeatPriceCents(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
  termMonths: TeamTermMonths = 12,
): number {
  return getMarginalUnitPrice(getTeamBasePriceCents(region, tier, termMonths), seats, teamBandsForRegion(region));
}

export function getTeamEffectiveDiscountPct(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
  termMonths: TeamTermMonths = 12,
): number {
  const listTotal = getTeamBasePriceCents(region, tier, termMonths) * seats;
  if (listTotal <= 0) return 0;
  const actual = getTeamTotalPriceCents(region, tier, seats, termMonths);
  return Math.round(((listTotal - actual) / listTotal) * 1000) / 10;
}

export function getTeamSavingsCents(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
  termMonths: TeamTermMonths = 12,
): number {
  return getTeamBasePriceCents(region, tier, termMonths) * seats - getTeamTotalPriceCents(region, tier, seats, termMonths);
}

/** @deprecated Use getTeamEffectiveSeatPriceCents or getTeamMarginalSeatPriceCents. */
export function getTeamSeatPriceCents(
  region: TeamRegion,
  tier: TeamStreamTier,
  seats: number,
): number {
  return getTeamMarginalSeatPriceCents(region, tier, seats);
}

export function formatTeamPriceCAD(cents: number): string {
  const includesCents = cents % 100 !== 0;
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: includesCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
