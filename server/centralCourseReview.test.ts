import california from "../content/ca-mock-review-2026-12/edits.json";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import remaining from "../content/final-us-review-2026-12/edits.json";
import deNeWv from "../content/de-ne-wv-review-2026-12/edits.json";
import nmOkUt from "../content/nm-ok-ut-review-2026-12/edits.json";
import paKyLa from "../content/pa-ky-la-review-2026-12/edits.json";
import additional from "../content/ms-vt-nd-review-2026-12/edits.json";
import central from "../content/central-review-2026-12/edits.json";
import { reviewedCentralChapters } from "./centralCourseReview";
import { reviewedExamRow } from "./examFormatClarifications";

type Row = {
  questionNum: number; bankKey: string; question: string; options: string[]; steps?: string;
  correctIndex: number; correctAnswer: string; explanation: string; isCalc: "yes" | "no";
};
function source(key: string): Row[] {
  const dir = "content/us-banks/" + key + "/";
  const { file } = JSON.parse(readFileSync(dir + "manifest.json", "utf8"));
  return JSON.parse(readFileSync(dir + file, "utf8"));
}
const book = (key: string) =>
  JSON.parse(readFileSync("content/us-banks/" + key + "/overviews.json", "utf8")) as Record<string, { title: string; intro: string }>;
const edits = { ...central, ...additional, ...paKyLa, ...nmOkUt, ...deNeWv, ...remaining, ...california };
const banks = Object.keys(edits) as (keyof typeof edits)[];
const stored = (row: Row) => ({ ...row, options: JSON.stringify(row.options) });

it.each([
  { states: ["co","ia","mo"], revised: 497, notes: 99, chapters: 141, calculations: 726 },
  { states: ["ms","nd","vt"], revised: 521, notes: 92, chapters: 142, calculations: 725 },
])("accounts for all four subjects in $states", ({ states, revised, notes, chapters, calculations }) => {
  const group = banks.filter(key => states.includes(key.slice(0, 2)));
  expect(group).toEqual(states.flatMap(s => ["wastewater-collection","wastewater-treatment","water-distribution","water-treatment"].map(subject => s + "-" + subject)));
  expect(group.reduce((n,k) => n + edits[k].questions.length, 0)).toBe(revised);
  expect(group.reduce((n,k) => n + edits[k].chapters.length, 0)).toBe(notes);
  expect(group.reduce((n,k) => n + Object.keys(book(k)).length, 0)).toBe(chapters);
  expect(group.reduce((n,k) => n + source(k).filter(q => q.isCalc === "yes").length, 0)).toBe(calculations);
});

it("covers the 13 Pennsylvania, Kentucky and Louisiana banks including the two Kentucky treatment tracks", () => {
  const keys = Object.keys(paKyLa) as (keyof typeof paKyLa)[];
  expect(keys).toEqual([
    "ky-wastewater-collection", "ky-wastewater-treatment", "ky-water-distribution",
    "ky-water-treatment-groundwater", "ky-water-treatment-surface",
    "la-wastewater-collection", "la-wastewater-treatment", "la-water-distribution", "la-water-treatment",
    "pa-class-e-water-distribution", "pa-wastewater-collection-e4", "pa-wastewater-treatment-part1-general", "pa-water-treatment",
  ]);
  expect(keys.flatMap(source)).toHaveLength(3372);
  expect(keys.flatMap(source).filter(q => q.isCalc === "yes")).toHaveLength(872);
  expect(keys.flatMap(key => Object.keys(book(key)))).toHaveLength(146);
});

