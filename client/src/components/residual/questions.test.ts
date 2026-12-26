import { describe, it, expect } from "vitest";
import { residualQuestions as all } from "./questions";

const quick = all.slice(0, 10);
function answer(fragment: string) {
  const matches = all.filter((q) => q.prompt.includes(fragment));
  expect(matches).toHaveLength(1);
  const q = matches[0];
  return q.choices[q.correct];
}

describe("chlorine residual practice", () => {
  it("offers a balanced quick quiz and a full set of unique field questions", () => {
    expect(all).toHaveLength(20);
    for (const field of ["prompt", "explanation"] as const)
      expect(new Set(all.map((q) => q[field])).size).toBe(all.length);
    for (const q of all) {
      expect(new Set(q.choices.map((s) => s.trim().toLowerCase())).size).toBe(
        4,
      );
      expect(q.choices.every((text) => text.trim())).toBe(true);
      expect(q.explanation.length).toBeGreaterThan(80);
    }
    for (const pool of [all, quick]) {
      expect(
        [0, 1, 2, 3]
          .map((k) => pool.filter((q) => q.correct === k).length)
          .sort(),
      ).toEqual(pool === quick ? [2, 2, 3, 3] : [5, 5, 5, 5]);
      const longest = pool.filter((q) =>
        q.choices.every(
          (c, i) => i === q.correct || c.length < q.choices[q.correct].length,
        ),
      );
      expect(longest.length / pool.length).toBeLessThanOrEqual(0.35);
    }
  });
  it("checks paired subtraction, precision, unit conversions and reconstruction", () => {
    const pairs = all.filter((q) => q.prompt.startsWith("Matched portions"));
    expect(pairs).toHaveLength(2);
    for (const q of pairs) {
      const [, free, total] = q.prompt.match(
        /(\d+\.\d+) mg\/L free and (\d+\.\d+) mg\/L total/,
      )!;
      expect(q.choices[q.correct]).toBe(
        (Number(total) - Number(free)).toFixed(2) + " mg/L",
      );
    }
    expect(answer("840 µg/L")).toBe((1.1 - 840 / 1000).toFixed(2) + " mg/L");
    expect(answer("0.72 mg/L free")).toBe((0.72 + 0.21).toFixed(2) + " mg/L");
  });
  it("uses the correct measurement channel and transport delay for each comparison", () => {
    expect(answer("0.94 mg/L free")).toBe("0.05 mg/L and within tolerance");
    expect(answer("1.46 mg/L")).toBe("0.10 mg/L and within tolerance");
    expect(answer("10:04")).toBe("10:07");
    expect(answer("chloramines. Which")).toContain("combined chlorine");
  });
  it("keeps optical, instrument and process faults separate", () => {
    expect(answer("zeroing on")).toContain("reference");
    expect(answer("reversal exceeds")).toContain("Hold");
    expect(answer("1.09 mg/L")).toContain("failed check");
    expect(answer("briefly turns pink")).toContain("bleached");
    expect(answer("thumbprint")).toContain("cleaning");
    expect(answer("uses iodide")).toContain("combined chlorine");
  });
});
