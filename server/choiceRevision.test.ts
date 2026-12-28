import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import changes from "../content/us-choice-review-2026-12/edits.json";
import california from "../content/us-choice-review-2026-12/california.json";
import collection from "../content/us-choice-review-2026-12/collection-mock.json";
import duplicates from "../content/us-choice-review-2026-12/collection-overlap.json";
import originalDuplicates from "../content/us-question-review-2026-12/collection-overlap.json";
import { dedicatedCaliforniaPools } from "./californiaDedicatedPools";
import { projectCollection } from "./collectionMockPool";
import { WPI_COLLECTION_BANK } from "./mockBlueprint";
import { MAX_OPTION_CODE_UNITS } from "./practiceReviewEligibility";
import { reviewedExamRow as clarifiedRow } from "./examFormatClarifications";
import { applyChoiceRevision, applyPracticeRevision, reviewedExamRow } from "./practiceRevision";
import { usStudyRows } from "./usSharedPractice";

const read = (path: string) => JSON.parse(readFileSync("content/" + path, "utf8"));
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

describe("answer choice review", () => {
  it("clears the obsolete option-by-option walkthrough for the revised pipe roughness concept", () => {
    const edit = changes.find(q => q.bankKey === "wpi-class2-wastewater-coll" && q.questionNum === 318);
    expect(edit?.set.steps).toEqual([]);
    expect(edit?.set.explanation).toMatch(/friction factor/i);
  });

  it("explains the shared benchmarking item without relying on a country-specific citation", () => {
    const feedback = changes.find(q => q.bankKey === "wpi-class4-wastewater" && q.questionNum === 212);
    expect(feedback?.set.explanation).toMatch(/benchmarking/i);
    expect(feedback?.set.explanation).not.toMatch(/CWWA/);
  });

  it("limits the review to unique educational edits across all 47 reviewed banks", () => {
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
    expect(banks.size).toBe(47);
    expect(ids.size).toBe(9445);
  });

  it("applies each state choice revision to its exact release without changing the scored response", async () => {
    const { buildState } = await import(new URL("../scripts/us-practice-extensions.mjs", import.meta.url).href);
    const { BANKS, mapRow } = await import(new URL("../scripts/lib/pennsylvaniaRelease.mjs", import.meta.url).href);
    const expected = new Map([
      ["co-water-treatment", 21], ["co-wastewater-treatment", 33],
      ["ia-water-treatment", 32],
      ["ms-water-treatment", 35], ["pa-class-e-water-distribution", 18],
      ["vt-water-treatment", 34], ["vt-wastewater-treatment", 32],
    ]);
    type Source = { bankKey: string; questionNum: number; question: string; options: string[]; correctIndex: number;
      explanation: string; steps?: unknown; isCalc: string };
    const releases = new Map<string, Source[]>();
    for (const state of ["CO", "IA", "MS", "VT"]) {
      for (const course of buildState(state).courses) {
        if (expected.has(course.key)) releases.set(course.key, [...course.baseline, ...course.added]);
      }
    }
    // Pennsylvania has its own pinned release, outside the state extension packages.
    const pa = "pa-class-e-water-distribution";
    const bytes = readFileSync("content/us-banks/" + pa + "/questions/bank-500.json", "utf8");
    const pin = BANKS.find((entry: { key: string }) => entry.key === pa);
    expect(hash(bytes)).toBe(pin.sha256);
    releases.set(pa, JSON.parse(bytes));
    for (const [bank, count] of expected) {
      const rows = releases.get(bank)!;
      expect(rows.length, bank).toBe(500);
      const edits = changes.filter(item => item.bankKey === bank);
      expect(edits.length, bank).toBe(count);
      for (const { questionNum: n, set } of edits) {
        const raw = rows[n - 1];
        const label = bank + "#" + n;
        expect(raw.bankKey, label).toBe(bank);
        expect(raw.questionNum, label).toBe(n);
        expect(Object.keys(set), label).toEqual(["options"]);
        // Compare against the choices already shown to learners, including earlier clarifications.
        const before = applyPracticeRevision(bank, n, clarifiedRow(bank, n, raw));
        expect(before.correctIndex, label).toBe(raw.correctIndex);
        const parsed = reviewedExamRow(bank, n, raw);
        const stored = reviewedExamRow(bank, n, mapRow(raw));
        // Avoid printing question content in test output, even on source drift.
        expect(parsed.isCalc, label).toBe("no");
        expect(parsed.correctIndex, label).toBe(raw.correctIndex);
        expect(stored.correctIndex, label).toBe(raw.correctIndex);
        expect(parsed.options[raw.correctIndex] === before.options[before.correctIndex], label).toBe(true);
        const settling = new Set(["co-water-treatment#43", "ia-water-treatment#39", "ms-water-treatment#38", "vt-water-treatment#38"]);
        expect(parsed.options.filter((v, i) => v !== before.options[i]).length, label).toBe(settling.has(label) ? 1 : 3);
        expect(JSON.stringify(parsed.options) === JSON.stringify(set.options), label).toBe(true);
        expect(stored.options === JSON.stringify(set.options), label).toBe(true);
        expect(parsed.question === before.question && parsed.explanation === before.explanation, label).toBe(true);
        expect(reviewedExamRow(bank, n, parsed) === parsed, label).toBe(true);
        const drift = { ...before, question: before.question + " (other version)" };
        expect(applyChoiceRevision(bank, n, drift) === drift, label).toBe(true);
      }
    }
  });

  it.each([
    ["co-water-treatment", 43],
    ["ia-water-treatment", 39],
    ["ms-water-treatment", 38],
    ["vt-water-treatment", 38],
  ] as const)("distinguishes overflow rate from weir loading in %s", (bank, n) => {
    const source = read("us-banks/" + bank + "/questions/bank-250.json")[n - 1];
    expect(source.questionNum).toBe(n);
    const reviewed = reviewedExamRow(bank, n, source);
    const index = source.options.indexOf("Water depth per hour of detention");
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).not.toBe(source.correctIndex);
    const expected = [...source.options];
    expected[index] = "Flow divided by total outlet weir length";
    expect(reviewed.options).toEqual(expected);
    expect(reviewed.correctIndex).toBe(source.correctIndex);
    expect(reviewed.options[reviewed.correctIndex]).toBe("Flow per unit of basin surface area");
    expect(reviewed.explanation).toBe(source.explanation);
    const sql = reviewedExamRow(bank, n, { ...source, options: JSON.stringify(source.options) });
    expect(JSON.parse(sql.options)).toEqual(expected);
    expect(reviewedExamRow(bank, n, reviewed)).toBe(reviewed);
  });

  it("leaves the different Iowa item at the same position in the alternate bank unchanged", () => {
    const bank = "ia-water-treatment";
    const other = read("us-banks-v2/" + bank + "/questions/bank-500.json")[38];
    expect(other.questionNum).toBe(39);
    expect(applyChoiceRevision(bank, 39, other)).toBe(other);
  });

  it("scopes the shared Class II program to permit-required entry and explains the safeguards", () => {
    const bank = "wpi-class2-wastewater-coll";
    const source = read("exam-bank-gap-1000/wpi-class2-water-coll/additions.json")
      .find((row: { questionNum: number }) => row.questionNum === 2602);
    expect(source.bankKey).toBe(bank);
    const reviewed = reviewedExamRow(bank, 2602, source);
    expect(reviewed.question).toMatch(/permit-required manhole entry/i);
    expect(reviewed.correctIndex).toBe(source.correctIndex);
    expect(reviewed.options[reviewed.correctIndex]).toBe("Site assessment, entry controls and a rescue procedure");
    for (const term of [/hazards/i, /control/i, /rescue/i, /atmospheric testing/i, /monitoring/i, /written procedures/i]) {
      expect(reviewed.explanation).toMatch(term);
    }
    expect(reviewed.explanation).not.toMatch(/continuous testing during entry/i);
    for (const us of [true, false]) expect(usStudyRows([source], bank, us)).toEqual([source]);
    const sql = reviewedExamRow(bank, 2602, { ...source, options: JSON.stringify(source.options) });
    expect(sql.question).toBe(reviewed.question);
    expect(sql.explanation).toBe(reviewed.explanation);
    expect(JSON.parse(sql.options)).toEqual(reviewed.options);
    expect(reviewedExamRow(bank, 2602, reviewed)).toBe(reviewed);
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

  it("reviews the five repaired Texas imports, not the superseded additions at those numbers", () => {
    // Exact donor files and answer crosswalk from the completed repaired import:
    // texas-expansion-us500-repaired-20261226, package SHA-256
    // b98230dc0d665c552a8189708b04c341f003126d07016ca0802b1c3ec078ee97.
    const bank = "tx-wastewater-treatment-c";
    const old = read("us-banks-addenda/" + bank + "/questions/addendum-403-500.json");
    const cases = [
      [426, "abc-wastewater-treatment", 173, 0, "Ammonia oxidation adds demand in the uninhibited test"],
      [446, bank, 329, 2, "It adds oxygen by day but can raise effluent solids"],
      [456, bank, 343, 0, "It requires oxygen supplied through aeration"],
      [459, "tx-wastewater-b", 340, 1, "Confirm and document vector attraction reduction"],
      [460, "tx-wastewater-b", 343, 2, "Poor wash spray leaving a blinded fabric band"],
    ] as const;
    const pins: Record<string, string> = {
      "abc-wastewater-treatment": "b00897c00c5624f9f8db9c9f4ad8cb89c755de234c57d065863fcd320b898a48",
      [bank]: "8397d6b1f5c35dfa4d02fe70d34f26dfee36e5da8d7d0fee1bbc789f562d5028",
      "tx-wastewater-b": "7c82457307254721271b2d901bcb751305611347bd5bf198ce414f7b423f0d3b",
    };
    for (const [number, donorBank, donorNumber, index, answer] of cases) {
      const path = "us-banks-v2/" + donorBank + "/questions/bank-500.json";
      expect(hash(readFileSync("content/" + path, "utf8"))).toBe(pins[donorBank]);
      const donor = read(path).find((q: { questionNum: number }) => q.questionNum === donorNumber);
      const superseded = old.find((q: { questionNum: number }) => q.questionNum === number);
      expect(superseded.correctIndex).toBe(index);
      expect(donor.options[donor.correctIndex]).toBe(donor.correctAnswer);
      const options = donor.options.filter((_: string, i: number) => i !== donor.correctIndex);
      options.splice(index, 0, donor.correctAnswer);
      const source = { ...donor, bankKey: bank, questionNum: number, options, correctIndex: index };
      const parsed = reviewedExamRow(bank, number, source);
      expect(parsed.options).not.toEqual(options);
      expect(parsed.correctIndex).toBe(index);
      expect(parsed.options[index]).toBe(answer);
      expect(parsed.explanation).toBeTruthy();
      expect(parsed.module).toBe(source.module);
      expect(parsed.sourceReference).toBe(source.sourceReference);
      expect(reviewedExamRow(bank, number, parsed)).toBe(parsed);
      const sql = { ...source, options: JSON.stringify(options), steps: "[]", tip: "stale" };
      const updated = reviewedExamRow(bank, number, sql);
      expect(JSON.parse(updated.options)).toEqual(parsed.options);
      expect(updated.correctIndex).toBe(index);
      expect(updated.question).toBe(parsed.question);
      expect(updated.explanation).toBe(parsed.explanation);
      expect(updated.tip).toBeNull();
      expect(applyChoiceRevision(bank, number, superseded)).toBe(superseded);
      for (const drift of [
        { question: source.question + " Changed" }, { explanation: "Different explanation" },
        { options: [...options].reverse() }, { correctIndex: (index + 1) % 4 },
        { steps: [{ l: "Changed", c: "Working" }] },
      ]) {
        const changed = { ...source, ...drift };
        expect(applyChoiceRevision(bank, number, changed)).toBe(changed);
      }
    }
  });

  it("matches the Class II collection additions without moving keys or explaining by option letter", () => {
    const bank = "wpi-class2-wastewater-coll";
    const rows = read("exam-bank-expansion/wpi-class2-water-coll/additions.json") as Array<{
      questionNum: number; options: string[]; correctIndex: number; question: string; explanation: string;
    }>;
    for (const number of [2322, 2337, 2389]) {
      const source = rows.find(item => item.questionNum === number)!;
      const revised = reviewedExamRow(bank, number, source);
      expect(revised.options).not.toEqual(source.options);
      expect(revised.correctIndex).toBe(source.correctIndex);
      expect(revised.explanation).toBe(source.explanation);
      expect(new Set(revised.options).size).toBe(4);
      expect(usStudyRows([source], bank, true)).toEqual([source]);
      const drift = { ...source, question: source.question + " Revised" };
      expect(applyChoiceRevision(bank, number, drift)).toBe(drift);
    }
    const feedback = changes.find(row => row.bankKey === bank && row.questionNum === 318)?.set.explanation;
    expect(feedback).toMatch(/friction factor/i);
    expect(feedback).not.toMatch(/\b(?:options?|choices?|answers?)\s+[A-D]\b/i);
  });

  it.each(["IV", "V"] as const)("keeps every mock-eligible Grade %s choice revision in its California pool", grade => {
    const bank = `ca-wastewater-treatment-${grade.toLowerCase()}` as keyof typeof california;
    const eligible = dedicatedCaliforniaPools[grade].versions;
    const revised = changes
      .filter(q => q.bankKey === bank && Object.hasOwn(eligible, q.questionNum))
      .map(q => q.questionNum)
      .sort((a, b) => a - b);
    expect(Object.keys(california[bank]).map(Number)).toEqual(revised);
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
