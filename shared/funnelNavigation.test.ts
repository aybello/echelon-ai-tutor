import { describe, expect, it } from "vitest";
import { getAllCourses, resolveCourseKey } from "./courseRegistry";
import { quebecBank } from "./quebecBanks";
import { US_COMMERCIAL_RELEASE_KEYS, getReleasedUSProduct } from "./usCommercialRelease";
import { getStateByCode, usCatalogueCourses, selectedUSCatalogueCourse } from "./usExamRouting";
import { ALL_PRODUCTS, PRODUCT_STUDY_PATHS } from "./products";
import { availablePricingSelection, buildPricingHref, courseCatalogueHref, courseProvinceHref, individualCheckoutCancelPath, readPricingSelection, safeCurrentDestination, signInHref, usCoursePassHref } from "./funnelNavigation";

const live = new Set(ALL_PRODUCTS.map(product => product.key));

// The individual pricing funnel covers the CAD catalogue (including the US
// CAD products). USD-native US state banks are not offered through this funnel
// and are exercised by their own pricing tests, so they are excluded here.
// Quebec uses its French direct-purchase landing, not provincial pricing.
const CAD_FUNNEL_PRODUCTS = ALL_PRODUCTS.filter(product => (product.currency ?? "cad") === "cad" && !quebecBank(product.key));

