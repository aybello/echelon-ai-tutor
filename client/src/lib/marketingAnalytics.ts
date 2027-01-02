import { marketingGeography, paidChannel, type Market, type Channel } from "../../../shared/marketingDimensions";
import { metaAdEntry, metaAdInMarket, type MetaAd } from "../../../shared/metaCampaigns";
import { siteForHostname } from "../../../shared/sitePolicy";
import { learnerActivityPreference } from "./learnerActivityPreference";
export const MARKETING_SOURCES = [
  "campaign",
  "direct",
  "organic",
  "referral",
  "social",
] as const;

export type MarketingSource = typeof MARKETING_SOURCES[number];
export type MarketingDevice = "desktop" | "mobile" | "tablet";
export type MarketingProvince = "ontario" | "western" | "nova-scotia" | "unknown";

export interface MarketingAttribution {
  source: MarketingSource;
  device: MarketingDevice;
  province: MarketingProvince;
  region: string;
  market: Market;
  channel: Channel;
  metaAd?: MetaAd;
}

const META_AD_SESSION_KEY = "echelon.meta-ad.v1";
const MARKETING_SOURCE_SESSION_KEY = "echelon:marketing-source";
const SEARCH_HOSTS = [
  "google.com",
  "google.ca",
  "bing.com",
  "duckduckgo.com",
  "search.brave.com",
  "yahoo.com",
] as const;
const SOCIAL_HOSTS = [
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "youtube.com",
] as const;

function isKnownHost(hostname: string, knownHosts: readonly string[]) {
  const normalizedHost = hostname.trim().toLowerCase().replace(/\.$/, "");
  return knownHosts.some((host) => normalizedHost === host || normalizedHost.endsWith(`.${host}`));
}

export function marketingProvinceForPath(path: string, search = ""): MarketingProvince {
  return marketingGeography(path, search).province;
}

export function marketingDeviceForWidth(width: number): MarketingDevice {
  if (width < 768) return "mobile";
  if (width < 1100) return "tablet";
  return "desktop";
}

export function deriveMarketingAttribution({
  path,
  search = "",
  referrer = "",
  viewportWidth = 1440,
  origin = "https://echeloninstitute.ca",
}: {
  path: string;
  search?: string;
  referrer?: string;
  viewportWidth?: number;
  origin?: string;
}): MarketingAttribution {
  const params = new URLSearchParams(search);
  const utmSource = params.get("utm_source")?.trim() || undefined;

  const channel = paidChannel(params);
  let source: MarketingSource = utmSource || channel !== "unknown" ? "campaign" : "direct";
  if (source === "direct" && referrer) {
    try {
      const referrerUrl = new URL(referrer);
      if (referrerUrl.origin !== origin) {
        source = isKnownHost(referrerUrl.hostname, SEARCH_HOSTS)
          ? "organic"
          : isKnownHost(referrerUrl.hostname, SOCIAL_HOSTS)
            ? "social"
            : "referral";
      }
    } catch {
      source = "referral";
    }
  }

  return {
    source,
    device: marketingDeviceForWidth(viewportWidth),
    ...marketingGeography(path, search, new URL(origin).hostname),
    channel,
  };
}

export function resolveSessionMarketingSource(
  derivedSource: MarketingSource,
  storedSource: string | null | undefined,
  hasCampaignParameters = false,
): MarketingSource {
  const priorSource = MARKETING_SOURCES.includes(storedSource as MarketingSource)
    ? storedSource as MarketingSource
    : null;
  // document.referrer remains the original document referrer during SPA
  // navigation. Once a session source exists, retain it unless an explicit
  // campaign URL establishes a new source.
  return hasCampaignParameters ? "campaign" : priorSource ?? derivedSource;
}

export function clearMarketingAttribution() {
  for (const key of [META_AD_SESSION_KEY, "echelon:paid-channel", MARKETING_SOURCE_SESSION_KEY]) {
    try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  }
}

export function hasAcquisitionSignals(params: URLSearchParams) {
  return Array.from(params.keys()).some(key => /^(utm_|fbclid$|gclid$|gbraid$|wbraid$)/i.test(key));
}

/** Browser-only wrapper. Never persist raw campaign parameters, referrers or click IDs. */
export function getMarketingAttribution(path?: string, purpose: "visit" | "checkout" = "visit"): MarketingAttribution {
  if (typeof window === "undefined") {
    return deriveMarketingAttribution({ path: path ?? "/" });
  }

  const attribution = deriveMarketingAttribution({
    path: path ?? window.location.pathname,
    search: window.location.search,
    referrer: document.referrer,
    viewportWidth: window.innerWidth,
    origin: window.location.origin,
  });

  try {
    if (learnerActivityPreference() === "denied") {
      clearMarketingAttribution();
      return { ...attribution, channel: "unknown" };
    }
    const params = new URLSearchParams(window.location.search);
    // Any tagged arrival replaces the whole previous attribution, including
    // incomplete, organic or conflicting tags. Plain in-tab navigation keeps it.
    const newVisit = hasAcquisitionSignals(params);
    const prior = newVisit ? null : sessionStorage.getItem("echelon:paid-channel");
    // An untagged course purchase or referral may have no marketing session.
    // Looking for paid context must not create one just because a button was tapped.
    if (purpose === "checkout" && !newVisit && prior !== "meta" && prior !== "google") return attribution;
    const source = newVisit ? attribution.source : resolveSessionMarketingSource(
      attribution.source, sessionStorage.getItem(MARKETING_SOURCE_SESSION_KEY),
    );
    sessionStorage.setItem(MARKETING_SOURCE_SESSION_KEY, source);
    const channel = source === "campaign" && (prior === "google" || prior === "meta")
      ? prior : attribution.channel;
    sessionStorage.setItem("echelon:paid-channel", channel);
    let metaAd: MetaAd | undefined;
    const storefront = siteForHostname(new URL(window.location.origin).hostname)?.region;
    if (channel === "meta" && attribution.market === storefront) {
      metaAd = newVisit
        ? metaAdEntry(params, window.location.pathname, storefront)
        : metaAdInMarket(sessionStorage.getItem(META_AD_SESSION_KEY), storefront);
    }
    if (metaAd) sessionStorage.setItem(META_AD_SESSION_KEY, metaAd);
    else sessionStorage.removeItem(META_AD_SESSION_KEY);
    return { ...attribution, source, channel, ...(metaAd ? { metaAd } : {}) };
  } catch {
    // A failed update must not restore an earlier campaign on the next page.
    clearMarketingAttribution();
    return { ...attribution, channel: "unknown" };
  }
}

/** Course buttons outside Pricing have no visitor ID. Use only bounded fields. */
export function paidCheckoutContext() {
  const attribution = getMarketingAttribution(undefined, "checkout");
  return attribution.channel === "unknown" ? {} : { analyticsContext: { ...attribution, surface: "purchase-gate" as const } };
}
