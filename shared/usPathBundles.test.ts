import { describe, it, expect } from "vitest";
import {
  US_STATE_BUNDLES,
  ALL_PRODUCTS,
  getProductByKey,
  getUnlockedExamTypes,
} from "./products";
import { usStateUsdPriceCents } from "./usStatePricing";

describe("US certification-path bundles", () => {
  it("defines the Texas level-ladder bundles in USD", () => {
    const keys = US_STATE_BUNDLES.map(b => b.key).sort();
    expect(keys).toEqual([
      "us-path-tx-wastewater",
      "us-path-tx-wastewater-collection",
      "us-path-tx-water",
      "us-path-tx-water-distribution",
    ]);
    for (const bundle of US_STATE_BUNDLES) {
      expect(bundle.currency).toBe("usd");
      expect(bundle.priceUSD).toBeGreaterThan(0);
    }
  });

  it("prices each bundle at 25% off the sum of its member banks (rounded)", () => {
    for (const bundle of US_STATE_BUNDLES) {
      const sum = bundle.examTypes.reduce((t, k) => t + (usStateUsdPriceCents(k) ?? 0), 0);
      const expected = Math.round((sum * 0.75) / 100) * 100;
      expect(bundle.priceUSD).toBe(expected);
      expect(bundle.priceUSD!).toBeLessThan(sum); // a real discount
    }
  });

  it("only groups genuine member banks and unlocks exactly them", () => {
    for (const bundle of US_STATE_BUNDLES) {
      for (const member of bundle.examTypes) {
        expect(usStateUsdPriceCents(member), `${member} is a real bank`).toBeTypeOf("number");
      }
      expect(getUnlockedExamTypes(bundle.key).sort()).toEqual([...bundle.examTypes].sort());
    }
  });

  it("is resolvable for entitlement but held out of the sellable catalogue", () => {
    const sellable = new Set(ALL_PRODUCTS.map(p => p.key));
    for (const bundle of US_STATE_BUNDLES) {
      expect(getProductByKey(bundle.key)?.key).toBe(bundle.key); // entitlement resolves
      expect(sellable.has(bundle.key)).toBe(false); // not purchasable until released
    }
  });
});
