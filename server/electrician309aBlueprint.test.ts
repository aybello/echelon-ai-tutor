import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ELECTRICIAN_309A,
  ELECTRICIAN_309A_MODULES,
  ELECTRICIAN_309A_MODULE_WEIGHTS,
  ELECTRICIAN_309A_TASKS,
  ELECTRICIAN_309A_TASK_COUNTS,
  ELECTRICIAN_309A_PRACTICE_NUMBERS,
  ELECTRICIAN_309A_MOCK_NUMBERS,
  electrician309aModuleLabel,
  isRetiredElectrician309aQuestion,
} from "../shared/electrician309aBlueprint";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { examCourseFilter } from "./courseActivityScope";
import { electrician309aDrawingFor } from "../shared/electrician309aDrawings";
import { checkElectrician309aPackage, findQuoted309aText } from "../scripts/electrician309aPackageCheck";
import { syntheticCards, syntheticMockPool, syntheticPracticeFile } from "./electrician309a.fixture";
import {
  ELECTRICIAN_309A_BLUEPRINT_VERSION,
  ELECTRICIAN_309A_PROGRAM_KEY,
} from "../shared/certificationPrograms";

describe("Ontario 309A Construction Electrician blueprint", () => {
  it("matches the current Red Seal 100-question exam structure", () => {
    expect(ELECTRICIAN_309A.examQuestions).toBe(100);
    expect(ELECTRICIAN_309A.examDurationMinutes).toBe(240);
    expect(ELECTRICIAN_309A.passMarkPercent).toBe(70);
  });

  it("allocates exactly 100 questions across the five Major Work Activities", () => {
    const total = ELECTRICIAN_309A_MODULES.reduce(
      (sum, module) => sum + module.examQuestions,
      0,
    );
    expect(total).toBe(100);
  });

  it("preserves the official Red Seal Major Work Activity weights", () => {
    expect(ELECTRICIAN_309A_MODULE_WEIGHTS).toEqual({
      A: 11,
      B: 28,
      C: 30,
      D: 21,
      E: 10,
    });
  });

  it("has complete task weighting within every Major Work Activity", () => {
    for (const module of ELECTRICIAN_309A_MODULES) {
      const taskTotal = module.tasks.reduce(
        (sum, task) => sum + task.parentWeightPercent,
        0,
      );
      expect(taskTotal, `${module.code} task weights`).toBe(100);
    }
  });

  it("records the published question count for each of the 28 tasks", () => {
    expect(ELECTRICIAN_309A_TASK_COUNTS).toEqual({
      "A-1": 2, "A-2": 2, "A-3": 2, "A-4": 2, "A-5": 2, "A-6": 1,
      "B-7": 4, "B-8": 4, "B-9": 4, "B-10": 2, "B-11": 4, "B-12": 2, "B-13": 2, "B-14": 2, "B-15": 4,
      "C-16": 9, "C-17": 9, "C-18": 4, "C-19": 4, "C-20": 3, "C-21": 1,
      "D-22": 8, "D-23": 4, "D-24": 6, "D-25": 3,
      "E-26": 4, "E-27": 3, "E-28": 3,
    });
    for (const module of ELECTRICIAN_309A_MODULES) {
      expect(module.tasks.reduce((sum, task) => sum + task.examQuestions, 0), module.code).toBe(module.examQuestions);
    }
    expect(ELECTRICIAN_309A_TASKS[0].module).toBe("A. Performs common occupational skills");
  });

  it("keeps retired, practice and reserved mock numbers apart", () => {
    expect(ELECTRICIAN_309A_PRACTICE_NUMBERS).toEqual({ first: 1001, last: 1500 });
    expect(ELECTRICIAN_309A_MOCK_NUMBERS.first).toBeGreaterThan(ELECTRICIAN_309A_PRACTICE_NUMBERS.last);
    expect([1, 500, 1000, 1001, 90001].map(id => isRetiredElectrician309aQuestion("electrician-309a", id)))
      .toEqual([true, true, true, false, false]);
    expect(isRetiredElectrician309aQuestion("oit", 1)).toBe(false);
  });

  it("explicitly records that the current exam still uses the previous RSOS", () => {
    expect(ELECTRICIAN_309A.standardStatus).toBe("current-exam-previous-rsos");
    expect(ELECTRICIAN_309A.programKey).toBe(ELECTRICIAN_309A_PROGRAM_KEY);
    expect(ELECTRICIAN_309A.blueprintVersion).toBe(
      ELECTRICIAN_309A_BLUEPRINT_VERSION,
    );
  });
});

