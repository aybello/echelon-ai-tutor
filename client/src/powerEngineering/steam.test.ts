import { describe, expect, it } from "vitest";
import {
  MAX_SAT_KPA,
  MAX_SUPERHEAT_KPA,
  MIN_KPA,
  region1,
  region2,
  saturatedAtPressure,
  saturatedAtTemperature,
  superheated,
  type Properties,
} from "./steam";

// International Association for the Properties of Water and Steam, R7-97(2012).
// https://iapws.org/documents/release/IF97-Rev.download
// The release gives nine significant digits, including trailing zeroes.
function published(value: number) {
  return Number(value.toPrecision(9));
}

function checkRow({ v, h, u, s }: Properties, expected: number[]) {
  expect([v, h, u, s].map(published)).toEqual(expected);
}

describe("IAPWS-IF97 computer-program verification", () => {
  // T (K), p (MPa), v (m³/kg), h and u (kJ/kg), s (kJ/(kg·K)).
  // Use the regional equations to include the high-pressure reference points
  // outside the pilot's input range.
  it.each([
    [300, 3, 0.00100215168, 115.331273, 112.324818, 0.392294792],
    [300, 80, 0.000971180894, 184.142828, 106.448356, 0.368563852],
    [500, 3, 0.001202418, 975.542239, 971.934985, 2.58041912],
  ])("Table 5, liquid at %d K and %d MPa", (T, p, ...row) => {
    checkRow(region1(T, p), row);
  });

  it.each([
    [300, 0.0035, 39.4913866, 2549.91145, 2411.6916, 8.52238967],
    [700, 0.0035, 92.3015898, 3335.68375, 3012.62819, 10.1749996],
    [700, 30, 0.00542946619, 2631.49474, 2468.61076, 5.17540298],
  ])("Table 15, vapour at %d K and %d MPa", (T, p, ...row) => {
    checkRow(region2(T, p), row);
  });

  it.each([
    [300, 0.00353658941],
    [500, 2.63889776],
    [600, 12.3443146],
  ])("Table 35, saturation pressure at %d K", (T, p) => {
    expect(
      published(saturatedAtTemperature(T - 273.15).pressureKPa / 1000)
    ).toBe(p);
  });

  it.each([
    [0.1, 372.755919],
    [1, 453.035632],
    [10, 584.149488],
  ])("Table 36, saturation temperature at %d MPa", (p, T) => {
    expect(published(saturatedAtPressure(p * 1000).temperatureC + 273.15)).toBe(
      T
    );
  });

  it("reproduces the liquid reference state at the triple point, equations 8–10", () => {
    const { pressureKPa, liquid } = saturatedAtTemperature(0.01);
    expect(pressureKPa).toBeCloseTo(0.611657, 9);
    expect(liquid.h * 1000).toBeCloseTo(0.611783, 6);
    expect(liquid.u).toBeCloseTo(0, 8);
    expect(liquid.s).toBeCloseTo(0, 6);
  });
});

describe("steam table lookups in absolute kPa and °C", () => {
  it.each([0, 0.01, 100, 200, 350])("recovers both phases at %d °C", t => {
    const row = saturatedAtTemperature(t);
    const inverse = saturatedAtPressure(row.pressureKPa);
    expect(inverse.temperatureC).toBeCloseTo(t, 8);
    expect(inverse.liquid.h).toBeCloseTo(row.liquid.h, 7);
    expect(inverse.vapour.h).toBeCloseTo(row.vapour.h, 7);
    expect(row.liquid.v).toBeLessThan(row.vapour.v);
    expect(row.hfg).toBeGreaterThan(0);
    expect(row.hfg).toBe(row.vapour.h - row.liquid.h);
    for (const phase of [row.liquid, row.vapour]) {
      expect(phase.u + row.pressureKPa * phase.v).toBeCloseTo(phase.h, 8);
    }
  });

  it("converts the learner's superheated inputs to Table 15 units", () => {
    checkRow(
      superheated(3.5, 26.85),
      [39.4913866, 2549.91145, 2411.6916, 8.52238967]
    );
  });

  it("stays within Regions 1 and 2 at the endpoints", () => {
    expect(MIN_KPA).toBeCloseTo(0.611213, 6);
    expect(MAX_SAT_KPA).toBeCloseTo(16529.1643, 4);
    expect(MAX_SUPERHEAT_KPA).toBe(16000);
    expect(superheated(16000, 800).h).toBeGreaterThan(
      saturatedAtPressure(16000).vapour.h
    );
    expect(() => superheated(16000.01, 800)).toThrow(RangeError);
    expect(() => superheated(1000, 800.01)).toThrow(RangeError);
  });

  it("rejects compressed water and saturation in superheated mode", () => {
    const { pressureKPa } = saturatedAtTemperature(100);
    expect(() => superheated(pressureKPa, 99)).toThrow(RangeError);
    expect(() => superheated(pressureKPa, 100)).toThrow(RangeError);
    expect(superheated(pressureKPa, 100.01).v).toBeGreaterThan(0);
  });

  it.each([NaN, Infinity, -Infinity, 0, 0.611, MAX_SAT_KPA + 0.001])(
    "rejects %s kPa",
    p => {
      expect(() => saturatedAtPressure(p)).toThrow(RangeError);
      expect(() => superheated(p, 500)).toThrow(RangeError);
    }
  );

  it.each([NaN, Infinity, -Infinity, -0.01, 350.01])(
    "rejects a saturation input of %s °C",
    t => {
      expect(() => saturatedAtTemperature(t)).toThrow(RangeError);
      if (!Number.isFinite(t))
        expect(() => superheated(1000, t)).toThrow(RangeError);
    }
  );
});
