import { resolveCourseKey } from "../../../shared/courseRegistry";
import { matchMetaAd } from "../../../shared/metaCampaigns";
import { learnerActivityPreference } from "@/lib/learnerActivityPreference";
import { useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { clearMarketingAttribution, getMarketingAttribution, hasAcquisitionSignals } from "@/lib/marketingAnalytics";

export const MARKETING_PAGE_IDS = [
  "home",
  "pricing",
  "teams",
  "courses",
  "wpi",
  "us",
  "us-courses",
  "us-states",
  "us-state",
  "us-teams",
  "continuing-education",
  "partnerships",
  "careers",
  "course-detail",
  "canada-course-detail",
] as const;

export type MarketingPageId = typeof MARKETING_PAGE_IDS[number];

export function marketingPageIdForPath(path: string): MarketingPageId | null {
  if (path === "/") return "home";
  if (path === "/pricing") return "pricing";
  if (path === "/teams") return "teams";
  if (path === "/courses") return "courses";
  if (path === "/wpi") return "wpi";
  if (path === "/us") return "us";
  if (path === "/us/courses") return "us-courses";
  if (path === "/continuing-education") return "continuing-education";
  if (path === "/partnerships") return "partnerships";
  if (path === "/us/states") return "us-states";
  if (/^\/us\/states\/[a-z-]+$/.test(path)) return "us-state";
  if (path === "/us/teams") return "us-teams";
  if (path === "/jobs" || path === "/careers") return "careers";
  if (/^\/courses\/[a-z0-9-]+$/i.test(path)) return "course-detail";
  if (/^\/canada\/[a-z0-9-]+$/i.test(path)) return "canada-course-detail";
  return null;
}

/**
 * Records one privacy-safe public page view per canonical page and source
 * category for the active browser session. It excludes raw paths, referrers,
 * names, emails, and IP addresses.
 */
export default function MarketingPageViewTracker() {
  const [path] = useLocation();
  const search = useSearch();
  const lastAd = useRef<string | undefined>(undefined);
  const track = trpc.funnelAnalytics.track.useMutation();

  useEffect(() => {
    const page = marketingPageIdForPath(path);
    const params = new URLSearchParams(window.location.search);
    // Ottawa goes straight to practice. Record only its tagged arrival, never
    // an ordinary practice page view, path or query string.
    if (learnerActivityPreference() === "denied") {
      clearMarketingAttribution();
      lastAd.current = undefined;
      return;
    }
    if (!page && !hasAcquisitionSignals(params)) return;
    const { metaAd, ...attribution } = getMarketingAttribution(path);
    const entry = metaAd && matchMetaAd(params) === metaAd ? metaAd : undefined;
    if (entry && entry !== lastAd.current) {
      const visitorId = getAnonymousAnalyticsId();
      if (visitorId !== "browser-storage-unavailable") {
        track.mutate({ event: "meta_landing", metaAd: entry, visitorId });
      }
    }
    lastAd.current = entry;
    if (!page) return;
    const courseKey = page === "course-detail" ? resolveCourseKey(path.split("/")[2])?.courseKey : undefined;
    if (page === "course-detail" && !courseKey) return;
    if (page === "us-state" && attribution.region === "unknown") return;
    const sessionKey = ["echelon:marketing-page", page, attribution.market, attribution.region,
      courseKey, attribution.source, attribution.channel].join(":");

    try {
      if (sessionStorage.getItem(sessionKey) === "1") return;
      sessionStorage.setItem(sessionKey, "1");
    } catch {
      // Private browsing storage failures should not block page rendering.
    }

    track.mutate({
      event: "marketing_page_viewed",
      page,
      courseKey,
      visitorId: getAnonymousAnalyticsId(),
      ...attribution,
    });
  // Tracking must run once for each client-side path change. The mutation
  // identity is intentionally excluded to avoid duplicate events.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, search]);

  return null;
}
