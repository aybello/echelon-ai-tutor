import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { isCurrentStatement, isCurrentTechnicianItem, selectDelawareMock, selectOklahomaTechnician } from "./stateMixedMock";
import { isStateMockReserve, type ReserveRow } from "./stateMockReserve";
import { issuedPracticeThreshold, usMockFormat } from "../shared/usMockFormat";

const delaware = "de-wastewater-treatment";
function source(key: string): ReserveRow[] {
  const rows = JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
  return rows.map((row: ReserveRow & { questionNum: number }) => ({ ...row, id: row.questionNum }));
}
function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
it.each([undefined, "I", "II"] as const)("mixes two response types for Delaware %s without changing old results", grade => {
  const rows = source(delaware);
  const seen = new Set<number>();
  for (let seed = 1; seed <= 100; seed++) {
    const items = selectDelawareMock(rows, grade, random(seed));
    expect(new Set(items.map(q => q.id)).size).toBe(100);
    expect(new Set(items.map(q => q.question)).size).toBe(100);
    const binary = items.filter(q => isStateMockReserve(delaware, q.id));
    expect(binary).toHaveLength(10);
    expect(new Set(binary.map(q => q.correctIndex)).size).toBe(2);
    for (const q of binary) {
      seen.add(q.id);
      expect(q.options).toEqual(["True", "False"]);
      expect(isCurrentStatement({ ...q, questionNum: q.id }, grade)).toBe(true);
      expect(isCurrentStatement({ ...q, questionNum: q.id, question: "replaced" }, grade)).toBe(false);
    }
    if (grade) expect(items.filter(q => q.id < 82001 && q.module === "Activated sludge")).toHaveLength(grade === "I" ? 6 : 14);
  }
  expect(seen.size).toBe(grade ? 16 : 32);
  const form = usMockFormat(delaware, "DE", undefined, grade);
  expect(form).toMatchObject({ count: 100, scoredCount: 100, passThreshold: .75, delawareThreshold: .75 });
  expect(issuedPracticeThreshold(delaware, 100, .75, {})).toBe(.7);
});
it.each(["ok-water-distribution", "ok-wastewater-collection"])("covers both Class T subjects from %s", key => {
  const rows = source(key);
  const seen = new Set<number>();
  for (let seed = 1; seed <= 100; seed++) {
    const items = selectOklahomaTechnician(key, rows, random(seed));
    expect(new Set(items.map(q => q.id)).size).toBe(50);
    expect(new Set(items.map(q => q.question)).size).toBe(50);
    const additions = items.filter(q => isStateMockReserve(key, q.id));
    expect(additions).toHaveLength(15);
    expect(additions.filter(q => q.module === "Distribution and disinfection")).toHaveLength(3);
    expect(additions.filter(q => q.module === "Collection equipment")).toHaveLength(3);
    for (const q of additions) {
      seen.add(q.id);
      expect(isCurrentTechnicianItem({ ...q, questionNum: q.id })).toBe(true);
      expect(q.options).toHaveLength(4);
    }
  }
  expect(seen.size).toBe(20);
});
