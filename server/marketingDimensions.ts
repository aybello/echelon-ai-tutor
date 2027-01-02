import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { z } from "zod";
import { metaAdInMarket } from "../shared/metaCampaigns";
import {
  channels,
  regionForMarket,
  type Market,
} from "../shared/marketingDimensions";
import { employerRegions } from "../shared/employerRegions";

export const dimensions = {
  market: z.enum(["CA", "US"]).optional(),
  region: z
    .string()
    .refine(value => value === "unknown" || employerRegions.has(value))
    .optional(),
  channel: z.enum(channels).optional(),
};

export function checkoutHash(id: string) {
  return createHash("sha256")
    .update("checkout:" + id)
    .digest("hex");
}

// The server's checkout market takes precedence. No attribution field is used to price a pass.
export function checkoutDimensions(
  market: Market,
  context?: { channel?: string; region?: string; metaAd?: unknown },
  code?: string
) {
  const region = regionForMarket(market, market + "-" + code);
  const metaAd = context?.channel === "meta" ? metaAdInMarket(context.metaAd, market) : undefined;
  return {
    ...(metaAd ? { metaAd } : {}),
    market,
    region:
      region === "unknown" ? regionForMarket(market, context?.region) : region,
    channel:
      context?.channel === "google" || context?.channel === "meta"
        ? context.channel
        : "unknown",
  };
}
export function paymentDimensions(metadata?: Record<string, string> | null) {
  const market = metadata?.analytics_market;
  if (market !== "CA" && market !== "US") return {};
  return checkoutDimensions(market, {
    region: metadata?.analytics_region,
    channel: metadata?.analytics_channel,
    metaAd: metadata?.analytics_meta_ad,
  });
}
export function asPaymentMetadata(
  context: ReturnType<typeof checkoutDimensions>
): Record<string, string> {
  return {
    ...(context.metaAd ? { analytics_meta_ad: context.metaAd } : {}),
    analytics_market: context.market,
    analytics_region: context.region,
    analytics_channel: context.channel,
  };
}

// This prefix distinguishes the server's verified order tag from legacy campaign
// strings. Never copy a URL, a click ID or Stripe's free-form utm_campaign field.
const orderTag = "ei.meta.v1:";
type PaidSession = Pick<Stripe.Checkout.Session, "id" | "currency" | "amount_total" | "payment_status" | "metadata">;
export function metaPurchaseFields(session: PaidSession) {
  const data = session.metadata;
  const market = data?.checkout_site === "US" ? "US" : "CA";
  if (!session.id.startsWith("cs_live_") || session.payment_status !== "paid" || !(Number(session.amount_total) > 0)
    || session.currency?.toLowerCase() !== (market === "US" ? "usd" : "cad")
    || (data?.checkout_site != null && data.checkout_site !== market)
    || data?.analytics_market !== market || data.analytics_channel !== "meta") return {};
  const ad = metaAdInMarket(data.analytics_meta_ad, market);
  return ad ? { utmSource: "meta", utmMedium: "paid_social", utmCampaign: orderTag + ad } : {};
}

export function savedMetaAttribution(order: {
  utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null;
  currency: "cad" | "usd"; receiptSite: string | null;
}) {
  const market = order.currency === "usd" ? "US" : "CA";
  if (order.utmSource !== "meta" || order.utmMedium !== "paid_social" || !order.utmCampaign?.startsWith(orderTag)
    || (order.receiptSite != null && order.receiptSite !== market)) return;
  const metaAd = metaAdInMarket(order.utmCampaign.slice(orderTag.length), market);
  if (metaAd) return { channel: "meta", market, currency: order.currency, metaAd };
}
