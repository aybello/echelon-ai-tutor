import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clarifyExamFormat, reviewedClarifications as changes } from "./examFormatClarifications";

const banks: Record<string, number[]> = {
  "wi-wastewater-ss-basic": [23, 45, 52],
  "in-water-treatment": [7, 17],
  "in-water-distribution": [7, 14],
  "in-wastewater-treatment": [13],
  "il-water-supply": [3, 4],
  "il-wastewater-collection": [2, 3],
  "il-wastewater-treatment": [5, 6],
  "oh-water-treatment": [4, 5],
  "oh-water-distribution": [10, 11],
  "oh-wastewater-treatment": [5, 6],
  "oh-wastewater-collection": [4, 5, 17],
};

describe("state exam and safety clarifications", () => {
  it("projects only exact reviewed text pairs from the eleven original banks", () => {
    expect(changes).toHaveLength(23);
    for (const [key, numbers] of Object.entries(banks)) {
      const rows: (Parameters<typeof clarifyExamFormat>[2] & { questionNum: number })[] =
        JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
      const changed: number[] = [];
      for (const row of rows) {
        const { questionNum, question, explanation } = row;
        const view = clarifyExamFormat(key, questionNum, Object.freeze(row));
        if (view.question === question && view.explanation === explanation) continue;
        changed.push(questionNum);
        const edit = changes.find(e => e.bankKey === key && e.questionNum === questionNum)!;
        expect(edit.keyChanged).toBe(false);
        expect(view).toEqual({ question, ...edit.set });
        expect(clarifyExamFormat(key, questionNum, {
          ...row, options: JSON.stringify(row.options), steps: null,
        })).toEqual(view);
        expect(clarifyExamFormat(key, questionNum, { ...row, ...view })).toEqual(view);
      }
      expect(changed).toEqual(numbers);
    }
  });

  it("leaves each new or mismatched item intact", () => {
    for (const { bankKey, questionNum, expected } of changes) {
      for (const variant of [
        { ...expected, options: [...expected.options].reverse() },
        { ...expected, options: "malformed" },
        { ...expected, steps: [] },
        { ...expected, correctIndex: (expected.correctIndex + 1) % 4 },
        { ...expected, question: "New prompt" },
        { ...expected, explanation: "Updated guidance" },
      ]) {
        const { question, explanation } = variant;
        expect(clarifyExamFormat(bankKey, questionNum, variant)).toEqual({ question, explanation });
      }
      const { question, explanation } = expected;
      expect(clarifyExamFormat("unrelated", questionNum, expected)).toEqual({ question, explanation });
      expect(clarifyExamFormat(bankKey, questionNum + 1, expected)).toEqual({ question, explanation });
    }
  });

  it("distinguishes sewage hazards, trench protection and oxygen alarms", () => {
    const explanation = (n: number) => changes.find(edit =>
      edit.bankKey === "wi-wastewater-ss-basic" && edit.questionNum === n)!.set.explanation;
    expect(explanation(23)).toMatch(/splash protection.*blood-contaminated sharp/);
    expect(explanation(45)).toMatch(/Benching cuts.*Shoring supports.*shield protects/);
    expect(explanation(52)).toMatch(/below its low limit.*above its high limit.*evacuation/);
  });

  it("distinguishes the state programs and the two Ohio Class A exams", () => {
    const read = (key: string, n: number) => {
      const row = changes.find(e => e.bankKey === key && e.questionNum === n)!;
      return clarifyExamFormat(key, n, row.expected);
    };
    expect(read("il-water-supply", 3).question).toContain("four practice sets of 25");
    expect(read("il-water-supply", 4).explanation).toContain("9 a.m. to 2 p.m.");
    for (const [bank, n] of [["oh-water-treatment", 4], ["oh-wastewater-treatment", 5]] as const) {
      expect(read(bank, n).question).toContain("Class I");
      expect(read(bank, n).explanation).toMatch(/100 scored.*10 unscored.*Class A.*50/);
      const timing = read(bank, n + 1).explanation;
      expect(timing).toMatch(/180 minutes.*120 minutes/);
      expect(timing).toContain("Class A");
    }
  });
});
