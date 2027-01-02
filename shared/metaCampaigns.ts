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
  { id: "ca-electricians", name: "Electricians, all of Canada" },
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
  "ca-electricians": ["ca-electricians", "ca_electricians", "electrician_practice"],
} as const satisfies Record<string, readonly [CanadianMarketId, string, string]>;

/** Where each trade's ads may land. An electrician ad on a water page, or the reverse, was built wrong. */
const operatorPages: readonly string[] = ["/", "/class2-ww"];
const canadianElectricianPages: readonly string[] = ["/courses/electrician-309a", "/electrician-309a"];
const texasElectricianPages: readonly string[] = ["/courses/tx-journeyman-electrician", "/us/texas-electrician"];

// These are reserved reporting labels. A state page may exist before any
// individual course is offered for sale. This list never controls availability.
type USMarketId = "US" | `US-${USStateCode}` | "US-TX-electricians";
type USAd = `us-${Lowercase<USStateCode> | "national"}-operators` | "us-tx-electricians";
interface USAdEntry {
  id: USMarketId; name: string; code: USAd; campaign: string; creative: string;
  /** The first page is the one in the generated link. */
  pages: readonly string[]; state?: USStateCode;
}
const usAds: readonly USAdEntry[] = [
  // The US home page also has a /us alias.
  { id: "US", name: "Nationwide", code: "us-national-operators", campaign: "us_national_operators",
    creative: "operator_practice", pages: ["/", "/us"] },
  { id: "US-TX-electricians", name: "Texas electricians", code: "us-tx-electricians", campaign: "us_tx_electricians",
    creative: "electrician_practice", pages: texasElectricianPages, state: "TX" },
  ...US_STATE_NAMES.map((state): USAdEntry => {
    const key = state.code.toLowerCase() as Lowercase<USStateCode>;
    return { id: `US-${state.code}`, name: state.name, code: `us-${key}-operators`, campaign: `us_${key}_operators`,
      creative: "operator_practice", pages: ["/us/states/" + state.slug], state: state.code };
  }),
];
export const usMetaMarkets = usAds.map(({ id, name }) => ({ id, name }));

/** Generate the same tags the landing tracker recognizes. Never accept a custom URL. */
function taggedLink(origin: string, page: string, campaign: string, creative: string) {
  const url = new URL(page, origin);
  url.search = new URLSearchParams({
    utm_source: "meta", utm_medium: "paid_social", utm_campaign: campaign, utm_content: creative,
  }).toString();
  return url.href;
}
export function usMetaLink(id: string) {
  const ad = usAds.find(entry => entry.id === id);
  return ad && taggedLink(SITE_ORIGINS.US, ad.pages[0], ad.campaign, ad.creative);
}
/** Canadian operator ads already run with their own saved links. Only newer ads are prepared here. */
export const canadianMetaLinks = metaMarkets.filter(market => market.id === "ca-electricians");
export function canadianMetaLink(id: string) {
  if (!canadianMetaLinks.some(market => market.id === id)) return;
  const [, campaign, creative] = metaAds["ca-electricians"];
  return taggedLink(SITE_ORIGINS.CA, canadianElectricianPages[0], campaign, creative);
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
  const us = usAds.find(ad => ad.campaign === campaign && ad.creative === creative);
  if (us) return us.code;
  return (Object.keys(metaAds) as CanadianAd[]).find(id =>
    metaAds[id][1] === campaign && metaAds[id][2] === creative);
}

/** Only tag a new arrival on a reviewed public destination. Internal navigation
 * after the arrival can switch courses or states without reassigning the market. */
export function metaAdEntry(params: URLSearchParams, path: string, market: Market) {
  const ad = metaAdInMarket(matchMetaAd(params), market);
  if (!ad) return;
  if (market === "CA") return (ad === "ca-electricians" ? canadianElectricianPages : operatorPages).includes(path) ? ad : undefined;
  const target = usAds.find(item => item.code === ad);
  if (!target?.pages.includes(path)) return;
  if (params.has("province") || params.getAll("country").some(country => country !== "US") ||
    params.getAll("country").length > 1 || params.getAll("state").length > 1) return;
  const state = params.get("state");
  if (state !== null && target.state !== state.toUpperCase()) return;
  return ad;
}
