import { describe, it, expect } from "vitest";
import { stationStart, jarDose } from "./handoff";
import { defaults, calculate } from "@shared/dosing";
import { guideNavigation } from "@/lib/guideNavigation";
describe("bench to dosing simulator", () => {
  it("uses a dry-equivalent target and liquid alum assay, preserving the study context only", () => {
    const { link } = guideNavigation(
      "country=US&state=NY&token=no",
      "echelonpass.com"
    );
    const href = link("/chem-calc", true, "alum") + "&jarDose=51";
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("state")).toBe("NY");
    expect(params.has("token")).toBe(false);
    const s = stationStart("alum", params);
    expect(s).toEqual({ ...defaults("alum"), dose: 51 });
    expect(calculate(s).active).toBeCloseTo(510);
    expect(stationStart("lime", params)).toEqual(defaults("lime"));
  });
  it.each([
    "0",
    "3.1",
    "09",
    "81",
    "77",
    "12e0",
    "3&jarDose=3",
    "3&step=alum",
    "-6",
    "",
  ])("rejects %s", v => {
    expect(jarDose(new URLSearchParams("step=alum&jarDose=" + v))).toBeNull();
  });
});
