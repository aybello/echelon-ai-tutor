import { expect, it } from "vitest";
import {
  asPaymentMetadata,
  checkoutDimensions,
  checkoutHash,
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
