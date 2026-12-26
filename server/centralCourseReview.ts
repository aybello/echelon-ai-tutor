import illinoisWater from "../content/us-il-ks-500/legacy-edits.json";
import california from "../content/ca-mock-review-2026-12/edits.json";
import texasMath from "../content/us-practice-250/texas-math.json";
import { createHash } from "node:crypto";
import remaining from "../content/final-us-review-2026-12/edits.json";
import deNeWv from "../content/de-ne-wv-review-2026-12/edits.json";
import nmOkUt from "../content/nm-ok-ut-review-2026-12/edits.json";
import paKyLa from "../content/pa-ky-la-review-2026-12/edits.json";
import additional from "../content/ms-vt-nd-review-2026-12/edits.json";
import review from "../content/central-review-2026-12/edits.json";

type Change = {
  questionNum: number;
  expect: string;
  priorReview?: string;
  set: { question?: string; explanation?: string; options?: string[]; steps?: { l: string; c: string }[] };
};
type Chapter = { title: string; expect: string; set: Record<string, unknown> };
type Item = {
  question: string; options: string | readonly string[]; correctIndex: number;
  explanation: string; steps?: unknown;
};

const courses = new Map<string, { questions: Map<number, Change>; chapters: Chapter[] }>();
for (const [key, bank] of Object.entries({ ...review, ...additional, ...paKyLa, ...nmOkUt, ...deNeWv, ...remaining, ...texasMath, ...illinoisWater, ...california })) {
  courses.set(key, {
    questions: new Map(bank.questions.map(edit => [edit.questionNum, edit])),
    chapters: bank.chapters,
  });
}

export function hasCentralReview(bank: string) { return courses.has(bank); }

// Match parsed values across MySQL JSON and text columns. Preserve array order
// (especially answer position) even if a driver reorders object properties.
function fingerprint(value: unknown) {
  const raw = JSON.stringify(value, (_, v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return v;
    return Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]]));
  });
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

export function reviewedCentralItem<T extends Item>(bank: string, number: number, row: T): T {
  const edit = courses.get(bank)?.questions.get(number);
  if (!edit) return row;
  let options, steps;
  try {
    options = typeof row.options === "string" ? JSON.parse(row.options) : row.options;
    steps = typeof row.steps === "string" ? JSON.parse(row.steps) : row.steps ?? null;
  } catch {
    return row;
  }
  // Some reference banks have a separately released correction. Accept only
  // that exact prior version or the pinned import, never an arbitrary edit.
  const version = fingerprint([row.question, options, row.correctIndex, row.explanation, steps]);
  if (version !== edit.expect && version !== edit.priorReview) return row;
  const { set } = edit;
  // An explicit field list keeps scoring, ownership, receipts and release
  // status out of the patch. Signed exam snapshots bypass this fresh read.
  return {
    ...row, question: set.question ?? row.question, explanation: set.explanation ?? row.explanation,
    ...(set.options && { options: typeof row.options === "string" ? JSON.stringify(set.options) : [...set.options] }),
    ...(set.steps && { steps: typeof row.steps === "string" ? JSON.stringify(set.steps) : structuredClone(set.steps) }),
  };
}

export function reviewedCentralChapters<T>(bank: string, book: T): T {
  const edits = courses.get(bank)?.chapters;
  if (!edits || !book || typeof book !== "object" || Array.isArray(book)) return book;
  const chapters = book as Record<string, unknown>;
  const result = { ...chapters };
  for (const { title, expect, set } of edits) {
    const entry = chapters[title];
    if (entry && typeof entry === "object" && fingerprint(entry) === expect) {
      result[title] = { ...entry, ...structuredClone(set) };
    }
  }
  return result as T;
}
