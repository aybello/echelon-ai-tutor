import { describe, expect, it } from "vitest";
import {
  defaults,
  evaluate,
  NTU_LIMIT,
  PH_MAX,
  PH_MIN,
  waters,
  type JarSettings,
} from "./jarTest";

const river = (changes: Partial<JarSettings> = {}) =>
  evaluate({ ...defaults(), ...changes });

describe("Simulated six-jar comparison", () => {
  it("starts every run with an independent copy of the river presets", () => {
    const first = defaults();
    first.doses[3] = 78;
    const original = defaults();
    expect(original).toEqual({
      water: "river",
      doses: [0, 12, 21, 30, 39, 66],
      rapid: 140,
      slow: 30,
      settle: 15,
    });
    const before = structuredClone(original);
    expect(evaluate(original)).toEqual(evaluate(before));
    expect(original).toEqual(before);
  });

  it.each([
    ["clear", 2, 12],
    ["river", 3, 30],
    ["storm", 3, 51],
  ] as const)(
    "selects the lowest qualifying dose in %s water",
    (water, index, dose) => {
      const { jars, best } = evaluate(defaults(water));
      expect(jars).toHaveLength(6);
      expect(best).toBe(index);
      expect(jars[index]).toMatchObject({ dose, ml: dose / 10, passes: true });
      expect(jars[index + 1].ntu).toBeLessThan(jars[index].ntu);
      expect(jars[5].passes).toBe(false);
    }
  );

  it("tracks 1 L stock volume and the rebound beyond the clearest river jar", () => {
    const { jars } = river();
    expect(jars[3]).toMatchObject({ dose: 30, ml: 3, ntu: 4.3, ph: 7.06 });
    expect(jars[4]).toMatchObject({ dose: 39, ml: 3.9, ntu: 2 });
    expect(jars[5].ntu).toBeGreaterThan(jars[4].ntu);
    expect(jars[5].floc).toBeLessThan(jars[4].floc);
  });

  it("checks both limits inclusively using the displayed readings", () => {
    expect([NTU_LIMIT, PH_MIN, PH_MAX]).toEqual([5, 6.5, 8.5]);
    const { jars } = evaluate(defaults("clear"));
    expect(jars[4]).toMatchObject({ ph: 6.5, passes: true });
    expect(jars[5]).toMatchObject({ ntu: 4.9, ph: 6.2, passes: false });
    const edge = river({ doses: [0, 54, 0, 0, 0, 0] });
    expect(edge.jars[1]).toMatchObject({ ntu: 5, passes: true });
  });

  it("keeps jar order, breaks ties by index and locks the blank to zero", () => {
    const { jars, best } = river({ doses: [30, 42, 60, 30, 30, 39] });
    expect(jars.map(j => j.dose)).toEqual([0, 42, 60, 30, 30, 39]);
    expect(best).toBe(3);
    expect(jars[0]).toMatchObject({ ml: 0, ph: 7.6, floc: 0, ntu: 38 });
  });

  it.each([{ rapid: 60 }, { slow: 10 }, { slow: 80 }])(
    "models weaker floc with %o and keeps the control unchanged",
    change => {
      const normal = river().jars;
      const { jars, best } = river(change);
      expect(jars[0]).toEqual(normal[0]);
      expect(jars[3].ntu).toBeGreaterThan(normal[3].ntu);
      expect(jars[3].floc).toBeLessThan(normal[3].floc);
      expect(jars[3].ph).toBe(normal[3].ph);
      expect(best).toBeNull();
    }
  );

  it("separates settling time from floc formation and pH", () => {
    const early = river({ settle: 5 });
    expect(early.best).toBeNull();
    const normal = river();
    const late = river({ settle: 30 });
    for (const [i, jar] of normal.jars.entries()) {
      expect(early.jars[i].ntu).toBeGreaterThan(jar.ntu);
      expect(late.jars[i].ntu).toBeLessThan(jar.ntu);
      expect(late.jars[i].settled).toBeGreaterThan(jar.settled);
      expect(late.jars[i].floc).toBe(jar.floc);
      expect(late.jars[i].ph).toBe(jar.ph);
    }
  });

  it("returns bounded, finite indicators across every slider dose", () => {
    for (const water of waters) {
      for (let dose = 0; dose <= 78; dose += 3) {
        const settings = {
          ...defaults(water.id),
          doses: [0, dose, 0, 0, 0, 0],
        };
        const jar = evaluate(settings).jars[1];
        expect(jar.dose).toBe(dose);
        expect(jar.ml * 10).toBeCloseTo(dose);
        expect(jar.floc).toBeGreaterThanOrEqual(0);
        expect(jar.floc).toBeLessThanOrEqual(1);
        expect(jar.settled).toBeGreaterThanOrEqual(0);
        expect(jar.settled).toBeLessThanOrEqual(1);
        expect(jar.ntu).toBeGreaterThan(0);
        expect(jar.ntu).toBeLessThanOrEqual(water.ntu);
        expect(jar.passes).toBe(jar.ntu <= 5 && jar.ph >= 6.5 && jar.ph <= 8.5);
      }
    }
  });

  it("bounds finite controls and rejects incomplete or nonnumeric observations", () => {
    expect(
      river({ doses: [0, -3, 4, 8, 78, 81], rapid: 210, slow: 90, settle: 31 })
    ).toEqual(
      river({ doses: [0, 0, 3, 9, 78, 78], rapid: 200, slow: 80, settle: 30 })
    );
    expect(() => river({ doses: [0, 15] })).toThrow(RangeError);
    expect(() => river({ rapid: NaN })).toThrow(RangeError);
    expect(() => river({ doses: [0, 3, 6, 9, 12, Infinity] })).toThrow(
      RangeError
    );
  });
});
