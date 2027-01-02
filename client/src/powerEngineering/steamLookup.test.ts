import { describe, expect, it } from "vitest";
import { lookup, readNumber } from "./steamLookup";

describe("Steam table input and interpolation", () => {
  it.each(["", "1e3", "12,3.0", "NaN", "-4", "0x10", "32 kPa", "21 000"])(
    "rejects malformed fields (%s)",
    v => expect(() => readNumber(v)).toThrow(RangeError)
  );
  it("recognizes decimal commas and uses absolute pressure", () => {
    const state = lookup("pressure", "101,325", "");
    expect(state.sat.temperatureC).toBeCloseTo(99.9743, 3);
    expect(state.sample?.left.x).toBe(100);
    expect(state.sample?.right.x).toBe(110);
    expect(state.sample?.fraction).toBeCloseTo(0.1325, 5);
  });
  it("does not interpolate on grid lines", () => {
    for (const p of ["1.2", "1.7"])
      expect(lookup("pressure", p, "").sample).toBeNull();
    expect(lookup("temperature", "", "100").sample).toBeNull();
    expect(lookup("superheated", "200", "800").sample).toBeNull();
  });
  it("cuts a superheat interval off at the saturation curve", () => {
    const result = lookup("superheated", "1050", "183");
    expect(result.sample?.left.x).toBe(result.sat.temperatureC);
    expect(result.sample?.left.h).toBe(result.sat.vapour.h);
    expect(result.sample?.right.x).toBe(185);
    expect(result.sample?.estimate).toBeCloseTo(result.vapour.h, 0);
  });
  it("accepts a superheated interval within roundoff of a saturation row", () => {
    const state = lookup("superheated", "101.41797792", "101");
    expect(state.sample?.left.h).toBe(state.sat.vapour.h);
  });
  it("holds pressure constant in superheat and uses the right interpolation axis", () => {
    const a = lookup("superheated", "1000", "301");
    expect(a.sample!.fraction).toBe(0.2);
    expect(a.sample!.estimate).toBeCloseTo(
      0.8 * lookup("superheated", "1000", "300").vapour.h +
        0.2 * lookup("superheated", "1000", "305").vapour.h,
      10
    );
  });
  it.each([
    ["pressure", "0", ""],
    ["pressure", "16530", ""],
    ["superheated", "800", "100"],
    ["superheated", "16001", "750"],
    ["superheated", "100", "801"],
    ["temperature", "", "351"],
  ] as const)("does not extrapolate %s %s %s", (mode, p, t) => {
    expect(() => lookup(mode, p, t)).toThrow(RangeError);
  });
});
