import { dedicatedCaliforniaPools } from "./californiaDedicatedPools";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  californiaMockSupplement, isCurrentCaliforniaSupplement, selectCaliforniaGradeQuestions,
} from "./californiaGradePool";
import { californiaVersions } from "./californiaQuestionVersions";
import { isStateMockReserve } from "./stateMockReserve";

function calculationPatterns(rows: { question: string }[]) {
  return new Set(rows.map(q => q.question.toLowerCase().replace(/[0-9.,]*[0-9]/g, "#").trim()));
}

const key = "ca-wastewater-treatment";
const source: {
  questionNum: number; module: string; question: string; options: string[];
  correctIndex: number; isCalc: "yes" | "no"; steps?: string;
}[] = JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
const pool = source.map(row => ({
  ...row, id: row.questionNum, isCalc: row.isCalc === "yes",
  steps: row.steps ? JSON.parse(row.steps) as unknown : undefined,
}));

describe("California State Water Board wastewater treatment practice", () => {
  it.each([
    ["II", 50, 30, 0, 90],
    ["III", 25, 20, 6, 61],
  ] as const)("keeps the Grade %s section order and scope across rotations",
    (grade, statementCount, choiceCount, essayCount, total) => {
      let seed = 875;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const seen = new Set<number>();
      const advanced = ["Process control", "Activated sludge configurations", "Tertiary treatment"];
      for (let n = 0; n < 64; n++) {
        const rows = selectCaliforniaGradeQuestions(key, grade, pool, random);
        expect(rows).toHaveLength(total);
        expect(new Set(rows.map(q => q.id)).size).toBe(total);
        expect(new Set(rows.map(q => q.question)).size).toBe(total);
        const statements = rows.slice(0, statementCount);
        const choices = rows.slice(statementCount, statementCount + choiceCount);
        const cases = rows.slice(statementCount + choiceCount, -10);
        const calculations = rows.slice(-10);
        expect(statements.every(q => isStateMockReserve(key, q.id) && !q.isCalc
          && q.options.length === 2 && q.options[0] === "True" && q.options[1] === "False")).toBe(true);
        expect(statements.filter(q => advanced.includes(q.module))).toHaveLength(grade === "III" ? 10 : 0);
        expect(choices.every(q => !!californiaVersions[q.id] && !q.isCalc && q.options.length === 4)).toBe(true);
        expect(cases).toHaveLength(essayCount);
        expect(new Set(cases.map(q => q.module)).size).toBe(essayCount);
        expect(cases.every(q => q.module.startsWith("Case · ") && !q.isCalc && q.options.length === 4)).toBe(true);
        expect(choices.every(q => q.id !== 6 && q.id !== 14)).toBe(true);
        expect(calculationPatterns(calculations).size).toBe(10);
        expect(calculations.every(q => q.isCalc && q.options.length === 4)).toBe(true);
        expect(calculations.filter(q => !!californiaVersions[q.id])).toHaveLength(grade === "III" ? 7 : 10);
        if (grade === "II") {
          expect(choices.every(q => q.module !== "Process control" && (q.id < 101 || q.id > 105))).toBe(true);
          expect(calculations.filter(q => [199, 213, 247].includes(q.id))).toHaveLength(1);
          expect(calculations.filter(q => [200, 214, 250].includes(q.id))).toHaveLength(1);
        } else {
          for (const topic of ["Nitrogenous BOD", "Polymer use", "Pump efficiency"]) {
            expect(calculations.filter(q => q.module === topic && isStateMockReserve(key, q.id))).toHaveLength(1);
          }
          expect(choices.filter(q => q.module === "Process control")).toHaveLength(3);
          expect(choices.filter(q => [152, 155, 156, 157, 159, 160, 161, 170].includes(q.id))).toHaveLength(2);
          expect(calculations.filter(q => [225, 228, 230, 231].includes(q.id))).toHaveLength(1);
        }
        rows.forEach(q => seen.add(q.id));
      }
      const available = californiaMockSupplement().filter(q => grade === "III" ||
        (!advanced.includes(q.module) && q.options.length === 2));
      expect(available.every(q => seen.has(q.id))).toBe(true);
      expect([...seen].filter(id => id <= 250).length).toBeGreaterThan(100);
    });

  it("checks each new Grade III calculation against its inputs and worked solution", () => {
    const expected = [
      54 - 38, 11 * 4.57, (27 - 12) * 1.6 * 8.34, 6 * 4.57 + 4 * 1.14,
      9000 / 2000 * 12, 14 / (8.75 * 0.25), 2.5 * 8 / (8.34 * 0.004 * 60), 8 * 9 * 0.30 / 3.6,
      990 * 64 / (3960 * 20) * 100, 1320 * 90 * 0.746 / (3960 * 37.3 * 0.9) * 100,
      880 * 72 * 1.08 / (3960 * 24) * 100, 1980 * (68 - 8) / (3960 * 40) * 100,
    ];
    const calculations = californiaMockSupplement().filter(row => row.isCalc);
    expect(calculations).toHaveLength(expected.length);
    for (const row of calculations) {
      const answer = row.options[row.correctIndex];
      expect(Number.parseFloat(answer)).toBeCloseTo(expected[row.id - 72001], 1);
      expect(row.steps!.length).toBeGreaterThanOrEqual(2);
      expect(row.steps!.at(-1)!.c.endsWith(answer)).toBe(true);
    }
  });

  it("recognizes private review rows only with the original text, options and key", () => {
    const extra = californiaMockSupplement();
    expect(extra.filter(row => row.options.length === 2)).toHaveLength(106);
    expect(extra.filter(row => row.options.length === 4 && !row.isCalc)).toHaveLength(18);
    expect(new Set(extra.map(q => q.question)).size).toBe(extra.length);
    for (const row of extra) {
      expect(isStateMockReserve(key, row.id)).toBe(true);
      expect(new Set(row.options).size).toBe(row.options.length);
      expect(row.options[row.correctIndex]).toBeTruthy();
      expect(row.explanation.trim().length).toBeGreaterThan(60);
      const issued = { ...row, questionNum: row.id };
      expect(isCurrentCaliforniaSupplement(issued)).toBe(true);
      expect(isCurrentCaliforniaSupplement({ ...issued, questionNum: 79999 })).toBe(false);
      expect(isCurrentCaliforniaSupplement({ ...issued, question: "Changed" })).toBe(false);
      expect(isCurrentCaliforniaSupplement({ ...issued, correctIndex: (row.correctIndex + 1) % row.options.length })).toBe(false);
      expect(isCurrentCaliforniaSupplement({ ...issued, options: [...row.options, "Extra"] })).toBe(false);
      expect(isCurrentCaliforniaSupplement({ ...issued, options: [...row.options].reverse() })).toBe(false);
    }
    extra[0].options[0] = "Changed";
    expect(californiaMockSupplement()[0].options).toEqual(["True", "False"]);
  });

  it("rejects other courses, ambiguous identities and unreviewed substitutions", () => {
    expect(() => selectCaliforniaGradeQuestions("ca-water-distribution", "II", pool)).toThrow(/Unsupported/);
    expect(() => selectCaliforniaGradeQuestions(key, "IV", pool)).toThrow(/Unsupported/);
    expect(() => selectCaliforniaGradeQuestions(key, "III", [...pool, pool[0]])).toThrow(/unavailable/);
    expect(() => selectCaliforniaGradeQuestions(key, "II", [...pool, { ...pool[0], id: 70001 }])).toThrow(/unavailable/);
    const missing = pool.filter(row => ![199, 213, 247].includes(row.id));
    const svi = pool.find(row => row.id === 199)!;
    expect(() => selectCaliforniaGradeQuestions(key, "II", missing)).toThrow(/unavailable/);
    for (const replacement of [
      { ...svi, correctIndex: (svi.correctIndex + 1) % 4 },
      { ...svi, options: [...svi.options].reverse() },
      { ...svi, steps: [{ c: "Missing required label" }] },
      { ...svi, question: "Changed calculation" },
      { ...svi, module: "Different topic" },
      { ...svi, isCalc: false },
    ]) {
      expect(() => selectCaliforniaGradeQuestions(key, "II", [...missing, replacement])).toThrow(/unavailable/);
    }
    expect(selectCaliforniaGradeQuestions(key, "II", [...missing, svi]).some(q => q.id === svi.id)).toBe(true);
  });
});

