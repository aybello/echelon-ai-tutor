import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isCurrentMiSupplement, miMockSupplement } from "./miMockSupplement";
import { isCurrentNcSupplement, ncMockSupplement } from "./ncMockSupplement";
import { michigan, miVersions, northCarolina, ncVersions } from "./stateGradePlans";
import { selectStateGradeQuestions } from "./stateGradePool";

const miKey = "mi-wastewater-treatment";
const ncKey = "nc-water-treatment";

function readBank(key: string) {
  const source: {
    questionNum: number; question: string; module: string; difficulty: string; isCalc: "yes" | "no";
    options: string[]; correctIndex: number; steps?: string;
  }[] = JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
  return source.map(row => ({
    ...row, id: row.questionNum, isCalc: row.isCalc === "yes",
    steps: row.steps ? JSON.parse(row.steps) as unknown : undefined,
  }));
}
const mi = readBank(miKey);
const nc = readBank(ncKey);

function rotations(course: string, grade: string, records: typeof mi) {
  let seed = 875;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: 96 }, () => selectStateGradeQuestions(course, grade, records, random));
}

describe("Michigan EGLE municipal C and D", () => {
  it.each([["C", 16, 165], ["D", 12, 178]] as const)("keeps %s one- and two-point blocks independent", (grade, math, total) => {
    const attempts = rotations(miKey, grade, mi);
    for (const draw of attempts) {
      expect(draw.length).toBe(75);
      expect(new Set(draw.map(q => q.id)).size).toBe(75);
      expect(new Set(draw.map(q => q.question)).size).toBe(75);
      const basic = draw.slice(0, 50);
      const application = draw.slice(50);
      expect(basic.every(q => !q.isCalc)).toBe(true);
      expect(application.filter(q => q.isCalc)).toHaveLength(math);
      expect(basic.filter(q => q.id >= 60001)).toHaveLength(grade === "C" ? 5 : 4);
      expect(application.filter(q => q.id >= 60001)).toHaveLength(2);
      if (grade === "D") {
        expect(basic.filter(q => q.difficulty === "easy").length).toBeGreaterThanOrEqual(5);
        expect(application.every(q => q.difficulty === "medium")).toBe(true);
      } else {
        expect(application.filter(q => q.difficulty === "hard").length).toBeGreaterThanOrEqual(6);
      }
      expect(draw.every(q => q.id < 80 || q.id > 92)).toBe(true);
    }
    expect(new Set(attempts.flatMap(draw => draw.map(q => q.id))).size).toBe(total);
  });
});

// Exam counts in source order, NC DEQ Well & Surface Needs to Know, pp. 1–7.
// The questions-on-exam column differs from the publisher's inventory column.
const outlines = [
  ["A-Surface", 70, 15, [2,3,3,2,1,1,2,2,2,2,3,3,3,3,3,3,3,2,1,2,3,2,3,1,2,2,2,1,3,2,2,1]],
  ["B-Surface", 45, 10, [2,2,2,1,1,2,1,2,2,2,2,1,2,2,2,2,1,1,1,2,1,1,1,2,1,2,1,1,1,1]],
  ["C-Surface", 45, 10, [2,2,2,1,1,2,1,1,2,2,2,2,2,2,2,1,3,2,1,2,1,2,2,3,2]],
  ["A-Well", 70, 15, [3,3,3,1,2,1,3,2,3,3,3,3,3,3,2,2,3,3,3,3,3,2,1,2,1,2,2,2,1,1,1]],
  ["B-Well", 45, 10, [2,2,1,1,1,1,1,2,2,2,2,2,2,1,1,2,2,2,2,2,2,1,2,1,1,1,2,1,1]],
  ["C-Well", 45, 10, [2,2,1,1,2,1,2,2,2,3,2,2,2,2,2,3,2,2,2,1,2,3,2]],
  ["D-Well", 45, 10, [6,1,1,5,2,5,3,2,2,5,1,2,2,3,3,2]],
] as const;

