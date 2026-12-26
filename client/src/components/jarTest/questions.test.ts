import { describe, expect, it } from "vitest";
import { jarQuestions } from "./questions";

describe("jar test practice", () => {
  it("offers twelve distinct questions with useful feedback and four choices", () => {
    expect(jarQuestions).toHaveLength(12);
    expect(new Set(jarQuestions.map(q => q.prompt)).size).toBe(12);
    expect(new Set(jarQuestions.map(q => q.explanation)).size).toBe(12);
    for (const q of jarQuestions) {
      const choices = q.choices.map(choice => choice.trim().toLowerCase());
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices.every(Boolean)).toBe(true);
      expect(choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(80);
    }
  });

  it("balances the answer positions in standard and Quick 10 practice", () => {
    const counts = (size: number) =>
      [0, 1, 2, 3].map(
        index =>
          jarQuestions.slice(0, size).filter(q => q.correct === index).length
      );
    expect(counts(12)).toEqual([3, 3, 3, 3]);
    expect(counts(10).sort()).toEqual([2, 2, 3, 3]);
  });

  it("checks forward and reverse dry alum conversions in the short session", () => {
    const quick = jarQuestions.slice(0, 10);
    const stock = quick.find(q => q.prompt.includes("25 mg/L as dry alum"))!;
    const dose = quick.find(q => q.prompt.includes("3.50 mL of stock"))!;
    for (const q of [stock, dose]) {
      expect(q.prompt).toContain("1.00 L");
      expect(q.prompt).toContain("10 mg/mL as dry alum");
    }
    expect(stock.choices[stock.correct]).toBe((25 / 10).toFixed(2) + " mL");
    expect(dose.choices[dose.correct]).toBe(3.5 * 10 + " mg/L");
  });

  it("applies both inclusive exercise criteria before ranking alum doses", () => {
    const screens = jarQuestions.filter(q => q.prompt.includes("≤5.0 NTU"));
    expect(screens).toHaveLength(2);
    for (const q of screens) {
      expect(q.prompt).toContain("For this exercise only");
      expect(q.prompt).toContain("pH 6.5–8.5");
    }
    const passes = (ntu: number, ph: number) =>
      ntu <= 5 && ph >= 6.5 && ph <= 8.5;
    const ranked = screens.find(q => q.prompt.includes("lowest dry alum"))!;
    const jars = ranked.choices.map((label, index) => {
      const [dose, ntu, ph] = label.match(/\d+(?:\.\d+)?/g)!.map(Number);
      return { dose, ntu, ph, index };
    });
    const passing = jars
      .filter(j => passes(j.ntu, j.ph))
      .sort((a, b) => a.dose - b.dose);
    expect(passing).toHaveLength(2);
    expect(passing[0].index).toBe(ranked.correct);
    expect(passing[0].ntu).toBe(5);
    expect(passing[1].ph).toBe(6.5);
    const retry = screens.find(q => q.prompt.includes("Jar A reads"))!;
    const results = [
      ...retry.prompt.matchAll(/([\d.]+) NTU at pH (\d+\.\d+)/g),
    ];
    expect(results).toHaveLength(3);
    expect(results.some(([, ntu, ph]) => passes(Number(ntu), Number(ph)))).toBe(
      false
    );
    expect(retry.choices[retry.correct]).toContain("none qualifies");
  });
});
