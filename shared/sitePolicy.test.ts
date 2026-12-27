import { getAllCourses } from "./courseRegistry";
import { describe, expect, it } from "vitest";
import { regionalDiscoverySearch, canonicalPage, checkoutOrigin, countryEntry, courseEmailOrigin, hostnameFromAuthority, isEmployerPath, marketingRegion, regionalRobots, siteForHostname } from "./sitePolicy";

describe("regional site policy", () => {
  for (const host of ["echeloninstitute.ca", "www.echeloninstitute.ca", "echelonpass.com", "www.echelonpass.com"]) {
    it(`preserves the exact verified checkout authority ${host}`, () => {
      expect(checkoutOrigin(host, host, `https://${host}`)).toBe(`https://${host}`);
      expect(checkoutOrigin(host, host + ":443", undefined)).toBe(`https://${host}`);
      expect(checkoutOrigin(host, host + ":444", undefined)).toBeNull();
      expect(checkoutOrigin(host, host, "https://evil.test")).toBeNull();
      expect(checkoutOrigin(host, host, ["https://" + host])).toBeNull();
    });
  }
  it.each(["echelonpass.com.evil.test", "evil.echelonpass.com", "echelonpass.com@evil.test", "echelonpass.com.", "echelonpass.com,evil.test", "echelonpass.com:444", "preview.manus.computer"])("never grants authority to %s", host => {
    expect(siteForHostname(host)).toBeUndefined();
    expect(checkoutOrigin(host, host, "https://echelonpass.com")).toBeNull();
  });
  it("rejects a different allowed origin, null and hostname/authority conflicts", () => {
    for (const origin of ["https://echeloninstitute.ca", "null", "http://echelonpass.com", "https://www.echelonpass.com"]) expect(checkoutOrigin("echelonpass.com", "echelonpass.com", origin)).toBeNull();
    expect(checkoutOrigin("echelonpass.com", "echeloninstitute.ca", undefined)).toBeNull();
    expect(checkoutOrigin("localhost", "localhost:3000", undefined, "http://localhost:3000")).toBe("http://localhost:3000");
    expect(checkoutOrigin("evil.test", "evil.test", undefined, "https://evil.test")).toBeNull();
  });
  it("accepts a public browser origin when production forwards requests under an internal host", () => {
    const internal = "app-123.internal.example";
    expect(checkoutOrigin(internal, internal, "https://echeloninstitute.ca", undefined, "https://echeloninstitute.ca")).toBe("https://echeloninstitute.ca");
    expect(checkoutOrigin(internal, internal, "https://echelonpass.com", undefined, "https://echeloninstitute.ca/")).toBe("https://echelonpass.com");
    expect(checkoutOrigin(internal, internal, "https://www.echeloninstitute.ca", undefined, "https://echeloninstitute.ca")).toBe("https://www.echeloninstitute.ca");
    // A foreign, missing, null or repeated Origin is still refused.
    for (const origin of ["https://evil.test", "null", "http://echeloninstitute.ca", undefined, ["https://echeloninstitute.ca"]] as const) {
      expect(checkoutOrigin(internal, internal, origin, undefined, "https://echeloninstitute.ca")).toBeNull();
    }
    // A deployment not configured as a public site (for example a preview) gets no authority.
    expect(checkoutOrigin("preview.manus.computer", "preview.manus.computer", "https://echelonpass.com", undefined, "https://preview.manus.computer")).toBeNull();
    // A request on a public host keeps the strict host and origin match.
    expect(checkoutOrigin("echelonpass.com", "echelonpass.com", "https://echeloninstitute.ca", undefined, "https://echeloninstitute.ca")).toBeNull();
  });
  it("selects presentation separately from canonical ownership", () => {
    expect(marketingRegion("echelonpass.com", "/formulas")).toBe("US");
    expect(marketingRegion("preview.test", "/")).toBe("CA");
    expect(marketingRegion("echeloninstitute.ca", "/us/states/texas")).toBe("US");
    for (const host of ["echelonpass.com", "www.echelonpass.com"]) {
      expect(canonicalPage(host, { indexable: true, path: "/" })?.href).toBe("https://echelonpass.com/");
      expect(canonicalPage(host, { indexable: true, path: "/teams" })?.href).toBe("https://echelonpass.com/us/teams");
      expect(canonicalPage(host, { indexable: true, path: "/formulas" })?.href).toBe("https://echeloninstitute.ca/formulas");
      expect(canonicalPage(host, { indexable: false, path: "/account" })).toBeNull();
      expect(regionalRobots(host)).toContain("Sitemap: https://echelonpass.com/sitemap.xml");
    }
    expect(canonicalPage("echeloninstitute.ca", { indexable: true, path: "/" })?.href).toBe("https://echeloninstitute.ca/");
    expect(canonicalPage("echeloninstitute.ca", { indexable: true, path: "/us" })?.href).toBe("https://echelonpass.com/");
  });
  it("assigns dedicated US course documents to the US origin on either host", () => {
    for (const course of getAllCourses().filter(item => ["us-state", "us-wpi"].includes(item.examFamily))) {
      for (const path of [`/courses/${course.courseKey}`, course.quizPath, course.mockExamPath, course.flashcardPath, course.formulaPath].filter((path): path is string => !!path)) {
        for (const host of ["echeloninstitute.ca", "echelonpass.com"]) expect(canonicalPage(host, { indexable: true, path })?.href).toBe(`https://echelonpass.com${path.split("?")[0]}`);
      }
    }
  });
  it("keeps country switches clean and employer-specific", () => {
    expect(hostnameFromAuthority("echelonpass.com:443")).toBe("echelonpass.com");
    expect(hostnameFromAuthority("evil.test")).toBeUndefined();
    expect(isEmployerPath("/Teams")).toBe(true);
    expect(countryEntry("US")).toBe("https://echelonpass.com/");
    expect(countryEntry("CA", true)).toBe("https://echeloninstitute.ca/partnerships");
    for (const path of ["/teams", "/team/login", "/us/teams", "/partnerships", "/municipal-solutions/#contact", "/course-pass/claim"]) expect(isEmployerPath(path)).toBe(true);
    for (const path of ["/teamwork", "/us/teams-evil", "/municipal-solutions-extra", "/courses", "/account"]) expect(isEmployerPath(path)).toBe(false);
    expect(courseEmailOrigin("us-state")).toBe("https://echelonpass.com");
    expect(courseEmailOrigin("western")).toBe("https://echeloninstitute.ca");
  });
  it("case-folds legacy US employer recovery and rejects nonstandard public ports", () => {
    expect(marketingRegion("echeloninstitute.ca", "/US/TEAMS/missing")).toBe("US");
    expect(hostnameFromAuthority("echelonpass.com:8443")).toBeUndefined();
  });

});

it("normalizes and allowlists regional discovery context", () => {
  expect(regionalDiscoverySearch("/us/states/texas/", "state=PA&stream=water-distribution&token=secret")).toBe("?state=TX&stream=water-distribution");
  expect(regionalDiscoverySearch("/", "state=TX&stream=water-distribution")).toBe("?state=TX&stream=water-distribution");
  expect(regionalDiscoverySearch("/", "state=bad&stream=bad&next=https://evil.test")).toBe("");
});

it("keeps independent filters without guessing among duplicate discovery parameters", () => {
  for (const path of ["/jobs", "/us/jobs", "/blog", "/us/blog"]) {
    expect(regionalDiscoverySearch(path, "state=TX&state=OR&stream=water-treatment")).toBe("?stream=water-treatment");
    expect(regionalDiscoverySearch(path, "state=TX&stream=water-treatment&stream=water-distribution")).toBe("?state=TX");
    expect(regionalDiscoverySearch(path + "?state=TX&state=TX&stream=water-treatment&stream=other")).toBe("");
  }
  expect(regionalDiscoverySearch("/us/states/texas", "state=OR&state=NV&stream=water-distribution"))
    .toBe("?state=TX&stream=water-distribution");
});
