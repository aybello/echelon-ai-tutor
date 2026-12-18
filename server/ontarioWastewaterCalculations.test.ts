import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Item = {
  options: string[];
  correctIndex: number;
  steps: { l: string; c: string }[] | null;
};
type Edit = { bankKey: string; questionNum: number; expected: Item; set: Partial<Item> };
const edits: Edit[] = JSON.parse(readFileSync(
  "content/ontario-wastewater-review-2026-12/corrections.json", "utf8",
));

// Independent worked results from the stems. Include the displayed precision and units.
const fm = "kg BOD₅/(kg MLVSS·d)";
const results: [number, number, number, number, string][] = [
  // Class, question, calculation, decimal places, units
  [1, 2344, 300 / 2.5, 1, "mL/g"],
  [1, 2392, (1800 * 200) / (900 * 2000), 2, fm],
  [1, 2396, (2800 * 200) / (1250 * 2500 * 0.8), 3, fm],
  [1, 2400, (3600 * 180) / (2 * 540 * 2500), 2, fm],
  [1, 2445, 900 / 0.18, 1, "kg/d"],
  [2, 125, (2400 - 1800) * 8, 0, "kg/d"],
  [2, 171, 245 - 175, 0, "mg/L"],
  [2, 176, 30 * 10 * (1 - 0.6), 0, "m³"],
  [2, 346, 12000 / 15 - 80, 0, "kg/d"],
  [2, 422, 260 * 0.10, 0, "mg/L"],
  [2, 506, 2400 / (5000 * 3.5 * 0.8), 2, fm],
  [2, 528, 1800 / (0.278 * 0.18 * 24), 0, "m³/h"],
  [2, 531, 3600 / (12000 / 2) * 24, 1, "h"],
  [3, 500, 22500 * 0.230, 0, "kg/d"],
  [3, 502, 100 * 120 / 200, 0, "%"],
  [3, 512, 0.12 * 1.07 ** (14 - 20), 3, "d⁻¹"],
  [3, 513, 32 * 0.84, 1, "mg/L"],
  [3, 516, 6200 * 0.210 * 0.35, 0, "kg/d"],
  [3, 517, 16400 * 0.023 * 14 / 1000, 2, "tonnes"],
  [3, 520, 4800 * (12 - 2) / 1000 * 2.86, 1, "kg/d"],
  [3, 530, 2800 * 4.5 / (210 * 8), 1, "days"],
  // First tenth of a percentage point strictly above the equality threshold.
  [3, 531, (Math.floor(1000 * (35 - 5) / 35) + 1) / 10, 1, "%"],
  [3, 557, 3600 * 2.9 / (120 * 6.5), 1, "d"],
  [3, 559, 185 * 4.57, 2, "kg/d"],
  [3, 566, 6.5 * 0.05, 3, "mg/L"],
  [3, 568, 120 * 1000 * 0.027 * 0.72, 0, "kg/d"],
  [3, 571, 2600 * 0.58 * 0.70, 0, "m³/d"],
  [3, 573, 100 * 45 / 58, 1, "%"],
  [3, 579, 19200 * 0.215 / 670 * 1000, 0, "kg/d per 1,000 m²"],
];

function checkAnswer(level: number, num: number, answer: string) {
  const edit = edits.find(q => q.bankKey === `class${level}-wastewater` && q.questionNum === num)!;
  const item = { ...edit.expected, ...edit.set };
  expect(item.steps?.length).toBeGreaterThan(0);
  expect(item.correctIndex).toBe(edit.expected.correctIndex);
  expect(item.options[item.correctIndex]).toBe(answer);
  expect(item.options.filter(option => option === answer)).toHaveLength(1);
}

describe("Ontario wastewater treatment correction calculations", () => {
  it.each(results)("Class %i question %i", (level, num, value, places, units) => {
    const number = value.toLocaleString("en-CA", {
      minimumFractionDigits: places, maximumFractionDigits: places,
    });
    checkAnswer(level, num, number + (units === "%" ? "" : " ") + units);
  });

  it("compares the two scenario averages against their stated approval limits", () => {
    const over = (16 + 25 + 22) / 3 - 20;
    expect(over).toBeGreaterThan(0);
    checkAnswer(2, 122, `It is ${over} mg/L above the limit.`);
    expect((16 + 22) / 2).toBeLessThanOrEqual(20);
    expect((24 + 30) / 2).toBeGreaterThan(25);
    checkAnswer(2, 480, "Suspended solids only");
  });
});
