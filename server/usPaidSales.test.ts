import { afterEach, describe, expect, it, vi } from "vitest";
import * as courseRegistry from "../shared/courseRegistry";
import { getAllCourses, getCourseByKey } from "../shared/courseRegistry";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { getAllUnlockedExamTypes, getProductByKey, formatProductPrice, getActiveIndividualProductByKey } from "../shared/products";
import { resolvePurchaseGateOffer, resolveQuizGateOffer } from "../shared/checkoutOffer";
import { individualCheckoutCancelPath } from "../shared/funnelNavigation";
import { selectCommercialAvailability, ORGANIZATION_COMMERCE_ENABLED, US_TEAM_COMMERCE_ENABLED } from "./commercialAvailability";
import { validateOneTimeCheckout } from "./stripe/validateOneTimeCheckout";
import { allowedCourseKeysForOrg, getAllSubscriptionExamTypes, validateOrgCourseKeys } from "./stripe/subscriptionProducts";
import { getCourseKeyPricingBand, getFlexListPrice } from "./teams/teamFlexPricing";
import { purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { renderPurchaseConfirmationEmail } from "./purchaseConfirmationTemplate";
import { REPLACED_US_COURSES, getReleasedUSProduct } from "../shared/usCommercialRelease";
import type Stripe from "stripe";

// Never filter this cohort by isActive: all 138 on sale are required to pass these guards.
// Replaced courses are covered by shared/replacedCourses.test.ts.
const active = US_STATE_PRACTICE_BANKS.filter(bank => !Object.hasOwn(REPLACED_US_COURSES, bank.courseKey));
const NEW_USD_PRICES = {
  "ca-wastewater-collection-csm1": 7900,
  "ca-water-distribution-d1": 7900,
  "ca-water-treatment-t1": 7900,
  "ca-water-treatment-t5": 12900,
  "fl-water-treatment-c": 12900,
  "la-water-distribution": 7900,
  "nm-cs1-wastewater-collection": 7900,
  "pa-wastewater-treatment-part1-general": 7900,
  "tx-wastewater-a": 22900,
  "tx-wastewater-b": 17900,
  "tx-wastewater-d": 7900,
  "tx-wastewater-treatment-c": 12900,
  "tx-water-a": 22900,
  "tx-water-b": 17900,
  "tx-water-c": 12900,
  "ut-water-distribution-d1": 7900,
} as const;

afterEach(() => vi.restoreAllMocks());

describe("owner-authorized US individual paid sales", () => {
  it("has exactly 138 active state products without changing the Canadian pricing catalogue", () => {
    expect(active).toHaveLength(138);
    for (const bank of active) {
      expect(getCourseByKey(bank.courseKey)?.isActive).toBe(true);
      expect(getActiveIndividualProductByKey(bank.courseKey)).toBeUndefined();
    }
    expect(getAllCourses().find(course => course.courseKey === "electrician-309a")?.isActive).toBe(true);
    expect(US_TEAM_COMMERCE_ENABLED).toBe(false);
    expect(ORGANIZATION_COMMERCE_ENABLED).toBe(true);
    for (const [key, priceUSD] of Object.entries(NEW_USD_PRICES)) {
      expect(getProductByKey(key)).toMatchObject({ currency: "usd", priceUSD, priceCAD: priceUSD, examTypes: [key] });
    }
  });

  it.each(active)("offers $courseKey in its existing native USD price and only with sufficient live content", bank => {
    const key = bank.courseKey;
    const product = getProductByKey(key)!;
    expect(product.currency).toBe("usd");
    expect([7900, 12900, 17900, 22900]).toContain(product.priceUSD);
    for (const offer of [resolveQuizGateOffer(key), resolvePurchaseGateOffer({ productKey: key, price: 1, productName: "Wrong" })]) {
      expect(offer).toEqual({ available: true, productName: product.name, priceLabel: formatProductPrice(product) });
      expect(offer.priceLabel).toMatch(/^US\$/);
    }
    for (const count of [100, bank.count]) expect(selectCommercialAvailability([{ key }], new Map([[key, count]]))).toEqual([{ key, questionCount: count }]);
    for (const count of [-1, 0, 99, NaN, 100.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) expect(selectCommercialAvailability([{ key }], new Map([[key, count]]))).toEqual([]);
    expect(selectCommercialAvailability([{ key }], new Map())).toEqual([]);
    expect(getAllUnlockedExamTypes([key])).toEqual([key]);
  });

  it("keeps a synthetically inactive released bank out of checkout even with inventory and supplied prices", () => {
    const key = "de-water-treatment";
    const original = getCourseByKey(key)!;
    expect(original.isActive).toBe(true);
    expect(resolveQuizGateOffer(key).available).toBe(true);
    const inactive = { ...original, aliases: [...original.aliases], isActive: false };
    const realGet = courseRegistry.getCourseByKey;
    const realResolve = courseRegistry.resolveCourseKey;
    vi.spyOn(courseRegistry, "getCourseByKey").mockImplementation(candidate => candidate === key ? inactive : realGet(candidate));
    vi.spyOn(courseRegistry, "resolveCourseKey").mockImplementation(candidate => candidate === key ? inactive : realResolve(candidate));
    expect(resolveQuizGateOffer(key).available).toBe(false);
    expect(resolvePurchaseGateOffer({ productKey: key, productName: "Held", price: 1 }).available).toBe(false);
    expect(selectCommercialAvailability([{ key }], new Map([[key, 1000]]))).toEqual([]);
    expect(getAllCourses().find(course => course.courseKey === key)).toBe(original);
    expect(original).not.toBe(inactive);
  });

  it("never offers future-product even with synthetic inventory, a name, and a positive supplied price", () => {
    const key = "future-product";
    expect(getCourseByKey(key)).toBeUndefined();
    expect(getProductByKey(key)).toBeUndefined();
    expect(resolveQuizGateOffer(key).available).toBe(false);
    expect(getReleasedUSProduct(key)).toBeUndefined();
    // The existing Canadian legacy presentation fallback is not checkout
    // eligibility. Canonical product and inventory guards below deny this key.
    expect(selectCommercialAvailability([{ key }], new Map([[key, 1000]]))).toEqual([]);
    expect(getAllUnlockedExamTypes([key])).toEqual([]);
  });

  it("preserves Canadian checkout, team assignments, and Flex pricing without adding US entitlements", () => {
    for (const [key, cents] of [["oit", 4900], ["class1-water", 9900], ["class2-water", 14900]] as const) {
      expect(getActiveIndividualProductByKey(key)).toMatchObject({ priceCAD: cents });
      expect(resolveQuizGateOffer(key)).toMatchObject({ available: true, priceLabel: `CA$${cents / 100}` });
      expect(selectCommercialAvailability([{ key }], new Map([[key, 100]]))).toEqual([{ key, questionCount: 100 }]);
    }
    expect(validateOrgCourseKeys(["class1-water"], "stream-water", "ontario")).toEqual(["class1-water"]);
    expect(validateOrgCourseKeys(["wpi-class1-water-dist"], "stream-water-dist", "western")).toEqual(["wpi-class1-water-dist"]);
    expect(getCourseKeyPricingBand("class1-water")).toMatchObject({ examFamily: "ontario", pricingBand: "class1" });
    expect(getFlexListPrice("ontario", "class1", 6)).toBe(7900);
    expect(getFlexListPrice("western", "class1", 6)).toBe(11900);
    for (const bank of active) {
      expect(() => getCourseKeyPricingBand(bank.courseKey)).toThrow(/Unknown/);
      for (const family of ["ontario", "western"] as const) {
        expect(allowedCourseKeysForOrg("all-access", family)).not.toContain(bank.courseKey);
        expect(getAllSubscriptionExamTypes([{ tier: "all-access", province: family }])).not.toContain(bank.courseKey);
        expect(() => validateOrgCourseKeys([bank.courseKey], "all-access", family)).toThrow(/not a valid course/);
      }
    }
  });

  it.each(active)("keeps $courseKey purchase cancellation and confirmation in its own course", bank => {
    const key = bank.courseKey;
    const course = getCourseByKey(key)!;
    const path = individualCheckoutCancelPath(key, "https://evil.test/pricing?state=TX&next=https://evil.test", "https://echelon.test");
    // A cancelled payment returns to this exact course's price card, never to another course.
    const cancel = new URL(path, "https://echelon.test");
    expect(cancel.pathname).toBe("/us/courses");
    expect(cancel.searchParams.get("usProduct")).toBe(key);
    expect(cancel.hash).toBe("#course-prices");
    expect(path).not.toContain("evil");
    expect(path).not.toContain("province=");
    const links = purchasedCourseNavigation(key)!.links.map(link => link.path);
    expect(links).toContain(course.quizPath);
    const email = renderPurchaseConfirmationEmail({ email: "buyer@echelon.test", productKey: key, productName: course.displayName, amountCAD: getProductByKey(key)!.priceUSD!, paymentCurrency: "usd", accessExpiresAt: new Date("2027-12-11T00:00:00Z"), quizPath: "/quiz", mockPath: "/quiz" }, { amountFormatted: formatProductPrice(getProductByKey(key)!), accessLabel: "December 11, 2027" });
    for (const content of [email.text, email.html]) {
      expect(content).toContain(`https://echelonpass.com${course.quizPath}`);
      expect(content).toContain(`https://echelonpass.com${course.mockExamPath}`);
      expect(content).not.toContain(`https://echeloninstitute.ca${course.quizPath}`);
    }
  });

  it.each(Object.entries(NEW_USD_PRICES))("validates %s at its frozen native USD price %i and rejects wrong currency or subtotal", (key, priceUSD) => {
    const session = { id: "cs_us_paid_test", mode: "payment", payment_status: "paid", currency: "usd", amount_subtotal: priceUSD, amount_total: priceUSD, payment_intent: "pi_us_paid_test", metadata: { product_key: key }, customer_details: { email: "buyer@echelon.test" } } as unknown as Stripe.Checkout.Session;
    expect(validateOneTimeCheckout(session)).toMatchObject({ productKey: key, currency: "usd", amountPaidCents: priceUSD });
    expect(() => validateOneTimeCheckout({ ...session, currency: "cad" })).toThrow(/currency does not match/);
    expect(() => validateOneTimeCheckout({ ...session, amount_subtotal: 1 })).toThrow(/amount does not match/);
  });
});
