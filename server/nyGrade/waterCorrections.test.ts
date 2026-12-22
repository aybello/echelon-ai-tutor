import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import clarifications from "../../content/ny-operator-review-2026-12/clarifications.json";
import questions from "../../content/ny-operator-review-2026-12/corrections.json";
import notes from "../../content/ny-operator-review-2026-12/notes.json";
import { projectNYWaterQuestions, projectNYWaterNotes } from "./waterCorrections";

type Source = (typeof questions)[number]["expected"] & {
  bankKey: string; questionNum: number; correctAnswer: string;
};

const banks = [
  { key: "ny-water-treatment", purchasing: 4, small: 5, changed: 7 },
  { key: "ny-water-distribution", purchasing: 5, small: 6, changed: 10 },
] as const;

describe.each(banks)("$key grade projection", ({ key, purchasing, small, changed }) => {
  const read = (file: string) => JSON.parse(readFileSync(`content/us-banks/${key}/${file}`, "utf8"));
  const source: Source[] = read("questions/bank-250.json");
  const original: Record<string, { keyPoints: { body: string }[]; examTips: string[] }> =
    read("overviews.json");
  const questionEdits = questions.filter(c => c.bankKey === key);
  const noteEdits = notes.filter(c => c.bankKey === key);

  it("keeps exact source identity and answer slots while correcting text and explanations", () => {
    const result = projectNYWaterQuestions(key, source);
    expect(result).toHaveLength(250);
    expect(result[purchasing - 1].correctAnswer).toBe("Grade D");
    expect(result[small - 1].correctAnswer).toBe("Grade C");
    expect(result.filter((r, i) => r.correctAnswer !== source[i].correctAnswer)).toHaveLength(changed);
    const edits = new Map(questionEdits.map(c => [c.questionNum, c.set]));
    result.forEach((row, i) => {
      const old = source[i];
      const edit = edits.get(old.questionNum);
      if (!edit) return expect(row).toEqual(old);
      const followUp = clarifications.find(e => e.bankKey === key && e.questionNum === old.questionNum);
      const next = { ...old, ...edit, ...followUp?.set };
      const [optionA, optionB, optionC, optionD] = next.options;
      expect(row).toEqual({
        ...next, optionA, optionB, optionC, optionD, correctAnswer: next.options[old.correctIndex],
      });
    });
    const second = projectNYWaterQuestions(key, result);
    expect(second).toEqual(result);
    second[purchasing - 1].options[0] = "Synthetic mutation";
    expect(projectNYWaterQuestions(key, source)).toEqual(result);
    expect(source).toEqual(read("questions/bank-250.json"));
  });

  it("corrects each whole note exactly once and isolates returned structures", () => {
    const result = projectNYWaterNotes(key, original);
    for (const c of noteEdits) {
      const module = result[c.module];
      const texts = [...module.keyPoints.map(point => point.body), ...module.examTips];
      expect(texts).not.toContain(c.old);
      expect(texts.filter(text => text === c.new)).toHaveLength(1);
    }
    const second = projectNYWaterNotes(key, result);
    expect(second).toEqual(result);
    second[noteEdits[0].module].keyPoints[1].body = "Synthetic mutation";
    expect(projectNYWaterNotes(key, original)).toEqual(result);
    expect(original).toEqual(read("overviews.json"));
  });

  it("rejects missing, duplicate, mixed and stale snapshots before selecting a grade", () => {
    const after = projectNYWaterQuestions(key, source);
    const index = purchasing - 1;
    expect(() => projectNYWaterQuestions(key, source.slice(1))).toThrow(/stale/);
    for (const patch of [
      after[index], source[0], { explanation: "Edited" }, { optionB: "Edited" },
      { correctIndex: (source[index].correctIndex + 1) % 4 },
      { options: [...source[index].options].reverse() },
    ]) {
      const mixed = [...source];
      mixed[index] = { ...source[index], ...patch };
      expect(() => projectNYWaterQuestions(key, mixed)).toThrow(/stale/);
    }
    after.at(-1)!.question = "Edited outside correction set";
    expect(() => projectNYWaterQuestions(key, after)).toThrow(/stale/);

    const [edit] = noteEdits;
    const current = original[edit.module];
    const revised = projectNYWaterNotes(key, original);
    for (const module of [revised[edit.module],
      { ...current, keyPoints: [] }, { ...current, examTips: [...current.examTips, edit.old] }]) {
      expect(() => projectNYWaterNotes(key, { ...original, [edit.module]: module })).toThrow(/stale/);
    }
    delete revised[edit.module];
    expect(() => projectNYWaterNotes(key, revised)).toThrow(/stale/);
  });
});

function verify(...args: string[]) {
  return JSON.parse(execFileSync(process.execPath, [
    "--require", "./scripts/test-safety.cjs", "--import", "tsx", "scripts/ny-grade/verify-water-corrections.mjs",
    ...args,
  ], { encoding: "utf8", stdio: "pipe", env: { NODE_ENV: "test", PATH: process.env.PATH } }));
}

it("verifies all twelve activation pins and rehearses both correction planners in both directions", () => {
  expect(verify()).toEqual({
    mode: "offline", forwardAndReverseVerified: true, rollbackFilesPrepared: false,
    results: [
      { key: banks[0].key, rows: 250, modules: 11, questionEdits: 15, noteEdits: 5, changedAnswerTexts: 7 },
      { key: banks[1].key, rows: 250, modules: 10, questionEdits: 17, noteEdits: 6, changedAnswerTexts: 10 },
    ],
  });
});

it("writes optional inverse batches privately, refuses overwrite and accepts no apply flag", () => {
  const parent = mkdtempSync(join(tmpdir(), "ny-water-inverse-"));
  const undo = join(parent, "undo");
  try {
    expect(verify("--prepare-rollback", undo).rollbackFilesPrepared).toBe(true);
    for (const [name, count] of [["questions.json", 32], ["notes.json", 11]] as const) {
      const file = join(undo, name);
      expect(statSync(file).mode & 0o777).toBe(0o600);
      expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(count);
    }
    expect(() => verify("--prepare-rollback", undo)).toThrow(/EEXIST/);
    expect(() => verify("--apply")).toThrow(/Usage/);
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});
