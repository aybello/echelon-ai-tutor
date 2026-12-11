import { describe, expect, it } from "vitest";
import { getAllCourses, getCourseByKey } from "../shared/courseRegistry";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { getAllUnlockedExamTypes, getProductByKey, formatProductPrice, getActiveIndividualProductByKey } from "../shared/products";
import { resolvePurchaseGateOffer, resolveQuizGateOffer } from "../shared/checkoutOffer";
import { individualCheckoutCancelPath } from "../shared/funnelNavigation";
import { selectCommercialAvailability, US_TEAM_COMMERCE_ENABLED } from "./commercialAvailability";
import { validateOneTimeCheckout } from "./stripe/validateOneTimeCheckout";
import { purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { renderPurchaseConfirmationEmail } from "./purchaseConfirmationTemplate";
import type Stripe from "stripe";

const active = US_STATE_PRACTICE_BANKS.filter(bank => getCourseByKey(bank.courseKey)?.isActive);
const held = US_STATE_PRACTICE_BANKS.filter(bank => !getCourseByKey(bank.courseKey)?.isActive);

describe("owner-authorized US individual paid sales", () => {
  it("has exactly 81 active state products without changing the Canadian pricing catalogue", () => {
    expect(active).toHaveLength(81);
    for (const bank of active) expect(getActiveIndividualProductByKey(bank.courseKey)).toBeUndefined();
    expect(getAllCourses().find(course => course.courseKey === "electrician-309a")?.isActive).toBe(true);
    expect(US_TEAM_COMMERCE_ENABLED).toBe(false);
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
    expect(selectCommercialAvailability([{ key }], new Map([[key, 100]]))).toEqual([{ key, questionCount: 100 }]);
    for (const count of [0, 99, NaN, 100.5, Infinity]) expect(selectCommercialAvailability([{ key }], new Map([[key, count]]))).toEqual([]);
    expect(getAllUnlockedExamTypes([key])).toEqual([key]);
  });

  it.each(held)("keeps inactive $courseKey out of checkout even with content and supplied prices", bank => {
    expect(resolveQuizGateOffer(bank.courseKey).available).toBe(false);
    expect(resolvePurchaseGateOffer({ productKey: bank.courseKey, productName: "Held", price: 1 }).available).toBe(false);
    expect(selectCommercialAvailability([{ key: bank.courseKey }], new Map([[bank.courseKey, 1000]]))).toEqual([]);
  });

  it.each(active)("keeps $courseKey purchase cancellation and confirmation in its own course", bank => {
    const key = bank.courseKey;
    const course = getCourseByKey(key)!;
    const path = individualCheckoutCancelPath(key, "https://evil.test/pricing?state=TX&next=https://evil.test", "https://echelon.test");
    expect(path.split("?")[0]).toBe(course.quizPath);
    expect(path).not.toContain("evil");
    expect(path).not.toContain("province=");
    const links = purchasedCourseNavigation(key)!.links.map(link => link.path);
    expect(links).toContain(course.quizPath);
    const email = renderPurchaseConfirmationEmail({ email: "buyer@echelon.test", productKey: key, productName: course.displayName, amountCAD: getProductByKey(key)!.priceUSD!, paymentCurrency: "usd", accessExpiresAt: new Date("2027-12-11T00:00:00Z"), quizPath: "/quiz", mockPath: "/quiz" }, { amountFormatted: formatProductPrice(getProductByKey(key)!), accessLabel: "December 11, 2027" });
    expect(email.text).toContain(`https://echeloninstitute.ca${course.quizPath}`);
    expect(email.text).toContain(`https://echeloninstitute.ca${course.mockExamPath}`);
  });

  it("validates an active USD checkout and rejects wrong native currency or subtotal", () => {
    const product = getProductByKey("tx-water-c-distribution")!;
    const session = { id: "cs_us_paid_test", mode: "payment", payment_status: "paid", currency: "usd", amount_subtotal: product.priceUSD!, amount_total: product.priceUSD!, payment_intent: "pi_us_paid_test", metadata: { product_key: product.key }, customer_details: { email: "buyer@echelon.test" } } as unknown as Stripe.Checkout.Session;
    expect(validateOneTimeCheckout(session)).toMatchObject({ productKey: product.key, currency: "usd", amountPaidCents: product.priceUSD });
    expect(() => validateOneTimeCheckout({ ...session, currency: "cad" })).toThrow(/currency does not match/);
    expect(() => validateOneTimeCheckout({ ...session, amount_subtotal: 1 })).toThrow(/amount does not match/);
  });
});
