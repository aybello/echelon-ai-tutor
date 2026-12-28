import { afterEach, describe, expect, it, vi } from "vitest";
import { FINDER_FR, FINDER_PROVINCES, getFinderCourses, getFinderLevelLabel, getFinderTrackLabel, getUSFinderCourses, resolveUSFinder, usStateHasNoCourses } from "./courseFinder";
import { US_STATE_NAMES } from "../../../shared/usStateNames";
import { getStateByCode, matchedUSCourses, independentUSPracticeCourses, usCourseHref, US_STREAMS } from "../../../shared/usExamRouting";
import { usCoursePassHref } from "../../../shared/funnelNavigation";

describe("Ontario certificate labels", () => {
  it("names the limited-system certificate instead of labelling it OIT", () => {
    const courses = getFinderCourses("on", "water-treatment");
    const limited = courses.find(course => course.courseKey === "limited-surface-water")!;
    expect(getFinderLevelLabel(limited)).toBe("Limited System Surface Water");
    expect(limited.quizPath).toBe("/limited-surface-water");
    const labels = courses.map(getFinderLevelLabel);
    expect(labels.filter(label => label === "Operator-in-Training (OIT)")).toHaveLength(1);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("preserves both actual OIT course labels and ordinary class labels", () => {
    for (const [track, key] of [["water-treatment", "oit"], ["wastewater-treatment", "oit-ww"]]) {
      const course = getFinderCourses("on", track).find(course => course.courseKey === key)!;
      expect(getFinderLevelLabel(course)).toBe("Operator-in-Training (OIT)");
    }
    for (const course of getFinderCourses("on", "water-treatment").filter(course => course.classLevel > 0)) {
      expect(getFinderLevelLabel(course)).toBe(`Class ${course.classLevel}`);
    }
  });

  it("provides a distinct French label for the limited-system certificate", () => {
    expect(FINDER_FR["Limited System Surface Water"]).toBe("Réseau limité d’eau de surface");
    expect(FINDER_FR["Operator-in-Training (OIT)"]).toBe("Opérateur en formation (OIT)");
  });
});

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
    for (const track of ["oit", "water-quality", "construction-electrician", "unknown"]) expect(getFinderCourses("ns", track)).toEqual([]);
    expect(getFinderCourses("on", "water-treatment")[0].courseKey).toBe("oit");
    expect(getFinderTrackLabel("ns", "water-distribution")).toBe("Water distribution");
    expect(getFinderTrackLabel("on", "water-distribution")).toBe("Water distribution and supply");
    expect(getFinderCourses("unknown", "water-treatment")).toEqual([]);
  });
});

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
    expect(courses.map(course => course.courseKey).sort()).toEqual(["qc-ocare", "qc-ocare-uv", "qc-odci", "qc-opa", "qc-ord"]);
    expect(courses.every(course => course.examFamily === "qc-state" && course.isActive)).toBe(true);
    expect(getFinderCourses("qc", "water-treatment").map(course => course.courseKey).sort())
      .toEqual(["qc-oschv", "qc-ost", "qc-otufd", "qc-otund", "qc-ouca"]);
    for (const track of ["wastewater-treatment", "wastewater-collection", "water-quality"]) expect(getFinderCourses("qc", track)).toEqual([]);
    for (const province of ["on", "bc", "ab", "sk", "mb", "ns"]) expect(getFinderCourses(province, "water-distribution").some(course => course.examFamily === "qc-state")).toBe(false);
  });
});

describe("US course finder outcomes", () => {
  const outcomes = () => US_STATE_NAMES.flatMap(state => US_STREAMS.map(stream => ({ state: state.code, stream: stream.key, result: resolveUSFinder(state.code, stream.key) })));
  afterEach(() => vi.useRealTimers());

  it("covers every state and system with exactly one of single, several or none", () => {
    // Pinned before Missouri's January 1, 2027 WPI switch so the counts do not move with the clock.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
    const all = outcomes();
    expect(all).toHaveLength(US_STATE_NAMES.length * US_STREAMS.length);
    for (const { state, stream, result } of all) {
      const n = getUSFinderCourses(state, stream).length;
      expect(result.kind, `${state}/${stream}`).toBe(n === 0 ? "none" : n === 1 ? "single" : "several");
    }
    const counts = { single: 0, several: 0, none: 0 } as Record<string, number>;
    for (const { result } of all) counts[result.kind]++;
    expect(counts).toEqual({ single: 123, several: 42, none: 35 });
  });

  it("gains Missouri's crosswalked WPI courses once the January 1, 2027 switch passes", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-02T12:00:00Z"));
    const counts = { single: 0, several: 0, none: 0 } as Record<string, number>;
    for (const { result } of outcomes()) counts[result.kind]++;
    expect(counts).toEqual({ single: 120, several: 45, none: 35 });
  });

  it("answers a one-course result directly, without a level choice", () => {
    for (const { state, stream, result } of outcomes()) {
      if (result.kind !== "single") continue;
      expect(result.course.courseKey, `${state}/${stream}`).toBe(getUSFinderCourses(state, stream)[0].courseKey);
    }
  });

  it("requires an explicit, valid level when there are several", () => {
    for (const { state, stream, result } of outcomes()) {
      if (result.kind !== "several") continue;
      expect(result.course, `${state}/${stream}`).toBeUndefined();
      const chosen = result.courses[result.courses.length - 1];
      expect(resolveUSFinder(state, stream, chosen.courseKey).course?.courseKey).toBe(chosen.courseKey);
      expect(resolveUSFinder(state, stream, "pa-class-e-water-distribution").course?.courseKey ?? null)
        .toBe(result.courses.some(course => course.courseKey === "pa-class-e-water-distribution") ? "pa-class-e-water-distribution" : null);
      expect(resolveUSFinder(state, stream, "not-a-course").course).toBeUndefined();
    }
  });

  it("never offers another state's course when nothing matches", () => {
    for (const { result } of outcomes()) if (result.kind === "none") expect(result.courses).toEqual([]);
    expect(resolveUSFinder("", "water-treatment").kind).toBe("incomplete");
    expect(resolveUSFinder("TX", "").kind).toBe("incomplete");
    expect(resolveUSFinder("TX", "water-quality").kind).toBe("incomplete");
    expect(US_STATE_NAMES.filter(state => usStateHasNoCourses(state.code)).map(state => state.code).sort()).toEqual(US_STATE_NAMES.filter(state => US_STREAMS.every(stream => getUSFinderCourses(state.code, stream.key).length === 0)).map(state => state.code).sort());
    expect(usStateHasNoCourses("TX")).toBe(false);
    expect(usStateHasNoCourses("ON")).toBe(false);
  });

  it("sends 'View access plans' for a released course to that exact course pass", () => {
    for (const { state, result } of outcomes()) for (const course of result.courses) {
      const href = usCoursePassHref(course.courseKey, `?country=US&state=${state}`);
      if (!href) continue;
      const url = new URL(href, "https://finder.echelon.test");
      expect(url.pathname).toBe("/us/courses");
      expect(url.hash).toBe("#course-prices");
      expect(url.searchParams.get("usProduct")).toBe(course.courseKey);
    }
  });
});