describe("canonical individual funnel context", () => {
  it.each([
    ["FL", "D"], ["IN", "I-SP"], ...["A", "B", "C", "D"].map(grade => ["MI", grade]),
    ...["A-Surface", "B-Surface", "C-Surface", "A-Well", "B-Well", "C-Well", "D-Well"].map(grade => ["NC", grade]),
  ])("returns to the selected %s %s mock after sign-in", (state, grade) => {
    const root = state === "NC" ? "/us/mock/nc-water-treatment" : "/us/mock/" + state.toLowerCase() + "-wastewater-treatment";
    const path = root + "?country=US&state=" + state + "&grade=" + grade;
    expect(signInHref(path + "&token=secret")).toBe("/account?next=" + encodeURIComponent(path));
    for (const query of ["grade=5A", "state=MA&grade=" + grade, "grade=" + grade + "&grade=" + grade, "province=NS&grade=" + grade]) {
      expect(safeCurrentDestination(root + "?" + query)).not.toContain("grade=");
    }
  });
  it("retains the Texas Class D multiple-response form only on its own mock route", () => {
    const root = "/us-texas-class-d-water-mock";
    const valid = root + "?country=US&state=TX&grade=TX-MIX";
    expect(signInHref(valid + "&token=discard")).toBe("/account?next=" + encodeURIComponent(valid));
    for (const query of ["state=WA&grade=TX-MIX", "country=CA&grade=TX-MIX", "grade=TX-MIX&grade=TX-MIX",
      "province=BC&grade=TX-MIX", "grade=TX-MIX&mode=extended", "grade=D"]) {
      expect(safeCurrentDestination(root + "?" + query)).not.toContain("grade=");
    }
    expect(safeCurrentDestination("/us-texas-class-d-water?country=US&state=TX&grade=TX-MIX"))
      .toBe("/us-texas-class-d-water?country=US&state=TX");
  });
  it("keeps state bank study tabs in their own state and drops conflicting selections", () => {
    const path = "/us/formula/tx-wastewater-d";
    expect(courseProvinceHref(path, "tx-wastewater-d", null, "country=US&state=TX")).toBe(path + "?country=US&state=TX");
    expect(courseProvinceHref(path, "tx-wastewater-d", null, "country=US&state=CA")).toBe(path + "?country=US");
    expect(courseProvinceHref(path, "tx-wastewater-d", null, "")).toBe(path);
  });

  it("only carries distribution into the matching combined water supply preview", () => {
    const path = "/us/practice/ks-water-supply";
    const context = "country=US&state=KS&stream=water-distribution";
    const preview = (search: string) => courseProvinceHref(path, "ks-water-supply", null, search);
    expect(preview(context + "&token=private")).toBe(path + "?" + context);
    for (const extra of ["&stream=water-treatment", "&province=ON", "&country=CA", "&state=MN"]) {
      expect(preview(context + extra)).not.toContain("stream=");
    }
    expect(preview("country=US&state=MN&stream=water-distribution")).toBe(path + "?country=US");
    expect(preview("country=US&state=KS&stream=wastewater-collection")).toBe(path + "?country=US&state=KS");
    expect(courseProvinceHref("/us/practice/ks-wastewater-treatment", "ks-wastewater-treatment", null, context))
      .toBe("/us/practice/ks-wastewater-treatment?country=US&state=KS");
  });

  it("returns to the same distribution filter when cancelling a combined water pass", () => {
    const origin = "https://echelonpass.com";
    const path = "/us/courses?country=US&state=KS&stream=water-distribution&usProduct=ks-water-supply#course-prices";
    expect(individualCheckoutCancelPath("ks-water-supply", origin + path, origin)).toBe(path);
    expect(usCoursePassHref("ks-water-supply", "stream=wastewater-collection")).toContain("stream=water-treatment");
  });
  it("retains Texas Class D distribution only on its matching quiz and detail links", () => {
    const key = "us-texas-class-d-water";
    const query = "country=US&state=TX&stream=water-distribution";
    const practice = "/" + key + "?" + query;
    expect(courseProvinceHref("/" + key, key, null, query + "&next=private")).toBe(practice);
    for (const path of ["/" + key, "/courses/" + key]) {
      expect(safeCurrentDestination(path + "?" + query + "&token=private")).toBe(path + "?" + query);
      for (const invalid of [query.replace("TX", "KS"), query + "&state=TX", query + "&province=ON", query + "&stream=water-treatment"]) {
        expect(safeCurrentDestination(path + "?" + invalid)).not.toContain("stream=");
      }
    }
    expect(safeCurrentDestination("/" + key + "-mock?" + query)).not.toContain("stream=");
  });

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

  it("selects the course named by a reminder, follow-up or study-plan email", () => {
    expect(readPricingSelection("course=class4-water")).toEqual({ province: "ON", requestedProductKey: "class4-water" });
    expect(readPricingSelection("course=class1-wastewater")).toEqual({ province: "ON", requestedProductKey: "class1-ww" });
    expect(readPricingSelection("course=wpi-class2-water")).toEqual({ province: "BC", requestedProductKey: "wpi-class2-water" });
    expect(readPricingSelection("product=oit&course=class4-water").requestedProductKey).toBe("oit");
    expect(readPricingSelection("course=not-a-course").requestedProductKey).toBe("");
  });

  it("preserves an explicit province or a validated state on a US-site cancellation", () => {
    const origin = "https://echelonpass.com";
    const key = "wpi-class3-water";
    expect(individualCheckoutCancelPath(key, `${origin}/pricing?province=NS`, origin))
      .toBe("/pricing?product=wpi-class3-water&province=NS");
    expect(individualCheckoutCancelPath(key, `${origin}/us/courses?state=WA&token=synthetic`, origin))
      .toBe("/pricing?product=wpi-class3-water&country=US&state=WA");
    expect(individualCheckoutCancelPath(key, "https://echeloninstitute.ca/us/courses?state=WA", "https://echeloninstitute.ca"))
      .toBe("/pricing?product=wpi-class3-water&country=US&state=WA");
    expect(buildPricingHref("us-class1-water", "NS", "country=US")).toBe("/pricing?province=NS");
  });

  it("cancellation uses only the validated purchased product and safe same-site province", () => {
    const origin = "https://echelon.example.test";
    expect(individualCheckoutCancelPath("wpi-class3-water", `${origin}/pricing?product=oit&province=AB`, origin)).toBe("/pricing?product=wpi-class3-water&province=AB");
    expect(individualCheckoutCancelPath("wpi-class3-water", "https://external.example.test/?province=AB", origin)).toBe("/pricing?product=wpi-class3-water&province=BC");
    expect(individualCheckoutCancelPath("class3-water", `${origin}/pricing?province=BC`, origin)).toBe("/pricing?product=class3-water&province=ON");
  });
});

