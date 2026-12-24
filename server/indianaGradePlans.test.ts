import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { indiana } from "./indianaGradePlans";
import { indianaMockSupplement, isCurrentIndianaSupplement } from "./indianaMockSupplement";
import { selectStateGradeQuestions } from "./stateGradePool";

const courseKey = "in-wastewater-treatment";
const source: {
  questionNum: number; module: string; question: string; options: string[];
  correctIndex: number; isCalc: string; steps?: string;
}[] = JSON.parse(readFileSync("content/us-banks/in-wastewater-treatment/questions/bank-250.json", "utf8"));
const pool = source.map(q => ({ ...q, id: q.questionNum, isCalc: q.isCalc === "yes",
  steps: q.steps ? JSON.parse(q.steps) as unknown : undefined }));

// Reproduce the approximate percentages on page 1 of IDEM's municipal
// guides independently of the production draw counts. III and IV share a guide.
const topics = ["Rules and reports", "Activated sludge", "Clarifiers", "Disinfection",
  "Fixed film", "Laboratory", "Maintenance", "Preliminary treatment", "Safety",
  "Solids handling", "Math", "Advanced treatment", "Pretreatment"];
const targets = {
  "IN-I":   [23, 19, 5, 6, 1, 10, 5, 5, 6, 10, 10, 0, 0],
  "IN-II":  [21, 16, 5, 6, 1, 11, 4, 5, 3, 10, 10, 3, 5],
  "IN-III": [21, 15, 4, 6, 1, 11, 4, 5, 3, 10, 10, 5, 5],
  "IN-IV":  [21, 15, 4, 6, 1, 11, 4, 5, 3, 10, 10, 5, 5],
};

it.each(Object.entries(targets))("keeps %s on the published topic distribution across draws", (grade, expected) => {
  const byTopic = new Map(indiana[grade][0].map(([area, , ids]) => [area, new Set(ids)]));
  const variants = new Set<string>();
  let seed = 43;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 24; i++) {
    const draw = selectStateGradeQuestions(courseKey, grade, pool, random);
    const ids = draw.map(q => q.id);
    expect(ids).toHaveLength(100);
    expect(new Set(ids).size).toBe(100);
    expect(new Set(draw.map(q => q.question)).size).toBe(100);
    expect(draw.filter(q => q.isCalc)).toHaveLength(10);
    expect(topics.map(topic => ids.filter(id => byTopic.get(topic)?.has(id)).length)).toEqual(expected);
    variants.add(ids.sort((a, b) => a - b).join(","));
  }
  expect(variants.size).toBe(24);
});

it("blocks an incomplete subject, a reserved ID collision and unrelated forms", () => {
  const blocked = expect.objectContaining({ code: "PRECONDITION_FAILED" });
  const changed = pool.map(q => [21, 22, 26, 27].includes(q.id) ? { ...q, question: "Unreviewed" } : q);
  expect(() => selectStateGradeQuestions(courseKey, "IN-II", changed)).toThrow(blocked);
  expect(() => selectStateGradeQuestions(courseKey, "IN-I", [...pool, { ...pool[0], id: 61001 }])).toThrow(blocked);
  for (const [key, grade] of [[courseKey, "I-SP"], ["mi-wastewater-treatment", "IN-IV"]]) {
    expect(() => selectStateGradeQuestions(key, grade, pool)).toThrow(expect.objectContaining({ code: "BAD_REQUEST" }));
  }
});

it("checks the complete identity of each original supplemental question on review", () => {
  const supplement = indianaMockSupplement();
  expect(supplement).toHaveLength(36);
  expect(new Set(supplement.map(q => q.question)).size).toBe(36);
  for (const row of supplement) {
    const issued = { ...row, questionNum: row.id };
    expect(new Set(row.options).size).toBe(4);
    expect(row.explanation.length).toBeGreaterThan(50);
    expect(isCurrentIndianaSupplement(issued)).toBe(true);
    expect(isCurrentIndianaSupplement({ ...issued, correctIndex: (row.correctIndex + 1) % 4 })).toBe(false);
  }
});
