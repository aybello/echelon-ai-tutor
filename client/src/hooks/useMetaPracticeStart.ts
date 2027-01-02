import { useCallback, useRef } from "react";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { trpc } from "@/lib/trpc";

/** Deliberately omits the question, the answer, the learner and the course. */
export function metaPracticeEvent() {
  const { metaAd } = getMarketingAttribution();
  if (!metaAd) return;
  const visitorId = getAnonymousAnalyticsId();
  if (visitorId === "browser-storage-unavailable") return;
  return { event: "meta_practice_started" as const, visitorId, metaAd };
}

/** For signed courses outside the regular practice hook. Only invoke after
 * the learner's answer has been accepted, never for a guide or admin review. */
export function useMetaPracticeStart() {
  const { client } = trpc.useUtils();
  const submitted = useRef(false);
  return useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    try {
      const event = metaPracticeEvent();
      if (event) void client.funnelAnalytics.track.mutate(event).catch(() => undefined);
    } catch { /* Optional measurement must not interrupt grading. */ }
  }, [client]);
}
