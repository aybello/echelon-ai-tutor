import { neweaGuideGrade } from "./neweaStudyGrade";
import { nyStudyChoice } from "./nyStudyChoice";
import { readNYStudyPage } from "./nyStudyPages";
import { nyPracticeQuery } from "./nyGradePractice";
import { backToGuideHref, guidePracticeHref } from "./usGuidePractice";
import { describe, expect, it } from "vitest";
import { getAllCourses, resolveCourseKey } from "./courseRegistry";
import { waterPracticeHref, waterPracticeRoutes } from "./usWaterPractice";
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
  it("keeps the Texas Class D distribution selected through pricing and sign-in", () => {
    const key = "us-texas-class-d-water";
    const query = "country=US&state=TX&stream=water-distribution";
    const href = `/pricing?product=${key}&${query}`;
    expect(buildPricingHref(key, null, query + "&token=private&next=/account")).toBe(href);
    expect(safeCurrentDestination(href + "&token=private&next=/account")).toBe(href);
    expect(availablePricingSelection(href.split("?")[1], live).selectedProductKey).toBe(key);
    expect(availablePricingSelection(href.split("?")[1], new Set()).selectedProductKey).toBe("");
    expect(individualCheckoutCancelPath(key, "https://echelonpass.com" + href, "https://echelonpass.com")).toBe(href);
  });

  it("does not carry distribution into unrelated or ambiguous pricing selections", () => {
    const key = "us-texas-class-d-water";
    const query = "country=US&state=TX&stream=water-distribution";
    for (const invalid of [
      query.replace("TX", "KS"), query.replace("US", "CA"), query.replace("water-distribution", "water-treatment"),
      query + "&state=TX", query + "&country=CA", query + "&province=ON", query + "&stream=water-treatment",
      query + "&product=us-class1-water", query + "&course=class1-water", query + "&usProduct=tx-water-a",
    ]) {
      expect(buildPricingHref(key, null, invalid)).not.toContain("stream=");
      expect(safeCurrentDestination(`/pricing?product=${key}&${invalid}`)).not.toContain("stream=");
    }
    expect(buildPricingHref("us-class1-water", null, query)).not.toContain("stream=");
    for (const path of ["/pricing?", "/pricing?product=us-class1-water&", "/dashboard?product=" + key + "&",
      `/pricing?product=${key}&product=${key}&`]) {
      expect(safeCurrentDestination(path + query)).not.toContain("stream=");
    }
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
  it.each(["MA", "ME", "CT", "RI", "NH", "VT"])("resumes only the regional five-question quiz in %s", state => {
    const root = `/us/courses?state=${state}&stream=wastewater-collection&grade=III`;
    const quiz = root + "&practice=guide-1";
    expect(safeCurrentDestination(quiz + "&token=ignored")).toBe(quiz);
    for (const suffix of ["&practice=guide-1", "&stream=x", "&lesson=x", "&country=CA", "&usProduct=us-ww-collection"]) {
      expect(safeCurrentDestination(quiz + suffix)).not.toContain("practice=");
    }
    expect(safeCurrentDestination(root + "&practice=guide-2")).not.toContain("practice=");
  });

  it.each(["CT", "MA", "ME", "RI"])("reopens the default %s five-question guide without selecting a paid grade", state => {
    const root = `/us/courses?state=${state}&stream=wastewater-collection`;
    const quiz = root + "&practice=guide-1";
    expect(signInHref(quiz + "&country=US&token=ignored")).toBe("/account?next=" + encodeURIComponent(quiz));
    expect(safeCurrentDestination(root)).toBe(root);
    for (const suffix of ["&state=MA", "&stream=wastewater-treatment", "&grade=", "&grade=V", "&grade=I&grade=II",
      "&practice=guide-1", "&country=CA", "&country=US&country=US", "&province=ON", "&lesson=wwsp",
      "&course=us-ww-collection", "&product=us-ww-collection", "&usProduct=us-ww-collection"]) {
      expect(safeCurrentDestination(quiz + suffix)).not.toContain("practice=");
    }
    expect(safeCurrentDestination(root + "&practice=guide-2")).not.toContain("practice=");
  });

  it("does not infer regional practice on a course list or a different stream", () => {
    for (const query of ["state=NH&stream=wastewater-collection", "state=VT&stream=wastewater-collection",
      "state=NY&stream=wastewater-collection", "state=MA&stream=water-treatment", "state=CT&stream=water-distribution"]) {
      expect(safeCurrentDestination(`/us/courses?${query}&practice=guide-1`)).not.toContain("practice=");
    }
  });

  it("keeps the regional grade on the way from study to the matching pass", () => {
    const base = "/us/courses?state=MA&stream=wastewater-collection&usProduct=us-ww-collection";
    const query = "state=MA&tab=mock&grade=IV";
    expect(buildPricingHref("us-ww-collection", null, query + "&token=ignored")).toBe(base + "&grade=IV#course-prices");
    for (const suffix of ["&grade=I", "&stream=wastewater-treatment", "&province=ON", "&country=CA", "&usProduct=us-ww-treatment"]) {
      expect(usCoursePassHref("us-ww-collection", query + suffix)).toBe(base + "#course-prices");
    }
    expect(usCoursePassHref("us-ww-treatment", query)).not.toContain("grade=");
  });

  it.each(["CT", "MA", "ME", "RI"])("retains the selected New England collection outline through sign-in in %s", state => {
    for (const grade of ["I", "II", "III", "IV"]) {
      for (const pass of ["", "&usProduct=us-ww-collection"]) {
        const destination = `/us/courses?state=${state}&stream=wastewater-collection${pass}&grade=${grade}#course-prices`;
        expect(new URLSearchParams(signInHref(destination).split("?")[1]).get("next")).toBe(destination);
      }
    }
  });

  it.each([
    "state=NH", "state=VT", "state=MA&grade=I", "state=ME&state=ME", "state=CT&country=CA",
    "state=MA&province=ON", "state=MA&lesson=first", "state=RI&usProduct=us-ww-treatment",
    "state=MA&stream=water-treatment", "state=MA&product=class1-water",
  ])("drops ambiguous or unrelated guide grades at sign-in for %s", hints => {
    const next = signInHref(`/us/courses?${hints}&stream=wastewater-collection&grade=IV`);
    const destination = new URLSearchParams(next.split("?")[1]).get("next");
    expect(destination).toMatch(/^\/us\/courses\?/);
    expect(destination).not.toContain("grade=");
  });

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

  it.each(waterPracticeRoutes)("retains the selected $state $stream lesson unit through sign-in", route => {
    const lesson = waterPracticeHref(route);
    for (const unit of [1, 2, 3, 4]) {
      const anchor = "#water-unit-" + unit;
      const href = signInHref(lesson + "&country=US&token=private&next=/account" + anchor);
      expect(href).toBe("/account?next=" + encodeURIComponent(lesson + anchor));
    }
    const practice = lesson + "&practice=guide-2";
    expect(safeCurrentDestination(practice + "#water-unit-3")).toBe(practice);
    expect(safeCurrentDestination(lesson + "&practice=invalid#water-unit-3")).toBe(lesson);
    for (const fragment of ["#water-unit-0", "#water-unit-5", "#water-unit-11", "#water-unit-2?secret", "#water-unit-3#token", "#unknown"]) {
      expect(safeCurrentDestination(lesson + fragment)).toBe(lesson);
    }
  });

  it("never restores a unit for a different state, stream or course", () => {
    for (const href of [
      "/us/courses?state=VA&stream=water-treatment&lesson=abc-water-treatment",
      "/us/courses?state=MD&stream=water-distribution&lesson=abc-water-treatment",
      "/us/courses?state=MD&stream=water-treatment&lesson=abc-water-treatment&state=MD",
      "/us/courses?state=MD&stream=water-treatment&usProduct=abc-water-treatment",
      "/us/practice/abc-water-treatment?country=US&state=MD",
    ]) {
      expect(safeCurrentDestination(href + "#water-unit-2")).not.toContain("#water-unit-");
    }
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

it("carries only a valid local mock selection through pricing, free practice and sign-in", () => {
  const context = "state=MD&stream=wastewater-treatment&editionGrade=5A";
  const guide = "/us/courses?" + context;
  const pricing = "/us/courses?state=MD&stream=wastewater-treatment&usProduct=us-ww-treatment&editionGrade=5A#course-prices";
  const quiz = guide + "&practice=guide-1";
  const fromStudy = "state=MD&tab=mock&grade=5A";
  expect(usCoursePassHref("us-ww-treatment", fromStudy + "&token=discard")).toBe(pricing);
  expect(usCoursePassHref("us-ww-treatment", fromStudy.replace("MD", "md"))).toBe(pricing);
  expect(backToGuideHref(context.replace("MD", "md") + "&practice=guide-1")).toBe(guide + "#free-study");
  expect(safeCurrentDestination(pricing)).toBe(pricing);
  expect(guidePracticeHref(context)).toBe(quiz);
  expect(safeCurrentDestination(quiz + "&token=discard")).toBe(quiz);
  expect(backToGuideHref(context + "&practice=guide-1")).toBe(guide + "#free-study");
  for (const suffix of ["&state=MD", "&stream=wastewater-collection", "&province=ON", "&country=CA",
    "&course=us-ww-treatment", "&lesson=wwsp", "&product=us-ww-treatment", "&grade=5A", "&editionGrade=5A",
    "&usProduct=us-ww-collection", "&usProduct=us-ww-treatment&usProduct=us-ww-treatment"]) {
    expect(guidePracticeHref(context + suffix)).not.toContain("editionGrade=");
    expect(safeCurrentDestination(guide + suffix)).not.toContain("editionGrade=");
    expect(usCoursePassHref("us-ww-treatment", fromStudy + suffix)).not.toContain("editionGrade=");
  }
  for (const bad of ["MD&stream=wastewater-collection", "MA&stream=wastewater-treatment",
    "NY&stream=wastewater-treatment", "MD&stream=water-treatment"]) {
    expect(guidePracticeHref("state=" + bad + "&editionGrade=5A")).not.toContain("editionGrade=");
  }
  expect(guidePracticeHref("state=ME&stream=wastewater-collection&editionGrade=II")).not.toContain("editionGrade=");
});

it("restores only the local grade, stream and matching pass on sign-in from state details", () => {
  const state = "/us/states/maryland?stream=wastewater-treatment&editionGrade=5A";
  for (const target of [state, state + "&usProduct=us-ww-treatment"]) {
    expect(signInHref(target + "&token=discard")).toBe("/account?next=" + encodeURIComponent(target));
    expect(safeCurrentDestination(safeCurrentDestination(target))).toBe(target);
  }
  for (const changed of [state.replace("maryland", "wyoming"), state.replace("maryland", "unknown"), state + "&country=CA",
    state + "&state=MA", state + "&grade=5A", state + "&usProduct=us-ww-collection"]) {
    expect(safeCurrentDestination(changed)).not.toContain("editionGrade");
  }
});

it("keeps a validated catalogue return hint only on the same pass", () => {
  const origin = "https://echelonpass.com";
  const product = "us-ww-treatment";
  const details = "stream=wastewater-treatment&editionGrade=5A";
  const target = "/us/courses?state=MD&stream=wastewater-treatment&usProduct=us-ww-treatment&editionGrade=5A#course-prices";
  const query = "state=MD&" + details;
  expect(buildPricingHref(product, undefined, query)).toBe(target);
  expect(individualCheckoutCancelPath(product, origin + target, origin)).toBe(target);
  const state = origin + "/us/states/maryland?" + details;
  expect(individualCheckoutCancelPath(product, state, origin)).toBe(target);
  for (const from of [state + "&state=MA", state + "&state=MD&state=MD", state + "&grade=5A",
    state.replace(origin, "https://other.example.test")]) {
    expect(individualCheckoutCancelPath(product, from, origin)).not.toContain("editionGrade=");
  }
  expect(buildPricingHref("us-ww-collection", undefined, query)).not.toContain("editionGrade=");
});

it("does not turn a plain grade or a private page into a local quiz return hint", () => {
  const origin = "https://echelonpass.com";
  for (const path of ["/us/states/wyoming?state=MA&stream=wastewater-treatment&grade=1",
    "/us/courses?state=MD&stream=wastewater-treatment&grade=5A",
    "/dashboard?state=MD&country=US&stream=wastewater-treatment&editionGrade=5A"]) {
    expect(individualCheckoutCancelPath("us-ww-treatment", origin + path, origin)).not.toContain("editionGrade=");
  }
});

it("keeps regional collection cancellation distinct from a local return hint", () => {
  const origin = "https://echelonpass.com";
  const from = origin + "/us/states/massachusetts?stream=wastewater-collection&grade=III";
  const back = (source: string) => individualCheckoutCancelPath("us-ww-collection", source, origin);
  const target = "/us/courses?state=MA&stream=wastewater-collection&usProduct=us-ww-collection";
  expect(back(from)).toBe(target + "&grade=III#course-prices");
  expect(back(from + "&editionGrade=II")).toBe(target + "#course-prices");
});

const guideGradeCases = [
  ["NY", "new-york", "wastewater-treatment", "us-ww-treatment", "3A"],
  ["NY", "new-york", "wastewater-collection", "us-ww-collection", "4"],
  ["NY", "new-york", "water-treatment", "ny-water-treatment", "IIA"],
  ["NY", "new-york", "water-distribution", "ny-water-distribution", "D"],
  ...["CT/connecticut", "MA/massachusetts", "ME/maine", "RI/rhode-island"].map(pair =>
    [...pair.split("/"), "wastewater-collection", "us-ww-collection", "III"]),
];

it.each(guideGradeCases)("keeps the %s %s %s choice through sign-in from exam details", (state, slug, stream, key, grade) => {
  const path = "/us/states/" + slug + "?stream=" + stream + "&grade=" + grade;
  for (const target of [path, path + "&usProduct=" + key]) {
    expect(signInHref(target + "&token=discard")).toBe("/account?next=" + encodeURIComponent(target));
    expect(safeCurrentDestination(safeCurrentDestination(target + "&state=" + state))).toBe(target);
  }
  for (const extra of ["country=CA", "province=BC", "state=MD", "editionGrade=I", "practice=course",
    "grade=" + grade, "stream=" + stream, "usProduct=wrong", "usProduct=" + key + "&usProduct=" + key,
    "lesson=one", "product=" + key, "course=extra"]) {
    expect(safeCurrentDestination(path + "&" + extra)).not.toContain("grade=");
  }
});

it.each(guideGradeCases)("restores the %s guide grade from %s only for its %s pass", (state, slug, stream, key, grade) => {
  const origin = "https://echelonpass.com";
  const back = (source: string) => individualCheckoutCancelPath(key, source, origin);
  const card = buildPricingHref(key, null, "country=US&state=" + state);
  const expected = card.replace("#course-prices", "&grade=" + grade + "#course-prices");
  const details = origin + "/us/states/" + slug + "?stream=" + stream + "&grade=" + grade;
  const catalog = origin + "/us/courses?state=" + state + "&stream=" + stream + "&grade=" + grade;
  expect(back(details + "&token=drop")).toBe(expected);
  expect(back(catalog + "&usProduct=" + key)).toBe(expected);
  for (const suffix of ["&grade=" + grade, "&country=CA", "&usProduct=other", "&stream=" + stream,
    "&state=ZZ", "&province=ON", "&product=" + key, "&lesson=one", "&editionGrade=I"]) {
    expect(back(details + suffix)).not.toContain("grade=");
  }
  expect(back(catalog.replace(origin, "https://unrelated.example.test"))).not.toContain("grade=");
  expect(back(catalog.replace("/us/courses?", "/dashboard?country=US&"))).not.toContain("grade=");
  expect(back(catalog.replace("grade=" + grade, "grade=invalid"))).not.toContain("grade=");
});

it.each(["course", "sample", "plan", "case", "equipment", "guide-1", "course&practice=sample"])(
  "does not take a New York cancellation grade from the %s activity", practice => {
    const origin = "https://echelonpass.com";
    const source = origin + "/us/courses?state=NY&stream=wastewater-treatment&grade=3A&practice=" + practice;
    expect(individualCheckoutCancelPath("us-ww-treatment", source, origin)).toBe(
      "/us/courses?state=NY&stream=wastewater-treatment&usProduct=us-ww-treatment#course-prices");
  },
);

describe("ambiguous grade links", () => {
  it.each([
    ["ME", "wastewater-collection", "II", "IV"],
    ["NY", "wastewater-treatment", "1", "1A"],
    ["NY", "water-distribution", "D", "C"],
  ])("keeps only an unambiguous %s %s grade after sign-in", (state, stream, grade, other) => {
    const base = "/us/courses?state=" + state + "&stream=" + stream;
    const single = base + "&grade=" + grade;
    expect(safeCurrentDestination(single)).toBe(single);
    for (const hint of [other, grade, ""]) {
      expect(safeCurrentDestination(single + "&editionGrade=" + hint)).toBe(base);
    }
  });

  it("rejects a second grade field on the way to the shared pass or back to study", () => {
    const study = "/us/wastewater/collection?state=ME&tab=practice";
    const query = "state=ME&stream=wastewater-collection&grade=II";
    expect(usCoursePassHref("us-ww-collection", query)).toContain("&grade=II");
    expect(safeCurrentDestination(study + "&grade=II")).toBe(study + "&grade=II");
    for (const hint of ["II", "IV"]) {
      expect(usCoursePassHref("us-ww-collection", query + "&editionGrade=" + hint))
        .toBe(usCoursePassHref("us-ww-collection", "state=ME"));
      expect(safeCurrentDestination(study + "&grade=II&editionGrade=" + hint)).toBe(study);
    }
  });
});

it.each(["plan", "course", "sample", "case", "equipment"])("ignores a conflicting New York grade during %s sign-in", practice => {
  const start = "/us/courses?state=NY&stream=wastewater-treatment";
  expect(safeCurrentDestination(start + "&grade=1&editionGrade=2&practice=" + practice)).toBe(start);
});

it("clears ambiguous grade fields in study links before the learner signs in", () => {
  const query = "state=NY&stream=wastewater-treatment&grade=1&editionGrade=1A";
  expect(nyPracticeQuery(new URLSearchParams(query + "&practice=sample"))).toBeUndefined();
  expect(readNYStudyPage(new URLSearchParams(query + "&practice=plan"))).toBeUndefined();
  expect(nyStudyChoice("NY", new URLSearchParams(query))).toBeUndefined();
  const local = "state=ME&stream=wastewater-collection&grade=II&editionGrade=III";
  expect(neweaGuideGrade("ME", new URLSearchParams(local))).toBeUndefined();
  for (const link of [guidePracticeHref(local), backToGuideHref(local)]) {
    const params = new URL(link, "https://example.test").searchParams;
    expect(params.get("state")).toBe("ME");
    expect(params.has("grade") || params.has("editionGrade")).toBe(false);
  }
});
