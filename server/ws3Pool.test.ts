import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  activeMockQuestion, issuedMockQuestions, issueMockSession, mockSpecification,
  scoredMockQuestionNums, validateMockSubmission, verifyMockSession,
} from "./mockExamSession";
import { reviewedExamRow } from "./examFormatClarifications";
import { isCurrentWs3Supplement, selectWs3Questions } from "./ws3Pool";

vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "test-only-nm-ws3" } }));

const courseKey = "nm-water-treatment";
const source: {
  questionNum: number; module: string; topic: string; difficulty: string;
  question: string; options: string[]; correctIndex: number; explanation: string;
  isCalc: "yes" | "no"; steps?: string;
}[] = JSON.parse(readFileSync("content/us-banks/nm-water-treatment/questions/bank-250.json", "utf8"));
const bank = source.map(original => {
  const row = reviewedExamRow(courseKey, original.questionNum, original);
  return {
    ...row, id: row.questionNum, isCalc: row.isCalc === "yes",
    steps: row.steps ? JSON.parse(row.steps) as { l: string; c: string }[] : undefined,
  };
});

function seeded(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

describe("New Mexico Water Supply 3 practice", () => {
  it("rotates all eligible source items and covers the three supplementary subjects on every form", () => {
    const random = seeded(7084);
    const seen = new Map<number, string>();
    const forms = new Set<string>();
    for (let i = 0; i < 48; i++) {
      const form = selectWs3Questions(bank, random);
      expect(form).toHaveLength(120);
      expect(new Set(form.map(row => row.id)).size).toBe(120);
      expect(new Set(form.map(row => row.question)).size).toBe(120);
      expect(form.filter(row => row.isCalc)).toHaveLength(32);
      expect(form.filter(row => row.difficulty === "hard").length).toBeGreaterThanOrEqual(7);
      expect(form.filter(row => row.id < 80001)).toHaveLength(108);
      expect(form.filter(row => row.id <= 19)).toHaveLength(3);
      for (const name of ["Coagulation and flocculation", "Sedimentation", "Ion-exchange softening"]) {
        const topic = form.filter(row => row.module === name);
        expect(topic).toHaveLength(4);
        expect(topic.filter(row => row.isCalc)).toHaveLength(1);
      }
      for (const row of form) seen.set(row.id, row.question);
      forms.add(form.map(row => row.id).sort((a, b) => a - b).join(","));
    }
    expect(forms.size).toBe(48);
    expect(seen.size).toBe(197 + 24);
    expect(new Set(seen.values()).size).toBe(seen.size);
    // Exclude unrelated credentials and the source's incorrect lesser-credential key.
    expect([...seen.keys()].filter(id => id <= 19).sort((a, b) => a - b)).toEqual([7, 8, 14, 15, 16]);
    expect(seen.has(18)).toBe(false);
  });

  it("keeps private questions immutable across draws and checks every supplemental key", () => {
    const seen = new Set<number>();
    const keys = [0, 2, 1, 3, 1, 2, 0, 3, 2, 0, 3, 1, 0, 3, 1, 2, 1, 3, 0, 2, 3, 0, 2, 1];
    const answers = new Map([
      [80007, "5.0 mL"], [80008, "450 lb/day"], [80015, "600"],
      [80016, "120 min"], [80023, "60 mg/L"], [80024, "13.3 hr"],
    ]);
    const random = seeded(101);
    for (let i = 0; i < 24; i++) {
      for (const row of selectWs3Questions(bank, random)) {
        if (row.id < 80001 || seen.has(row.id)) continue;
        seen.add(row.id);
        const issued = { ...row, questionNum: row.id };
        expect(isCurrentWs3Supplement(issued)).toBe(true);
        expect(isCurrentWs3Supplement({ ...issued, correctIndex: (row.correctIndex + 1) % 4 })).toBe(false);
        expect(row.correctIndex).toBe(keys[row.id - 80001]);
        expect(new Set(row.options).size).toBe(4);
        expect(row.explanation.length).toBeGreaterThan(40);
        expect(row.isCalc).toBe(answers.has(row.id));
        if (row.isCalc) {
          expect(row.steps).toHaveLength(2);
          expect(row.options[row.correctIndex]).toBe(answers.get(row.id));
        }
        row.options[0] = "Changed after issuance";
        expect(isCurrentWs3Supplement(issued)).toBe(false);
      }
    }
    expect(seen.size).toBe(24);
    expect(selectWs3Questions(bank, seeded(101)).every(row => row.options[0] !== "Changed after issuance")).toBe(true);
  });

  it("rejects colliding identities, content drift and inadequate topic coverage before drawing", () => {
    const random = vi.fn(() => 0.5);
    for (const id of [0, -1, 2.5, 18, 80001, 80999]) {
      expect(() => selectWs3Questions([...bank, { ...bank[0], id }], random)).toThrow(/WS3/);
    }
    const minimum = bank.filter(row => row.id !== 14 && row.id !== 15);
    const changes = [
      { module: "New module" }, { question: "Replacement" }, { options: [...bank[6].options].reverse() },
      { correctIndex: (bank[6].correctIndex + 1) % 4 }, { isCalc: true }, { steps: [{ l: "Missing calculation" }] },
    ];
    for (const change of changes) {
      const drift = minimum.map(row => row.id === 7 ? { ...row, ...change } : row);
      expect(() => selectWs3Questions(drift, random)).toThrow(/WS3/);
    }
    expect(() => selectWs3Questions(bank.filter(row => row.id < 191), random)).toThrow(/WS3/);
    expect(random).not.toHaveBeenCalled();
    expect(selectWs3Questions(minimum, random)).toHaveLength(120);
  });

  it("signs full forms, hides keys in play, and scores all 120 with an 84-answer target", () => {
    const spec = mockSpecification(courseKey, "NM", undefined, "WS3");
    expect(spec).toMatchObject({ count: 120, scoredCount: 120, municipalGrade: "WS3" });
    const owner = "ws3-test-learner";
    for (const seed of [137, 80015, 907]) {
      const selected = selectWs3Questions(bank, seeded(seed));
      const questionNums = selected.map(row => row.id);
      const issuedQuestions = selected.map(row => ({
        questionNum: row.id, module: row.module, topic: row.topic, difficulty: row.difficulty,
        question: row.question, options: row.options, correctIndex: row.correctIndex,
        explanation: row.explanation, tip: null, steps: row.steps ?? null, isCalc: row.isCalc,
      }));
      const { token } = issueMockSession({ ...spec, owner, preview: false, questionNums, issuedQuestions });
      const manifest = verifyMockSession(token, owner);
      expect(scoredMockQuestionNums(manifest)).toEqual(questionNums);
      expect(issuedMockQuestions(manifest)).toEqual(issuedQuestions);
      expect(selected.map(activeMockQuestion).every(row => !("correctIndex" in row || "explanation" in row))).toBe(true);
      const answers = questionNums.map(questionNum => ({ questionNum }));
      const attempt = { sessionId: manifest.sessionId, bankKey: courseKey, examType: spec.examType, answers };
      const result = validateMockSubmission(manifest, attempt);
      expect(result.passes(83, 120)).toBe(false);
      expect(result.passes(84, 120)).toBe(true);
      expect(() => validateMockSubmission(manifest, { ...attempt, answers: answers.slice(1) })).toThrow();
    }
  });
});
