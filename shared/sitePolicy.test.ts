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
        for (const host of ["echeloninstitute.ca", "echelonpass.com"]) expect(canonicalPage(host, { indexable: true, path })?.href).toBe(`https://echelonpass.com${path}`);
      }
    }
  });
  it("keeps country switches clean and employer-specific", () => {
    expect(hostnameFromAuthority("echelonpass.com:443")).toBe("echelonpass.com");
    expect(hostnameFromAuthority("evil.test")).toBeUndefined();
    expect(isEmployerPath("/Teams")).toBe(true);
    expect(countryEntry("US")).toBe("https://echelonpass.com/");
    expect(countryEntry("CA", true)).toBe("https://echeloninstitute.ca/partnerships");
    for (const path of ["/teams", "/team/login", "/us/teams", "/partnerships", "/course-pass/claim"]) expect(isEmployerPath(path)).toBe(true);
    for (const path of ["/teamwork", "/us/teams-evil", "/courses", "/account"]) expect(isEmployerPath(path)).toBe(false);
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
