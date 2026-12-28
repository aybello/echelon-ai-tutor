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

type MarketId = typeof metaMarkets[number]["id"];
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
} as const satisfies Record<string, readonly [MarketId, string, string]>;

export type MetaAd = keyof typeof metaAds;

export function knownMetaAd(value: unknown): MetaAd | undefined {
  return typeof value === "string" && Object.hasOwn(metaAds, value) ? value as MetaAd : undefined;
}

export function metaAdMarket(value: unknown): MarketId | undefined {
  const id = knownMetaAd(value);
  return id ? metaAds[id][0] : undefined;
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
  return (Object.keys(metaAds) as MetaAd[]).find(id =>
    metaAds[id][1] === campaign && metaAds[id][2] === creative);
}
