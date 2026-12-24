import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import edits from "../content/central-review-2026-12/edits.json";
import { reviewedCentralChapters } from "./centralCourseReview";
import { reviewedExamRow } from "./examFormatClarifications";

type Row = {
  questionNum: number; bankKey: string; question: string; options: string[]; steps?: string;
  correctIndex: number; correctAnswer: string; explanation: string; isCalc: "yes" | "no";
};
const source = (key: string): Row[] =>
  JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
const book = (key: string) =>
  JSON.parse(readFileSync("content/us-banks/" + key + "/overviews.json", "utf8")) as Record<string, { title: string; intro: string }>;
const banks = Object.keys(edits) as (keyof typeof edits)[];
const stored = (row: Row) => ({ ...row, options: JSON.stringify(row.options) });

it("accounts for all four reviewed subjects in each state", () => {
  expect(banks).toEqual(["co","ia","mo"].flatMap(s => ["wastewater-collection","wastewater-treatment","water-distribution","water-treatment"].map(subject => s + "-" + subject)));
  expect(banks.reduce((n,k) => n + edits[k].questions.length, 0)).toBe(497);
  expect(banks.reduce((n,k) => n + edits[k].chapters.length, 0)).toBe(99);
  expect(banks.reduce((n,k) => n + Object.keys(book(k)).length, 0)).toBe(141);
  expect(banks.reduce((n,k) => n + source(k).filter(q => q.isCalc === "yes").length, 0)).toBe(726);
});

describe.each(banks)("%s", key => {
  it("matches every reviewed version, preserves answer position and leaves all other items alone", () => {
    const rows = source(key);
    expect(rows).toHaveLength(250);
    const actual: number[] = [];
    const prompts = new Set<string>();
    for (const original of rows) {
      const q = Object.freeze(stored(original));
      const n = q.questionNum;
      const shown = reviewedExamRow(key, n, q);
      const edit = edits[key].questions.find(e => e.questionNum === n);
      const options = JSON.parse(shown.options) as string[];
      expect(original.options[q.correctIndex]).toBe(original.correctAnswer);
      expect(shown.correctIndex).toBe(q.correctIndex);
      expect(new Set(options.map(x => x.trim().toLowerCase())).size).toBe(4);
      expect(shown.explanation).not.toMatch(/×\s*×/);
      if (q.isCalc === "yes") {
        expect(shown.steps).not.toMatch(/×\s*×/);
        expect(JSON.parse(shown.steps!).length).toBeGreaterThan(0);
      }
      prompts.add(shown.question);
      if (!edit) {
        expect(shown).toBe(q);
        continue;
      }
      actual.push(n);
      expect(shown, key + " #" + n).not.toBe(q);
      const set: { question?: string; explanation?: string; options?: string[]; steps?: unknown } = edit.set;
      expect(shown.question).toBe(set.question ?? q.question);
      expect(shown.explanation).toBe(set.explanation ?? q.explanation);
      expect(options).toEqual(set.options ?? original.options);
      expect(shown.steps).toBe(set.steps ? JSON.stringify(set.steps) : q.steps);
      expect(reviewedExamRow(key, n, shown)).toBe(shown);
      for (const change of [
        { question: "Changed" }, { options: JSON.stringify([...original.options].reverse()) },
        { options: "{" }, { correctIndex: (q.correctIndex + 1) % 4 }, { steps: "[]" },
        { explanation: "Later local correction" },
      ]) {
        const other = { ...q, ...change };
        expect(reviewedExamRow(key, n, other)).toBe(other);
      }
    }
    expect(actual).toEqual(edits[key].questions.map(e => e.questionNum));
    expect(prompts.size).toBe(250);
  });
  it("preserves later chapter revisions and applies each change only to the complete matching chapter", () => {
    const original = book(key);
    const display = reviewedCentralChapters(key, original);
    expect(Object.keys(display)).toEqual(Object.keys(original));
    for (const edit of edits[key].chapters) {
      const chapter = original[edit.title];
      expect(display[edit.title]).toEqual({ ...chapter, ...edit.set });
      expect(display[edit.title]).not.toEqual(chapter);
      const newer = { ...chapter, intro: "Local operator version" };
      expect(reviewedCentralChapters(key, { [edit.title]: newer })[edit.title]).toBe(newer);
    }
  });
});

it("keeps the alarm, vertical-rise and revised concentration examples consistent", () => {
  for (const state of ["co","ia","mo"]) {
    const key = state + "-water-distribution";
    const rows = source(key).map(q => reviewedExamRow(key, q.questionNum, stored(q)));
    const alarm = rows.find(q => q.question.includes("hydrogen sulfide monitor alarms"))!;
    expect(JSON.parse(alarm.options)[alarm.correctIndex]).toContain("Exit immediately");
    expect(alarm.explanation).toContain("renewed authorization");
    const ladder = rows.find(q => q.question.includes("top of the rails"))!;
    expect(ladder.steps).toContain("vertical rise");
    expect(ladder.explanation).toContain("longer");
    expect(rows.find(q => q.questionNum === 226)?.question).toContain("Ignoring demand");
  }
});