describe("California dedicated grade banks", () => {
  it.each([
    ["I", 45, 0, 10, 80],
    ["IV", 0, 24, 15, 64],
    ["V", 0, 29, 16, 70],
  ] as const)("rotates the Grade %s sections without borrowing another grade or an unreviewed revision",
    (grade, binary, cases, math, total) => {
      const course = key + "-" + grade.toLowerCase();
      const source: Array<{questionNum: number; module: string; question: string; options: string[]; correctIndex: number; isCalc: string; steps?: string}> = JSON.parse(readFileSync("content/us-banks/" + course + "/questions/bank-500.json", "utf8"));
      const candidates = source.map(row => ({ ...row, id: row.questionNum, isCalc: row.isCalc === "yes",
        steps: typeof row.steps === "string" ? JSON.parse(row.steps) : undefined }));
      const form = dedicatedCaliforniaPools[grade];
      const ids = (section: typeof form.choice) => new Set(Object.values(section).flatMap(([, ids]) => ids));
      const choices = ids(form.choice);
      const scenarios = ids(form.cases ?? {});
      const calculations = ids(form.math);
      const statements = ids(form.statements ?? {});
      expect([...choices].some(id => scenarios.has(id))).toBe(false);
      expect([...choices, ...scenarios, ...calculations].sort((a,b) => a-b))
        .toEqual(Object.keys(form.versions).map(Number));
      const seen = new Set<number>();
      let seed = 407;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 48; i++) {
        const draw = selectCaliforniaGradeQuestions(course, grade, candidates, random);
        expect(new Set(draw.map(row => row.id)).size).toBe(total);
        expect(new Set(draw.map(row => row.question)).size).toBe(total);
        expect(draw.slice(0, binary).every(q => statements.has(q.id) && q.options.length === 2
          && isStateMockReserve(course, q.id) && !q.isCalc)).toBe(true);
        expect(draw.slice(binary, binary + 25).every(q => choices.has(q.id) && !q.isCalc)).toBe(true);
        expect(draw.slice(binary + 25, -math)).toHaveLength(cases);
        expect(draw.slice(binary + 25, -math).every(q => scenarios.has(q.id) && !q.isCalc)).toBe(true);
        expect(draw.slice(-math).every(q => q.isCalc && calculations.has(q.id))).toBe(true);
        expect(calculationPatterns(draw.slice(-math)).size).toBe(math);
        draw.forEach(row => seen.add(row.id));
      }
      expect(seen.size).toBeGreaterThan(200);
      expect(() => selectCaliforniaGradeQuestions(course, grade, candidates.filter(q => !q.isCalc))).toThrow(/unavailable/);
      expect(() => selectCaliforniaGradeQuestions(course, grade, candidates.map(q =>
        q.isCalc ? { ...q, question: "Later revision" } : q))).toThrow(/unavailable/);
      expect(() => selectCaliforniaGradeQuestions(course, grade, [...candidates, candidates[0]])).toThrow(/unavailable/);
      expect(() => selectCaliforniaGradeQuestions(key, grade, candidates)).toThrow(/Unsupported/);
    });
});
