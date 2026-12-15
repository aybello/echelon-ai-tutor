import { describe, expect, it } from "vitest";
import { FINDER_PROVINCES, getFinderCourses, getFinderTrackLabel } from "./courseFinder";

describe("Nova Scotia course finder", () => {
  it("offers Nova Scotia and only the published treatment and network class ranges", () => {
    expect(FINDER_PROVINCES).toContainEqual({ id: "ns", label: "Nova Scotia" });
    for (const track of ["water-treatment", "wastewater-treatment"]) {
      const courses = getFinderCourses("ns", track);
      expect(courses.map(course => course.classLevel)).toEqual([1, 2, 3, 4]);
      expect(courses.every(course => course.examFamily === "western")).toBe(true);
    }
    for (const track of ["water-distribution", "wastewater-collection"]) {
      expect(getFinderCourses("ns", track).map(course => course.classLevel)).toEqual([1, 2, 3]);
      expect(getFinderCourses("bc", track).map(course => course.classLevel)).toEqual([1, 2, 3, 4]);
    }
  });
  it("does not repurpose Ontario OIT, WQA or electrician preparation", () => {
    for (const track of ["oit", "water-quality", "construction-electrician", "unknown"]) {
      expect(getFinderCourses("ns", track)).toEqual([]);
    }
    expect(getFinderCourses("on", "water-treatment")[0].courseKey).toBe("oit");
    expect(getFinderTrackLabel("ns", "water-distribution")).toBe("Water distribution");
    expect(getFinderTrackLabel("on", "water-distribution")).toBe("Water distribution and supply");
    expect(getFinderCourses("unknown", "water-treatment")).toEqual([]);
  });
});

// Region and track matching must stay grounded in the existing routing policy.
import { getUSFinderCourses } from "./courseFinder";
import { US_STATE_NAMES } from "../../../shared/usStateNames";
import { getStateByCode, matchedUSCourses, independentUSPracticeCourses, usCourseHref, US_STREAMS } from "../../../shared/usExamRouting";

describe("US homepage course finder", () => {
  it("uses exact active regional course identities for every state and system", () => {
    for (const state of US_STATE_NAMES) {
      const config = getStateByCode(state.code)!;
      for (const stream of US_STREAMS) {
        const expected = [...new Map([...matchedUSCourses(config, stream.key), ...independentUSPracticeCourses(config, stream.key)]
          .filter(course => course.isActive && usCourseHref(course, "practice", state.code))
          .map(course => [course.courseKey, course])).values()];
        const actual = getUSFinderCourses(state.code, stream.key);
        expect(actual.map(course => course.courseKey).sort(), `${state.code}/${stream.key}`).toEqual(expected.map(course => course.courseKey).sort());
        expect(new Set(actual.map(course => course.courseKey)).size).toBe(actual.length);
        for (const course of actual) {
          const href = new URL(usCourseHref(course, "practice", state.code)!, "https://finder.echelon.test");
          expect(href.pathname).toBe(course.quizPath);
          expect(href.searchParams.get("country")).toBe("US");
          expect(href.searchParams.get("state")).toBe(state.code);
          expect(href.searchParams.has("province")).toBe(false);
        }
      }
    }
  });
  it("does not fall back to a different region or unsupported system", () => {
    for (const state of ["", "invalid", "ON"]) expect(getUSFinderCourses(state, "water-treatment")).toEqual([]);
    for (const stream of ["", "unknown", "water-quality", "oit"]) expect(getUSFinderCourses("CA", stream)).toEqual([]);
    expect(getUSFinderCourses("CA", "water-treatment").some(course => course.courseKey === "ca-water-treatment-t1")).toBe(true);
    expect(getUSFinderCourses("PA", "water-distribution").some(course => course.courseKey === "pa-class-e-water-distribution")).toBe(true);
    expect(getUSFinderCourses("TX", "water-treatment").some(course => course.courseKey === "us-texas-class-d-water")).toBe(true);
  });
});

describe("Québec in the course finder", () => {
  it("lists Québec and only its own active French certificates", () => {
    expect(FINDER_PROVINCES).toContainEqual({ id: "qc", label: "Québec" });
    const courses = getFinderCourses("qc", "water-distribution");
    expect(courses.map(course => course.courseKey).sort()).toEqual(["qc-opa", "qc-ord"]);
    expect(courses.every(course => course.examFamily === "qc-state" && course.isActive)).toBe(true);
    for (const track of ["water-treatment", "wastewater-treatment", "wastewater-collection", "water-quality"]) {
      expect(getFinderCourses("qc", track)).toEqual([]);
    }
    // Quebec courses never appear under another province.
    for (const province of ["on", "bc", "ab", "sk", "mb", "ns"]) {
      expect(getFinderCourses(province, "water-distribution").some(course => course.examFamily === "qc-state")).toBe(false);
    }
  });
});
