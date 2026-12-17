import { getCourseByKey } from "./courseRegistry";
import { US_STATE_PRODUCTS } from "./products";

/** Owner-authorized December 11 release. New banks require a separate explicit addition. */
export const US_COMMERCIAL_RELEASE_KEYS = [
  "fl-water-distribution-l3", "pa-class-e-water-distribution", "pa-wastewater-collection-e4",
  "de-wastewater-treatment", "ky-water-treatment-surface", "ky-water-treatment-groundwater",
  "ne-water-operator-grade-iv", "nd-water-distribution", "nm-water-distribution-ds1",
  "wi-wastewater-general", "newea-collection-grade-1",
  "tx-water-c-distribution", "tx-water-c-groundwater", "tx-water-c-surface",
  "tx-water-b-distribution", "tx-water-b-groundwater", "tx-water-b-surface",
  "tx-wastewater-collection-i", "tx-wastewater-collection-ii", "tx-wastewater-collection-iii",
  "pa-water-treatment", "ca-wastewater-treatment", "wi-water-treatment", "wi-water-distribution",
  "ut-water-treatment", "ky-water-distribution", "de-water-treatment", "de-water-distribution",
  "ne-water-treatment", "nm-water-treatment", "nm-wastewater-treatment", "fl-wastewater-treatment",
  "ne-wastewater-treatment", "wi-wastewater-ss-basic", "ky-wastewater-treatment", "ky-wastewater-collection",
  "ut-wastewater-treatment", "ut-wastewater-collection", "oh-water-treatment", "oh-water-distribution",
  "oh-wastewater-treatment", "oh-wastewater-collection", "nc-water-treatment", "nc-water-distribution",
  "nc-wastewater-treatment", "nc-wastewater-collection", "abc-water-treatment", "abc-water-distribution",
  "abc-wastewater-treatment", "abc-wastewater-collection", "il-water-supply", "il-wastewater-treatment",
  "il-wastewater-collection", "mi-water-treatment", "mi-water-distribution", "mi-wastewater-treatment",
  "ny-water-treatment", "ny-water-distribution", "in-water-treatment", "in-water-distribution",
  "in-wastewater-treatment", "mn-water-supply", "mn-wastewater-treatment", "mn-wastewater-collection",
  "ok-water-treatment", "ok-water-distribution", "ok-wastewater-treatment", "ok-wastewater-collection",
  "la-water-treatment", "la-wastewater-treatment", "la-wastewater-collection", "nd-water-treatment",
  "nd-wastewater-treatment", "nd-wastewater-collection", "ks-water-supply", "ks-wastewater-treatment",
  "wv-water-treatment", "wv-water-distribution", "wv-wastewater-treatment", "ri-wastewater-treatment",
  "ar-wastewater-treatment",
  // Owner-authorized December 12 fixed-cohort release.
  "ca-wastewater-collection-csm1",
  "ca-water-distribution-d1",
  "ca-water-treatment-t1",
  "fl-water-treatment-c",
  "la-water-distribution",
  "nm-cs1-wastewater-collection",
  "pa-wastewater-treatment-part1-general",
  "tx-wastewater-a",
  "tx-wastewater-b",
  "tx-wastewater-d",
  "tx-wastewater-treatment-c",
  "tx-water-a",
  "tx-water-b",
  "tx-water-c",
  "ut-water-distribution-d1",
  // Owner-authorized December 17 release: the five previously uncovered states (CO, IA, MS, MO, VT).
  "co-water-treatment",
  "co-water-distribution",
  "co-wastewater-treatment",
  "co-wastewater-collection",
  "ia-water-treatment",
  "ia-water-distribution",
  "ia-wastewater-treatment",
  "ia-wastewater-collection",
  "ms-water-treatment",
  "ms-water-distribution",
  "ms-wastewater-treatment",
  "ms-wastewater-collection",
  "mo-water-treatment",
  "mo-water-distribution",
  "mo-wastewater-treatment",
  "mo-wastewater-collection",
  "vt-water-treatment",
  "vt-water-distribution",
  "vt-wastewater-treatment",
  "vt-wastewater-collection",
] as const;
const released = new Set<string>(US_COMMERCIAL_RELEASE_KEYS);

/** Presentation eligibility only. Checkout separately rechecks live bank inventory. */
export function getReleasedUSProduct(key: string) {
  if (!released.has(key) || !getCourseByKey(key)?.isActive) return undefined;
  return US_STATE_PRODUCTS.find(product => product.key === key && product.currency === "usd" && (product.priceUSD ?? 0) > 0);
}
