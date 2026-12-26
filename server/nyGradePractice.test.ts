import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import inventory from "../content/ny-grade-practice/inventory.json";
import { getCourseSeoContent } from "../shared/courseSeoContent";
import { COURSE_SEO_PAGES } from "../shared/seoCatalog";
import { nyExamProfile } from "../shared/nyExamPrep";
import { nyGradePaths } from "../shared/nyGradePractice";
import { calculate } from "./nyGrade/arithmetic";
import { nyAssembler, refineNYWastewater } from "./nyGrade/assemble";
import { digest, normalized, type GradeBank, type GradeItem } from "./nyGrade/contract";
import { usOverview, usSpelling } from "./nyGrade/usSpelling";
import { banks } from "./wastewaterCourses/banks";
import { nyMockPool } from "./wastewaterCourses/nyMock";

const assembled = new Map<string, GradeBank>();
const stems = new Map<string, Set<string>>();
const reserved = new Set<string>();
beforeAll(() => {
  const assemble = nyAssembler();
  for (const path of nyGradePaths) {
    const book = assemble(path);
    assembled.set(path.id, book);
    stems.set(path.id, new Set(book.questions.map(q => normalized(q.question))));
    const profile = nyExamProfile(path.stream, path.grade);
    if (!profile) continue;
    const source = banks[profile.track === "collection" ? "us-ww-ny-collection" : "us-ww-ny-treatment"]!;
    for (const q of [...source.mock, ...nyMockPool(source, profile)]) {
      reserved.add(normalized(usSpelling(q.stem)));
    }
  }
}, 30_000);

it("keeps public course examples and FAQs distinct from private grade questions", () => {
  const privateQuestions = new Set([...stems.values()].flatMap(group => [...group]));
  const overlaps: string[] = [];
  for (const { courseKey } of COURSE_SEO_PAGES) {
    const example = getCourseSeoContent(courseKey);
    if (!example) continue;
    for (const field of ["question", "faqQuestion"] as const) {
      if (privateQuestions.has(normalized(example[field]))) overlaps.push(courseKey + "/" + field);
    }
  }
  // Report public locations only. Never print a private prompt in CI.
  expect(overlaps).toEqual([]);
});

it("binds the revision to all grade payloads and keeps nearby grades meaningfully distinct", () => {
  expect(inventory.revision).toBe("ny-" + digest(JSON.stringify(inventory.byGrade)).slice(0, 16));
  expect(Object.keys(inventory.byGrade).sort()).toEqual([...assembled.keys()].sort());
  expect(new Set([...stems.values()].flatMap(group => [...group])).size).toBe(inventory.unique);
  expect(reserved.size).toBeGreaterThan(100);
  for (const [path, prompts] of stems) {
    expect(prompts.size, path).toBe(1000);
    expect([...prompts].some(prompt => reserved.has(prompt)), path).toBe(false);
    for (const [other, compare] of stems) {
      if (path >= other) continue;
      // Shared fundamentals are intentional. No pair may share a majority.
      const common = [...prompts].filter(prompt => compare.has(prompt));
      expect(common.length, path + " / " + other).toBeLessThan(500);
    }
  }
});

it("uses only the reviewed feedback changes on 21 shared drinking water calculations", () => {
  const corrections = JSON.parse(readFileSync("content/us-reference-review-2026-12/corrections.json", "utf8")) as {
    bankKey: string; questionNum: number; expected: Pick<GradeItem, "question" | "options" | "correctIndex">;
    set: Pick<GradeItem, "explanation" | "steps">;
  }[];
  const edits = new Map(corrections.map(c => ["us:" + c.bankKey + ":" + c.questionNum, c]));
  const changed = new Set<string>();
  let placements = 0;
  for (const p of nyGradePaths) {
    const ids: string[] = JSON.parse(readFileSync("content/ny-grade-practice/" + p.family + ".json", "utf8"))[p.grade];
    ids.forEach((key, index) => {
      const edit = edits.get(key);
      if (!edit) return;
      const row = assembled.get(p.id)!.questions[index];
      expect(row.isCalc).toBe(true);
      expect(row.question).toBe(usSpelling(edit.expected.question));
      expect(row.options).toEqual(edit.expected.options.map(usSpelling));
      expect(row.correctIndex).toBe(edit.expected.correctIndex);
      expect(row.explanation).toBe(usSpelling(edit.set.explanation));
      expect(row.steps).toEqual(edit.set.steps.map(({ l, c }) => ({ l: usSpelling(l), c: usSpelling(c) })));
      changed.add(key);
      placements++;
    });
  }
  expect(changed.size).toBe(13);
  expect(placements).toBe(21);
});

