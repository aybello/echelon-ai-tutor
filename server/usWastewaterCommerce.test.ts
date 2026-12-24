import { describe, expect, it } from "vitest";
import { getCourseByKey } from "../shared/courseRegistry";
import { getAllUnlockedExamTypes, getProductByKey, US_WASTEWATER_PRODUCTS } from "../shared/products";
import { buildPricingHref, individualCheckoutCancelPath, individualCheckoutState, safeCurrentDestination, signInHref } from "../shared/funnelNavigation";
import { isInteractiveCourseEligible } from "../shared/interactiveEligibility";
import { wastewaterPassHref, wastewaterPaths, wastewaterProductKey, wastewaterStreamForProduct, wastewaterStudyHref } from "../shared/wastewaterPaths";
import { selectCommercialAvailability } from "./commercialAvailability";
import { wastewaterInventory } from "./wastewaterCourses/inventory";

describe("independent wastewater passes", () => {
  it("counts unique practice prompts, excludes mocks and won't substitute SQL inventory", () => {
    const products = US_WASTEWATER_PRODUCTS;
    expect(products.map(product => product.key)).toEqual(["us-ww-treatment", "us-ww-collection"]);
    expect(selectCommercialAvailability(products, wastewaterInventory)).toEqual([]);
    expect(selectCommercialAvailability(products, wastewaterInventory, new Map([["us-ww-collection", 99]]))).toEqual([]);
    expect(selectCommercialAvailability(products, new Map(), wastewaterInventory)).toEqual([
      { key: "us-ww-treatment", questionCount: 322 },
      { key: "us-ww-collection", questionCount: 367 },
    ]);
    for (const product of products) {
      expect(product).toMatchObject({ currency: "usd", priceUSD: 7900, examTypes: [product.key] });
      expect(getCourseByKey(product.key)).toMatchObject({ teamAssignable: false, provinceOrRegion: "united-states" });
      expect(getAllUnlockedExamTypes([product.key])).toEqual([product.key]);
      expect(getAllUnlockedExamTypes(["bundle-all-access"])).not.toContain(product.key);
      expect(isInteractiveCourseEligible(product.key)).toBe(false);
    }
  });

  it.each(wastewaterPaths)("binds $key to a single stream and returns to the local edition", path => {
    const key = wastewaterProductKey(path.stream);
    const origin = "https://echelonpass.com";
    const href = wastewaterPassHref(path.stream, path.code);
    expect(getProductByKey(path.key)).toBeUndefined();
    expect(wastewaterStreamForProduct(path.key)).toBeUndefined();
    expect(individualCheckoutState(key, path.code)).toBe(path.code);
    expect(buildPricingHref(key, null, "?state=" + path.code)).toBe(href);
    expect(individualCheckoutCancelPath(key, origin + href, origin)).toBe(href);
    expect(safeCurrentDestination(href)).toBe(href);
    const tab = wastewaterStudyHref(path.stream, path.code) + "&tab=mock";
    const signIn = new URL(signInHref(tab + "&ticket=secret&next=/admin"), origin);
    expect(signIn.searchParams.get("next")).toBe(tab);
  });

  it("ignores foreign, ambiguous or unsupported state hints", () => {
    const key = "us-ww-treatment";
    const selection = wastewaterPassHref("treatment");
    expect(individualCheckoutState(key, "AR")).toBeUndefined();
    expect(individualCheckoutCancelPath(key, "https://invalid.test/us/courses?state=NY", "https://echelonpass.com")).toBe(selection);
    expect(buildPricingHref(key, null, "state=NY&state=CT")).toBe(selection);
    expect(buildPricingHref(key, "NS", "state=NY")).toBe("/pricing?province=NS");
    expect(safeCurrentDestination("/us/wastewater/collection?state=NY&state=FL&tab=x")).toBe("/us/wastewater/collection");
    expect(safeCurrentDestination("/us/wastewater/treatment?state=TX&grade=2A")).toBe("/us/wastewater/treatment");
  });
});
