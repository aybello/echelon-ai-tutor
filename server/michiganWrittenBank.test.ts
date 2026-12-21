import { describe, expect, it } from "vitest";
import { michiganWrittenBank, type MichiganWrittenItem } from "./michiganWrittenBank";

const a1 = michiganWrittenBank("A", 1);
const a2 = michiganWrittenBank("A", 2);
const b1 = michiganWrittenBank("B", 1);
const b2 = michiganWrittenBank("B", 2);
const all = [...a1, ...a2, ...b1, ...b2];
const sum = (items: readonly MichiganWrittenItem[]) => items.reduce((n, row) => n + row.points, 0);
const counts = (items: readonly MichiganWrittenItem[], kind: MichiganWrittenItem["kind"]) =>
  items.filter(row => row.kind === kind).length;

describe("Michigan municipal wastewater written practice", () => {
  // EGLE's two sample outlines differ in both the first section and topic weights.
  // The 14/18 counts and exact point allocations are our practice design.
  it.each([
    ["A1", a1, 14, 40, 0, 1],
    ["A2", a2, 18, 60, 0, 2],
    ["B1", b1, 14, 40, 4, 0],
    ["B2", b2, 18, 60, 0, 2],
  ] as const)("matches the format and points for %s", (prefix, items, size, total, fills, essays) => {
    expect(items).toHaveLength(size);
    expect(sum(items)).toBe(total);
    expect(counts(items, "fill")).toBe(fills);
    expect(counts(items, "essay")).toBe(essays);
    expect(counts(items, "math")).toBeGreaterThan(0);
    expect(counts(items, "short")).toBeGreaterThan(0);
    expect(items.map(q => q.id)).toEqual(Array.from({ length: size }, (_, i) =>
      prefix + "-" + String(i + 1).padStart(2, "0")));
  });

  it.each([
    ["A", [...a1, ...a2], [35, 35, 15, 15]],
    ["B", [...b1, ...b2], [30, 30, 20, 20]],
  ] as const)("allocates Class %s points across the four subject areas", (_grade, items, weights) => {
    const areas = ["Operations", "Management", "Maintenance", "Laboratory"];
    expect(areas.map(area => sum(items.filter(q => q.area === area)))).toEqual(weights);
    expect(sum(items)).toBe(100);
  });

  it("provides distinct prompts, responses and one concrete check per point", () => {
    expect(new Set(all.map(q => q.id)).size).toBe(64);
    for (const key of ["prompt", "model"] as const) {
      expect(new Set(all.map(q => q[key].trim().toLowerCase())).size).toBe(all.length);
    }
    for (const q of all) {
      expect(q.prompt.trim().length, q.id).toBeGreaterThan(50);
      expect(q.model.trim().length, q.id).toBeGreaterThan(5);
      expect(q.points, q.id).toBeGreaterThan(0);
      expect(q.rubric, q.id).toHaveLength(q.points);
      expect(new Set(q.rubric).size, q.id).toBe(q.points);
      expect(q.rubric.every(line => line.trim().length > 10), q.id).toBe(true);
      expect(q.prompt.includes("____"), q.id).toBe(q.kind === "fill");
      if (q.kind === "essay") {
        expect(q.model.split("\n\n").length, q.id).toBeGreaterThan(1);
        expect(q.rubric.some(line => /clear/i.test(line)), q.id).toBe(true);
      }
    }
  });

  it("never aliases a different grade, a different part or a previous caller's scoring material", () => {
    expect(() => michiganWrittenBank("C" as "A", 1)).toThrow();
    expect(() => michiganWrittenBank("B", 3 as 1)).toThrow();
    const copy = michiganWrittenBank("A", 1);
    copy[0].rubric.pop();
    copy[0].model = "";
    expect(michiganWrittenBank("A", 1)).toEqual(a1);
  });

  it("checks the state-specific reporting and notification distinctions", () => {
    const byId = (id: string) => all.find(q => q.id === id)!.model;
    expect(byId("A1-14")).toMatch(/promptly[\s\S]+other applicable[\s\S]+72 hours/);
    expect(byId("A2-16")).toMatch(/writing within 10 days after replacement/);
    expect(byId("A2-18")).toMatch(/60 days before operation/);
    expect(byId("B1-12")).toMatch(/owner may appoint a substitute acceptable to the department/);
  });
});

