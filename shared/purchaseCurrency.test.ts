import { describe, expect, it } from "vitest";
import { purchaseCurrency, formatPurchaseAmount, USD_NATIVE_PURCHASE_KEYS } from "./purchaseCurrency";
import { US_STATE_PRODUCTS, US_WASTEWATER_PRODUCTS } from "./products";

describe("native USD state purchase display", () => {
  it.each([...US_STATE_PRODUCTS, ...US_WASTEWATER_PRODUCTS])("shows $key amounts as USD even if the course is later inactive", product => {
    expect(purchaseCurrency(product.key)).toBe("usd");
    expect(formatPurchaseAmount(product.key, product.priceUSD!)).toBe(`US$${(product.priceUSD! / 100).toFixed(2)}`);
  });
  it("preserves existing CAD and unknown historical identity behaviour without foreign exchange guesses", () => {
    for (const key of ["oit", "us-class1-water", "us-texas-class-d-water", "bundle-all-access", "legacy"]) {
      expect(purchaseCurrency(key)).toBe("cad");
      expect(formatPurchaseAmount(key, 4900)).toBe("CA$49.00");
    }
    expect(new Set(USD_NATIVE_PURCHASE_KEYS).size).toBe(USD_NATIVE_PURCHASE_KEYS.length);
  });
});

describe("transitioned US receipt display", () => {
  it.each(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"])("uses recorded currency rather than current sale currency for %s", key => {
    expect(formatPurchaseAmount(key, 12900, "usd")).toBe("US$129.00");
    expect(formatPurchaseAmount(key, 14900, "cad")).toBe("CA$149.00");
    expect(formatPurchaseAmount(key, 14900)).toBe("CA$149.00");
  });
});
