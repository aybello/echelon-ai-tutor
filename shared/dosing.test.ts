import { describe, expect, it } from "vitest";
import {
  calculate,
  defaults,
  drawdown,
  products,
  type Settings,
} from "./dosing";

const chlorine = (patch: Partial<Settings> = {}) =>
  calculate({ ...defaults("chlorine"), ...patch });

describe("Simulated chemical feed station", () => {
  it("starts with a flow-paced 25 kg/day available chlorine example", () => {
    const c = chlorine();
    expect(c.active).toBe(25);
    expect(c.concentration).toBe(150);
    expect(c.required * 24).toBeCloseTo(166.666667);
    expect(c.speed).toBeCloseTo(46.296296);
    expect(c.feed).toBeCloseTo(6.944444);
    expect(c.delivered).toBeCloseTo(2.5);
    expect(c.remaining).toBeCloseTo(108);
    expect(c.limited).toBe(false);
  });

  it.each([
    ["chlorine", 25, 150],
    ["alum", 300, 638.4],
    ["lime", 148, 106],
    ["fluoride", 6, 280.6],
    ["polymer", 5, 5],
  ] as const)("balances active mass for %s", (chemical, kgDay, gramsLitre) => {
    const s = defaults(chemical);
    const reading = calculate(s);
    expect(reading.active).toBeCloseTo(kgDay);
    expect(reading.concentration).toBeCloseTo(gramsLitre);
    expect(reading.required).toBeLessThan(products[chemical].capacity);
    expect(reading.feed * 24 * gramsLitre).toBeCloseTo(kgDay * 1000);
    expect(reading.delivered).toBeCloseTo(s.dose);
  });

  it("scales with water flow in Auto and holds pump command in Manual", () => {
    const base = chlorine();
    const half = chlorine({ flow: 5000 });
    expect(half.speed).toBeCloseTo(base.speed / 2);
    expect(half.delivered).toBeCloseTo(base.delivered);
    const manual = chlorine({ mode: "manual", manual: base.speed, flow: 5000 });
    expect(manual.feed).toBeCloseTo(base.feed);
    expect(manual.delivered).toBeCloseTo(5);
    expect(manual.limited).toBe(false);
  });

  it("keeps required delivery distinct from the saturated pump output", () => {
    const atLimit = chlorine({ dose: 5.4 });
    expect(atLimit.speed).toBeCloseTo(100);
    expect(atLimit.limited).toBe(false);
    const aboveLimit = chlorine({ dose: 10.8 });
    expect(aboveLimit.required).toBeCloseTo(30);
    expect(aboveLimit.feed).toBe(15);
    expect(aboveLimit.delivered).toBeCloseTo(5.4);
    expect(aboveLimit.limited).toBe(true);
    expect(chlorine({ mode: "manual", manual: 120 }).speed).toBe(100);
    expect(chlorine({ mode: "manual", manual: -1 }).speed).toBe(0);
  });

  it("changes volume when a known strength changes, but loses dose for unreported weak stock", () => {
    const base = chlorine();
    const declared = chlorine({ strength: 6.25 });
    expect(declared.feed).toBeCloseTo(2 * base.feed);
    expect(declared.delivered).toBeCloseTo(base.delivered);
    const weak = chlorine({ fault: "weak" });
    expect(weak.feed).toBe(base.feed);
    expect(weak.remaining).toBe(base.remaining);
    expect(weak.pressure).toBe(base.pressure);
    expect(weak.delivered).toBeCloseTo(1.875);
  });

  it("distinguishes low suction delivery, blocked discharge and an empty tank", () => {
    const base = chlorine();
    const air = chlorine({ fault: "air" });
    const block = chlorine({ fault: "block" });
    expect(air.speed).toBe(base.speed);
    expect(air.feed).toBeCloseTo(0.35 * base.feed);
    expect(air.delivered).toBeCloseTo(0.875);
    expect(air.pressure).toBeLessThan(base.pressure);
    expect(block.pressure).toBeGreaterThan(base.pressure);
    expect(block.speed).toBe(base.speed);
    expect(block.feed).toBe(0);
    expect(block.remaining).toBeNull();
    for (const stopped of [
      chlorine({ fault: "empty" }),
      chlorine({ fill: 0 }),
    ]) {
      expect(stopped.required).toBe(base.required);
      expect(stopped).toMatchObject({
        speed: 0,
        feed: 0,
        pressure: 0,
        remaining: null,
      });
    }
  });

  it("scales time to empty with the available liquid, up to full tank volume", () => {
    expect(chlorine({ fill: 25 }).remaining).toBeCloseTo(36);
    expect(chlorine({ fill: 125 }).remaining).toBeCloseTo(144);
  });

  it("inhibits both modes when water flow stops or the input cannot be interpreted", () => {
    const invalid = [
      { flow: 0 },
      { flow: -1 },
      { flow: Infinity },
      { strength: 0 },
      { strength: 101 },
      { density: Number.NaN },
      { density: -1 },
      { dose: -2 },
      { fill: -100 },
      { dose: Number.NaN },
      { dose: Number.MAX_VALUE },
      { strength: Number.MIN_VALUE },
    ];
    for (const patch of invalid) {
      for (const mode of ["auto", "manual"] as const) {
        const c = chlorine({ ...patch, mode });
        expect(c).toMatchObject({
          speed: 0,
          pressure: 0,
          feed: 0,
          delivered: 0,
          remaining: null,
        });
        expect(
          Object.values(c)
            .filter(n => typeof n === "number")
            .every(Number.isFinite)
        ).toBe(true);
      }
    }
  });

  it("lets manual control demonstrate a mismatch even when the target is zero", () => {
    expect(chlorine({ dose: 0 }).feed).toBe(0);
    expect(chlorine({ dose: 0, mode: "manual" }).feed).toBeCloseTo(7.5);
  });
});

describe("Calibration column", () => {
  it("converts drawdown to L/h and accepts zero volume change", () => {
    expect(drawdown(1000, 900, 60)).toBeCloseTo(6);
    expect(drawdown(500, 425, 30)).toBeCloseTo(9);
    expect(drawdown(250, 250, 20)).toBe(0);
    expect(drawdown(100, 0, 12)).toBeCloseTo(30);
  });

  it("rejects invalid readings, rising level and invalid elapsed times", () => {
    expect(drawdown(100, 110, 60)).toBeNull();
    expect(drawdown(100, -1, 60)).toBeNull();
    expect(drawdown(NaN, 20, 60)).toBeNull();
    expect(drawdown(100, Infinity, 60)).toBeNull();
    for (const duration of [0, -5, NaN, Infinity, Number.MIN_VALUE]) {
      expect(drawdown(100, 20, duration)).toBeNull();
    }
  });
});
