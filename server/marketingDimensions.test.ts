import { expect, it } from "vitest";
import {
  asPaymentMetadata,
  checkoutDimensions,
  checkoutHash,
  metaPurchaseFields,
  paymentDimensions,
} from "./marketingDimensions";

it("keeps marketing context separate from checkout authority and rejects arbitrary metadata", () => {
  const dims = checkoutDimensions(
    "US",
    { region: "CA-BC", channel: "meta" },
    "NY"
  );
  expect(paymentDimensions(asPaymentMetadata(dims))).toEqual({
    market: "US",
    region: "US-NY",
    channel: "meta",
  });
  expect(
    paymentDimensions({
      analytics_market: "US",
      analytics_region: "CA-AB",
      analytics_channel: "anything",
    })
  ).toEqual({ market: "US", region: "unknown", channel: "unknown" });
  expect(paymentDimensions({})).toEqual({});
  expect(checkoutHash("checkout-a")).toMatch(/^[a-f0-9]{64}$/);
  expect(checkoutHash("checkout-a")).not.toBe(checkoutHash("checkout-b"));
});

it("stores only approved codes on paid live checkouts in the matching currency", () => {
  const metadata = { analytics_market: "US", checkout_site: "US", analytics_channel: "meta",
    analytics_meta_ad: "us-tx-operators", utm_campaign: "untrusted-value" };
  const session = { id: "cs_live_synthetic", amount_total: 7900, payment_status: "paid" as const, currency: "usd", metadata };
  expect(metaPurchaseFields(session)).toEqual({
    utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ei.meta.v1:us-tx-operators",
  });
  for (const change of [
    { id: "cs_test_example" }, { amount_total: 0 }, { payment_status: "unpaid" as const }, { currency: null },
    { currency: "cad" }, { metadata: null }, { metadata: { ...metadata, analytics_channel: "google" } },
    { metadata: { ...metadata, analytics_meta_ad: "arbitrary" } }, { metadata: { ...metadata, checkout_site: "CA" } },
    { metadata: { ...metadata, analytics_meta_ad: "ottawa-class2" } }, { metadata: { ...metadata, analytics_market: "CA" } },
  ]) expect(metaPurchaseFields({ ...session, ...change })).toEqual({});
});