describe("North Carolina DEQ", () => {
  it.each(outlines)("matches each published %s topic and calculation count", (grade, total, math, counts) => {
    const [areas] = northCarolina[grade];
    expect(areas.map(([, target]) => target)).toEqual(counts);
    const attempts = rotations(ncKey, grade, nc);
    for (const draw of attempts) {
      const ids = new Set(draw.map(q => q.id));
      expect(draw).toHaveLength(total);
      expect(ids.size).toBe(total);
      expect(new Set(draw.map(q => q.question)).size).toBe(total);
      expect(draw.filter(q => q.isCalc)).toHaveLength(math);
      expect(areas.map(([, , candidates]) => candidates.filter(id => ids.has(id)).length)).toEqual(counts);
      const construction = draw.filter(q => q.id >= 50034 && q.id <= 50041);
      const coagulation = draw.filter(q => q.id >= 41 && q.id <= 60);
      if (grade.endsWith("-Well")) {
        expect(construction.length).toBeGreaterThanOrEqual(2);
        expect(coagulation).toHaveLength(0);
      } else {
        expect(construction).toHaveLength(0);
        expect(coagulation.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(new Set(attempts.flatMap(draw => draw.map(q => q.id))).size).toBe(areas.flatMap(([, , ids]) => ids).length);
  });
});

describe("reviewed state question identities", () => {
  it("covers every reserved item and every pinned source row exactly within its own course", () => {
    for (const [plans, versions, extra] of [
      [michigan, miVersions, miMockSupplement()], [northCarolina, ncVersions, ncMockSupplement()],
    ] as const) {
      const candidates = Object.values(plans).flat(1).flatMap(area => area.flatMap(([, , ids]) => ids));
      const reviewed = [...Object.keys(versions).map(Number), ...extra.map(q => q.id)];
      expect(new Set(candidates)).toEqual(new Set(reviewed));
      expect(new Set(reviewed).size).toBe(reviewed.length);
    }
  });

  it("rejects wrong courses, foreign grades, duplicate identities and collisions with the reserve", () => {
    for (const [courseKey, grade] of [[miKey, "A"], [ncKey, "D"], [ncKey, "__proto__"], [miKey, "D-Well"], ["fl-wastewater-treatment", "D"]]) {
      expect(() => selectStateGradeQuestions(courseKey, grade, mi)).toThrow(expect.objectContaining({ code: "BAD_REQUEST" }));
    }
    const blocked = expect.objectContaining({ code: "PRECONDITION_FAILED" });
    expect(() => selectStateGradeQuestions(ncKey, "B-Surface", mi)).toThrow(blocked);
    expect(() => selectStateGradeQuestions(miKey, "D", [...mi, mi[0]])).toThrow(blocked);
    expect(() => selectStateGradeQuestions(ncKey, "D-Well", [...nc, { ...nc[0], id: 50101 }])).toThrow(blocked);
    expect(() => selectStateGradeQuestions(miKey, "C", [...mi, { ...mi[0], id: 60099 }])).toThrow(blocked);
  });

  it("rejects shortages from modified keys, text, choices or malformed solutions", () => {
    // Leave exactly four eligible activated sludge calculations on Class C.
    const pool = mi.filter(row => ![208, 209, 210].includes(row.id));
    expect(selectStateGradeQuestions(miKey, "C", pool)).toHaveLength(75);
    for (const edit of [
      { correctIndex: (mi[198].correctIndex + 1) % 4 }, { question: "Altered" },
      { module: "Other" }, { options: ["A", "B", "C", "D"] }, { isCalc: false },
      { steps: [{ l: "Missing work" }] },
    ]) {
      const modified = pool.map(q => q.id === 199 ? { ...q, ...edit } : q);
      expect(() => selectStateGradeQuestions(miKey, "C", modified)).toThrow(expect.objectContaining({ code: "PRECONDITION_FAILED" }));
    }
    expect(() => selectStateGradeQuestions(ncKey, "A-Surface", nc.filter(q => q.id < 227 || q.id > 250)))
      .toThrow(expect.objectContaining({ code: "PRECONDITION_FAILED" }));
  });

  it("pins the two private banks and rejects changed snapshots after issuance", () => {
    for (const [records, current, checksum] of [
      [miMockSupplement(), isCurrentMiSupplement, "232a4245c6a7b89bff7a92c7f956f9fc203006f8e64f8db2f88c1670f0484554"],
      [ncMockSupplement(), isCurrentNcSupplement, "45ef22c1ea51f379bea0e27d4c85b200ccfc8db0f3fcfe9f8cc5fdc00beccebd"],
    ] as const) {
      expect(createHash("sha256").update(JSON.stringify(records)).digest("hex")).toBe(checksum);
      expect(new Set(records.map(q => q.question)).size).toBe(records.length);
      for (const q of records) {
        const issued = { ...q, questionNum: q.id };
        expect(current(issued)).toBe(true);
        expect(current({ ...issued, correctIndex: (q.correctIndex + 1) % 4 })).toBe(false);
        expect(current({ ...issued, question: q.question + "?" })).toBe(false);
        expect(current({ ...issued, module: "Different" })).toBe(false);
        expect(new Set(q.options.map(value => value.trim())).size).toBe(4);
        expect(q.explanation.length).toBeGreaterThan(40);
        q.options[1] = "Changed";
        expect(current(issued)).toBe(false);
      }
    }
  });

  it("checks every new numerical key and its worked explanation", () => {
    const rows = ncMockSupplement().filter(q => q.isCalc);
    expect(rows.map(q => Number.parseFloat(q.options[q.correctIndex].replaceAll(",", "")))).toEqual([
      300, 665, 620, 8976, 628, 19000, 7480, 250, 35, 17, 3.30, 0.14, 1.2, 96, 75, 2400,
      111, 40, 147, 75, 25, 7.5, 8.34, 2.4, 1.1, 30, 3, 30, 20, 4, 60, 22.5,
    ]);
    for (const q of rows) expect(q.steps?.every(({ l, c }) => l.length > 0 && c.length > 0)).toBe(true);
  });
});