// Independently recompute the results from the stated inputs. Match numbers as
// whole tokens so that, for example, 5 cannot pass on the strength of 15.
const round = (n: number, digits: number) => Number(n.toFixed(digits));
const solids = 24_000 * 8.34 * 0.025;
const energy = 50 * 7_000 * 0.12;
const values: Record<string, number[]> = {
  "A1-01": [12 * 3_000 * 8.34, round(12 * 3_000 * 8.34 / 9_000, 2)],
  "A1-03": [round(0.06 * 720 * 8.34, 3), round(6 * 24 * 8.34, 2), round(100 * 0.06 * 720 / (0.06 * 720 + 6 * 24), 1)],
  "A1-07": [60_000 * 48 / 1e6, round(100 * (3.024 / 2.88 - 1), 1)],
  "A1-10": [200 * (22 - 18) / (22 + 18)],
  "A1-13": [480 / 0.4 * 365 * 0.18, 480 / 0.4 * 365 * 0.18 * 1.05],
  "A2-01": [(18 - 14) * 3 / 24, round(0.6 - 0.5, 1), 0.5 * 24 / (14 - 12)],
  "A2-02": [(46_000 + 8_000) / 12 - 330, (4_500 - 330) * 1e6 / (10_000 * 8.34)],
  "A2-05": [solids, round(solids * 0.96, 2), round(solids * 0.96 / 0.24 / 2_000, 3)],
  "A2-07": [round(1_980 * 66 / 3_960 * 0.746, 3), round(100 * 24.618 / 33, 1)],
  "A2-11": [round(100 * (0.80 - 0.38) / 0.50, 0)],
  "A2-14": [round((20 * 40 * 80 * 160) ** 0.25, 2), (20 + 40 + 80 + 160) / 4],
  "A2-15": [energy, energy - 7_000, 210_000 / (energy - 7_000)],
  "B1-02": [80 * 30 * 12 * 7.48, round(80 * 30 * 12 * 7.48 * 24 / 1.8e6, 2)],
  "B1-04": [100 * (240 - 90) / 240, 2.5 * (240 - 90) * 8.34],
  "B1-07": [100 * 432 / 720, 100 * 288 / 720, (432 - 288) / 2],
  "B1-09": [round((1.2576 - 1.2456) * 1e6 / 200, 1)],
  "B1-14": [7 * 24 * 2, 8 * 40 - 24, 7 * 24 * 2 - (8 * 40 - 24)],
  "B2-01": [round(4.2e6 / (3.1416 * 40 ** 2), 0)],
  "B2-04": [420 * 1_000 / 3_000],
  "B2-05": [round(2.4 * 160 * 8.34, 2), round(0.8 * 2_400 * 8.34, 1), round(2.4 * 160 / (0.8 * 2_400), 2)],
  "B2-07": [600 * 1.5 * 7.48 / 12 + 110, 780 - (600 * 1.5 * 7.48 / 12 + 110)],
  "B2-11": [1.8 * 100 / 20, 1.8 * 100 / 20 - 8],
  "B2-14": [2e6 / 50_000, 40 * 120 / 1_000, round(40 * 120 / 1_000 - 4, 1)],
};

it("includes every worked calculation in the arithmetic checks", () => {
  expect(Object.keys(values).sort()).toEqual(all.filter(q => q.kind === "math").map(q => q.id).sort());
});

it.each(Object.entries(values))("recomputes the worked results for %s", (id, expected) => {
  const model = all.find(q => q.id === id)!.model.replaceAll(",", "");
  const actual = model.match(/\d+(?:\.\d+)?/g)!.map(Number);
  for (const value of expected) expect(actual).toContain(value);
});
