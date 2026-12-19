import { expect, it } from "vitest";
import { hasNeweaPractice, neweaGrades, neweaGrade, neweaHref } from "./newea";
import { neweaBrochure, practice, topics, weights } from "./neweaPractice";
import { US_STATE_CONFIGS, US_STREAMS } from "@shared/usExamRouting";

it("offers the voluntary regional path only on the six collection pages", () => {
  const supported = Object.keys(US_STATE_CONFIGS).flatMap(code => US_STREAMS
    .filter(stream => hasNeweaPractice(code, stream.key)).map(stream => code + "/" + stream.key)).sort();
  expect(supported).toEqual(["CT","MA","ME","NH","RI","VT"].map(code => code + "/wastewater-collection"));
  expect(neweaHref("ME", "IV")).toBe("/us/courses?state=ME&stream=wastewater-collection&grade=IV#newea-practice");
  for (const value of [null, "", "IIA", "3", "IV ", "2A", "constructor"]) expect(neweaGrade(value)).toBeUndefined();
});

it("preserves the published percentages and keeps one worked question per topic", () => {
  expect(neweaBrochure).toContain("CS-BROCHURE-Rev-06_2026-1.pdf#page=11");
  expect(topics.map((_, i) => neweaGrades.map(g => weights[g][i]))).toEqual([
    [28, 21, 23, 19], [20, 22, 18, 21], [14, 15, 15, 18], [19, 26, 23, 16], [19, 16, 20, 26],
  ]);
  const seen = new Set<string>();
  for (const grade of neweaGrades) {
    expect(practice[grade]).toHaveLength(topics.length);
    for (const q of practice[grade]) {
      expect(new Set(q.choices.map(choice => choice.trim())).size).toBe(4);
      expect(q.choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(50);
      seen.add(q.prompt.trim());
    }
  }
  expect(seen.size).toBe(20);
});

it("keys each calculation to its result, including the incoming flow during drawdown", () => {
  const results = [1800 / 60, 6000 / 20 + 6000 / 12, Math.round(10 * 8 * 2 * 7.48 / 4 + 85), 21 * 5280 * .80 + 4 * 1500];
  neweaGrades.forEach((grade, i) => {
    const math = practice[grade][4];
    expect(Number(math.choices[math.correct].replace(/[^0-9.]/g, ""))).toBe(results[i]);
  });
});
