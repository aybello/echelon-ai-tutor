import { z } from "zod";
import type { Entry } from "./session";

const choice = z.number().int().min(0).max(3).nullable();
const confidence = z.number().int().min(0).max(100).nullable();
const id = z.number().int().positive();
const round = z.object({
  updated: z.number().int(),
  pos: z.number().int().nonnegative(),
  ids: z.array(id).min(1).max(50),
  marks: z.array(z.object({ id, choice, confidence, review: z.string().regex(/^[a-f0-9]{64}$/) })).max(50),
  selected: choice, confidence,
  filter: z.object({
    mode: z.enum(["standard", "quick10", "missed", "bookmarked", "low-confidence"]),
    module: z.string().nullable(), calc: z.boolean(),
    settings: z.object({
      sessionSize: z.number().int().refine(n => [10, 15, 20, 30, 50].includes(n)),
      difficulty: z.enum(["all", "easy", "medium", "hard"]),
      timedMode: z.boolean(), timedSeconds: z.number().int().refine(n => [30, 45, 60, 90, 120].includes(n)),
    }),
  }),
});
export type RoundDraft = z.infer<typeof round>;

// The caller obtains a fresh owner, path, revision and index before reading.
// Never store the bank, prompts, solutions, access tokens or tutor proofs.
export function readRound(key: string, index: Entry[]): RoundDraft | undefined {
  try {
    const data = round.parse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
    const { ids, marks, filter, pos, updated } = data;
    const age = Date.now() - updated;
    if (age < 0 || age > 86400000 || pos >= ids.length || pos > marks.length ||
        marks.length > ids.length || marks.some((m, i) => m.id !== ids[i]) ||
        ids.length > (filter.mode === "quick10" ? 10 : filter.settings.sessionSize) ||
        new Set(ids).size !== ids.length) return;
    const bank = new Map(index.map(q => [q.id, q]));
    if (ids.every(id => {
      const q = bank.get(id);
      return q && (!filter.calc || q.isCalc) && (!filter.module || q.module === filter.module) &&
        (filter.settings.difficulty === "all" || q.difficulty === filter.settings.difficulty);
    })) return data;
  } catch { /* Disabled storage or an invalid draft starts a fresh round. */ }
}

export function writeRound(key: string, draft: RoundDraft): boolean {
  try {
    if (draft.pos >= draft.ids.length) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    // A quota error leaves the previous value intact. Never resume an older
    // answer or position as if the most recent checkpoint had succeeded.
    try { sessionStorage.removeItem(key); } catch { /* Storage may be disabled entirely. */ }
    return false;
  }
}