describe("309A package checks", () => {
  // The real package is private, so CI never has it. The release script runs these same checks
  // on it and stops when it is missing. Here they run on synthetic files, to prove each can fail.
  const files = () => ({ practice: syntheticPracticeFile(), mock: syntheticMockPool(), cards: syntheticCards() });
  const check = (change: (input: ReturnType<typeof files>) => void = () => undefined) => {
    const input = files();
    const drawings = new Map([...input.practice.map(row => [row.questionNum, row.diagramId] as const), ...input.mock.questions.map(row => [row.num, row.diagramId] as const)]);
    change(input);
    return () => checkElectrician309aPackage(input, num => drawings.get(num) ?? undefined);
  };

  it("accepts a complete package and draws 300 mocks within the session limit", () => {
    const result = check()();
    expect(result).toMatchObject({ practice: 500, mock: 300, cards: 168, mockDraws: 300 });
    expect(result.largestSession).toBeLessThan(64_000);
  });
  it.each<[string, RegExp, (input: ReturnType<typeof files>) => void]>([
    ["a drawing the map does not name", /1002 and the drawing map disagree/, ({ practice }) => { practice[1].diagramId = "E06"; }],
    ["a drawing missing from a mock question", /90002 and the drawing map disagree/, ({ mock }) => { mock.questions[1].diagramId = null; }],
    ["a task with too few practice questions", /task [A-E]-\d+ has \d+ practice questions/, ({ practice }) => { practice[40].blueprintObjective = "A-1.01"; practice[400].blueprintObjective = "A-1.01"; }],
    ["a mock question that is also in practice", /also in practice: 90001/, ({ practice, mock }) => { mock.questions[0].question = practice[9].question.toUpperCase(); }],
    ["right answers that are usually longest", /longest option/, ({ practice }) => { for (const row of practice) row.options[row.correctIndex] += " and more text here"; }],
    ["right answers in one position", /answer position 1/, ({ practice }) => { for (const row of practice) row.correctIndex = 0; }],
    ["a Code rule number", /Code rule or table number is quoted in 1003/, ({ practice }) => { practice[2].explanation = "See Rule 99 for this."; }],
    ["a session too large to sign", /too large/, ({ mock }) => {
      let n = 0;
      const noise = (length: number) => { let text = ""; while (text.length < length) text += ` ${createHash("sha256").update(String(n++)).digest("base64url")}`; return text.trim().slice(0, length - 1) + "x"; };
      for (const row of mock.questions) Object.assign(row, { question: noise(600), explanation: noise(800), options: [0, 1, 2, 3].map(() => noise(300)) });
    }],
    ["a Code rule number on a card", /quoted in 309A-F-003/, ({ cards }) => { cards[2].back = "See Rule 99 for this."; }],
    ["a missing card", /six cards for each task/, ({ cards }) => { cards.pop(); }],
    ["a card that is too long", /card 309A-F-004 is too long/, ({ cards }) => { cards[3].front = "word ".repeat(40); }],
    ["two cards that are nearly the same", /309A-F-001 and 309A-F-009 have nearly the same back/, ({ cards }) => { cards[8].back = `${cards[0].back} again`; }],
    ["a card for an unknown task", /module does not match/, ({ cards }) => { cards[0].task = "F-1"; }],
  ])("rejects %s", (_name, message, change) => expect(check(change)).toThrow(message));

  it("finds package text quoted in other files, even only the start of it, and repeats none of it", () => {
    const input = files();
    input.cards[14].front = "On a 1:99 synthetic, what length is drawn?";
    const start = (text: string, words: number) => text.split(" ").slice(0, words).join(" ");
    const sources = [
      { file: "a.test.ts", text: `expect(it's).toBe(1); back("On a 1:99 synthetic")` },
      { file: "b.json", text: JSON.stringify(input.mock.questions.slice(4, 6)) },
      { file: "c.ts", text: `const x = '${start(input.practice[7].explanation, 6)}';` },
      // Everyday phrases and unquoted prose are not findings.
      { file: "d.ts", text: `"On a", "Synthetic", "${start(input.practice[8].question, 5)}", On a 1:99 synthetic plan` },
    ];
    const found = findQuoted309aText(input, sources);
    expect(found).toEqual(["a.test.ts (309A-F-015)", "b.json (90005, 90006)", "c.ts (1008)"]);
  });

  it("keeps the committed release record free of questions and answers", () => {
    const { moduleTargets, ...record } = JSON.parse(readFileSync(new URL("../content/electrician-309a/release.json", import.meta.url), "utf8"));
    expect(moduleTargets).toEqual(Object.fromEntries(ELECTRICIAN_309A_MODULES.map(module => [electrician309aModuleLabel(module), module.examQuestions])));
    const hash = expect.stringMatching(/^[a-f0-9]{64}$/);
    expect(record).toEqual({
      releaseKey: expect.any(String), reviewAttribution: expect.any(String), packageSha256: hash,
      practice: { file: "practice-500.json", count: 500, sha256: hash },
      mock: { file: "mock-300.json", count: 300, version: expect.any(String), sha256: hash, rowsSha256: hash },
      cards: { file: "cards-168.json", count: 168, sha256: hash, rowsSha256: hash },
    });
  });
  it("names drawings only for practice and reserved mock numbers", () => {
    const numbers = Array.from({ length: 91_000 }, (_, id) => id).filter(electrician309aDrawingFor);
    expect(numbers.length).toBeGreaterThan(0);
    for (const id of numbers) {
      expect((id >= 1001 && id <= 1500) || (id >= 90_001 && id <= 90_300), String(id)).toBe(true);
      expect(electrician309aDrawingFor(id)).toMatch(/^E(?:0[1-9]|1\d|2[0-2])$/);
    }
  });
});

describe("309A mock results", () => {
  const where = (course: string) => new MySqlDialect().sqlToQuery(examCourseFilter(course)).sql;
  it("leaves out scores from the retired free mock, which were saved as water", () => {
    expect(where("electrician-309a")).toMatch(/`stream` is null/);
    expect(where("limited-surface-water")).not.toMatch(/`stream` is null/);
  });
});