describe("safe sign-in continuation", () => {
  it.each([
    "/us/courses?state=CA",
    "/us/courses?usProduct=wpi-class3-water#course-prices",
    "/us/courses?stream=water-treatment#course-prices",
    "/us/courses?state=TX&stream=water-treatment&usProduct=us-texas-class-d-water#course-prices",
    "/us/courses?country=US&state=TX&stream=water-distribution&usProduct=tx-water-c-distribution#course-prices",
    "/us/courses?state=WA&stream=water-treatment&usProduct=wpi-class3-water#course-prices",
    "/us/courses?stream=wastewater-treatment&usProduct=abc-wastewater-treatment#course-prices",
  ])("retains the exact US catalogue filter and matching course for %s", destination => {
    expect(new URLSearchParams(signInHref(destination).split("?")[1]).get("next")).toBe(destination);
  });

  it.each([
    ["state=TX&stream=water-treatment&usProduct=tx-water-c-distribution", "state=TX&stream=water-treatment"],
    ["state=TX&usProduct=ny-water-distribution", "state=TX"],
    ["state=CA&usProduct=class1-water", "state=CA"],
    ["state=XX&usProduct=tx-water-c-distribution", ""],
    ["stream=unknown&usProduct=tx-water-c-distribution", ""],
    ["state=TX&usProduct=tx-water-c-surface&usProduct=tx-water-c-groundwater", "state=TX"],
    ["state=ny&token=synthetic&email=example%40example.test&next=%2Faccount&usProduct=%2Flogin", "state=NY"],
  ])("drops unsafe or mismatched selections from %s without choosing a substitute", (query, expected) => {
    expect(safeCurrentDestination(`/us/courses?${query}#token`))
      .toBe(`/us/courses${expected ? `?${expected}` : ""}`);
  });

  it("restricts catalogue-only query fields and the prices anchor to /us/courses", () => {
    const query = "?state=TX&stream=water-treatment&usProduct=tx-water-c-surface#course-prices";
    expect(safeCurrentDestination("/pricing" + query)).toBe("/pricing");
    expect(safeCurrentDestination("/us/states/texas" + query)).toBe("/us/states/texas");
  });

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

  it.each(["passed", "failed"])("carries only the selected %s answer and course through dashboard sign-in", result => {
    const destination = `/dashboard?course=class1-water&examResult=${result}`;
    const href = signInHref(`${destination}&token=private&email=learner%40example.test&next=%2Fquiz&examDate=2025-01-01#exam-result`);
    expect(new URLSearchParams(href.split("?")[1]).get("next")).toBe(destination);
  });

  it.each([
    "/dashboard?examResult=passed",
    "/dashboard?course=unknown&examResult=passed",
    "/dashboard?course=class1-wastewater&examResult=passed", // alias, not a canonical course
    "/dashboard?course=oit&course=class1-water&examResult=passed",
    "/dashboard?course=oit&examResult=passed&examResult=failed",
    "/dashboard?course=oit&examResult=Passed",
    "/dashboard?course=oit&examResult=no_show",
    "/dashboard?course=oit&examResult=failed%26token%3Dprivate",
    "/class1-water?course=class1-water&examResult=passed",
  ])("drops an ambiguous or unrelated result from %s", destination => {
    expect(safeCurrentDestination(destination)).not.toContain("examResult");
  });
});

