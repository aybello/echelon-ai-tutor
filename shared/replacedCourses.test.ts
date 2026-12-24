import { describe, expect, it } from "vitest";
import { getCourseByKey } from "./courseRegistry";
import { buildPricingHref } from "./funnelNavigation";
import { ALL_PRODUCTS, getAllUnlockedExamTypes } from "./products";
import { resolvePurchaseGateOffer } from "./checkoutOffer";
import { COURSE_SEO_PAGES } from "./seoCatalog";
import { REPLACED_US_COURSES, US_COMMERCIAL_RELEASE_KEYS, getReleasedUSProduct } from "./usCommercialRelease";
import { getStateByCode, independentUSPracticeCourses, usCatalogueCourses, usCourseHref } from "./usExamRouting";
import { US_TEAM_LIBRARY } from "./usTeamLibrary";
import { purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { selectCommercialAvailability } from "../server/commercialAvailability";

const florida = getStateByCode("FL")!;

describe.each(Object.entries(REPLACED_US_COURSES))("%s, replaced by one course for each exam", (key, { page, courses }) => {
  it("is no longer sold, listed or advertised", () => {
    expect(US_COMMERCIAL_RELEASE_KEYS as readonly string[]).not.toContain(key);
    expect(getReleasedUSProduct(key)).toBeUndefined();
    expect(resolvePurchaseGateOffer({ productKey: key, us: true }).available).toBe(false);
    expect(selectCommercialAvailability([{ key }], new Map([[key, 250]]))).toEqual([]);
    expect(independentUSPracticeCourses().map(course => course.courseKey)).not.toContain(key);
    expect(COURSE_SEO_PAGES.map(item => item.courseKey)).not.toContain(key);
    expect(US_TEAM_LIBRARY["all-access"]).not.toContain(key);
    expect(buildPricingHref(key, null, "country=US&state=FL")).toBe(page);
  });

  it("offers every replacement in its place", () => {
    const listed = usCatalogueCourses(florida, "wastewater-treatment").map(course => course.courseKey);
    expect(listed).toEqual([...courses]);
    for (const course of courses) expect(getReleasedUSProduct(course)?.priceUSD ?? 0).toBeGreaterThan(0);
  });

  it("keeps every study tool for a learner who already bought it", () => {
    expect(getCourseByKey(key)?.isActive).toBe(true);
    expect(ALL_PRODUCTS.some(product => product.key === key)).toBe(true);
    expect(getAllUnlockedExamTypes([key])).toEqual([key]);
    for (const tool of ["practice", "mock", "flashcards", "formula"] as const) {
      expect(usCourseHref(getCourseByKey(key)!, tool, "FL")).toContain(key);
    }
    expect(purchasedCourseNavigation(key, "echelonpass.com", "FL")!.links.map(link => link.path))
      .toContain(usCourseHref(getCourseByKey(key)!, "practice", "FL")!);
  });
});