it("tests separate decisions in similar NY scenarios and preserves answer positions", () => {
  const answer = (path: string, id: number, position: number) => {
    const q = assembled.get(path)!.questions[id - 1];
    expect(q.correctIndex).toBe(position);
    return q.options[position];
  };
  expect(answer("ny-water-treatment-ib", 125, 3)).toMatch(/air.*per gallon/);
  for (const [grade, id] of [[1, 793], [2, 657]] as const) {
    expect(answer("ny-wastewater-treatment-" + grade, id, 1)).toContain("per pound of volatile solids fed");
  }
  const release = assembled.get("ny-wastewater-collection-1")!.questions[998];
  expect(release.question).toMatch(/return the pump to service/);
  expect(release.options[release.correctIndex]).toContain("each worker removes their own lock");
});

it("distinguishes oxygen limits from entry permission across every revised NY placement", () => {
  const item = (grade: string, id: number) => assembled.get("ny-" + grade)!.questions[id - 1];
  for (const [grade, id] of [["2", 961], ["1a", 952]] as const) {
    const q = item("wastewater-treatment-" + grade, id);
    expect(q.options[q.correctIndex]).toBe("19.5% through 23.5%");
    expect(q.explanation).toContain("does not establish safe entry");
  }
  const order = item("wastewater-collection-2", 927);
  expect(order.options[order.correctIndex]).toMatch(/^Oxygen, combustible.*then toxic/);
  expect(order.explanation).toContain("catalytic-bead");
  for (const [grade, id] of [
    ["wastewater-treatment-3", 929], ["wastewater-treatment-3a", 867],
    ["wastewater-collection-3", 606], ["wastewater-collection-4", 596],
  ] as const) expect(item(grade, id).question).toMatch(/permit.*ventilation/i);
  expect(item("water-treatment-c", 739).question).toContain("permit-required");
  for (const [grade, id] of [["water-treatment-ib", 547], ["wastewater-treatment-1a", 983]] as const) {
    const q = item(grade, id);
    expect(q.options[q.correctIndex]).toMatch(/Test the atmosphere and follow the permit/);
    expect(q.explanation).toMatch(/determines.*ventilation/);
  }
});

it("applies every pinned NY wastewater edit and avoids conspicuously long choices", () => {
  const edits = JSON.parse(readFileSync("content/ny-grade-practice/wastewater-distractors.json", "utf8")) as
    Record<string, Parameters<typeof refineNYWastewater>[2]>;
  const used = new Set<string>();
  let placements = 0;
  for (const p of nyGradePaths.filter(p => p.stream.startsWith("wastewater-"))) {
    const ids: string[] = JSON.parse(readFileSync("content/ny-grade-practice/" + p.family + ".json", "utf8"))[p.grade];
    for (const q of assembled.get(p.id)!.questions) {
      if (q.isCalc) continue;
      const lengths = q.options.map(s => s.trim().length).sort((a, b) => b - a);
      if (lengths[0] - lengths[1] >= 20) throw new Error("Review choice lengths at " + p.id + " #" + q.id);
      const key = ids[q.id - 1];
      const edit = edits[key];
      if (!edit) continue;
      expect(edit.index).not.toBe(q.correctIndex);
      expect(q.options[edit.index] === edit.choice).toBe(true);
      used.add(key);
      placements++;
    }
  }
  expect([...used].sort()).toEqual(Object.keys(edits).sort());
  expect(used.size).toBe(299);
  expect(placements).toBe(391);
});

