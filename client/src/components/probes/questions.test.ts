import { describe, it, expect } from "vitest";
import { percentSlope, atReference, validCheck } from "@shared/probes";
import { probesQuestions } from "./questions";

function answer(fragment: string) {
  const matches = probesQuestions.filter((q) => q.prompt.includes(fragment));
  expect(matches).toHaveLength(1);
  return matches[0].choices[matches[0].correct];
}

describe("pH and conductivity quiz", () => {
  it("includes original choices and explanations for each case", () => {
    expect(probesQuestions).toHaveLength(20);
    expect(new Set(probesQuestions.map((q) => q.prompt)).size).toBe(20);
    expect(new Set(probesQuestions.map((q) => q.explanation)).size).toBe(20);
    for (const q of probesQuestions) {
      const choices = q.choices.map((t) => t.trim().toLowerCase());
      expect(new Set(choices).size).toBe(4);
      expect(choices).toHaveLength(4);
      expect(choices.every(Boolean)).toBe(true);
      expect(choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(80);
    }
  });
  it("balances the quick and extended question sets", () => {
    for (const pool of [probesQuestions.slice(0, 10), probesQuestions]) {
      const order = [0, 1, 2, 3].map(
        (i) => pool.filter((q) => q.correct === i).length,
      );
      expect(order.sort()).toEqual(
        pool.length === 10 ? [2, 2, 3, 3] : [5, 5, 5, 5],
      );
      const longest = pool.filter((q) =>
        q.choices.every(
          (x, j) => q.correct === j || x.length < q.choices[q.correct].length,
        ),
      );
      expect(longest.length / pool.length).toBeLessThanOrEqual(0.35);
    }
  });
  it("checks calculations against the electrode and cell models", () => {
    expect(answer("near pH 8.2")).toBe("pH 7.00 and 10.00");
    expect(answer("−171 mV")).toBe((3 + 171) / 3 + " mV/pH");
    expect(answer("144 mV")).toContain(
      percentSlope(144).toFixed(1) + "%, below",
    );
    expect(answer("0.835 mS/cm")).toBe(0.835 * 1000 + " µS/cm");
    expect(answer("990 µS/cm")).toBe(
      atReference(990, 30).toFixed(0) + " µS/cm",
    );
    expect(answer("0.60 mS of conductance")).toBe(
      (0.6 * 1.5).toFixed(2) + " mS/cm",
    );
    expect(validCheck("cell", 976)).toBe(false);
    expect(answer("976 µS/cm")).toContain("Hold sample reporting");
  });
  it("separates temperature effects, independent checks and instrument diagnosis", () => {
    expect(answer("pH mode")).toContain("electrode response");
    expect(answer("10.12 at 15 °C")).toContain("10.12");
    expect(answer("already reports")).toContain("Use 640");
    expect(answer("fixed temperature")).toContain("electrode slope");
    expect(answer("all meter settings")).toContain("Verifying");
    expect(answer("Air is visible")).toContain("no trapped air");
    expect(answer("disagrees with the online sensor")).toContain("travel time");
    expect(answer("several minutes longer")).toContain("reference junction");
  });
});
