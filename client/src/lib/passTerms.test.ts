import { describe, expect, it, vi } from "vitest";
import { getUnlockedExamTypes } from "@shared/products";

vi.mock("@/lib/trpc", () => ({ trpc: {} }));
import { accessEndByCourse, endedPassFor, endedPasses, passDate, passDaysLeft, type PassTerm } from "./passTerms";

const active = (productKey: string, endsAt: string | null): PassTerm => ({ productKey, endsAt, state: "active" });
const ended = (productKey: string, endsAt: string): PassTerm => ({ productKey, endsAt, state: "ended" });

describe("pass terms on the account page", () => {
  it("writes the end date in the reader's language", () => {
    expect(passDate("2027-03-03T12:00:00Z")).toBe("March 3, 2027");
    expect(passDate("2027-03-03T12:00:00Z", true)).toBe("3 mars 2027");
  });

  it("counts whole days left and never goes below zero", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    expect(passDaysLeft("2026-12-29T13:00:00Z", now)).toBe(1);
    expect(passDaysLeft("2027-01-18T12:00:00Z", now)).toBe(20);
    expect(passDaysLeft("2026-12-01T12:00:00Z", now)).toBe(0);
  });

  it("gives each course the end date of the pass that opens it", () => {
    const ends = accessEndByCourse([active("class1-water", "2027-03-03T00:00:00Z"), active("oit", null), ended("wqa", "2026-01-01T00:00:00Z")]);
    expect(ends.get("class1-water")).toEqual(new Date("2027-03-03T00:00:00Z"));
    expect(ends.get("oit")).toBeNull();
    expect(ends.has("wqa")).toBe(false);
  });

  it("keeps the later date and lets a pass with no end date win", () => {
    expect(accessEndByCourse([active("oit", "2027-01-01T00:00:00Z"), active("oit", "2027-06-01T00:00:00Z")]).get("oit"))
      .toEqual(new Date("2027-06-01T00:00:00Z"));
    expect(accessEndByCourse([active("oit", null), active("oit", "2027-06-01T00:00:00Z")]).get("oit")).toBeNull();
  });

  it("lists an ended pass only while its course is closed", () => {
    const passes = [ended("oit", "2026-12-24T00:00:00Z"), ended("class1-water", "2026-12-01T00:00:00Z")];
    expect(endedPasses(passes, []).map(pass => pass.productKey)).toEqual(["oit", "class1-water"]);
    expect(endedPasses(passes, ["oit"]).map(pass => pass.productKey)).toEqual(["class1-water"]);
    expect(endedPasses([active("oit", "2027-01-01T00:00:00Z")], [])).toEqual([]);
  });
});

describe("bundles sold before individual passes", () => {
  const water = ["class1-water", "class2-water", "class3-water", "class4-water"];
  const soon = "2027-01-08T00:00:00Z";
  const later = "2027-09-01T00:00:00Z";

  it("does not show an expiry for a course a permanent bundle keeps open", () => {
    const ends = accessEndByCourse([active("bundle-water", null), active("class1-water", soon)]);
    for (const course of water) expect(ends.get(course), course).toBeNull();
    // The order the purchases come back in must not matter.
    expect(accessEndByCourse([active("class1-water", soon), active("bundle-water", null)]).get("class1-water")).toBeNull();
  });

  it("uses whichever ends later, the bundle or the single pass", () => {
    const bundleLast = accessEndByCourse([active("class1-water", soon), active("bundle-water", later)]);
    expect(bundleLast.get("class1-water")).toEqual(new Date(later));
    expect(bundleLast.get("class4-water")).toEqual(new Date(later));
    const passLast = accessEndByCourse([active("bundle-water", soon), active("class1-water", later)]);
    expect(passLast.get("class1-water")).toEqual(new Date(later));
    expect(passLast.get("class4-water")).toEqual(new Date(soon));
  });

  it("hides an ended bundle once every course in it is open separately, and not before", () => {
    const bundle = [ended("bundle-water", "2026-06-15T00:00:00Z")];
    expect(endedPasses(bundle, water)).toEqual([]);
    expect(endedPasses(bundle, water.slice(1))).toEqual(bundle);
    expect(endedPasses(bundle, [])).toEqual(bundle);
  });

  it("hides an ended single pass while an active bundle keeps its course open", () => {
    expect(endedPasses([ended("class1-water", "2026-06-15T00:00:00Z"), active("bundle-water", later)], water)).toEqual([]);
  });

  it.each(["bundle-water", "bundle-wastewater", "bundle-all-access"])("reads the courses in %s from the same list that opens them", key => {
    const courses = getUnlockedExamTypes(key);
    expect(courses.length).toBeGreaterThan(3);
    expect([...accessEndByCourse([active(key, soon)]).keys()].sort()).toEqual([...courses].sort());
    expect(endedPasses([ended(key, "2026-06-15T00:00:00Z")], courses)).toEqual([]);
  });

  it("tells a learner at the paywall about the ended pass that used to open the course", () => {
    const passes = [ended("class1-water", "2026-01-02T00:00:00Z"), ended("bundle-water", "2026-06-15T00:00:00Z"), ended("oit", "2026-07-01T00:00:00Z")];
    expect(endedPassFor(passes, "class1-water")?.productKey).toBe("bundle-water");
    expect(endedPassFor([...passes].reverse(), "class1-water")?.productKey).toBe("bundle-water");
    expect(endedPassFor([ended("bundle-water", "2026-01-02T00:00:00Z"), ended("class1-water", "2026-06-15T00:00:00Z")], "class1-water")?.productKey).toBe("class1-water");
    expect(endedPassFor(passes, "class1-ww")).toBeUndefined();
    expect(endedPassFor([active("class1-water", soon)], "class1-water")).toBeUndefined();
  });
});

describe("courses a team or subscription also opens", () => {
  it("gives no end date, because the learner's own pass does not decide it", () => {
    const passes = [active("class1-water", "2027-01-08T00:00:00Z"), active("oit", "2027-01-08T00:00:00Z")];
    const ends = accessEndByCourse(passes, ["class1-water"]);
    expect(ends.has("class1-water")).toBe(false);
    expect(ends.get("oit")).toEqual(new Date("2027-01-08T00:00:00Z"));
  });
});