// Released US state banks are sold from their own course card on the US
// catalogue, not from /pricing. Before this, buildPricingHref returned the
// course's quiz path, so "Unlock all questions" and "Pricing" left a learner
// on the quiz they were already taking, with no offer in sight.
describe("released US course pass destination", () => {
  const released = US_COMMERCIAL_RELEASE_KEYS.filter(key => getReleasedUSProduct(key));
  const catalogueSelection = (href: string) => {
    const url = new URL(href, "https://echelon.invalid");
    const state = getStateByCode(url.searchParams.get("state"));
    const stream = url.searchParams.get("stream") ?? undefined;
    const courses = usCatalogueCourses(state, stream);
    return { url, selected: selectedUSCatalogueCourse(courses, url.searchParams.get("usProduct"))?.courseKey };
  };

  it("has released US banks to test", () => {
    expect(released.length).toBeGreaterThan(10);
  });

  it.each(released)("sends %s to its own course pass, never back to the quiz", key => {
    const course = resolveCourseKey(key)!;
    const href = buildPricingHref(key, null, "country=US");
    expect(href.split(/[?#]/)[0]).not.toBe(course.quizPath);
    const { url, selected } = catalogueSelection(href);
    expect(url.pathname).toBe("/us/courses");
    expect(url.hash).toBe("#course-prices");
    expect(url.searchParams.get("usProduct")).toBe(key);
    expect(url.searchParams.get("stream")).toBe(course.track);
    // The page that receives the link selects exactly the course that was clicked.
    expect(selected).toBe(key);
  });

  it.each(released)("keeps %s selected whatever state the learner was browsing", key => {
    for (const state of ["TX", "NY", "CA", "CO", "ZZ"]) {
      const { selected } = catalogueSelection(buildPricingHref(key, null, `country=US&state=${state}`));
      expect(selected, `${key} from state ${state}`).toBe(key);
    }
  });

  it("keeps a matching browsing state rather than replacing it", () => {
    const href = buildPricingHref("tx-water-c-surface", null, "country=US&state=TX");
    expect(new URL(href, "https://echelon.invalid").searchParams.get("state")).toBe("TX");
  });

  it("never selects or sells a substitute for an unknown, unreleased or mismatched key", () => {
    const tx = usCatalogueCourses(getStateByCode("TX"), "water-treatment");
    expect(selectedUSCatalogueCourse(tx, "no-such-course")).toBeUndefined();
    expect(selectedUSCatalogueCourse(tx, "ny-water-distribution")).toBeUndefined();
    expect(selectedUSCatalogueCourse(tx, "class1-water")).toBeUndefined();
    expect(selectedUSCatalogueCourse(tx, "")).toBeUndefined();
    expect(selectedUSCatalogueCourse(tx, null)).toBeUndefined();
    expect(usCoursePassHref("class1-water", "country=US")).toBeNull();
    expect(usCoursePassHref("no-such-course", "country=US")).toBeNull();
  });

  it("returns a cancelled US checkout to the same safe course card, not the quiz", () => {
    const origin = "https://echelon.example.test";
    const key = "tx-water-c-surface";
    const back = individualCheckoutCancelPath(key, `${origin}/us/practice/${key}?country=US&state=TX&next=//evil.test&session_id=x`, origin);
    const url = new URL(back, "https://echelon.invalid");
    expect(url.pathname).toBe("/us/courses");
    expect(url.searchParams.get("usProduct")).toBe(key);
    // Unrelated and nested-redirect fields never ride along.
    expect([...url.searchParams.keys()].sort()).toEqual(["country", "state", "stream", "usProduct"]);
    // A foreign referrer contributes nothing, and the product is still the one purchased.
    const foreign = individualCheckoutCancelPath(key, "https://evil.example.test/?state=NY&usProduct=ny-water-distribution", origin);
    expect(new URL(foreign, "https://echelon.invalid").searchParams.get("usProduct")).toBe(key);
    // Missing referrer.
    expect(new URL(individualCheckoutCancelPath(key, undefined, origin), "https://echelon.invalid").searchParams.get("usProduct")).toBe(key);
  });

  it("leaves dedicated US Class I and Canadian pricing on the existing pricing page", () => {
    expect(buildPricingHref("us-class1-water", null, "country=US").startsWith("/pricing?")).toBe(true);
    expect(buildPricingHref("class1-water", "ON")).toBe("/pricing?product=class1-water&province=ON");
  });
});

describe("re-authenticating from a scheduled review", () => {
  const path = "/wpi-class1-wastewater";
  const fresh = "?topic=Secondary+clarification&skill=topic&revision=fresh";
  it("reopens the signed learner's course plan without forwarding free text or account details", () => {
    const url = path + fresh + "&country=US&state=AK&email=private&token=secret&examResult=passed";
    const destination = "/dashboard?course=wpi-class1-wastewater&country=US&state=AK";
    expect(signInHref(url)).toBe("/account?next=" + encodeURIComponent(destination));
    expect(safeCurrentDestination(destination)).toBe(destination);
    expect(safeCurrentDestination("/class1-ww" + fresh + "&province=ON")).toBe("/dashboard?course=class1-ww&province=ON");
    expect(safeCurrentDestination(path + fresh + "&course=oit&country=US&state=GA"))
      .toBe("/dashboard?course=wpi-class1-wastewater&country=US&state=GA");
  });
  it("retains an explicit Nova Scotia boundary and never forwards a state without its country", () => {
    const ns = safeCurrentDestination(path + fresh + "&province=AB&province=NS&country=US&state=AK");
    expect(ns).toBe("/dashboard?course=wpi-class1-wastewater&province=NS");
    expect(safeCurrentDestination(ns)).toBe(ns);
    const ambiguous = safeCurrentDestination(path + fresh + "&country=US&country=CA&state=AK");
    expect(ambiguous).toBe("/dashboard?course=wpi-class1-wastewater");
    expect(safeCurrentDestination(ambiguous)).toBe(ambiguous);
  });
  it("keeps a Canadian practice selection only on the shared quiz and its signed dashboard", () => {
    const plan = "/dashboard?course=wpi-class1-wastewater&country=CA";
    const mock = path + "?mode=missed&revision=mock&country=CA";
    expect(safeCurrentDestination(path + fresh + "&country=CA&state=AK")).toBe(plan);
    expect(safeCurrentDestination(plan)).toBe(plan);
    expect(safeCurrentDestination(mock)).toBe(mock);
    for (const route of [path + "-flashcards", "/courses/wpi-class1-wastewater/interactive"]) {
      expect(safeCurrentDestination(route + "?country=CA&token=private")).toBe(route + "?country=CA");
    }
    expect(safeCurrentDestination(path + fresh + "&country=CA&province=AB"))
      .toBe("/dashboard?course=wpi-class1-wastewater&province=AB");
    expect(safeCurrentDestination("/account?country=CA")).toBe("/dashboard");
    for (const route of ["/pricing", "/dashboard?course=oit", "/unknown"]) {
      expect(safeCurrentDestination(route + (route.includes("?") ? "&" : "?") + "country=CA")).toBe(route);
    }
  });
  it("preserves latest-mock review without expanding it to every previous miss", () => {
    const value = path + "?mode=missed&revision=mock&country=US&state=AK";
    expect(safeCurrentDestination(value + "&sessionId=private")).toBe(value);
    expect(safeCurrentDestination("/class1-water?mode=missed&revision=mock")).toBe("/class1-water?mode=missed&revision=mock");
  });
  it.each([
    path + "?mode=missed&revision=mock&mode=missed", path + "?mode=missed&revision=mock&revision=fresh",
    path + "?revision=mock", path + "?revision=fresh", path + fresh + "&mode=missed",
    path + fresh + "&topic=other", "/pricing" + fresh, "/class1-water-mock" + fresh,
    "/dashboard?mode=missed&revision=mock", "/unknown" + fresh,
  ])("does not adopt ambiguous or out-of-scope review flags on %s", source => {
    const dest = safeCurrentDestination(source);
    expect(dest).not.toMatch(/revision=|topic=|skill=|dashboard\?course=/);
  });
});
