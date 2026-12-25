import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { illinoisGrades, illinoisGuideTopics, illinoisTargets } from "../shared/illinoisMock";
import { selectIllinoisMock } from "./illinoisMock";
import { parseLearnerQuestions } from "./routers/quizRouter";
import { illinoisTechnical } from "./illinoisTechnical";
import { illinoisOperations } from "./illinoisOperations";
import { illinoisProcess } from "./illinoisProcess";

const bank = JSON.parse(readFileSync("content/us-banks/il-wastewater-treatment/questions/bank-250.json", "utf8"));
const rows = parseLearnerQuestions(bank.map((q: { options: string[] }) => ({ ...q, options: JSON.stringify(q.options) })));
it("keeps the original 28-domain table including the non-100 reference sums", () => {
  expect(rows).toHaveLength(250);
  expect(Object.keys(illinoisGuideTopics)).toHaveLength(28);
  expect(illinoisGrades.map((_, i) => Object.values(illinoisGuideTopics).reduce((sum, group) => sum + group[i], 0)))
    .toEqual([102, 101, 100, 100]);
  const additions = [...illinoisTechnical, ...illinoisOperations, ...illinoisProcess];
  expect(new Set(additions.map(q => q.id)).size).toBe(additions.length);
  for (const q of additions) {
    expect(q.isCalc).toBe(false);
    expect(Object.hasOwn(illinoisGuideTopics, q.module)).toBe(true);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.correctIndex]).toBeTruthy();
  }
});
it.each(illinoisGrades)("draws the adjusted %s blueprint over 50 seeds", grade => {
  const targets = illinoisTargets(grade);
  for (let seed = 1; seed <= 50; seed++) {
    let state = seed;
    const sample = selectIllinoisMock(grade, rows, () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32));
    expect(new Set(sample.map(q => q.question)).size).toBe(100);
    expect(sample.filter(q => q.isCalc)).toHaveLength(10);
    for (const [area, count] of Object.entries(targets))
      expect(sample.filter(q => q.module === area)).toHaveLength(count);
  }
});
it("holds a class if an earlier reviewed number has been replaced", () => {
  expect(() => selectIllinoisMock("IL-4", rows.map(q => q.id === 217 ? { ...q, question: "New question" } : q)))
    .toThrow("reviewed Illinois");
  expect(() => selectIllinoisMock("IL-1", [...rows, { ...rows[0], id: 85001 }])).toThrow("reviewed Illinois");
});
