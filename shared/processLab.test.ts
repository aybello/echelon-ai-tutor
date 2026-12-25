import { isNetwork } from "./municipality";
import { describe, expect, it } from "vitest";
import {
  hydraulics,
  incidentReadings,
  incidents,
  lessonFor,
  paths,
  plantFor,
  unitIds,
  validFlow,
} from "./processLab";
import { parts } from "./processParts";

describe("treatment process hydraulics", () => {
  it("doubles surface loading and halves nominal time at fixed dimensions", () => {
    const base = hydraulics("wastewater", 6000, false);
    const storm = hydraulics("wastewater", 12000, false);
    expect(base).toMatchObject({
      q: 6000,
      area: 400,
      rate: 15,
      volume: 1500,
      time: 6,
      qUnit: "m³/day",
      areaUnit: "m²",
      rateUnit: "m/day",
      volumeUnit: "m³",
      timeUnit: "h",
    });
    expect(storm).toMatchObject({ rate: 30, time: 3 });
    expect(hydraulics("water", 6000, false)).toMatchObject({
      volume: 250,
      time: 60,
      timeUnit: "min",
      rate: 15,
    });
    expect(hydraulics("water", 12000, false)).toMatchObject({
      time: 30,
      rate: 30,
    });
  });

  it("converts every displayed flow, area and volume to US customary units without changing time", () => {
    for (const path of ["water", "wastewater"] as const) {
      for (let q = 6000; q <= 12000; q += 500) {
        expect(validFlow(q)).toBe(true);
        const metric = hydraulics(path, q, false);
        const us = hydraulics(path, q, true);
        expect(us).toMatchObject({
          qUnit: "gal/day",
          areaUnit: "ft²",
          rateUnit: "gal/day/ft²",
          volumeUnit: "gal",
          timeUnit: metric.timeUnit,
          time: metric.time,
        });
        // One US liquid gallon is 3.785411784 L. One foot is 0.3048 m.
        expect((us.q * 3.785411784) / 1000).toBeCloseTo(q, 6);
        expect(us.area * 0.3048 ** 2).toBeCloseTo(400, 6);
        expect((us.volume * 3.785411784) / 1000).toBeCloseTo(metric.volume, 6);
        expect(us.rate * us.area).toBeCloseTo(us.q, 6);
        expect((us.time * us.q) / us.volume).toBeCloseTo(
          path === "water" ? 1440 : 24,
          6
        );
      }
    }
  });

  it.each([NaN, Infinity, -500, 5500, 6000.1, 6250, 12001, 12500])(
    "rejects invalid flow %s",
    q => {
      expect(validFlow(q)).toBe(false);
      expect(() => hydraulics("water", q, false)).toThrow(RangeError);
    }
  );

  it("does not make up basin dimensions for field equipment", () => {
    expect(() => hydraulics("field", 6000, false)).toThrow();
  });
});

describe("operator lab lessons and incidents", () => {
  it("keeps 32 distinct lessons and 128 individually named component checks", () => {
    expect(new Set(unitIds).size).toBe(32);
    expect(Object.keys(parts).sort()).toEqual([...unitIds].sort());
    for (const id of unitIds) {
      expect(paths[plantFor(id)]).toContain(id);
      expect(lessonFor(id).every(line => line.trim().length > 0)).toBe(true);
      expect(parts[id]).toHaveLength(4);
      expect(new Set(parts[id].map(([name]) => name)).size).toBe(4);
      for (const label of parts[id])
        expect(label.every(line => line.trim().length > 0)).toBe(true);
    }
    expect(lessonFor("secondary")[0]).toBe("Secondary clarification");
    expect(lessonFor("settling")[0]).toBe("Sedimentation");
    expect(lessonFor("laboratory")[0]).toBe("Water quality laboratory");
  });

  it("binds all five investigations to the corresponding model and decisions", () => {
    const original = incidents.filter(i => !isNetwork(plantFor(i.unit)));
    expect(original).toHaveLength(5);
    expect(Object.fromEntries(original.map(i => [i.id, i.unit]))).toEqual({
      blower: "aeration",
      blanket: "secondary",
      rain: "secondary",
      breakthrough: "filters",
      residual: "contact",
    });
    const expected: Record<string, RegExp[]> = {
      blower: [/second DO reading/i, /backup aeration/i],
      blanket: [/return flow and settling/i, /approved backup path/i],
      rain: [/doubles/i, /flow split.*UV/i],
      breakthrough: [/individual filter trends/i, /return-to-service/i],
      residual: [/independent residual test/i, /verify actual delivery/i],
    };
    for (const scenario of original) {
      expect(scenario.readings.length).toBeGreaterThanOrEqual(2);
      expect(scenario.signal).not.toContain(scenario.evidence);
      expect(scenario.review.trim()).not.toBe("");
      [scenario.decision, scenario.response].forEach((step, index) => {
        expect(new Set(step.options).size).toBe(3);
        expect(step.options[step.best]).toMatch(expected[scenario.id][index]);
        expect(step.feedback).toHaveLength(step.options.length);
        expect(step.feedback.every(text => text.trim())).toBe(true);
      });
    }
  });

  it("localizes blanket depth without changing unrelated readings or overwriting the metric case", () => {
    const blanket = incidents.find(i => i.id === "blanket")!;
    const original = [...blanket.readings];
    const us = incidentReadings(blanket, true);
    expect(us[0]).toMatch(/2\.3.*6\.9.*ft/);
    expect(us.slice(1)).toEqual(original.slice(1));
    expect(incidentReadings(blanket, false)).toEqual(original);
    expect(original[0]).toContain("2.1 m");
    const residual = incidents.find(i => i.id === "residual")!;
    expect(incidentReadings(residual, true)).toEqual(residual.readings);
  });
});
