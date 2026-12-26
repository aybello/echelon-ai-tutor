import { describe, expect, it } from "vitest";
import { cases, minutes, reading, svi, type CaseId } from "./settling";

const ids: CaseId[] = ["normal", "bulking", "pin", "rising"];

describe("Simulated settling observations", () => {
  it("keeps the 30-minute reading distinct from the longer observation", () => {
    expect(minutes).toEqual([0, 5, 10, 15, 20, 25, 30, 45, 60]);
    expect(ids.map(id => reading(id, cases[id].mlss, 30).volume)).toEqual([
      300, 600, 150, 300,
    ]);
    expect(reading("normal", 3000, 30).clarity).toBe("Clear");
    expect(reading("pin", 3000, 30).clarity).toMatch(/fines/);
    expect(reading("rising", 3000, 45)).toMatchObject({
      volume: 240,
      float: 38,
    });
    expect(reading("rising", 3000, 60)).toMatchObject({
      volume: 185,
      float: 78,
    });
  });

  it("shows why equal settled volumes can represent different indices", () => {
    const reference = reading("normal", 3000, 30);
    const bulky = reading("bulking", 1500, 30);
    expect(reference.volume).toBe(300);
    expect(bulky.volume).toBe(reference.volume);
    expect(svi(reference.volume, 3000)).toBe(100);
    expect(svi(bulky.volume, 1500)).toBe(200);
    expect(reading("bulking", 1500, 10).volume).toBeGreaterThan(
      reading("normal", 3000, 10).volume
    );
    expect(svi(320, 2800)).toBe(320000 / 2800);
  });

  it("interpolates both axes before rounding the displayed volume", () => {
    // Halfway between 733 and 521 mL/L. At 1500 mg/L the midpoint
    // is 489.5 mL/L. Interpolating one third toward 3000 gives 535.33.
    expect(reading("normal", 3000, 7.5).volume).toBe(627);
    expect(reading("normal", 1500, 7.5).volume).toBe(490);
    expect(reading("normal", 2000, 7.5).volume).toBe(535);
    expect(reading("rising", 3000, 37.5).float).toBe(19);
    expect(reading("bulking", 4000, 30).volume).toBe(807);
  });

  it("keeps both layers ordered for every slider setting and minute", () => {
    for (let mlss = 1500; mlss <= 4500; mlss += 100) {
      for (const id of ids) {
        expect(reading(id, mlss, 0)).toEqual({
          volume: 1000,
          clarity: "Mixed",
          float: 0,
        });
        let previous = 1000;
        let surface = 0;
        for (let minute = 1; minute <= 60; minute++) {
          const row = reading(id, mlss, minute);
          const { volume, float } = row;
          if (
            !Number.isInteger(volume) ||
            !Number.isInteger(float) ||
            volume <= 0 ||
            volume > previous ||
            float < surface ||
            volume + float > 1000
          ) {
            throw new Error(
              `Invalid layers in ${id} at ${mlss} mg/L and minute ${minute}`
            );
          }
          if (id !== "rising" || minute <= 30) {
            expect(float).toBe(0);
          } else {
            expect(float).toBeGreaterThan(0);
          }
          if (id === "rising" && minute <= 30) {
            expect(row).toEqual(reading("normal", mlss, minute));
          }
          previous = volume;
          surface = float;
        }
      }
      const normal = reading("normal", mlss, 30).volume;
      expect(reading("pin", mlss, 30).volume).toBeLessThan(normal);
      expect(reading("bulking", mlss, 30).volume).toBeGreaterThan(normal);
    }
  });

  it("never extrapolates outside the case data or returns invalid indices", () => {
    for (const n of [NaN, Infinity, -Infinity]) {
      expect(() => reading("normal", n, 30)).toThrow(RangeError);
      expect(() => reading("normal", 3000, n)).toThrow(RangeError);
      expect(() => svi(300, n)).toThrow(RangeError);
      expect(() => svi(n, 3000)).toThrow(RangeError);
    }
    for (const id of ["missing", "constructor", "__proto__"]) {
      expect(() => reading(id as CaseId, 3000, 30)).toThrow(RangeError);
    }
    for (const mlss of [1499, 4501]) {
      expect(() => reading("pin", mlss, 30)).toThrow(RangeError);
    }
    for (const minute of [-0.1, 60.1]) {
      expect(() => reading("rising", 3000, minute)).toThrow(RangeError);
    }
    for (const mlss of [0, -1, Number.MIN_VALUE]) {
      expect(() => svi(300, mlss)).toThrow(RangeError);
    }
    expect(() => svi(-1, 3000)).toThrow(RangeError);
    expect(() => svi(1001, 3000)).toThrow(RangeError);
    expect(svi(0, 3000)).toBe(0);
    expect(svi(1000, 2500)).toBe(400);
  });

  it("pairs each prompt with three distinct choices and the relevant evidence", () => {
    const keys = {
      normal: /suspended solids trend/,
      bulking: /mixed liquor suspended solids/,
      pin: /Fine particles/,
      rising: /surface layer/,
    };
    for (const id of ids) {
      const item = cases[id];
      expect(item.options).toHaveLength(3);
      expect(new Set(item.options).size).toBe(3);
      expect(item.options[item.correct]).toMatch(keys[id]);
      expect(item.why.trim()).not.toBe("");
    }
  });
});
