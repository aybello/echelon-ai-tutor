import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import changes from "../content/us-choice-review-2026-12/edits.json";
import california from "../content/us-choice-review-2026-12/california.json";
import collection from "../content/us-choice-review-2026-12/collection-mock.json";
import duplicates from "../content/us-choice-review-2026-12/collection-overlap.json";
import originalDuplicates from "../content/us-question-review-2026-12/collection-overlap.json";
import { projectCollection } from "./collectionMockPool";
import { WPI_COLLECTION_BANK } from "./mockBlueprint";
import { MAX_OPTION_CODE_UNITS } from "./practiceReviewEligibility";
import { applyChoiceRevision, reviewedExamRow } from "./practiceRevision";
import { usStudyRows } from "./usSharedPractice";

const read = (path: string) => JSON.parse(readFileSync("content/" + path, "utf8"));
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

describe("answer choice review", () => {
  it("limits the review to unique educational edits across the 40 flagged banks", () => {
    const ids = new Set<string>();
    const banks = new Set<string>();
    for (const { bankKey, questionNum, expect: digest, set } of changes) {
      const id = bankKey + ":" + questionNum;
      if (ids.has(id) || !Number.isSafeInteger(questionNum) || questionNum < 1 ||
          !/^[a-f0-9]{64}$/.test(digest) ||
          !Object.keys(set).every(k => ["question", "options", "explanation", "steps"].includes(k)) ||
          ![set.question, set.explanation].every(v => v === undefined || v.trim()) ||
          (set.steps && set.steps.length > 0) ||
          set.options.length !== 4 || new Set(set.options.map(o => o.trim().toLowerCase())).size !== 4 ||
          !set.options.every(o => o.trim() && o.length <= MAX_OPTION_CODE_UNITS)) {
        throw new Error("Invalid choice revision " + id);
      }
      ids.add(id);
      banks.add(bankKey);
    }
    expect(banks.size).toBe(40);
  });

  it("applies a pinned revision once to both SQL and parsed choices without changing the key", () => {
    const bank = "ca-wastewater-treatment-iv";
    const rows = read("us-banks/" + bank + "/questions/bank-500.json");
    const id = 32;
    const source = rows[id - 1];
    const parsed = reviewedExamRow(bank, id, source);
    expect(parsed.options).not.toEqual(source.options);
    expect(parsed.correctIndex).toEqual(source.correctIndex);
    const sql = { ...source, options: JSON.stringify(source.options), tip: "outdated" };
    const updated = reviewedExamRow(bank, id, sql);
    expect(JSON.parse(updated.options)).toEqual(parsed.options);
    expect(updated.tip).toBeNull();
    expect(reviewedExamRow(bank, id, updated)).toBe(updated);
    for (const drift of [
      { options: "{" }, { options: JSON.stringify([...source.options].reverse()) },
      { correctIndex: (source.correctIndex + 1) % 4 }, { question: source.question + " New" },
      { explanation: "Different solution" }, { steps: '[{"l":"Changed","c":"Working"}]' },
    ]) {
      const changed = { ...sql, ...drift };
      expect(applyChoiceRevision(bank, id, changed)).toBe(changed);
    }
  });

  it("pins the actual revised California questions used by the grade selectors", () => {
    for (const [bank, versions] of Object.entries(california)) {
      const rows = read("us-banks/" + bank + "/questions/bank-500.json");
      for (const [id, expected] of Object.entries(versions)) {
        const src = rows[+id - 1];
        const row = reviewedExamRow(bank, +id, src);
        expect(row.options).not.toEqual(src.options);
        expect(hash(JSON.stringify([+id, row.module, row.question, row.options,
          row.correctIndex, row.isCalc === "yes"]))).toBe(expected);
      }
    }
  });

  it("retains existing collection classifications for exact reviewed revisions and rejects drift", () => {
    const rows = ["exam-bank-expansion", "exam-bank-gap-1000"].flatMap(dir =>
      read(dir + "/wpi-class4-water-coll/additions.json"));
    const source = rows.filter(q => Object.hasOwn(collection, q.questionNum))
      .map(q => ({ ...q, id: q.questionNum, isCalc: q.isCalc === "yes" }));
    expect(source.length).toBe(Object.keys(collection).length);
    const updated = source.map(q => reviewedExamRow(WPI_COLLECTION_BANK, q.id, q));
    const original = projectCollection(source);
    const reviewed = projectCollection(updated);
    expect(source.length).toBeGreaterThan(0);
    expect(original.review.matched).toBe(source.length);
    expect(reviewed.review).toEqual(original.review);
    expect(reviewed.projected.map(q => [q.id, q.module, q.cognitiveLevel]))
      .toEqual(original.projected.map(q => [q.id, q.module, q.cognitiveLevel]));
    for (const [index, q] of updated.entries()) {
      expect(q.options).not.toEqual(source[index].options);
      expect(q.correctIndex).toBe(source[index].correctIndex);
    }
    expect(projectCollection(updated.map(q => ({ ...q, explanation: "Changed" }))).projected).toEqual([]);
  });

  it("keeps revised repeated prompts out of US draws while allowing unrelated replacements", () => {
    const indexed = new Map(changes.map(r => [r.bankKey + ":" + r.questionNum, r]));
    const originals: Record<string, Record<string, string>> = originalDuplicates;
    for (const [key, pins] of Object.entries(duplicates)) {
      for (const [n, digest] of Object.entries(pins)) {
        const set = indexed.get(key + ":" + n)!.set;
        expect(originals[key][n]).toBeTruthy();
        expect(hash(set.question!)).toBe(digest);
        const row = { questionNum: +n, question: set.question!, options: set.options, correctIndex: 0, explanation: "Review" };
        expect(usStudyRows([row], key, true)).toHaveLength(0);
        expect(usStudyRows([row], key, false)).toHaveLength(1);
        const replacement = { ...row, question: "What changed?", options: ["One", "Two", "Three", "Four"] };
        expect(usStudyRows([replacement], key, true)).toEqual([replacement]);
      }
    }
  });
});
