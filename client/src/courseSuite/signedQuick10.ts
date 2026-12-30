import { suiteItemId } from '@shared/courseSuite';
import { z } from 'zod';

// The key comes from the verified course, owner and version. Never copy the
// packet, a mock draft, a solution, a tutor receipt or a graded choice here.
const draft = z.object({
  updated: z.number().int(),
  module: z.string().min(1),
  topic: z.string(),
  ids: z.array(suiteItemId).length(10),
  cursor: z.number().int().min(0).max(9),
  checked: z.array(z.boolean()).max(10),
  // The single draft choice belongs to the first unchecked question, even
  // while the learner is looking back at a previous answer.
  selection: z.number().int().min(0).max(3).nullable(),
});
type Draft = z.infer<typeof draft>;

export function readSignedQuick10(key: string): Draft | undefined {
  try {
    const item = draft.parse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    const age = Date.now() - item.updated;
    if (age < 0 || age > 86_400_000 || new Set(item.ids).size !== 10 ||
      item.cursor > item.checked.length || (item.checked.length === item.ids.length && item.selection !== null)) return;
    return item;
  } catch { return; }
}

export function writeSignedQuick10(key: string, value?: Omit<Draft, 'updated'>): boolean {
  try {
    if (!value) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ ...value, updated: Date.now() }));
    return true;
  } catch {
    // A quota failure must not make an older answer look current.
    try { sessionStorage.removeItem(key); } catch { /* Storage disabled. */ }
    return false;
  }
}
