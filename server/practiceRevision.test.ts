import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import changes from "../content/us-question-review-2026-12/edits.json";
import overlap from "../content/us-question-review-2026-12/collection-overlap.json";
import finalCalifornia from "../content/us-choice-review-2026-12/california.json";
import { reviewedExamRow as priorExamRow } from "./examFormatClarifications";
import california from "../content/us-question-review-2026-12/california.json";
import illinois from "../content/us-question-review-2026-12/illinois.json";
import { applyPracticeRevision, practiceFingerprint, reviewedExamRow } from "./practiceRevision";
import { isSharedUSBank, usStudyRows } from "./usSharedPractice";
import { MAX_OPTION_CODE_UNITS } from "./practiceReviewEligibility";
import { parseLearnerQuestions, practiceActivityItems } from "./routers/quizRouter";

function read(bank: string, name = "bank-500") {
  const root = name.startsWith("addendum") ? "us-banks-addenda" : "us-banks";
  return JSON.parse(readFileSync(`content/${root}/${bank}/questions/${name}.json`, "utf8"));
}
const tx = "tx-water-b-surface";
const source = read(tx, "addendum-251-500")[8];
const row = { ...source, options: JSON.stringify(source.options), tip: "old hint", steps: null };
const digest = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

describe("learner question revisions", () => {
  it("preserves scoring, handles SQL and parsed rows, and keeps tracking free of solutions", () => {
    const raw = JSON.stringify(row);
    const revised = reviewedExamRow(tx, 259, row);
    expect(JSON.stringify(row)).toEqual(raw);
    const [q] = parseLearnerQuestions([row]);
    expect(q.id).toBe(259);
    expect(q.correctIndex).toBe(source.correctIndex);
    expect(q.options[q.correctIndex]).toMatch(/withdraw.*warn others/i);
    expect(q.options).toEqual(JSON.parse(revised.options));
    expect(q.options).toEqual(reviewedExamRow(tx, 259, source).options);
    expect(q.tip).toBeUndefined();
    expect(JSON.stringify(practiceActivityItems([q]))).not.toMatch(/correctIndex|explanation|old hint|expect"/);
    expect(reviewedExamRow(tx, 259, revised)).toBe(revised);
  });

  it("never overwrites different releases, reordered answers, malformed rows or changed solutions", () => {
    for (const change of [
      { question: source.question + " Revised" }, { options: JSON.stringify([...source.options].reverse()) },
      { options: "[" }, { correctIndex: 1 }, { explanation: "Updated" },
      { steps: '[{"l":"a","c":"b"}]' }, { steps: "{" },
    ]) {
      const r = { ...row, ...change };
      expect(applyPracticeRevision(tx, 259, r)).toBe(r);
    }
    expect(applyPracticeRevision("different-bank", 259, row)).toBe(row);
    expect(applyPracticeRevision(tx, 259, { ...row, steps: "" }).tip).toBeNull();
    expect(practiceFingerprint("a", ["b"], 0, "c", [{ l: "d", c: "e" }]))
      .toBe(practiceFingerprint("a", ["b"], 0, "c", [{ c: "e", l: "d" }]));
  });

  it("keeps editorial history and encoded symbols out of the reviewed WPI solutions", () => {
    for (const id of [108, 109, 123]) {
      const edit = changes.find(q => q.bankKey === "wpi-class1-wastewater-coll" && q.questionNum === id);
      expect(edit?.set.explanation, String(id)).toMatch(/L\/s/);
      expect(JSON.stringify(edit?.set), String(id)).not.toMatch(/marked answer|\\u[0-9a-f]{4}/i);
      expect(edit?.set.options).toBeUndefined();
      if (id === 108) expect(edit?.set.steps?.length).toBe(3);
    }
    const plan = changes.find(q => q.bankKey === "wpi-class4-water" && q.questionNum === 403);
    expect(plan?.set.steps?.length).toBeGreaterThan(0);
    expect(JSON.stringify(plan?.set.steps)).not.toMatch(/previously marked/i);
  });

  it("keeps every manifest entry unique, bounded and educational only", () => {
    const ids = new Set<string>();
    for (const { bankKey, questionNum, expect: hash, set } of changes) {
      const id = bankKey + ":" + questionNum;
      expect(ids.has(id), id).toBe(false);
      ids.add(id);
      expect(hash, id).toMatch(/^[0-9a-f]{64}$/);
      expect(Object.keys(set).every(k => ["question", "options", "explanation", "steps", "concept"].includes(k)), id).toBe(true);
      if (set.options) {
        expect(set.options.length, id).toBe(4);
        expect(new Set(set.options.map(o => o.trim().toLowerCase())).size, id).toBe(4);
        expect(set.options.every(o => o.trim() && o.length <= MAX_OPTION_CODE_UNITS), id).toBe(true);
      }
      if (set.concept) {
        expect(isSharedUSBank(bankKey), id).toBe(true);
        expect(set.steps, id).toEqual([]);
      }
      if (set.steps) expect(set.steps.every(s => s.l.trim() && s.c.trim()), id).toBe(true);
    }
  });

  it("keeps revised California and Illinois versions available to pinned mocks", () => {
    const choicePins: Record<string, Record<string, string>> = finalCalifornia;
    for (const [bank, versions] of Object.entries(california)) {
      const rows = read(bank);
      for (const [id, hash] of Object.entries(versions)) {
        const source = rows[+id - 1];
        const first = applyPracticeRevision(bank, +id, priorExamRow(bank, +id, source));
        expect(digest([+id, first.module, first.question, first.options, first.correctIndex, first.isCalc === "yes"])).toBe(hash);
        const q = reviewedExamRow(bank, +id, source);
        expect(q.correctIndex).toBe(first.correctIndex);
        expect(digest([+id, q.module, q.question, q.options, q.correctIndex, q.isCalc === "yes"]))
          .toBe(choicePins[bank]?.[id] ?? hash);
      }
    }
    const bank = "il-wastewater-treatment";
    const rows = read(bank, "bank-250");
    for (const [id, hash] of Object.entries(illinois)) {
      const q = reviewedExamRow(bank, +id, rows[+id - 1]);
      expect(digest([q.question, q.options, q.correctIndex, q.isCalc === "yes"])).toBe(hash);
    }
  });
});

describe("shared U.S. practice selections", () => {
  const bank = "wpi-class2-wastewater-coll";
  const sample = { questionNum: 1, question: "What is the flow?", options: '["1","2","3","4"]', correctIndex: 0, explanation: "A pump delivers 1 L/s." };
  it("checks country context in every learner field and only for shared U.S. selections", () => {
    const rows = [sample, ...[
      { topic: "Ontario approval" }, { options: '["WHMIS","PPE","SCBA","SDS"]' },
      { steps: '[{"l":"Use","c":"Canadian guideline"}]' }, { tip: "NPRI" },
      { question: "Under 170/03?" }, { explanation: "Provincial regulation" },
    ].map((x, i) => ({ ...sample, questionNum: i + 2, ...x }))];
    expect(isSharedUSBank(bank)).toBe(true);
    expect(usStudyRows(rows, bank, true)).toEqual([sample]);
    expect(usStudyRows(rows, bank)).toBe(rows);
    expect(usStudyRows(rows, "class2-water", true)).toBe(rows);
    expect(usStudyRows(rows, "us-class1-water", true)).toBe(rows);
  });
  it("filters ECCC reporting directions from fresh U.S. practice without changing Canadian delivery", () => {
    const shared = "wpi-class3-wastewater";
    const reference = { ...sample, explanation: "Use ECCC's online reporting portal." };
    const neutral = { ...sample, questionNum: 2, explanation: "Use the permit authority's reporting portal." };
    const unrelated = { ...sample, questionNum: 3, topic: "Motor ECCC-12" };
    const rows = [reference, neutral, unrelated];
    expect(usStudyRows(rows, shared, true)).toEqual([neutral, unrelated]);
    expect(usStudyRows(rows, shared, false)).toBe(rows);
  });

  it.each(["Quebec", "Québec", "QUEBEC", "QUÉBEC", "Que\u0301bec"])(
    "treats %s as the same regional reference only for fresh shared U.S. practice", region => {
      const local = { ...sample, explanation: `Follow the rules in ${region}.` };
      const neutral = { ...sample, questionNum: 2, explanation: "Follow the local rules." };
      const rows = [local, neutral];
      expect(usStudyRows(rows, bank, true)).toEqual([neutral]);
      expect(usStudyRows(rows, bank, false)).toBe(rows);
      expect(usStudyRows(rows, "us-class1-water", true)).toBe(rows);
    },
  );

  it("retains replacements at numbers previously shared across grades", () => {
    for (const [key, hashes] of Object.entries(overlap)) {
      const replacements = Object.keys(hashes).map(id => ({ ...sample, questionNum: +id }));
      expect(usStudyRows(replacements, key, true)).toEqual(replacements);
    }
  });
});
