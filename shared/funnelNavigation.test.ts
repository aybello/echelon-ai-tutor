import { describe, expect, it } from "vitest";
import { getAllCourses } from "./courseRegistry";
import { ALL_PRODUCTS, PRODUCT_STUDY_PATHS, QUEBEC_PRODUCTS } from "./products";
import { availablePricingSelection, buildPricingHref, courseCatalogueHref, individualCheckoutCancelPath, readPricingSelection, safeCurrentDestination, signInHref } from "./funnelNavigation";

const live = new Set(ALL_PRODUCTS.map(product => product.key));

// The individual pricing funnel covers the CAD catalogue (including the US
// CAD products). USD-native US state banks are not offered through this funnel
// and are exercised by their own pricing tests, so they are excluded here.
// Quebec courses are sold in French on /quebec, not through the English pricing funnel.
const CAD_FUNNEL_PRODUCTS = ALL_PRODUCTS.filter(product => (product.currency ?? "cad") === "cad" && !QUEBEC_PRODUCTS.includes(product));

describe("Quebec purchase destination", () => {
  it.each(QUEBEC_PRODUCTS)("sends $key to its French purchase card on /quebec", product => {
    expect(buildPricingHref(product.key, "ON")).toBe(`/quebec#achat-${product.key}`);
    expect(PRODUCT_STUDY_PATHS[product.key]?.quizPath).toBe(getAllCourses().find(course => course.courseKey === product.key)?.quizPath);
  });
});

describe("canonical individual funnel context", () => {
  it.each(CAD_FUNNEL_PRODUCTS)("keeps $key and its CAD price without a duplicate preview mapping", product => {
    // A dedicated US course is identified by its US context, not a province.
    const isUSCourse = product.key.startsWith("us-");
    const href = isUSCourse
      ? buildPricingHref(product.key, "AB", "country=US")
      : buildPricingHref(product.key, product.key.startsWith("wpi-") ? "AB" : "ON");
    const parsed = availablePricingSelection(href.split("?")[1], live);
    expect(parsed.selectedProductKey).toBe(product.key);
    expect(ALL_PRODUCTS.find(item => item.key === parsed.selectedProductKey)?.priceCAD).toBe(product.priceCAD);
    const course = getAllCourses().find(course => course.courseKey === product.key);
    expect(PRODUCT_STUDY_PATHS[product.key]?.quizPath).toBe(course?.quizPath);
  });

  it("never resolves a dedicated US course from a Canadian selection", () => {
    // Without explicit US context a US product key must not be selectable,
    // in either Canadian jurisdiction.
    for (const province of ["ON", "BC", "AB", "SK", "MB", "NS"]) {
      expect(readPricingSelection(`product=us-class1-water&province=${province}`).requestedProductKey).toBe("");
      expect(readPricingSelection(`product=us-class1-water-dist&province=${province}`).requestedProductKey).toBe("");
    }
    // With explicit US context it resolves normally.
    expect(readPricingSelection("product=us-class1-water&province=BC&country=US").requestedProductKey).toBe("us-class1-water");
  });

  it("preserves Ontario Class 3 and BC WPI Class III on reload and Back", () => {
    const history = [buildPricingHref("class3-water", "on"), buildPricingHref("wpi-class3-water", "bc")];
    expect(readPricingSelection(history[0].split("?")[1])).toEqual({ province: "ON", requestedProductKey: "class3-water" });
    expect(readPricingSelection(history[1].split("?")[1])).toEqual({ province: "BC", requestedProductKey: "wpi-class3-water" });
    expect(availablePricingSelection(history[1].split("?")[1], live).selectedProductKey).toBe("wpi-class3-water");
    expect(availablePricingSelection(history[0].split("?")[1], live).selectedProductKey).toBe("class3-water");
  });

  it("waits for availability and never substitutes another course", () => {
    const search = "product=wpi-class3-water&province=BC";
    expect(availablePricingSelection(search).selectedProductKey).toBe("");
    expect(availablePricingSelection(search, new Set(["oit"])).selectedProductKey).toBe("");
    expect(availablePricingSelection(search, live).selectedProductKey).toBe("wpi-class3-water");
    expect(readPricingSelection("product=class3-water&province=BC").requestedProductKey).toBe("");
    expect(readPricingSelection("product=bundle-all-access&province=ON").requestedProductKey).toBe("");
    expect(readPricingSelection("product=not-a-course&province=ON").requestedProductKey).toBe("");
    expect(readPricingSelection("tab=western")).toEqual({ province: "BC", requestedProductKey: "" });
    expect(readPricingSelection("product=class3-water&province=unsafe").province).toBe("ON");
  });

  it("cancellation uses only the validated purchased product and safe same-site province", () => {
    const origin = "https://echelon.example.test";
    expect(individualCheckoutCancelPath("wpi-class3-water", `${origin}/pricing?product=oit&province=AB`, origin)).toBe("/pricing?product=wpi-class3-water&province=AB");
    expect(individualCheckoutCancelPath("wpi-class3-water", "https://external.example.test/?province=AB", origin)).toBe("/pricing?product=wpi-class3-water&province=BC");
    expect(individualCheckoutCancelPath("class3-water", `${origin}/pricing?province=BC`, origin)).toBe("/pricing?product=class3-water&province=ON");
  });
});

describe("safe sign-in continuation", () => {
  it("retains the full allowed dashboard course query and pricing selection", () => {
    const destination = "/dashboard?course=wpi-class1-wastewater";
    expect(new URLSearchParams(signInHref(destination).split("?")[1]).get("next")).toBe(destination);
    expect(safeCurrentDestination("/pricing?product=wpi-class3-water&province=BC")).toBe("/pricing?product=wpi-class3-water&province=BC");
    expect(safeCurrentDestination("/dashboard?course=electrician-309a")).toBe("/dashboard?course=electrician-309a");
  });
  it.each(["https://external.example.test", "//external.example.test", "/\\external", "/api/oauth/callback", "/account?next=/quiz", "/login/otp", "/auth/magic", "/team/login", "/preview", "/%2f%2fexternal", "/purchase-success?session_id=synthetic"])("rejects unsafe/auth continuation %s", path => {
    expect(safeCurrentDestination(path)).toBe("/dashboard");
  });
  it("drops tokens, personal identifiers, fragments and nested redirects", () => {
    expect(safeCurrentDestination("/class3-water?token=synthetic&email=sample%40example.test&next=%2Flogin&mode=missed#token"))
      .toBe("/class3-water?mode=missed");
    expect(courseCatalogueHref(false)).toBe("/#courses");
    expect(courseCatalogueHref(true)).toBe("/us/courses");
  });
});
