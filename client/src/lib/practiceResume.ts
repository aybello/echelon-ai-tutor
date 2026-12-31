// Untimed practice navigation only. Never persist question text, answer keys,
// capabilities, access tokens or identities. This record cannot authorize a read or save.
export type ResumeItem = { id: number; selected: number | null; confidence: number | null; confirmed: boolean; signature: string };
export type PracticeSelection = {
  sessionSize: number;
  difficulty: "all" | "easy" | "medium" | "hard";
  calcOnly: boolean;
  module: string | null;
};
export type PracticeResumeDraft = { selection?: PracticeSelection; history: ResumeItem[]; current: ResumeItem; forward: ResumeItem[] };
const PREFIX = "echelon:practice-resume:v1:";
const TTL = 24 * 60 * 60 * 1000;
const LIMIT = 101;
type Entry = { revision: string; updated: number; draft: PracticeResumeDraft };
const safeScope = (s: string) => /^[ps]:[a-f0-9]{64}$/.test(s);

/** Keep the paid practice lookup identical in the quiz and learner workspace. */
export function paidPracticeAddress(examType: string, actorKey: string, usPractice: boolean, selectedTopic?: string | null) {
  return JSON.stringify([examType, actorKey, usPractice, "paid-standard", ...(selectedTopic ? [selectedTopic] : [])]);
}

/** Verified accounts may resume in a new tab; anonymous practice stays in its own tab. */
export async function practiceResumeScope(identityAndContext: string, durable = false): Promise<string | null> {
  if (!identityAndContext) return null;
  try {
    if (typeof sessionStorage === "undefined") return null;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identityAndContext)));
    return (durable ? "p:" : "s:") + Array.from(digest, x => x.toString(16).padStart(2, "0")).join("");
  } catch { return null; }
}

/** Presentation change detector only, never a credential or authenticity check. */
export function practiceItemSignature(q: { question: string; options: readonly string[]; correctIndex?: number | null; diagramId?: string | null; diagramAlt?: string | null }): string {
  const text = JSON.stringify([q.question, q.options, q.correctIndex ?? null, q.diagramId ?? null, q.diagramAlt ?? null]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}
const num = (x: unknown, max: number) => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= max;
function item(value: unknown): ResumeItem | null {
  if (value == null || typeof value !== "object") return null;
  const v = value as ResumeItem;
  if (!num(v.id, Number.MAX_SAFE_INTEGER) || !v.id || (v.selected !== null && !num(v.selected, 31))
      || (v.confidence !== null && !num(v.confidence, 100)) || typeof v.confirmed !== "boolean"
      || typeof v.signature !== "string" || !/^[a-f0-9]{8}$/.test(v.signature)) return null;
  return { id: v.id, selected: v.selected, confidence: v.confidence, confirmed: v.confirmed, signature: v.signature };
}
function clean(value: unknown): PracticeResumeDraft | null {
  if (!value || typeof value !== "object") return null;
  const v = value as PracticeResumeDraft;
  if (!Array.isArray(v.history) || v.history.length > LIMIT || !Array.isArray(v.forward) || v.forward.length > LIMIT) return null;
  const current = item(v.current), history = v.history.map(item), forward = v.forward.map(item);
  if (!current || !history.every((x): x is ResumeItem => x !== null && x.confirmed)
      || !forward.every((x): x is ResumeItem => x !== null)) return null;
  if (new Set(history.map(x => x.id)).size !== history.length) return null;
  const pos = history.findIndex(x => x.id === current.id);
  if ((pos >= 0) !== current.confirmed || (pos < 0 && forward.length)) return null;
  if (pos >= 0) {
    const path = [current, ...forward.slice().reverse()];
    const remaining = history.slice(pos);
    if (path.length < remaining.length || path.length > remaining.length + 1) return null;
    for (let i = 0; i < remaining.length; i++)
      if (JSON.stringify(path[i]) !== JSON.stringify(remaining[i])) return null;
    const pending = path[remaining.length];
    if (pending && (pending.confirmed || history.some(x => x.id === pending.id))) return null;
  }
  const selection = v.selection;
  if (selection === undefined) return { history, current, forward };
  if (!selection || ![10, 15, 20, 30, 50].includes(selection.sessionSize) ||
      !["all", "easy", "medium", "hard"].includes(selection.difficulty) ||
      typeof selection.calcOnly !== "boolean" ||
      (selection.module !== null && (typeof selection.module !== "string" || !selection.module.trim() || selection.module.length > 255))) return null;
  const { sessionSize, difficulty, calcOnly, module } = selection;
  return { history, current, forward, selection: { sessionSize, difficulty, calcOnly, module } };
}
function read(store: Storage, key: string): Entry | null {
  const raw = store.getItem(key);
  if (!raw) return null;
  try {
    if (raw.length > 64_000) throw Error();
    const v = JSON.parse(raw), now = Date.now(), draft = clean(v.draft);
    if (!draft || typeof v.revision !== "string" || !/^[a-f0-9-]{36}$/.test(v.revision)
        || !num(v.updated, now) || now - v.updated >= TTL) throw Error();
    return { revision: v.revision, updated: v.updated, draft };
  } catch { store.removeItem(key); return null; }
}
/** Preview position only. Never copy a draft into a new tab until the quiz
 * opens, and never expose a stored answer, topic, or item ID to the dashboard. */
export async function paidPracticePosition(address: string) {
  const scope = await practiceResumeScope(address, true);
  if (!scope) return null;
  try {
    const key = PREFIX + scope;
    const draft = (read(sessionStorage, key) ?? read(localStorage, key))?.draft;
    if (!draft?.selection) return null;
    const total = draft.selection.sessionSize;
    const current = draft.current.confirmed
      ? draft.history.findIndex(item => item.id === draft.current.id) + 1
      : draft.history.length + 1;
    if (current < 1 || current > total || draft.history.length > total) return null;
    return { current, total };
  } catch { return null; }
}

export function readPracticeResume(scope: string): PracticeResumeDraft | null {
  if (!safeScope(scope)) return null;
  try {
    const key = PREFIX + scope, tab = read(sessionStorage, key);
    if (tab || !scope.startsWith("p:")) return tab?.draft ?? null;
    const saved = read(localStorage, key);
    if (saved) sessionStorage.setItem(key, JSON.stringify(saved));
    return saved?.draft ?? null;
  } catch { return null; }
}
export function writePracticeResume(scope: string, value: PracticeResumeDraft): void {
  if (!safeScope(scope)) return;
  try {
    const draft = clean(value);
    if (!draft) return;
    const key = PREFIX + scope, tab = read(sessionStorage, key);
    if (tab && JSON.stringify(tab.draft) === JSON.stringify(draft)) return;
    const entry = JSON.stringify({ updated: Date.now(), revision: crypto.randomUUID(), draft });
    sessionStorage.setItem(key, entry);
    // A tab diverging from the latest durable draft keeps its own working
    // copy. It should neither revert nor erase another tab's newer progress.
    if (scope.startsWith("p:") && read(localStorage, key)?.revision === tab?.revision)
      localStorage.setItem(key, entry);
  } catch { /* Privacy restrictions, quota and expired storage must never interrupt practice. */ }
}
export function clearPracticeResume(scope: string): void {
  if (!safeScope(scope)) return;
  try {
    const key = PREFIX + scope, tab = read(sessionStorage, key);
    sessionStorage.removeItem(key);
    if (scope.startsWith("p:") && tab && read(localStorage, key)?.revision === tab.revision)
      localStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}
