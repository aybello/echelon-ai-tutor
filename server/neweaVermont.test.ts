import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { reviewedExamRow } from "./examFormatClarifications";
import { selectVermontCollection } from "./neweaVermont";

const key = "vt-wastewater-collection";
function bank(expanded = false) {
  const base = "content/us-banks" + (expanded ? "-v2/" : "/") + key + "/";
  const { file } = JSON.parse(readFileSync(base + "manifest.json", "utf8"));
  const rows: {
    questionNum: number; module: string; question: string; options: string[];
    explanation: string; correctIndex: number; isCalc: string; steps?: string;
  }[] = JSON.parse(readFileSync(base + file, "utf8"));
  return rows.map(raw => {
    const q = reviewedExamRow(key, raw.questionNum, raw);
    return { ...q, id: q.questionNum, isCalc: q.isCalc === "yes", steps: q.steps ? JSON.parse(q.steps) : undefined };
  });
}
const topics = ["Equipment operation and maintenance", "Sewer operation and restoration",
  "Lift stations", "Monitoring and adjustment", "Applied math, safety and administration"];
const forms = [
  ["VT-I", [28, 20, 14, 19, 19]],
  ["VT-II", [21, 22, 15, 26, 16]],
  ["VT-III", [23, 18, 15, 23, 20]],
  ["VT-IV", [19, 21, 18, 16, 26]],
] as const;

it.each(forms)("draws %s from both Vermont catalogue editions with unique, versioned content", (grade, expected) => {
  let seed = 301;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const expanded of [false, true]) {
    const pool = bank(expanded);
    const extraAreas = new Set<number>();
    for (let i = 0; i < 15; i++) {
      const draw = selectVermontCollection(grade, pool, random);
      expect(draw).toHaveLength(100);
      expect(new Set(draw.map(q => q.question)).size).toBe(100);
      expect(new Set(draw.map(q => q.id)).size).toBe(100);
      expect(draw.every(q => q.id > 7 && pool[q.id - 1].question === q.question)).toBe(true);
      const actual = topics.map(area => draw.filter(q => q.module === area).length);
      const deltas = actual.map((n, j) => n - expected[j]);
      if (grade === "VT-III") {
        extraAreas.add(deltas.indexOf(1));
        expect(deltas.sort()).toEqual([0, 0, 0, 0, 1]);
      } else expect(actual).toEqual(expected);
    }
    if (grade === "VT-III") expect(extraAreas.size).toBeGreaterThan(1);
  }
});

it("rejects missing, corrupted or duplicate items and unknown Vermont grades", () => {
  const rows = bank();
  expect(() => selectVermontCollection("I", rows)).toThrow();
  expect(() => selectVermontCollection("VT-II", [...rows, rows[0]])).toThrow();
  expect(() => selectVermontCollection("VT-I", rows.filter(q => q.module !== "Lift stations"))).toThrow();
  expect(() => selectVermontCollection("VT-I", rows.map(q => ({ ...q, explanation: "changed" })))).toThrow();
  expect(() => selectVermontCollection("VT-I", rows.map(q => ({ ...q, correctIndex: (q.correctIndex + 1) % 4 })))).toThrow();
  expect(() => selectVermontCollection("VT-I", rows.map(q => ({ ...rows[10], id: q.id })))).toThrow();
});
