import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", () => ({ trpc: {} }));
import { accessEndByCourse, endedPasses, passDate, passDaysLeft, type PassTerm } from "./passTerms";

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
