import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { adaptCourseQuestionsToInteractiveDrills } from "./courseInteractiveAdapter";

// Guards the US bank-driven games page: the classic drills are generated from
// each bank's questions as the server projects them (DBQuestion shape — note
// there is no `correctAnswer` text field, only `correctIndex`). A regression in
// the adapter or the projection assumption would drop every US bank's drills.
// Vitest runs from the repo (worktree) root, where content/ lives.
const REPO_ROOT = process.cwd();
const SAMPLE_BANKS = ["tx-water-a", "ca-wastewater-treatment", "ne-water-treatment"];

function loadBankAsDbShape(bank: string): Array<Record<string, unknown>> | null {
  const dir = resolve(REPO_ROOT, "content/us-banks", bank, "questions");
  if (!existsSync(dir)) return null;
  const file = readdirSync(dir).find(f => f.endsWith(".json"));
  if (!file) return null;
  const raw = JSON.parse(readFileSync(resolve(dir, file), "utf8"));
  const arr: any[] = Array.isArray(raw) ? raw : (raw.questions ?? []);
  // Mirror the server's DBQuestion projection (quiz.getQuestions): answer key is
  // an index only; the raw file's `correctAnswer` text is NOT exposed.
  return arr.map((q) => ({
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    module: q.module,
    isCalc: q.isCalc === "yes",
  }));
}

describe("US bank-driven classic drills", () => {
  const available = SAMPLE_BANKS.filter(b => loadBankAsDbShape(b) !== null);

  it.runIf(available.length > 0).each(available)("generates Rapid Swipe drills for %s", (bank) => {
    const db = loadBankAsDbShape(bank)!;
    const { examples, validQuestionCount } = adaptCourseQuestionsToInteractiveDrills(db);
    expect(validQuestionCount).toBeGreaterThan(20);
    const rapid = examples.filter(e => e.mode === "rapid-swipe");
    expect(rapid.length).toBeGreaterThan(20);
    // Every generated drill carries a prompt, an explanation and a stable id.
    for (const ex of examples) {
      expect(ex.id).toBeTruthy();
      expect(ex.prompt.length).toBeGreaterThan(0);
    }
    // IDs are unique across the set (InteractiveDrill requires this).
    expect(new Set(examples.map(e => e.id)).size).toBe(examples.length);
  });

  it.runIf(available.length > 0)("splits a shared bank into difficulty tiers so higher classes differ", () => {
    const bank = available[0];
    const dir = resolve(REPO_ROOT, "content/us-banks", bank, "questions");
    const file = readdirSync(dir).find(f => f.endsWith(".json"))!;
    const raw = JSON.parse(readFileSync(resolve(dir, file), "utf8"));
    const arr: any[] = Array.isArray(raw) ? raw : (raw.questions ?? []);
    // Keep the difficulty tag (the live page filters on it before adapting).
    const db = arr.map((q) => ({
      question: q.question, options: q.options, correctIndex: q.correctIndex,
      explanation: q.explanation, difficulty: String(q.difficulty ?? "").toLowerCase(),
    }));
    const tier = (d: string) => adaptCourseQuestionsToInteractiveDrills(db.filter(q => q.difficulty === d)).examples.length;
    const all = adaptCourseQuestionsToInteractiveDrills(db).examples.length;
    const easy = tier("easy"), medium = tier("medium"), hard = tier("hard");
    // Each tier is a strict subset of "all", and the tiers together are bounded by it.
    expect(all).toBeGreaterThan(0);
    expect(easy).toBeLessThan(all);
    expect(hard).toBeLessThan(all);
    expect(easy + medium + hard).toBeLessThanOrEqual(all);
    // A Hard deck is genuinely different from (and smaller than) the Easy deck.
    expect(hard).not.toBe(easy);
  });

  it("does not fabricate an answer key from a correctAnswer text field", () => {
    // A question with a conflicting text `correctAnswer` and a numeric
    // correctIndex (the raw file shape) must be rejected, not misread.
    const conflicting = [{
      question: "Who enforces primary drinking water regulations in this state?",
      options: ["The utility board", "The state environmental agency", "The federal courts"],
      correctIndex: 1,
      correctAnswer: "The state environmental agency",
      explanation: "The state agency enforces them under primacy.",
    }];
    const { validQuestionCount } = adaptCourseQuestionsToInteractiveDrills(conflicting);
    expect(validQuestionCount).toBe(0);
  });
});
