import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePurchaseGateOffer, resolveQuizGateOffer } from "@shared/checkoutOffer";
import { sharedUSCourses } from "@shared/usExamRouting";
import { formatProductPrice } from "@shared/products";
import { checkoutMarket } from "./checkoutMarket";
import { usCatalogueProduct } from "./usCoursePass";

function host(host: string) {
  vi.stubGlobal("window", { location: { host } });
}
afterEach(() => vi.unstubAllGlobals());

describe("shared WPI offer currency", () => {
  const shared = sharedUSCourses().filter(course => course.examFamily === "western");

  it("covers every shared pass", () => {
    expect(shared).toHaveLength(14);
  });

  it.each(shared)("quotes the correct regional price in both gates for $courseKey", course => {
    const productKey = course.courseKey;
    const usd = `US$${[0, 79, 129, 179, 229][course.classLevel]}`;
    const cad = `CA$${[0, 149, 199, 249, 299][course.classLevel]}`;
    expect(formatProductPrice(usCatalogueProduct(course)!)).toBe(usd);
    for (const [site, expected] of [["www.echelonpass.com:443", usd], ["echeloninstitute.ca", cad]]) {
      host(site);
      const { us, otherSite } = checkoutMarket(productKey, "");
      expect(otherSite).toBeUndefined();
      expect(resolveQuizGateOffer(productKey, us).priceLabel).toBe(expected);
      expect(resolvePurchaseGateOffer({ productKey, price: 1, us }).priceLabel).toBe(expected);
    }
  });

  it("uses a clean cross-site link for a US study page on a Canadian origin", () => {
    host("www.echeloninstitute.ca");
    const search = "country=US&state=WA&token=private&ref=private&next=/admin";
    expect(checkoutMarket("wpi-class3-water", search)).toEqual({
      us: true, otherSite: "https://echelonpass.com/pricing?product=wpi-class3-water&country=US&state=WA",
    });
    expect(checkoutMarket("us-class1-water", search).otherSite)
      .toBe("https://echelonpass.com/pricing?product=us-class1-water&country=US&state=WA");
  });

  it("retains provincial scope on Canadian links opened on the US site", () => {
    host("echelonpass.com");
    expect(checkoutMarket("wpi-class2-water", "province=NS&country=US&state=WA")).toEqual({
      us: false, otherSite: "https://echeloninstitute.ca/pricing?product=wpi-class2-water&province=NS",
    });
  });

  it.each(["wpi-class1-water", "wpi-class1-water-dist", "oit", "legacy"])("never uses a CAD fallback for a US offer of %s", productKey => {
    expect(resolvePurchaseGateOffer({ productKey, productName: "Legacy", price: 299, us: true }).available).toBe(false);
    expect(resolveQuizGateOffer(productKey, true).available).toBe(false);
  });
});
