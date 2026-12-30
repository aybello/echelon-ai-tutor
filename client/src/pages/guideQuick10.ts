type Choice = readonly [number, number | null];
type GuideDraft = {
  moduleIndex: number;
  answers: Choice[];
  position: number;
  selected: number | null;
  confidence: number | null;
};

const choice = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 4;
const confidence = (value: unknown) => value === null || value === 1 || value === 4;

// Answers refer to the current public guide's deterministic first ten.
// The draft supplies no question order, grades or completion authority.
export function readGuideRound(
  key: string,
  items: readonly { id: number; module: string }[],
  modules: readonly { name: string }[],
) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw || raw.length > 1024) return null;
    const { updatedAt, moduleIndex, position, answers, selected, confidence: rating } = JSON.parse(raw);
    const age = Date.now() - updatedAt;
    if (!Number.isSafeInteger(updatedAt) || age < 0 || age >= 86_400_000 ||
        !Number.isInteger(moduleIndex) || moduleIndex < -1 || moduleIndex >= modules.length ||
        !Array.isArray(answers) || answers.length > 10 ||
        !answers.every(row => Array.isArray(row) && row.length === 2 && choice(row[0]) && confidence(row[1])) ||
        !Number.isInteger(position) || position < 0 || position >= 10 || position > answers.length ||
        (selected !== null && !choice(selected)) || !confidence(rating) ||
        (answers.length === 10 && (selected !== null || rating !== null))) return null;
    const module = modules[moduleIndex]?.name ?? null;
    const ids = items.filter(item => module === null || item.module === module).slice(0, 10).map(item => item.id);
    if (ids.length !== 10) return null;
    return { ids, module, position, answers: answers as Choice[], selected, confidence: rating };
  } catch { return null; }
}

export function saveGuideRound(key: string, draft: GuideDraft | null): boolean {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify({ updatedAt: Date.now(), ...draft }));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    // A quota error leaves the previous value intact. It no longer describes
    // this round, so a refresh must not roll the learner back to that answer.
    try { sessionStorage.removeItem(key); } catch { /* Storage may be blocked entirely. */ }
    return false;
  }
}
