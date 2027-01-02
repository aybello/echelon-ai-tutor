import type { Request } from "express";
import { z } from "zod";
import { knownMetaAd, metaAdCountry, metaAdInMarket, type MetaAd } from "../shared/metaCampaigns";
import { isInternalBuyerEmail, isSyntheticCustomerEmail } from "../shared/revenueReporting";
import { checkoutOrigin, hostnameFromAuthority, siteForHostname } from "../shared/sitePolicy";
import { ENV } from "./_core/env";
import { persistAnalyticsEvent } from "./analytics";

// Analytics input is optional. A malformed hint must never block an order or a study plan.
export const metaAdInput = z.string().optional().catch(undefined).transform(knownMetaAd);

type ActivityRequest = Pick<Request, "headers">;
export function metaActivityAllowed(req: ActivityRequest | undefined) {
  const h = req?.headers;
  return h?.["x-echelon-activity"] === "allowed" && h.dnt !== "1" && h["sec-gpc"] !== "1";
}

export function metaAdForRequest(req: ActivityRequest | undefined, value: unknown) {
  const h = req?.headers;
  if (!h || !metaActivityAllowed(req)) return;
  const origin = checkoutOrigin(hostnameFromAuthority(h.host), h.host, h.origin,
    undefined, ENV.isProduction ? ENV.appBaseUrl : undefined);
  const market = origin && siteForHostname(new URL(origin).hostname)?.region;
  return market ? metaAdInMarket(value, market) : undefined;
}

export function metaActivityFields(metaAd: MetaAd) {
  return { channel: "meta", market: metaAdCountry(metaAd), metaAd };
}

/** Only called after a new trial email was saved. Existing leads and logins do not count. */
export async function recordMetaPreviewSignup(req: ActivityRequest, value: unknown, email: string) {
  const metaAd = metaAdForRequest(req, value);
  if (!metaAd || isSyntheticCustomerEmail(email) || isInternalBuyerEmail(email)) return;
  // Use the hashed analytics store directly. Keep this separate from account signup KPIs.
  await persistAnalyticsEvent({
    event: "meta_preview_signup",
    ts: new Date().toISOString(),
    email,
    extra: metaActivityFields(metaAd),
  }).catch(() => undefined);
}