it("rejects stale or ambiguous editorial changes and protects the key", () => {
  const q = assembled.get("ny-wastewater-treatment-1")!.questions.find(row => !row.isCalc)!;
  const source = digest(JSON.stringify([q.question, q.options, q.correctIndex, q.explanation]));
  const index = (q.correctIndex + 1) % 4;
  const edit = { source, index, choice: "Example distractor" };
  expect(() => refineNYWastewater({ ...q, explanation: "" }, "test", edit)).toThrow(/stale/);
  expect(() => refineNYWastewater(q, "test", { ...edit, index: q.correctIndex })).toThrow(/Invalid/);
  expect(() => refineNYWastewater(q, "test", { ...edit, choice: q.options[q.correctIndex] })).toThrow(/Duplicate/);
  expect(() => refineNYWastewater({ ...q, isCalc: true }, "test", edit)).toThrow(/Invalid/);
});

// Federal references and ordinary laboratory units (mg/L, mL, °C) are valid.
// Check all visible fields, including distractors, for cross-state leakage.
const jurisdictions = [
  "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia",
  "Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts",
  "Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New (?:Hampshire|Jersey|Mexico)",
  "(?:North|South) (?:Carolina|Dakota)|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|Tennessee",
  "Texas|Utah|Vermont|Virginia|Washington|Wisconsin|Wyoming",
  "WPDES|TCEQ|NMED|SWRCB|PADEP|FDEP|ADEQ|CDPHE|TDEC|IDEM",
  "Canada|Canadian|Ontario|Qu[eé]bec|British Columbia|Alberta|Saskatchewan|Manitoba|Nova Scotia",
  "WSER|Wastewater Systems Effluent Regulations|provincial|WHMIS|OWWCO|MECP|DWQMS|imperial gallons?",
];
const outsideNY = new RegExp("\\b(?:" + jurisdictions.join("|") + ")\\b", "i");
const activated = /\b(?:activated[ -]sludge|mixed[ -]liquor|RAS|MLSS|MLVSS|SVI|MCRT)\b/i;
const broken = /�|\$\{|\[object Object\]|\b(?:undefined|placeholder|FIXME|TODO|(?:all|none) of the above)\b/i;
function visible(q: GradeItem) {
  return [q.module, q.question, ...q.options, q.explanation, ...q.steps.flatMap(s => [s.l, s.c])].join("\n");
}

// Check the actual worked expression shown to a learner, independently of
// the source calculationExpression used by the assembler.
function workedAnswerMatches(q: GradeItem) {
  if (!q.isCalc) return q.steps.length === 0;
  const answer = q.options[q.correctIndex];
  if (q.steps.length !== 3 || q.steps[2].c !== answer) return false;
  const options = q.options.map(s => /^\$?(-?\d+)(\.\d+)?(.*)$/.exec(s.replaceAll(",", "")));
  if (options.some(m => !m)) return false;
  const units = new Set(options.map(m => m![3].trim().toLowerCase()));
  const values = new Set(options.map(m => Number(m![1] + (m![2] ?? ""))));
  if (units.size !== 1 || values.size !== 4) return false;
  const [, whole, fraction] = options[q.correctIndex]!;
  const digits = fraction?.slice(1) ?? "";
  const shown = q.steps[1].c.split("=")[0].replace(/[×x]/g, "*")
    .replaceAll("÷", "/").replaceAll("−", "-").replaceAll(",", "");
  return calculate(shown, digits.length) === BigInt(whole + digits);
}

describe.each(nyGradePaths)("$id content", path => {
  it("matches the pinned grade, subject mix and calculation allocation", () => {
    const book = assembled.get(path.id)!;
    const questions = book.questions;
    const calculations = questions.filter(q => q.isCalc).length;
    const modules = new Set(questions.map(q => q.module));
    expect(inventory.byGrade[path.id as keyof typeof inventory.byGrade]).toEqual({
      sha256: digest(JSON.stringify(book)), count: questions.length, calculations, modules: modules.size,
    });
    const profile = nyExamProfile(path.stream, path.grade);
    if (profile) {
      expect(calculations).toBe(profile.math * 10);
      for (const topic of profile.topics) {
        expect(questions.filter(q => q.module === topic.area)).toHaveLength(topic.count * 10);
      }
      const cues = questions.filter(q => activated.test(visible(q)));
      if (profile.track === "activated") expect(cues.length).toBeGreaterThan(100);
      else expect(cues).toHaveLength(0);
    } else {
      // Editorial water practice targets, without claiming exam weights.
      const targets: Record<string, number> = path.family === "distribution"
        ? { C: 100, D: 150 } : { C: 120, IIB: 150, IB: 170, IIA: 150, IA: 180 };
      expect(calculations).toBe(targets[path.grade]);
      const ids = JSON.parse(readFileSync("content/ny-grade-practice/" + path.family + ".json", "utf8"))[path.grade] as string[];
      const roles = questions.filter(q => q.module === "New York operator roles");
      expect(roles.length).toBeGreaterThanOrEqual(10);
      expect(roles.every(q => ids[q.id - 1].startsWith("us:ny-" + path.stream + ":"))).toBe(true);
    }
  });

  it("keeps out other jurisdictions, answer-letter hints and broken references", () => {
    const { notes, questions } = assembled.get(path.id)!;
    expect(JSON.stringify(notes)).not.toMatch(outsideNY);
    const flagged = questions.filter(q => {
      const text = visible(q);
      return outsideNY.test(text) || broken.test(text) ||
        /\b(?:option|answer|choice) [a-d]\b/i.test(q.explanation) ||
        q.options.some(o => /^[a-d][.)]\s+/i.test(o));
    });
    expect(flagged.map(q => q.id)).toEqual([]);
  });

  it("checks answer balance, distractors, explanations and printed calculations", () => {
    const { questions } = assembled.get(path.id)!;
    const keys = [0, 0, 0, 0];
    let longKeys = 0;
    const flagged: number[] = [];
    for (const q of questions) {
      const answer = q.options[q.correctIndex];
      const longestOther = Math.max(...q.options.filter(o => o !== answer).map(o => o.length));
      if (answer.length >= 1.8 * longestOther && answer.length - longestOther >= 24) longKeys++;
      keys[q.correctIndex]++;
      if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== 4 ||
        q.explanation.trim() === answer.trim() || !workedAnswerMatches(q)) flagged.push(q.id);
    }
    expect(flagged).toEqual([]);
    expect(new Set(questions.map(q => q.explanation.trim())).size).toBe(questions.length);
    // Coarse editorial alerts for obvious answer cues, not psychometric validation.
    expect(Math.min(...keys)).toBeGreaterThanOrEqual(200);
    expect(Math.max(...keys)).toBeLessThanOrEqual(300);
    expect(longKeys).toBeLessThanOrEqual(10);
  });
});

it("applies only whole-word US spelling after source checks and keeps units and note structure", () => {
  const input = "Colour, odour and SULPHIDE analyses. 2.0 litres, 5 mg/L, 0.7 MGD, 6 °C. Scour the pipe.";
  const expected = "Color, odor and SULFIDE analyses. 2.0 liters, 5 mg/L, 0.7 MGD, 6 °C. Scour the pipe.";
  expect(usSpelling(input)).toBe(expected);
  expect(usSpelling(expected)).toBe(expected);
  const note = {
    title: "Behaviour", intro: input, formulaHint: "1 metre",
    keyPoints: [{ heading: "Centre", body: "Check the analyser" }], examTips: ["Use labelled bottles"],
  };
  expect(usOverview(note)).toEqual({
    title: "Behavior", intro: expected, formulaHint: "1 meter",
    keyPoints: [{ heading: "Center", body: "Check the analyzer" }], examTips: ["Use labeled bottles"],
  });
  expect(note.keyPoints[0].body).toBe("Check the analyser");
});
