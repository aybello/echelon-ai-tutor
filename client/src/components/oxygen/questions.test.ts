import { describe, expect, it } from "vitest";
import { oxygenQuestions as pool } from "./questions";
import { assess } from "@shared/oxygen";
import { calculateBod } from "@/lib/labCalculation";
function answer(fragment: string) {
  const matched = pool.filter(q => q.prompt.includes(fragment));
  expect(matched).toHaveLength(1);
  const q = matched[0];
  return q.choices[q.correct];
}
describe("oxygen record quiz", () => {
  it("provides distinct questions, substantive explanations and four unique options", () => {
    expect(pool).toHaveLength(20);
    expect(new Set(pool.map(q => q.prompt)).size).toBe(20);
    expect(new Set(pool.map(q => q.explanation)).size).toBe(20);
    for (const q of pool) {
      expect(new Set(q.choices.map(v => v.trim().toLowerCase())).size).toBe(4);
      expect(q.choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(80);
    }
  });
  it("balances answer positions and avoids obvious length cues", () => {
    for (const set of [pool.slice(0, 10), pool]) {
      const counts = [0, 1, 2, 3].map(
        i => set.filter(q => q.correct === i).length
      );
      expect(counts.sort()).toEqual(
        set.length === 10 ? [2, 2, 3, 3] : [5, 5, 5, 5]
      );
      const longest = set.filter(q =>
        q.choices.every(
          (c, i) => i === q.correct || c.length < q.choices[q.correct].length
        )
      );
      expect(longest.length / set.length).toBeLessThanOrEqual(0.35);
    }
  });
  it("ties worked numbers to the calculator and the archived records", () => {
    const basic = calculateBod({
      initialDo: "9.1",
      finalDo: "5.5",
      dilutionFactor: "4",
    });
    expect(answer("9.1 mg/L")).toBe(basic!.mgL.toFixed(1) + " mg/L");
    const seeded = assess({
      initial: 90,
      final: 40,
      correction: { drop: 20, ratio: 0.25 },
      factor: 6,
    });
    expect(answer("seed control drop of 2.0")).toBe(
      seeded.bod!.toFixed(1) + " mg/L"
    );
    expect(answer("3.0 to 1.0")).toContain("14 mg/L");
    expect(answer("1.8 mg/L and a seed")).toBe("0.9 mg/L");
    expect(answer("multiplier corresponds")).toBe("5");
    expect(answer("39.6 mg/L")).toBe("12");
    expect(answer("final DO matches")).toBe("4.6 mg/L");
    expect(answer("absolute difference")).toBe("0.7 mg/L");
  });
  it("distinguishes magnitude, residual, timing and quality problems", () => {
    expect(answer("8.7 to 0.9")).toContain("too low");
    expect(answer("drop of 1.7")).toContain("below");
    expect(answer("one online DO drop")).toContain("isolated");
    expect(answer("initial DO of 7.4")).toContain("increase");
    expect(answer("same faulty reference")).toContain("bias");
    expect(answer("identifier differs")).toContain("preserve");
  });
});
