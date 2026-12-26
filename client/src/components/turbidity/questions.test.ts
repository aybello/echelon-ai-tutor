import { describe, expect, it } from "vitest";
import { calculateRpd } from "@/lib/labCalculation";
import { turbidityQuestions } from "./questions";

const quick = turbidityQuestions.slice(0, 10);
const answer = (fragment: string, pool = turbidityQuestions) => {
  const matches = pool.filter(q => q.prompt.includes(fragment));
  expect(matches).toHaveLength(1);
  const q = matches[0];
  return q.choices[q.correct];
};

describe("turbidity and sampling practice", () => {
  it("gives every scenario four distinct choices and an explanation", () => {
    expect(turbidityQuestions).toHaveLength(20);
    expect(new Set(turbidityQuestions.map(q => q.prompt)).size).toBe(20);
    expect(new Set(turbidityQuestions.map(q => q.explanation)).size).toBe(20);
    for (const q of turbidityQuestions) {
      const choices = q.choices.map(text => text.trim().toLowerCase());
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices.every(Boolean)).toBe(true);
      expect(choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(80);
    }
  });

  it("balances answer positions and avoids a consistent length clue", () => {
    for (const pool of [quick, turbidityQuestions]) {
      const keys = [0, 1, 2, 3].map(
        k => pool.filter(q => q.correct === k).length
      );
      expect(keys.sort()).toEqual(
        pool.length === 10 ? [2, 2, 3, 3] : [5, 5, 5, 5]
      );
      const longest = pool.filter(q =>
        q.choices.every(
          (v, i) => i === q.correct || v.length < q.choices[q.correct].length
        )
      );
      expect(longest.length / pool.length).toBeLessThanOrEqual(0.35);
    }
  });

  it("includes instrument, sample and process checks in Quick 10", () => {
    expect(answer("without changing the instrument", quick)).toBe(
      "Verified the calibration"
    );
    expect(answer("fingerprint", quick)).toContain("same vial");
    expect(answer("Tiny bubbles", quick)).toContain("air interference");
    expect(answer("same sample ID", quick)).toContain("trace the sample");
    expect(answer("Filter 2 rises", quick)).toContain("Filter 2 effluent");
    expect(answer("1.08 NTU", quick)).toContain("failed check");
    expect(answer("whole sample", quick)).toContain(
      "representative suspension"
    );
    expect(answer("Three others", quick)).toContain("Blending can mask");
  });

  it("matches the lab calculator at, above and below the exercise RPD threshold", () => {
    const pairs = turbidityQuestions.filter(q => q.prompt.includes("(RPD)"));
    expect(pairs).toHaveLength(4);
    expect(quick.filter(q => pairs.includes(q))).toHaveLength(2);
    for (const q of pairs) {
      const readings = q.prompt.match(/(\d+\.\d+) and (\d+\.\d+) NTU/);
      const correct = q.choices[q.correct];
      if (!readings) {
        expect(q.prompt).toContain("each recorded as 0.00 NTU");
        expect(calculateRpd({ sample: "0", duplicate: "0" })).toBeNull();
        expect(correct).toContain("Undefined");
        continue;
      }
      const [, sample, duplicate] = readings;
      const result = calculateRpd({ sample, duplicate })!;
      expect(q.prompt).toContain("20%");
      const percentage = correct.match(/(\d+(?:\.\d+)?)%/);
      expect(Number(percentage?.[1])).toBeCloseTo(result.percent, 1);
      expect(correct).toMatch(
        result.passes ? /within|meets the precision goal/ : /flag/
      );
    }
  });

  it("separates precision from accuracy and accounts for sample travel time", () => {
    const precision = calculateRpd({ sample: "1.90", duplicate: "2.10" })!;
    expect(precision.passes).toBe(true);
    expect(answer("fails its independent check")).toContain(
      precision.percent + "% RPD"
    );
    expect(answer("fails its independent check")).toContain(
      "still needs review"
    );
    expect(answer("09:12")).toBe("09:" + (12 + 4));
    expect(answer("a shared bias")).toContain("independent standard");
    expect(answer("through analysis")).toContain("independent grabs");
    expect(answer("FNU")).toContain("optical methods");
    expect(answer("8 NTU on the same meter")).toContain("may differ");
    expect(answer("shift handoff")).toContain("Both readings");
  });
});
