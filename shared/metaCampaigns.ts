import type { Market } from "./marketingDimensions";
import { SITE_ORIGINS } from "./sitePolicy";
import { US_STATE_NAMES, type USStateCode } from "./usStateNames";

/**
 * Only public ad labels belong here. The campaign identifies a marketing
 * market, never a person's location or the storefront used for pricing.
 */
export const metaMarkets = [
  { id: "calgary", name: "Calgary" },
  { id: "vancouver", name: "Metro Vancouver" },
  { id: "toronto-peel", name: "Toronto / Peel" },
  { id: "ottawa", name: "Ottawa" },
] as const;

type CanadianMarketId = typeof metaMarkets[number]["id"];
const gta = "on_wwt2_gta_7d";
const metaAds = {
  "calgary-levels": ["calgary", "calgary_wwt_jan2027", "operator_levels_1_4"],
  "vancouver-crew": ["vancouver", "bc_metro_vancouver_7d", "operators_teams_feed"],
  "toronto-humber": ["toronto-peel", gta, "humber_feed"],
  "peel-clarkson": ["toronto-peel", gta, "clarkson_feed"],
  "toronto-north": ["toronto-peel", gta, "north_toronto_feed"],
  "toronto-ashbridges": ["toronto-peel", gta, "ashbridges_bay_feed"],
  "peel-booth": ["toronto-peel", gta, "ge_booth_feed"],
  "toronto-highland": ["toronto-peel", gta, "highland_creek_feed"],
  "ottawa-class2": ["ottawa", "ottawa_wwt2", "ropec_class2"],
} as const satisfies Record<string, readonly [CanadianMarketId, string, string]>;

// These are reserved reporting labels. A state page may exist before any
// individual course is offered for sale. This list never controls availability.
type USMarketId = "US" | `US-${USStateCode}`;
type USAd = `us-${Lowercase<USStateCode> | "national"}-operators`;
const usAds = [
  { id: "US", name: "Nationwide", path: "/", key: "national" },
  ...US_STATE_NAMES.map(state => ({
    id: `US-${state.code}` as const, name: state.name,
    path: "/us/states/" + state.slug, key: state.code.toLowerCase(),
  })),
].map(({ id, name, path, key }) => ({
  id: id as USMarketId, name, path, code: `us-${key}-operators` as USAd,
  campaign: `us_${key}_operators`,
}));
const usCreative = "operator_practice";
export const usMetaMarkets = usAds.map(({ id, name }) => ({ id, name }));

/** Generate the same tags the landing tracker recognizes. Never accept a custom URL. */
export function usMetaLink(id: string) {
  const ad = usAds.find(entry => entry.id === id);
  if (!ad) return;
  const url = new URL(ad.path, SITE_ORIGINS.US);
  url.search = new URLSearchParams({
    utm_source: "meta", utm_medium: "paid_social",
    utm_campaign: ad.campaign, utm_content: usCreative,
  }).toString();
  return url.href;
}

type CanadianAd = keyof typeof metaAds;
export type MetaAd = CanadianAd | USAd;

function canadianAd(value: string): value is CanadianAd {
  return Object.hasOwn(metaAds, value);
}

export function knownMetaAd(value: unknown): MetaAd | undefined {
  if (typeof value !== "string") return;
  return canadianAd(value) ? value : usAds.find(ad => ad.code === value)?.code;
}

export function metaAdMarket(value: unknown): CanadianMarketId | USMarketId | undefined {
  if (typeof value !== "string") return;
  return canadianAd(value) ? metaAds[value][0] : usAds.find(ad => ad.code === value)?.id;
}

export function metaAdCountry(value: unknown): Market | undefined {
  const ad = knownMetaAd(value);
  return ad ? (canadianAd(ad) ? "CA" : "US") : undefined;
}

/** The ad label identifies a market. Pricing and study context do not select an ad. */
export function metaAdInMarket(value: unknown, market: Market): MetaAd | undefined {
  const ad = knownMetaAd(value);
  return ad && (canadianAd(ad) ? "CA" : "US") === market ? ad : undefined;
}

/** Resolve complete paid links only. Never forward arbitrary URL data. */
export function matchMetaAd(params: URLSearchParams): MetaAd | undefined {
  const single = (key: string) => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
  };
  if (single("utm_source") !== "meta" || single("utm_medium") !== "paid_social" ||
    ["gclid", "gbraid", "wbraid"].some(key => params.has(key))) return;
  const campaign = single("utm_campaign");
  const creative = single("utm_content");
  if (creative === usCreative) return usAds.find(ad => ad.campaign === campaign)?.code;
  return (Object.keys(metaAds) as CanadianAd[]).find(id =>
    metaAds[id][1] === campaign && metaAds[id][2] === creative);
}

/** Only tag a new arrival on a reviewed public destination. Internal navigation
 * after the arrival can switch courses or states without reassigning the market. */
export function metaAdEntry(params: URLSearchParams, path: string, market: Market) {
  const ad = metaAdInMarket(matchMetaAd(params), market);
  if (!ad) return;
  if (market === "CA") return path === "/" || path === "/class2-ww" ? ad : undefined;
  const target = usAds.find(item => item.code === ad);
  // The US home page also has a /us alias. Generate its canonical root link.
  if (!target || (target.path !== path && !(target.id === "US" && path === "/us"))) return;
  if (params.has("province") || params.getAll("country").some(country => country !== "US") ||
    params.getAll("country").length > 1 || params.getAll("state").length > 1) return;
  const state = params.get("state");
  if (state !== null && target.id !== "US-" + state.toUpperCase()) return;
  return ad;
}
