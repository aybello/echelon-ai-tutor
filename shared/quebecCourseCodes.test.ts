import { describe, expect, it } from "vitest";
import { frenchCodeList, quebecCourseCodes } from "./quebecCourseCodes";
import { getCourseByKey } from "./courseRegistry";

describe("Quebec course codes", () => {
  it("reads the certificate codes of the live Quebec courses", () => {
    expect(quebecCourseCodes()).toEqual(expect.arrayContaining(["OPA", "ORD"]));
    expect(quebecCourseCodes([getCourseByKey("qc-opa")!])).toEqual(["OPA"]);
  });
  it("skips inactive courses", () => {
    expect(quebecCourseCodes([{ ...getCourseByKey("qc-opa")!, isActive: false }])).toEqual([]);
  });
  it("lists codes in French and switches to a count when long", () => {
    expect(frenchCodeList([])).toBe("");
    expect(frenchCodeList(["OPA"])).toBe("OPA");
    expect(frenchCodeList(["OPA", "ORD"])).toBe("OPA et ORD");
    expect(frenchCodeList(["OPA", "ORD", "OST"])).toBe("OPA, ORD et OST");
    expect(frenchCodeList(["A", "B", "C", "D", "E"])).toBe("5 certificats");
  });
});
