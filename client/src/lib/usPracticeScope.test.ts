import { describe, expect, it } from "vitest";
import { sharedUSCourses } from "@shared/usExamRouting";
import { usPracticeScope } from "./usPracticeScope";

describe("shared WPI fresh practice", () => {
  const ca = "echeloninstitute.ca", us = "www.echelonpass.com";
  const bank = "wpi-class2-water";
  it("recognizes every shared WPI course and database key, including collection aliases", () => {
    const shared = sharedUSCourses().filter(course => course.examFamily === "western");
    expect(shared).toHaveLength(14);
    for (const { courseKey, questionBankKey } of shared) {
      for (const key of [courseKey, questionBankKey]) {
        expect(usPracticeScope(key, "?country=US&state=OR", ca)).toBe(true);
        expect(usPracticeScope(key, "", us)).toBe(true);
        expect(usPracticeScope(key, "", ca)).toBeUndefined();
      }
    }
  });
  it("respects Canadian selections on the US site and ignores a stale state alone on the Canadian site", () => {
    for (const search of ["province=BC", "country=CA", "country=US&state=WA&province=NS"]) {
      expect(usPracticeScope(bank, search, us)).toBeUndefined();
    }
    expect(usPracticeScope(bank, "state=WA", ca)).toBeUndefined();
    expect(usPracticeScope(bank, "", "echelonpass.com.example")).toBeUndefined();
  });
  it("leaves dedicated banks and unknown inputs alone", () => {
    for (const key of ["class2-water", "wpi-class1-water", "wpi-class1-water-dist", "us-class1-water", "us-class1-water-dist", "us-ww-treatment", "wpi-class99-water", ""]) {
      expect(usPracticeScope(key, "country=US", us)).toBeUndefined();
    }
  });
  it("lets Quick 10 resolve an unspecified focus on the server", () => {
    expect(usPracticeScope(undefined, "", us)).toBe(true);
    expect(usPracticeScope(undefined, "", ca)).toBeUndefined();
  });
});
