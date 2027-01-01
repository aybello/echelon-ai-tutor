import { getCourseByKey } from "./courseRegistry";
import { US_STATE_PRODUCTS, US_TRADE_PRODUCTS } from "./products";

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
  "ne-water-treatment", "nm-water-treatment", "nm-wastewater-treatment",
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
  // Owner-authorized December 24 release: the remaining California grades.
  "ca-water-treatment-t2",
  "ca-water-treatment-t3",
  "ca-water-treatment-t4",
  "ca-water-treatment-t5",
  "ca-water-distribution-d2",
  "ca-water-distribution-d3",
  "ca-water-distribution-d4",
  "ca-water-distribution-d5",
  "ca-wastewater-treatment-i",
  "ca-wastewater-treatment-iv",
  "ca-wastewater-treatment-v",
  "ca-wastewater-collection-csm2",
  "ca-wastewater-collection-csm3",
  "ca-wastewater-collection-csm4",
  // Owner-authorized December 24 release: the remaining Florida classes and levels.
  "fl-water-treatment-d",
  "fl-water-treatment-b",
  "fl-water-treatment-a",
  "fl-water-distribution-l2",
  "fl-water-distribution-l1",
  "fl-wastewater-treatment-d",
  "fl-wastewater-treatment-c",
  "fl-wastewater-treatment-b",
  "fl-wastewater-treatment-a",
] as const;
/**
 * Combined courses replaced by one course for each license exam (owner instruction, December 24, 2026).
 * They are no longer listed or sold. Learners who bought one keep every study tool until their access ends,
 * so the course itself stays active. The value is the page that lists the replacements.
 */
export const REPLACED_US_COURSES: Readonly<Record<string, { page: string; courses: readonly string[] }>> = {
  "fl-wastewater-treatment": {
    page: "/us/states/florida",
    courses: ["fl-wastewater-treatment-d", "fl-wastewater-treatment-c", "fl-wastewater-treatment-b", "fl-wastewater-treatment-a"],
  },
};
/**
 * Trades other than water. They are kept apart from the operator list above, because that
 * list also fills the operator catalogue, where an electrician course does not belong.
 */
export const US_TRADE_RELEASE_KEYS: readonly string[] = US_TRADE_PRODUCTS.map(product => product.key);
const released = new Set<string>([...US_COMMERCIAL_RELEASE_KEYS, ...US_TRADE_RELEASE_KEYS]);

/** Presentation eligibility only. Checkout separately rechecks live bank inventory. */
export function getReleasedUSProduct(key: string) {
  if (!released.has(key) || !getCourseByKey(key)?.isActive) return undefined;
  return [...US_STATE_PRODUCTS, ...US_TRADE_PRODUCTS].find(product => product.key === key && product.currency === "usd" && (product.priceUSD ?? 0) > 0);
}
