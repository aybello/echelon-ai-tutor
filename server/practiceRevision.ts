import { hasReviewedItems as hasPriorReview, reviewedExamRow as priorExamRow } from "./examFormatClarifications";
import { createHash } from "node:crypto";
import changes from "../content/us-question-review-2026-12/edits.json";
import choices from "../content/us-choice-review-2026-12/edits.json";
import { usPracticeSolution } from "./usPracticeSolution";

type Step = { l: string; c: string };
type Source = {
  question: string; options: string | readonly string[]; correctIndex: number;
  explanation: string; steps?: unknown; tip?: unknown; isCalc?: unknown;
};
type Revision = {
  expect: string;
  set: { question?: string; options?: string[]; explanation?: string; steps?: Step[]; concept?: boolean };
};

const concepts = new Map<string, number[]>();
const byBank = new Map<string, Map<number, Revision>>();
for (const change of changes) {
  const bank = byBank.get(change.bankKey) ?? new Map<number, Revision>();
  if (change.set.concept) {
    const ids = concepts.get(change.bankKey) ?? [];
    ids.push(change.questionNum);
    concepts.set(change.bankKey, ids);
  }
  bank.set(change.questionNum, change);
  byBank.set(change.bankKey, bank);
}

// Choice edits are pinned to the reviewed text, including any earlier repair.
// Keep the input and output versions separate so neither can match by ID alone.
const choicesByBank = new Map<string, Map<number, Revision>>();
for (const change of choices) {
  const bank = choicesByBank.get(change.bankKey) ?? new Map<number, Revision>();
  bank.set(change.questionNum, change);
  choicesByBank.set(change.bankKey, bank);
}

export const conceptCandidates = (bank: string): readonly number[] => concepts.get(bank) ?? [];
export const hasPracticeRevisions = (bank: string) => byBank.has(bank) || choicesByBank.has(bank);

// A source ID is not enough. Older and newer expansions can occupy the same
// slots. Compare the question, ordered choices, scoring index, explanation and steps.
export function practiceFingerprint(question: string, options: unknown, index: number, explanation: string, steps: unknown) {
  const bytes = JSON.stringify([question, options, index, explanation, steps ?? []], (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  return createHash("sha256").update(bytes, "utf8").digest("hex");
}

export function applyPracticeRevision<T extends Source>(bank: string, number: number, row: T): T {
  return revise(bank, number, row, byBank.get(bank)?.get(number));
}

export function applyChoiceRevision<T extends Source>(bank: string, number: number, row: T): T {
  return revise(bank, number, row, choicesByBank.get(bank)?.get(number));
}

function revise<T extends Source>(bank: string, number: number, row: T, edit?: Revision): T {
  if (!edit) return row;
  const serialized = typeof row.options === "string";
  let options: unknown, steps: Step[] | undefined;
  try {
    options = typeof row.options === "string" ? JSON.parse(row.options) : row.options;
    steps = !row.steps ? undefined : typeof row.steps === "string" ? JSON.parse(row.steps) : row.steps as Step[] | undefined;
  } catch {
    return row;
  }
  if (!Array.isArray(options) || (steps != null && !Array.isArray(steps))) return row;
  const shown = usPracticeSolution(bank, number, row.explanation, steps);
  if (practiceFingerprint(row.question, options, row.correctIndex, shown.explanation, shown.steps) !== edit.expect) return row;

  const { set } = edit;
  // Only change educational text. SQL call sites also expect serialized
  // steps when a previously empty solution is supplied. Never change scoring.
  return {
    ...row,
    question: set.question ?? row.question,
    explanation: set.explanation ?? shown.explanation,
    ...(set.options && { options: serialized ? JSON.stringify(set.options) : [...set.options] }),
    ...(set.steps && { steps: typeof row.steps === "string" || (row.steps == null && serialized)
      ? JSON.stringify(set.steps) : structuredClone(set.steps) }),
    ...(set.concept && "isCalc" in row && { isCalc: typeof row.isCalc === "boolean" ? false : "no" }),
    ...("tip" in row && (set.question || set.options || set.steps) && { tip: null }),
  };
}

// Layer the new display revision on top of the original import and release
// checks. Immutable source manifests and previously issued mocks stay intact.
export function hasReviewedItems(bank: string) {
  return hasPriorReview(bank) || hasPracticeRevisions(bank);
}

export function reviewedExamRow<T extends Source>(bank: string, number: number, row: T): T {
  const reviewed = applyPracticeRevision(bank, number, priorExamRow(bank, number, row));
  return applyChoiceRevision(bank, number, reviewed);
}
