import { describe, expect, it } from "vitest";
import {
  collection,
  distribution,
  eastClosed,
  networkFaults,
  networkNote,
  networkReadings,
  networks,
  sewerModes,
  toggleValve,
  validMode,
  waterBreak,
  waterModes,
  westClosed,
  workedExample,
} from "./municipality";
import { municipalIncidents } from "./municipalIncidents";

describe("municipal distribution", () => {
  it("holds the street pressure steady at low storage only while inlet pressure permits", () => {
    const normal = distribution("normal");
    const low = distribution("low");
    const peak = distribution("demand");
    const burst = distribution("break");
    expect(low.head).toBeCloseTo(normal.head - 7);
    expect(low.inlet).toBeCloseTo(360.845, 3);
    expect(low.outlet).toBe(350);
    expect(low.pressure).toBe(normal.pressure);
    expect(peak.pressure).toBeLessThan(normal.pressure);
    expect(burst.inlet).toBeLessThan(350);
    expect(burst.outlet).toBe(burst.inlet);
    expect(burst.pressure).toBeCloseTo(236.03);
    expect(workedExample("break", false)).toContain("305 kPa");
  });

  it.each([
    ["break", "west", "east", 36, 236],
    ["west", "break", "isolated", 24, 250],
    ["east", "isolated", "break", 24, 250],
    ["isolated", "east", "west", 0, 323],
  ] as const)(
    "changes only the selected valve from %s and preserves the alternate feed",
    (mode, afterWest, afterEast, leak, pressure) => {
      expect(waterBreak(mode)).toBe(true);
      expect(toggleValve(mode, "west")).toBe(afterWest);
      expect(toggleValve(mode, "east")).toBe(afterEast);
      expect(westClosed(mode)).toBe(mode === "west" || mode === "isolated");
      expect(eastClosed(mode)).toBe(mode === "east" || mode === "isolated");
      const d = distribution(mode);
      expect(d.leak).toBe(leak);
      expect(d.draw).toBe(d.demand + leak);
      expect(Math.round(d.pressure)).toBe(pressure);
    }
  );
});

describe("municipal collection", () => {
  it.each([
    ["dry", 30, 0, 30, 1.4],
    ["storm", 62, 0, 30, 2.36],
    ["assist", 62, 0, 56, 1.58],
    ["blockage", 30, 16, 30, 0.92],
    ["trip", 30, 0, 0, 2.3],
  ] as const)(
    "balances upstream and wet well storage over ten minutes in %s",
    (mode, upstream, retained, pumped, endLevel) => {
      const c = collection(mode);
      expect(c.retained).toBe(retained);
      expect(c.inflow + c.retained).toBe(upstream);
      expect(c.discharge).toBe(pumped);
      expect(c.level).toBeCloseTo(endLevel, 6);
      expect(c.fill * 3).toBeCloseTo(c.level, 6);
      // Starting volume of 28 m³, plus all inflow less upstream storage and discharge.
      const storageChangeLitres = (c.level * 20 - 28) * 1000;
      expect(storageChangeLitres + (pumped + retained) * 600).toBeCloseTo(
        upstream * 600,
        6
      );
    }
  );
});

describe("municipal readings", () => {
  it.each([...waterModes, ...sewerModes])(
    "keeps %s on the correct network and converts the same data for both study regions",
    mode => {
      const supply = validMode("supply", mode);
      expect(validMode("sewer", mode)).toBe(!supply);
      expect(networkNote[mode].trim()).toBeTruthy();
      const metric = Object.fromEntries(networkReadings(mode, false));
      const us = Object.fromEntries(networkReadings(mode, true));
      const displayed = (value: string) =>
        parseFloat(value.replaceAll(",", ""));
      const flowLabels = supply
        ? ["Trunk flow", "Leak flow"]
        : ["Well inflow", "Pumped flow", "Held upstream"];
      for (const label of flowLabels) {
        expect(us[label]).toMatch(/ gpm$/);
        expect(metric[label]).toMatch(/ L\/s$/);
        // A US liquid gallon contains exactly 231 cubic inches.
        const gallons = (displayed(metric[label]) * 60_000) / (231 * 2.54 ** 3);
        expect(displayed(us[label])).toBe(Math.round(gallons));
      }
      if (supply) {
        expect(metric["Tower fill"]).toBe(us["Tower fill"]);
        const psi =
          (distribution(mode).pressure * 1000 * 0.0254 ** 2) / 4.448221615;
        expect(displayed(us["Street pressure"])).toBeCloseTo(psi, 1);
        expect(workedExample(mode, false)).toContain(metric["Street pressure"]);
        expect(workedExample(mode, true)).toContain(us["Street pressure"]);
      } else {
        const feet = (displayed(metric["Level at 10 min"]) * 100) / (2.54 * 12);
        expect(displayed(us["Level at 10 min"])).toBeCloseTo(feet, 2);
        expect(workedExample(mode, false)).toContain(metric["Level at 10 min"]);
        expect(workedExample(mode, true)).toContain(us["Level at 10 min"]);
      }
      expect(workedExample(mode, true)).not.toMatch(/kPa|metre|litre/);
      expect(workedExample(mode, false)).not.toMatch(/psi|foot|US gal/);
    }
  );
});

describe("municipal incidents", () => {
  it("covers every fault exactly once", () => {
    expect(municipalIncidents.map(s => s.id).sort()).toEqual(
      [...networkFaults].sort()
    );
  });
  it.each([
    ["break", "mains", /water surfacing/i, /through the east valve/i],
    ["low", "reservoir", /tank level and net flow/i, /enough inlet head/i],
    ["storm", "lift", /measured pump discharge/i, /rise more slowly/i],
    ["blockage", "gravity", /between the sensors/i, /adjacent sewer reaches/i],
    ["trip", "force", /volume grows at the inflow rate/i, /escalate now/i],
  ] as const)(
    "opens %s on %s and rewards the evidence-based decisions",
    (fault, unit, observation, action) => {
      const scenario = municipalIncidents.find(s => s.id === fault)!;
      expect(scenario.unit).toBe(unit);
      const network = validMode("supply", fault) ? "supply" : "sewer";
      expect(networks[network]).toContain(unit);
      for (const [stage, answer] of [
        [scenario.decision, observation],
        [scenario.response, action],
      ] as const) {
        expect(stage.options[stage.best]).toMatch(answer);
        expect(new Set(stage.options).size).toBe(3);
        expect(stage.feedback).toHaveLength(stage.options.length);
        expect(stage.feedback.every(text => text.trim().length > 0)).toBe(true);
      }
    }
  );
});
