import { employerProvinces, employerRegions } from "./employerRegions";
import { marketingRegion, regionalDiscoverySearch } from "./sitePolicy";

export const channels = ["google", "meta", "unknown"] as const;
export type Channel = (typeof channels)[number];
export type Market = "CA" | "US";

export function regionForMarket(market: Market, candidate?: string | null) {
  return candidate?.startsWith(market + "-") && employerRegions.has(candidate)
    ? candidate
    : "unknown";
}

/** Jurisdiction of the content viewed, never inferred residence or billing address. */
export function marketingGeography(path: string, search = "", host?: string) {
  const params = new URLSearchParams(search);
  const market =
    params.get("country") === "US" ? "US" : marketingRegion(host, path);
  if (market === "US") {
    const code = new URLSearchParams(regionalDiscoverySearch(path, search)).get(
      "state"
    );
    return {
      market,
      region: regionForMarket(market, "US-" + code),
      province: "unknown",
    } as const;
  }
  const slug = path.split("/")[1] === "canada" ? path.split("/")[2] : undefined;
  const code = slug
    ? employerProvinces.find(
        ([, name]) => name.toLowerCase().replaceAll(" ", "-") === slug
      )?.[0]
    : params.get("province")?.toUpperCase();
  const region = regionForMarket(market, "CA-" + code);
  const province =
    code === "NS"
      ? "nova-scotia"
      : code === "ON"
        ? "ontario"
        : ["BC", "AB", "SK", "MB"].includes(code ?? "") ||
            (region === "unknown" && /^\/wpi(?:-|\/|$)/.test(path))
          ? "western"
          : "unknown";
  return { market, region, province } as const;
}

/** An organic Facebook share can have fbclid. Require an explicit paid medium for Meta. */
export function paidChannel(params: URLSearchParams): Channel {
  if (
    params.getAll("utm_source").length > 1 ||
    params.getAll("utm_medium").length > 1
  )
    return "unknown";
  const source = params.get("utm_source")?.trim().toLowerCase();
  const paid = /^(cpc|ppc|paid|paid[-_ ]?(social|search)|cpm)$/i.test(
    params.get("utm_medium")?.trim() ?? ""
  );
  const googleClicks = ["gclid", "gbraid", "wbraid"];
  if (paid && /^(meta|facebook|instagram|fb|ig)$/.test(source ?? ""))
    return googleClicks.some(key => params.has(key)) ? "unknown" : "meta";
  if (
    (paid && /^(google|googleads|adwords)$/.test(source ?? "")) ||
    googleClicks.some(key =>
      /^[a-zA-Z0-9_-]{1,256}$/.test(params.get(key) ?? "")
    )
  )
    return "google";
  return "unknown";
}
