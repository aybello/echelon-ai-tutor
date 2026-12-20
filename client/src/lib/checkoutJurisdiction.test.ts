import { afterEach, describe, expect, it, vi } from "vitest";
import { PROVINCE_STORAGE_KEY } from "@/hooks/useProvince";
import { readCheckoutJurisdiction, readIndividualCheckoutContext, studyRouteJurisdiction } from "./checkoutJurisdiction";
import { getAllCourses } from "@shared/courseRegistry";

describe("readCheckoutJurisdiction", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("prefers a valid route province over the saved preference", () => {
    expect(readCheckoutJurisdiction("province=BC", "ns")).toBe("BC");
  });

  it("uses the saved Nova Scotia province for a bookmarked or direct route", () => {
    expect(readCheckoutJurisdiction("", "ns")).toBe("NS");
  });

  it("reads Nova Scotia from the same localStorage key written by useProvince", () => {
    vi.stubGlobal("window", { localStorage: { getItem: vi.fn((key: string) => key === PROVINCE_STORAGE_KEY ? "ns" : null) } });
    expect(readCheckoutJurisdiction("")).toBe("NS");
  });

  it("ignores malformed route and stored province values", () => {
    expect(readCheckoutJurisdiction("province=XX", "invalid")).toBeUndefined();
  });
});

describe("individual US checkout jurisdiction", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(["echelonpass.com", "www.echelonpass.com:443"])("lets dedicated US study tools open despite stale NS on %s", host => {
    vi.stubGlobal("window", { location: { host }, localStorage: { getItem: () => "ns" } });
    const courses = getAllCourses().filter(c => c.isActive && (c.examFamily === "us-state" || c.examFamily === "us-wpi"));
    expect(courses.length).toBeGreaterThan(100);
    for (const course of courses) {
      expect(readIndividualCheckoutContext("", course.examFamily)).toEqual({ isUSStudy: true, jurisdiction: undefined });
      const signed = course.quizPath.startsWith("/us/wastewater/");
      if (signed) expect(course.formulaPath).toBeNull();
      else expect(course.formulaPath).toBeTruthy();
      const tools = [course.quizPath, course.mockExamPath, course.flashcardPath, signed ? course.quizPath + "?tab=games" : course.formulaPath];
      for (const path of tools) {
        expect(studyRouteJurisdiction(path!, "", "ns", host), path!).toBeUndefined();
        expect(studyRouteJurisdiction(path!, "country=US&province=NS", "ns", host)).toBe("NS");
      }
    }
  });

  it.each(["echeloninstitute.ca", "echelonpass.com.invalid", "echelonpass.com:8080", undefined])("keeps NS on %s despite a US hint", host => {
    vi.stubGlobal("window", { location: { host }, localStorage: { getItem: () => "ns" } });
    expect(studyRouteJurisdiction("/us/practice/tx-water-a", "country=US", "ns", host)).toBe("NS");
    expect(readIndividualCheckoutContext("country=US", "us-state").jurisdiction).toBe("NS");
  });

  it("never lets US display context defeat an explicit NS selection or a shared course ceiling", () => {
    const host = "echelonpass.com";
    vi.stubGlobal("window", { location: { host }, localStorage: { getItem: () => "ns" } });
    for (const key of ["wpi-class4-water-dist", "wpi-class4-water-coll"]) {
      expect(studyRouteJurisdiction(`/${key}`, "country=US", "ns", host)).toBe("NS");
      expect(readIndividualCheckoutContext("country=US&product=wpi-class2-water", "western", key).jurisdiction).toBe("NS");
    }
    for (const search of ["province=NS&country=US", "country=US&province=BC&province=ns"]) {
      expect(readIndividualCheckoutContext(search, "us-state")).toEqual({ isUSStudy: false, jurisdiction: "NS" });
    }
  });

  it("keeps Canadian province restrictions in Canadian flows", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "ns" } });
    expect(readIndividualCheckoutContext("", "western")).toEqual({ isUSStudy: false, jurisdiction: "NS" });
    expect(readIndividualCheckoutContext("country=US", "ontario")).toEqual({ isUSStudy: false, jurisdiction: "NS" });
  });
});