describe.each(banks)("%s", key => {
  it("matches every reviewed version, preserves answer position and leaves all other items alone", () => {
    const rows = source(key);
    const size = key === "pa-class-e-water-distribution" || key in california ? 500 : key === "pa-wastewater-treatment-part1-general" ? 122 : 250;
    expect(rows).toHaveLength(size);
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
      expect(shown.explanation).not.toMatch(/×\s*×|\.\. Substitute/);
      if (q.isCalc === "yes") {
        expect(shown.steps).not.toMatch(/×\s*×|\.\. Substitute/);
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
    expect(prompts.size).toBe(rows.length);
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
  for (const state of ["co","ia","mo","ms","vt"]) {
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

it("keeps state-specific limits visible in the correct distribution courses", () => {
  const read = (state: string, n: number) => {
    const key = state + "-water-distribution";
    return reviewedExamRow(key, n, stored(source(key)[n - 1]));
  };
  expect(read("ms", 3).explanation).toContain("add no treatment");
  expect(read("vt", 6).explanation).toContain("at least 500");
  expect(read("nd", 9).explanation).toContain("from submission");
  expect(read("nd", 33).explanation).toContain("one entry point");
  const item = read("nd", 175);
  expect(JSON.parse(item.options)[item.correctIndex]).toContain("immediate exit");
  expect(read("nd", 178).question).toContain("no combined residual");
});

it("applies the five Texas math cases only to their original versions, including JSON fields", () => {
  const key = "us-texas-class-d-water";
  const { questions } = JSON.parse(readFileSync("content/us-texas-class-d-water/texas-class-d-reviewed-package.json", "utf8"));
  const expected = new Map([
    [111, "894.9 ft²"], [116, "904.32 ft²"], [117, "89,760 gal"], [119, "2.502 lb/day"], [120, "0.378 MGD"],
  ]);
  const problems = new Set<string>();
  for (const original of questions) {
    const n = original.questionNum;
    const input = { ...original, options: JSON.stringify(original.options), steps: JSON.stringify(original.steps) };
    const shown = reviewedExamRow(key, n, input);
    if (!expected.has(n)) {
      expect(shown).toBe(input);
      continue;
    }
    const answer = JSON.parse(shown.options)[original.correctIndex];
    expect(answer).toBe(expected.get(n));
    expect(shown.correctIndex).toBe(original.correctIndex);
    expect(JSON.parse(shown.steps)[5].c).toBe(answer);
    expect(reviewedExamRow(key, n, original).options[original.correctIndex]).toBe(answer);
    const changed = { ...input, question: "Updated locally" };
    expect(reviewedExamRow(key, n, changed)).toBe(changed);
    problems.add(shown.question);
  }
  expect(problems.size).toBe(expected.size);
});

it("keys Kentucky distribution correctly at exactly 1,500 and keeps the original on a newer revision", () => {
  const bank = "ky-water-distribution";
  const original = stored(source(bank)[0]);
  const shown = reviewedExamRow(bank, 1, original);
  expect(shown.question).toContain("1,500");
  expect(JSON.parse(shown.options)[shown.correctIndex]).toBe("Class II distribution system");
  expect(shown.explanation).toContain("Class I is below 1,500");
  const local = { ...original, explanation: "Updated state criteria" };
  expect(reviewedExamRow(bank, 1, local)).toBe(local);
});

it("covers four separate 250-question courses in each of New Mexico, Oklahoma and Utah", () => {
  const keys = Object.keys(nmOkUt);
  expect(keys).toEqual([
    "nm-cs1-wastewater-collection", "nm-wastewater-treatment", "nm-water-distribution-ds1", "nm-water-treatment",
    "ok-wastewater-collection", "ok-wastewater-treatment", "ok-water-distribution", "ok-water-treatment",
    "ut-wastewater-collection", "ut-wastewater-treatment", "ut-water-distribution-d1", "ut-water-treatment",
  ]);
  expect(keys.flatMap(source)).toHaveLength(3000);
  expect(keys.flatMap(source).filter(q => q.isCalc === "yes")).toHaveLength(707);
  expect(keys.flatMap(key => Object.keys(book(key)))).toHaveLength(136);
});

it("preserves the corrected New Mexico certification answer whether or not the prior bank fix ran", () => {
  const key = "nm-water-treatment";
  const original = stored(source(key)[17]);
  const [migration] = JSON.parse(readFileSync("content/nm-water-review-2026-12/corrections.json", "utf8"));
  const migrated = { ...original, ...migration.set };
  const corrected = reviewedExamRow(key, 18, original);
  expect(corrected.correctIndex).toBe(original.correctIndex);
  expect(JSON.parse(corrected.options)[corrected.correctIndex]).toBe(JSON.parse(migrated.options)[migrated.correctIndex]);
  expect(corrected.explanation).toEqual(migrated.explanation);
  expect(reviewedExamRow(key, 18, migrated)).toBe(migrated);
});

it("distinguishes credentials, trainee scope and the number of scored Utah questions", () => {
  function learner(key: string, n: number) {
    const row = reviewedExamRow(key, n, stored(source(key)[n - 1]));
    return { answer: JSON.parse(row.options)[row.correctIndex], explanation: row.explanation };
  }
  expect(learner("nm-water-distribution-ds1", 126).explanation).toContain("25 to 500 column lists SW");
  expect(learner("nm-wastewater-treatment", 9).answer).toContain("WW2 covers both CS1 and CS2");
  expect(learner("ok-wastewater-collection", 17).answer).toContain("Eight training hours");
  expect(learner("ut-wastewater-collection", 6).answer).toBe("110 presented, including 100 scored");
});

it("checks the three actual bank splits per state against the course catalog", async () => {
  const { statePracticeBank } = await import("../shared/pennsylvaniaBanks");
  const keys = Object.keys(deNeWv) as (keyof typeof deNeWv)[];
  const inventory = [
    ["de-water-treatment", 73], ["de-water-distribution", 65], ["de-wastewater-treatment", 75],
    ["ne-water-treatment", 75], ["ne-water-operator-grade-iv", 75], ["ne-wastewater-treatment", 63],
    ["wv-water-treatment", 60], ["wv-water-distribution", 48], ["wv-wastewater-treatment", 62],
  ] as const;
  expect(keys.sort()).toEqual(inventory.map(([key]) => key).sort());
  for (const [key, math] of inventory) {
    const rows = source(key);
    expect(rows.filter(row => row.isCalc === "yes")).toHaveLength(math);
    expect(statePracticeBank(key)).toMatchObject({ count: rows.length, conceptualCount: rows.length - math });
  }
});

it("separates Delaware credentials, Nebraska programs and West Virginia wastewater authorities", () => {
  const lesson = (bank: string, n: number) => reviewedExamRow(bank, n, stored(source(bank)[n - 1]));
  for (const bank of ["de-water-treatment", "de-water-distribution"]) {
    expect(lesson(bank, 1).explanation).toContain("Secretary of Health and Social Services");
  }
  expect(lesson("de-water-distribution", 17).explanation).toContain("20 psi");
  expect(lesson("de-water-distribution", 155).explanation).toContain("Distribution License written exam");
  expect(lesson("de-water-distribution", 161).explanation).toContain("within 24 hours");
  expect(lesson("ne-wastewater-treatment", 1).explanation).toContain("DWEE");
  expect(lesson("ne-water-operator-grade-iv", 5).explanation).toContain("Grade IV");
  expect(lesson("wv-wastewater-treatment", 1).explanation).toContain("Bureau for Public Health");
  expect(lesson("wv-wastewater-treatment", 20).explanation).toContain("Class H");
});

it("checks the 12 remaining banks against their actual catalog counts and chapters", async () => {
  const { statePracticeBank } = await import("../shared/pennsylvaniaBanks");
  const keys = Object.keys(remaining);
  expect(keys).toHaveLength(12);
  expect(keys.flatMap(source)).toHaveLength(3000);
  expect(keys.flatMap(source).filter(q => q.isCalc === "yes")).toHaveLength(682);
  expect(keys.flatMap(key => Object.keys(book(key)))).toHaveLength(130);
  for (const key of keys) {
    const rows = source(key);
    expect(statePracticeBank(key)).toMatchObject({
      count: 250, conceptualCount: rows.filter(q => q.isCalc === "no").length,
    });
  }
});

it("keeps facility boundaries, chlorine fractions and measured solids changes distinct", () => {
  function shown(bank: keyof typeof remaining, n: number) {
    const row = reviewedExamRow(bank, n, stored(source(bank)[n - 1]));
    return { answer: JSON.parse(row.options)[row.correctIndex], ...row };
  }
  expect(shown("ar-wastewater-treatment", 2).answer).toBe("Class II");
  expect(shown("ri-wastewater-treatment", 3).answer).toBe("Grade 3");
  expect(shown("ks-wastewater-treatment", 4).answer).toBe("Small Systems");
  expect(shown("ks-water-supply", 142).answer).toContain("Combined residual increased by 0.5");
  expect(shown("mn-water-supply", 1).answer).toBe("Minnesota Department of Health");
  expect(shown("mn-wastewater-collection", 3).answer).toBe("S-D");
  expect(shown("mn-wastewater-treatment", 4).answer).toContain("56 points");
  expect(shown("abc-water-distribution", 168).explanation).toContain("same day");
  expect(shown("abc-water-distribution", 208).answer).toBe("470 gpm");
  expect(shown("abc-water-distribution", 243).question).toContain("no initial chlorine residual");
  expect(shown("abc-wastewater-treatment", 238).explanation).toContain("3,000 to 3,300 lb/day");
  expect(shown("abc-wastewater-collection", 2).answer).toContain("Up to ten");
  expect(shown("abc-water-treatment", 139).answer).toContain("larger percentage");
});

it("handles the exact previous distribution release while preserving later operator edits", () => {
  const bank = "abc-water-distribution";
  const corrections = JSON.parse(readFileSync("content/us-reference-review-2026-12/corrections.json", "utf8")) as {
    bankKey: string; questionNum: number; set: { explanation: string; steps: unknown[] };
  }[];
  const originals = source(bank);
  for (const n of [225, 243, 247]) {
    const { set } = corrections.find(edit => edit.bankKey === bank && edit.questionNum === n)!;
    const original = stored(originals[n - 1]);
    const prior = { ...original, ...set, steps: JSON.stringify(set.steps) };
    const expected = reviewedExamRow(bank, n, original);
    expect(expected.question).not.toBe(prior.question);
    expect(reviewedExamRow(bank, n, prior)).toEqual(expected);
    const custom = { ...prior, question: prior.question + " (local revision)" };
    expect(reviewedExamRow(bank, n, custom)).toBe(custom);
  }
});
