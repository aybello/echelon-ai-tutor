import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { selectMunicipalGradeQuestions } from "./municipalGradePool";

const florida = "fl-wastewater-treatment";
const indiana = "in-wastewater-treatment";
const unavailable = expect.objectContaining({ code: "PRECONDITION_FAILED" });

// Source rows use questionNum, just like the parsed SQL rows passed by the router.
function bank(course: string) {
  const source: {
    questionNum: number; module: string; question: string; options: string[];
    correctIndex: number; correctAnswer: string; isCalc: "yes" | "no"; steps?: string;
    explanation?: string | null; tip?: string | null;
  }[] = JSON.parse(readFileSync(`content/us-banks/${course}/questions/bank-250.json`, "utf8"));
  return source.map(row => ({
    ...row, id: row.questionNum, isCalc: row.isCalc === "yes",
    steps: row.steps ? JSON.parse(row.steps) as unknown : undefined,
  }));
}

const fl = bank(florida);
const ind = bank(indiana);

function draws(course: string, grade: string, pool: typeof fl, candidates: number) {
  let seed = 17;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const runs = Array.from({ length: 24 }, () => selectMunicipalGradeQuestions(course, grade, pool, random));
  for (const run of runs) {
    expect(run).toHaveLength(50);
    expect(new Set(run.map(row => row.id)).size).toBe(50);
    expect(run.every(row => pool.includes(row) && row.options[row.correctIndex] === row.correctAnswer)).toBe(true);
  }
  // All reviewed candidates rotate in, including reserves. Repeated draws
  // cannot hide an edited or missing row just because there is spare capacity.
  expect(new Set(runs.flat().map(row => row.id)).size).toBe(candidates);
  return runs;
}

describe("grade-specific municipal wastewater pools", () => {
  it("covers package unit skills, disinfection, safety and rules on every Florida D form", () => {
    for (const run of draws(florida, "D", fl, 65)) {
      const ids = run.map(row => row.id);
      expect(ids.filter(n => (n >= 77 && n <= 88 && n !== 79 && n !== 86) || n === 149)).toHaveLength(9);
      expect(ids.filter(n => n >= 222 && n <= 227)).toHaveLength(4);
      expect(run.filter(row => row.isCalc)).toHaveLength(4);
      expect(ids.filter(n => [30, 32, 34, 41].includes(n))).toHaveLength(2);
      expect(ids.filter(n => [31, 63, 66, 75, 139, 142].includes(n))).toHaveLength(5);
      expect(ids.some(n => n === 139 || n === 142)).toBe(true); // blower or diffuser
      expect(ids.filter(n => [15, 16, 110, 129, 136, 138, 140, 141, 143, 144, 145, 146, 147, 148, 165].includes(n))).toHaveLength(11);
      expect(ids.filter(n => [1, 4, 6].includes(n) || (n >= 163 && n <= 172 && n !== 165))).toHaveLength(9);
      expect(ids.filter(n => n >= 173 && n <= 183)).toHaveLength(10);
    }
  });

  it("keeps Indiana I-SP focused on ponds, monitoring, lab work and safety without other licenses", () => {
    for (const run of draws(indiana, "I-SP", ind, 63)) {
      const ids = run.map(row => row.id);
      expect(ids.filter(n => (n >= 80 && n <= 92) || n === 157)).toHaveLength(12);
      expect(ids.filter(n => n >= 217 && n <= 222)).toHaveLength(5);
      expect(ids.filter(n => [142, 143, 145, 146, 147, 149, 150, 151, 154, 156, 159].includes(n))).toHaveLength(9);
      expect(ids.filter(n => [160, 161, 162, 164, 165, 168, 171, 172, 173].includes(n))).toHaveLength(8);
      expect(ids.filter(n => n >= 174 && n <= 188)).toHaveLength(7);
      expect(ids.filter(n => [21, 22, 27, 97, 110, 111, 116].includes(n))).toHaveLength(6);
      expect(ids.filter(n => [243, 244, 246, 248].includes(n))).toHaveLength(3);
      expect(run.filter(row => row.isCalc)).toHaveLength(8);
      expect(ids.some(n => n <= 20)).toBe(false); // includes generic exam length claim
    }
  });

  it("never borrows from another grade, process, or course when coverage is short", () => {
    expect(() => selectMunicipalGradeQuestions(florida, "I-SP", fl)).toThrow(unavailable);
    expect(() => selectMunicipalGradeQuestions(indiana, "D", ind)).toThrow(unavailable);
    expect(() => selectMunicipalGradeQuestions(indiana, "I-SP", fl)).toThrow(unavailable);
    expect(() => selectMunicipalGradeQuestions(florida, "D", [...fl, fl[0]])).toThrow(unavailable);
    expect(() => selectMunicipalGradeQuestions(indiana, "I-SP", ind.filter(row => row.id < 217 || row.id > 218))).toThrow(unavailable);
    expect(() => selectMunicipalGradeQuestions(florida, "D", fl.filter(row => row.id < 222 || row.id > 224))).toThrow(unavailable);
  });

  it("rejects changed content, keys, numbers or invalid solution steps even within a matching module", () => {
    // Only four disinfection calculations remain, so losing one must block issuance.
    const pool = fl.filter(row => row.id !== 226 && row.id !== 227);
    for (const edit of [
      { id: 999 }, { module: "Other" }, { question: "Replacement" }, { isCalc: false },
      { options: ["A", "B", "C", "D"] }, { correctIndex: (fl[221].correctIndex + 1) % 4 },
      { steps: [{ l: "Missing work" }] },
    ]) {
      const changed = pool.map(row => row.id === 222 ? { ...row, ...edit } : row);
      expect(() => selectMunicipalGradeQuestions(florida, "D", changed)).toThrow(unavailable);
    }
  });

  describe.each([
    { course: florida, grade: "D", source: fl, id: 222, reserves: [226, 227], candidates: 65 },
    { course: indiana, grade: "I-SP", source: ind, id: 217, reserves: [222], candidates: 63 },
  ])("reviewed solutions for $grade", ({ course, grade, source, id, reserves, candidates }) => {
    it("admits the unchanged reviewed row even with no spare topic capacity", () => {
      const pool = source.filter(row => !reserves.includes(row.id));
      const selected = selectMunicipalGradeQuestions(course, grade, pool, () => 0.5);
      expect(selected).toHaveLength(50);
      expect(selected.find(row => row.id === id)).toBe(source.find(row => row.id === id));
    });

    it("normalizes absent solution fields and worked-step object key order", () => {
      const pool = source.map(row => ({
        ...row,
        explanation: row.explanation ?? null,
        steps: row.steps == null ? null
          : (row.steps as { l: string; c: string }[]).map(({ l, c }) => ({ c, l })),
        tip: row.tip ?? null,
      }));
      draws(course, grade, pool, candidates);
    });

    it.each([
      { field: "explanation", edit: { explanation: "Unreviewed replacement explanation" } },
      { field: "valid worked steps", edit: { steps: [{ l: "Final answer", c: "Unreviewed incorrect solution" }] } },
      { field: "tip", edit: { tip: "Unreviewed replacement tip" } },
    ])("excludes changed $field and fails closed without spare coverage", ({ edit }) => {
      const changed = source.map(row => row.id === id ? { ...row, ...edit } : row);
      for (const run of draws(course, grade, changed, candidates - 1)) {
        expect(run.some(row => row.id === id)).toBe(false);
      }
      expect(() => selectMunicipalGradeQuestions(
        course, grade, changed.filter(row => !reserves.includes(row.id)),
      )).toThrow(unavailable);
    });
  });
});
