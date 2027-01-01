import { describe, expect, it } from "vitest";
import { META_MAP } from "../server/pageSsr";
import { courseDiscovery } from "./courseDiscovery";
import { getAllCourses, getCourseByKey, isAllProvincesCourse } from "./courseRegistry";
import { buildPricingHref, courseProvinceHref, readPricingSelection } from "./funnelNavigation";
import { isNovaScotiaCheckoutAllowed, isNovaScotiaCourseSupported, isNovaScotiaPathSupported } from "./novaScotiaPreparation";
import { getActiveIndividualProductByKey, getUnlockedExamTypes, productUnitAmountCents } from "./products";
import { getCourseSeoPage } from "./seoCatalog";

const KEY = "electrician-309a";
const PROVINCES = ["ON", "BC", "AB", "SK", "MB", "NS"];

describe("the electrician course across Canada", () => {
  it("is the only course sold for every province", () => {
    expect(getAllCourses().filter(course => course.allProvinces).map(course => course.courseKey)).toEqual([KEY]);
    for (const key of ["oit", "class1-water", "wpi-class1-water", "not-a-course"]) expect(isAllProvincesCourse(key), key).toBe(false);
  });

  it.each(PROVINCES)("keeps the course selected and the province the learner chose: %s", province => {
    expect(readPricingSelection(`product=${KEY}&province=${province}`)).toEqual({ province, requestedProductKey: KEY });
    const link = new URL(buildPricingHref(KEY, province), "https://echeloninstitute.ca");
    expect([link.searchParams.get("product"), link.searchParams.get("province")]).toEqual([KEY, province]);
    expect(courseProvinceHref("/electrician-309a", KEY, province)).toContain("/electrician-309a");
  });

  it("opens older links that name no province, as before", () => {
    expect(readPricingSelection(`course=${KEY}`)).toEqual({ province: "ON", requestedProductKey: KEY });
  });

  it("is open to Nova Scotia, where the limits on water exams do not apply", () => {
    expect(isNovaScotiaCourseSupported(KEY)).toBe(true);
    expect(isNovaScotiaCheckoutAllowed(KEY, "NS")).toBe(true);
    for (const path of ["/electrician-309a", "/electrician-309a-mock", "/electrician-309a-flashcards", "/electrician-309a-formulas"]) expect(isNovaScotiaPathSupported(path), path).toBe(true);
    // The water rules themselves have not moved.
    for (const key of ["class1-water", "wpi-class4-water-dist", "wpi-class4-water-coll", "oit"]) expect(isNovaScotiaCourseSupported(key), key).toBe(false);
    expect(isNovaScotiaCourseSupported("wpi-class1-water")).toBe(true);
  });

  it("keeps the same key, price, addresses and access, so existing passes and links still work", () => {
    expect(getCourseByKey(KEY)).toMatchObject({ productKey: KEY, questionBankKey: KEY, quizPath: "/electrician-309a", mockExamPath: "/electrician-309a-mock", teamAssignable: false, aliases: ["electrician-309a-demo"] });
    expect(productUnitAmountCents(getActiveIndividualProductByKey(KEY)!)).toBe(9900);
    expect(getUnlockedExamTypes(KEY)).toEqual([KEY]);
    expect(getUnlockedExamTypes("bundle-all-access")).not.toContain(KEY);
  });
});

describe("what the electrician pages claim", () => {
  const pages = ["/courses/electrician-309a", "/electrician-309a", "/electrician-309a-mock", "/electrician-309a-flashcards", "/electrician-309a-formulas"];
  const text = (path: string) => { const meta = META_MAP.get(path)!; return [meta.title, meta.description, meta.h1, meta.bodyHtml].join(" ").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'"); };

  it("names 309A as Ontario's name, never as the national one", () => {
    expect(getCourseSeoPage(KEY)).toMatchObject({ title: "Red Seal Construction Electrician Exam Prep (309A in Ontario)", jurisdictionLabel: "Across Canada" });
    expect(text("/electrician-309a")).toContain("known as 309A in Ontario");
    for (const path of pages) expect(text(path), path).not.toMatch(/Ontario 309A/);
  });

  it("says plainly what it does not prepare for in Alberta and Quebec", () => {
    const page = text("/courses/electrician-309a");
    expect(page).toContain("not for the Alberta period exams or the Quebec qualification exam");
    expect(page).toContain("The course is in English");
  });

  it("claims no approval, no real questions and no licence", () => {
    for (const path of pages) {
      expect(text(path), path).not.toMatch(/Red Seal (?:approved|endorsed|certified course)|approved by|official questions|licensed anywhere|only exam you need|guarantee/i);
    }
    expect(text("/courses/electrician-309a")).toContain("not affiliated with the Red Seal Program");
    expect(courseDiscovery(getCourseSeoPage(KEY)!, false).guidance.also?.href).toBe("https://red-seal.ca/eng/contact/contact.shtml");
  });
});
