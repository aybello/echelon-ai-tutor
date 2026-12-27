import { describe, expect, it } from "vitest";
import { getCourseByKey } from "../shared/courseRegistry";
import { buildPricingHref, courseProvinceHref, individualCheckoutCancelPath, readPricingSelection } from "../shared/funnelNavigation";
import { getCoursePassPrice, INDIVIDUAL_PRICES_CAD } from "../shared/pricingCatalogue";
import { getActiveIndividualProductByKey, INDIVIDUAL_PRODUCTS, isValidCourseKey, productCurrency, productUnitAmountCents, PRODUCT_STUDY_PATHS } from "../shared/products";
import { quebecBank } from "../shared/quebecBanks";
import { getCourseSeoPage } from "../shared/seoCatalog";
import { bankKeyToExamType, FREE_EXAM_TYPES, FREE_TRIAL_LIMIT } from "./_core/access";
import { selectCommercialAvailability } from "./commercialAvailability";
import { injectQuebecPreparationIntoTemplate } from "./pageSsr";
import { getAllUnlockedExamTypes } from "./stripe/products";
import { prepareAppFallback } from "./staticHead";

const keys = ["qc-opa", "qc-ord", "qc-ost", "qc-otufd", "qc-otund", "qc-oschv", "qc-ouca", "qc-odci", "qc-ocare", "qc-ocare-uv"] as const;
const origin = "https://echeloninstitute.ca";

describe.each(keys)("%s individual release", key => {
  const bank = quebecBank(key)!;
  const course = getCourseByKey(key)!;

  it("sells one CAD pass for exactly its own course and bank", () => {
    expect(INDIVIDUAL_PRODUCTS.filter(p => p.key === key)).toHaveLength(1);
    const product = getActiveIndividualProductByKey(key)!;
    expect(productCurrency(product)).toBe("cad");
    expect(productUnitAmountCents(product)).toBe(9900);
    expect(product.priceCAD).toBe(INDIVIDUAL_PRICES_CAD[key]);
    expect(product.examTypes).toEqual([key]);
    expect(bankKeyToExamType(bank.bankKey)).toBe(key);
    expect(getAllUnlockedExamTypes([key])).toEqual([bankKeyToExamType(bank.bankKey)]);
    expect(getActiveIndividualProductByKey(bank.bankKey)).toBeUndefined();
    expect(FREE_TRIAL_LIMIT).toBe(15);
    expect(FREE_EXAM_TYPES.has(key)).toBe(false);
  });

  it("requires inventory under the question bank, not the product key", () => {
    expect(selectCommercialAvailability(INDIVIDUAL_PRODUCTS, new Map([[bank.bankKey, bank.count]])))
      .toEqual([{ key, questionCount: bank.count }]);
    expect(selectCommercialAvailability([{ key }], new Map([[key, bank.count]]))).toEqual([]);
  });

  it("returns a cancelled checkout to the purchased course without adopting the referrer's jurisdiction", () => {
    expect(PRODUCT_STUDY_PATHS[key]).toEqual({ quizPath: course.quizPath, mockPath: course.mockExamPath });
    for (const referrer of [undefined, `${origin}/pricing?province=NS&product=oit&country=US`, "https://example.org/elsewhere"]) {
      expect(individualCheckoutCancelPath(key, referrer, origin)).toBe(course.quizPath);
    }
    expect(buildPricingHref(key, "ON", "country=US&state=TX")).toBe("/quebec#qc-certificats");
    expect(courseProvinceHref(course.mockExamPath, key, "NS", "country=US")).toBe(course.mockExamPath);
  });

  it("does not select this course on provincial pricing, generic SEO, Teams or Flex", () => {
    for (const province of ["ON", "BC", "NS"]) {
      expect(readPricingSelection(`product=${key}&province=${province}`).requestedProductKey).toBe("");
    }
    expect(getCourseSeoPage(key)).toBeUndefined();
    for (const province of ["ontario", "western", "nova-scotia"]) expect(isValidCourseKey(key, province)).toBe(false);
    expect(() => getCoursePassPrice(key, 6)).toThrow();
  });
});

it("preserves legacy bank identities and the grandfathered individual All-Access grant", () => {
  expect(bankKeyToExamType("class1")).toBe("class1-water");
  expect(bankKeyToExamType("class1-wastewater")).toBe("class1-ww");
  expect(bankKeyToExamType("wpi-class4-wastewater-coll")).toBe("wpi-class4-water-coll");
  expect(getAllUnlockedExamTypes(["bundle-all-access"])).toEqual(expect.arrayContaining([...keys]));
});

it.each(["echeloninstitute.ca", "www.echeloninstitute.ca"])("renders the active French offer with the Canadian canonical on %s", host => {
  const template = '<html lang="en-CA"><head><title>Test</title></head><body><div id="root"></div></body></html>';
  const html = injectQuebecPreparationIntoTemplate(template, host);
  expect(html).toContain('lang="fr-CA"');
  expect(html).toContain('href="https://echeloninstitute.ca/quebec"');
  expect(html).not.toMatch(/<meta name="robots"[^>]*noindex/);
  expect(html).not.toContain("En préparation.");
  expect(html).toContain("15 questions");
  expect(html).toContain("12 mois");
  for (const key of keys) expect(html).toContain(PRODUCT_STUDY_PATHS[key].quizPath);
});

it.each(keys)("keeps %s study tools French and non-indexed before JavaScript", key => {
  for (const tool of ["pratique", "examen", "cartes"]) {
    const result = prepareAppFallback('<html lang="en"><head><title>Test</title></head><body><div id="root"></div></body></html>', `/quebec/${tool}/${key}`);
    expect(result.status).toBe(200);
    expect(result.html).toContain('lang="fr-CA"');
    expect(result.html).toContain('content="noindex, nofollow"');
    expect(result.html).not.toContain('rel="canonical"');
  }
});
