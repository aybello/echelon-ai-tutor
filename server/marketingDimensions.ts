import { createHash } from "node:crypto";
import { z } from "zod";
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
  context?: { channel?: string; region?: string },
  code?: string
) {
  const region = regionForMarket(market, market + "-" + code);
  return {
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
  });
}
export function asPaymentMetadata(
  context: ReturnType<typeof checkoutDimensions>
) {
  return {
    analytics_market: context.market,
    analytics_region: context.region,
    analytics_channel: context.channel,
  };
}
