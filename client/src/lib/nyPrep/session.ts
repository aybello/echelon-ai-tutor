import { browserMark, type BrowserMark } from "../browserRevision";
import type { QuizMode } from "@/components/QuizModeBar";
import { DEFAULT_QUIZ_SETTINGS, type QuizSettings } from "@/components/QuizSettingsDrawer";

export type Filter = { mode: QuizMode; module: string | null; calc: boolean; settings: QuizSettings };
export const defaultFilter: Filter = { mode: "standard", module: null, calc: false, settings: DEFAULT_QUIZ_SETTINGS };
export type Mark = { revision?: BrowserMark; correct?: boolean; saved?: boolean; low?: boolean };
export type Progress = Record<number, Mark>;
export type Entry = { id: number; module: string; isCalc: boolean; difficulty: string };

export function readProgress(key?: string): Progress {
  const progress: Progress = {};
  if (!key) return progress;
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const [id, mark] of Object.entries(stored)) {
      if (!/^(?:[1-9]\d{0,2}|1000)$/.test(id) || typeof mark !== "object" || !mark) continue;
      const { correct, saved, low } = mark as Mark;
      const signal = browserMark.safeParse((mark as Mark).revision);
      progress[Number(id)] = { correct: typeof correct === "boolean" ? correct : undefined,
        ...(typeof correct === "boolean" && signal.success && { revision: signal.data }),
        saved: saved === true, low: low === true };
    }
  } catch { /* Session counters can always start in memory. */ }
  return progress;
}

// Choose a fresh bounded round, not a client-side copy of the bank. Shuffle
// within each priority group, with unseen questions first in ordinary practice.
export function chooseIds(index: Entry[], progress: Progress, filter: Filter) {
  const { mode, module, calc, settings } = filter;
  const eligible = index.filter(q => {
    if ((module && q.module !== module) || (calc && !q.isCalc)) return false;
    if (settings.difficulty !== "all" && q.difficulty !== settings.difficulty) return false;
    const mark = progress[q.id];
    return mode === "missed" ? mark?.correct === false : mode === "bookmarked" ? mark?.saved
      : mode === "low-confidence" ? mark?.low : true;
  });
  for (let i = eligible.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }
  const rank = (q: Entry) => progress[q.id]?.correct === undefined ? 0 : progress[q.id].correct ? 2 : 1;
  eligible.sort((a, b) => rank(a) - rank(b));
  const size = mode === "quick10" ? 10 : settings.sessionSize;
  return eligible.slice(0, size).map(q => q.id);
}
