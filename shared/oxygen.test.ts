import { describe, expect, it } from "vitest";
import { calculateBod } from "@/lib/labCalculation";
import {
  assess,
  caseNames,
  initialOxygen,
  oxygenCases,
  oxygenReducer,
  reading,
} from "./oxygen";

describe("Dissolved oxygen and demand archive", () => {
  it("matches the existing BOD calculator for the unseeded record and shows the corrected value for the seeded case", () => {
    const { record } = oxygenCases.outlet;
    const calculator = calculateBod({
      initialDo: reading(record.initial),
      finalDo: reading(record.final),
      dilutionFactor: String(record.factor),
    });
    expect(calculator?.mgL).toBeCloseTo(assess(record).bod!);
    expect(assess(record)).toEqual({
      loss: 42,
      seed: 0,
      bod: 21,
      enoughLoss: true,
      enoughLeft: true,
    });
    expect(assess(oxygenCases.seeded.record)).toEqual({
      loss: 48,
      seed: 8,
      bod: 40,
      enoughLoss: true,
      enoughLeft: true,
    });
  });
  it("qualifies measured endpoints separately, before multiplying by the factor", () => {
    expect(assess(oxygenCases.drift.record)).toMatchObject({
      loss: 16,
      enoughLoss: false,
      enoughLeft: true,
      bod: null,
    });
    expect(assess(oxygenCases.low.record)).toMatchObject({
      loss: 82,
      enoughLoss: true,
      enoughLeft: false,
      bod: null,
    });
    expect(assess({ initial: 30, final: 10, factor: 7 }).bod).toBe(14);
    expect(assess({ initial: 29, final: 10, factor: 7 }).bod).toBeNull();
    expect(assess({ initial: 30, final: 9, factor: 7 }).bod).toBeNull();
  });
  it("never reports reversed endpoints, nonfinite, negative or impossible archive data", () => {
    for (const change of [
      { initial: 37 },
      { final: NaN },
      { factor: 0 },
      { factor: Infinity },
      { factor: 0.5 },
      { initial: Infinity },
      { initial: NaN },
      { final: -1 },
      { correction: { drop: 4, ratio: NaN } },
      { correction: { drop: 99, ratio: 1 } },
      { correction: { drop: -2, ratio: 0.5 } },
    ])
      expect(
        assess({ ...oxygenCases.outlet.record, ...change }).bod
      ).toBeNull();
  });
  it("requires two distinct records for a decision and allows a retry", () => {
    const initial = initialOxygen();
    const start = oxygenReducer(initial, { type: "select", day: 5 });
    const reviewed = oxygenReducer(start, { type: "review", day: 5 });
    expect(
      oxygenReducer(reviewed, { type: "review", day: 5 }).reviewed
    ).toEqual([5]);
    expect(oxygenReducer(reviewed, { type: "answer", index: 1 })).toBe(
      reviewed
    );
    expect(oxygenReducer(reviewed, { type: "math" })).toBe(reviewed);
    const both = oxygenReducer(reviewed, { type: "review", day: 0 });
    expect(oxygenReducer(both, { type: "math" }).showMath).toBe(true);
    const wrong = oxygenReducer(both, { type: "answer", index: 2 });
    expect(wrong.choice).toBe(2);
    expect(oxygenReducer(wrong, { type: "answer", index: 1 }).choice).toBe(
      oxygenCases.outlet.finding.answer
    );
    expect(oxygenReducer(both, { type: "answer", index: 3 })).toBe(both);
  });
  it("keeps the basin trace independent of BOD and clears work when switching cases", () => {
    const initial = initialOxygen();
    const move = oxygenReducer(initial, { type: "time", index: 2 });
    expect(move.trendIndex).toBe(2);
    expect(oxygenReducer(move, { type: "time", index: 6 })).toBe(move);
    const decided = oxygenReducer(move, { type: "trendAnswer", index: 0 });
    expect(decided.trendChoice).toBe(0);
    expect(decided.reviewed).toHaveLength(0);
    expect(oxygenReducer(decided, { type: "case", name: "drift" })).toEqual(
      initialOxygen("drift")
    );
    for (const key of caseNames) {
      const scenario = oxygenCases[key];
      expect(scenario.trend).toHaveLength(6);
      expect(scenario.trend.flat().every(v => v >= 0 && v <= 40)).toBe(true);
      for (const q of [scenario.finding, scenario.diagnosis]) {
        expect(new Set(q.choices).size).toBe(3);
        expect(q.choices[q.answer]).toBeTruthy();
      }
    }
  });
  it("demonstrates close agreement, a paired decline, a single outlier and increasing disagreement", () => {
    const gaps = (key: keyof typeof oxygenCases) =>
      oxygenCases[key].trend.map(([a, b]) => Math.abs(a - b));
    expect(Math.max(...gaps("outlet"))).toBe(1);
    for (const i of [0, 1])
      expect(
        oxygenCases.low.trend.every((v, j, a) => j === 0 || v[i] < a[j - 1][i])
      ).toBe(true);
    expect(gaps("seeded").filter(x => x >= 2)).toEqual([8]);
    expect(gaps("drift").slice(1)).toEqual([0, 3, 5, 8, 12]);
  });
});
