import { browserMark } from "@/lib/browserRevision";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { flashcardProgressSchema, matchProgressSchema } from './StudyTools';
import { readSignedQuick10 } from './signedQuick10';
import type { SignedSession } from './SignedAssessments';

type Book = { lessons: readonly { area: string }[]; practice: readonly { id: string; area: string }[] };

function storageSchema(book: Book, N: number) {
  const sections = new Set(book.lessons.map(l => l.area));
  const pos = z.number().int().min(0).max(N - 1);
  const ticket = z.string().min(1).max(16384);
  const draft = z.union([
    z.object({ kind: z.enum(['open', 'sending']), device: z.string().uuid().optional(), pos, ticket, answers: z.array(z.number().int().min(0).max(3).nullable()).length(N) }),
    z.object({ kind: z.literal('submitted'), pos, ticket, attempt: ticket }), z.object({ kind: z.literal('expired'), attempt: ticket.optional() }),
  ]);
  return z.object({ page: z.enum(['home', 'practice', 'mock', 'flashcards', 'games']), area: z.string().refine(id => sections.has(id)),
    practiceModule: z.string().refine(id => id === 'all' || sections.has(id)).default('all'), pid: z.string(), seen: z.array(z.string()).max(book.practice.length), mock: draft.nullable(),
    revision: z.record(z.string(), browserMark).optional().catch(undefined),
    grades: z.record(z.string(), z.boolean()).optional().catch(undefined),
    receiver: z.string().uuid().optional(),
    startOperation: z.object({ id: z.string().min(1).max(128), pending: z.boolean() }).optional(),
    flashcards: flashcardProgressSchema.optional().catch(undefined), game: matchProgressSchema.optional().catch(undefined) });
}
type Snapshot = ReturnType<typeof storageSchema>;
export type Saved = z.infer<Snapshot>;

// A browser can retain study position and completion for a verified learner.
// Signed mock attempts, answers, receipts and pending operations stay tab-only.
// Whitelist on both read and write, including when restoring untrusted data.
function progressSchema(snapshot: Snapshot) {
  return snapshot.pick({
    page: true, area: true, practiceModule: true, pid: true, seen: true, grades: true, revision: true, flashcards: true, game: true,
  });
}
type Progress = ReturnType<typeof progressSchema>;

const tabWarning = 'Another tab updated this course. Your Quick 10 and further changes stay in this tab. Reload after finishing to see the other tab’s progress.';

// Each wastewater grade has its own Quick 10 in the same verified study
// slot. Only the tab that holds the draft can have a conflicting round.
function activeQuick10(slot: string, book: Book, tab: Saved, noSnapshot = false) {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(slot + ':quick10:')) continue;
      const draft = readSignedQuick10(key);
      if (!draft || (!noSnapshot && draft.module !== tab.practiceModule) ||
          (draft.module !== 'all' && !book.lessons.some(l => l.area === draft.module)) ||
          !draft.ids.every(id => book.practice.some(q => q.id === id)) ||
          !draft.checked.every((correct, i) => tab.seen.includes(draft.ids[i]) && tab.grades?.[draft.ids[i]] === correct)) continue;
      return draft;
    }
  } catch { /* Tab storage unavailable. */ }
}

function restore(slot: string, book: Book, page: Saved['page'], snapshot: Snapshot, progress?: Progress) {
  const empty: Saved = { page, area: book.lessons[0]!.area, practiceModule: 'all', pid: '', seen: [], mock: null };
  let value = empty;
  let warning = '';
  let shared: string | null = null;
  let tabOnly = false;
  try {
    const raw = sessionStorage.getItem(slot);
    if (raw !== null) value = snapshot.parse(JSON.parse(raw));
  } catch { warning = 'Tab progress is unavailable or could not be restored. No mock was started.'; }

  // Refresh study progress on re-entry, but preserve this tab's signed mock
  // and active tool even when a different tab has updated the study position.
  if (progress) {
    try {
      shared = localStorage.getItem(slot);
      if (shared !== null) {
        const stored = progress.parse(JSON.parse(shared));
        const quick = activeQuick10(slot, book, value, value === empty);
        // Before the first grade this tab may only have a Quick 10 draft.
        // A different course position must not replace its selected chapter.
        if (quick && (value === empty ? stored.practiceModule !== quick.module
          : JSON.stringify(progress.parse(value)) !== JSON.stringify({ ...stored, page: value.page }))) {
          if (value === empty) value = { ...empty, practiceModule: quick.module };
          tabOnly = true;
          warning = tabWarning;
        } else {
          const tool = value === empty && stored.page !== 'mock' ? stored.page : value.page;
          value = { ...value, ...stored, page: tool, seen: [...value.seen, ...stored.seen], grades: { ...value.grades, ...stored.grades } };
        }
      }
    } catch { warning ||= 'Browser progress is unavailable. You can still study in this tab.'; }
  }
  const ids = new Set(book.practice.map(q => q.id));
  value.seen = [...new Set(value.seen.filter(id => ids.has(id)))];
  if (value.grades) {
    const seen = new Set(value.seen);
    value.grades = Object.fromEntries(Object.entries(value.grades).filter(([id]) => seen.has(id)));
  }
  if (value.revision) {
    const seen = new Set(value.seen);
    value.revision = Object.fromEntries(Object.entries(value.revision).filter(([id]) => seen.has(id)));
  }
  if (!ids.has(value.pid)) value.pid = '';
  return { value, warning, shared, tabOnly };
}

function matchesAttempt(mock: Saved['mock'], attempt: string) {
  return !!mock && ('answers' in mock ? mock.ticket : mock.attempt) === attempt;
}
function waitingForReceipt(value: Saved, attempt: string) {
  const mock = value.mock;
  return !value.startOperation?.pending && (mock?.kind === 'sending' || mock?.kind === 'expired') && matchesAttempt(mock, attempt);
}
function readSnapshot(slot: string, snapshot: Snapshot) { return snapshot.parse(JSON.parse(sessionStorage.getItem(slot) ?? 'null')); }
// Merge only the operation result, never the hidden view's page or other study state.
function reconcile(slot: string, value: Saved, snapshot: Snapshot): Saved {
  const op = value.startOperation;
  if (!op?.pending && (!value.mock || value.mock.kind === 'submitted')) return value;
  try {
    const stored = readSnapshot(slot, snapshot);
    if (op?.pending && (!value.mock || value.mock.kind === 'expired') && stored.startOperation?.id === op.id && !stored.startOperation.pending) {
      return { ...value, startOperation: stored.startOperation, mock: stored.mock };
    }
    if (!op?.pending && stored.mock?.kind === 'submitted' && matchesAttempt(value.mock, stored.mock.attempt)) return { ...value, mock: stored.mock };
  } catch { /* Keep the current state if tab storage is unavailable. */ }
  return value;
}

// Mount with a key containing the verified owner, course and version. Each
// transport response belongs exclusively to the slot where it originated.
type SessionOptions = { mode: 'review' | 'free' | 'paid'; handoffEvent?: string };
export function useSignedSession(slot: string, book: Book, questions: number, denied: () => void, options: SessionOptions) {
  const { mode, handoffEvent = 'echelon:course-suite:handoff' } = options;
  const snapshot = useMemo(() => storageSchema(book, questions), [book, questions]);
  const progress = useMemo(() => mode === 'paid' ? progressSchema(snapshot) : undefined, [snapshot, mode]);
  const [initial] = useState(() => restore(slot, book, mode === 'review' ? 'home' : 'practice', snapshot, progress));
  const [saved, setSaved] = useState(initial.value);
  const current = useRef(saved);
  const shared = useRef(initial.shared);
  const tabOnly = useRef(initial.tabOnly);
  const mounted = useRef(false);
  const [warning, setWarning] = useState(initial.warning);
  const sync = useCallback(() => {
    const value = reconcile(slot, current.current, snapshot);
    if (value !== current.current) { current.current = value; setSaved(value); }
    return value;
  }, [slot, snapshot]);
  function commit(value: Saved) {
    current.current = value; setSaved(value);
    try { sessionStorage.setItem(slot, JSON.stringify(value)); return true; }
    catch { setWarning('Tab storage is unavailable. Leaving this view may lose progress.'); return false; }
  }
  function save(patch: Partial<Saved>) {
    const changesMock = Object.prototype.hasOwnProperty.call(patch, 'mock');
    const change = patch.mock;
    const prior = change === null ? current.current : sync();
    // Explicit discard is allowed; a stale edit, retry latch or expiry is not.
    if (change && change.kind !== 'submitted' && prior.mock?.kind === 'submitted' && matchesAttempt(change, prior.mock.attempt)) return false;
    const value = { ...prior, ...patch };
    if (changesMock) { delete value.startOperation; delete value.receiver; }
    if (progress && !changesMock && value.page !== 'mock' && !tabOnly.current) {
      try {
        // The other tab may have saved while this view stayed mounted.
        if (localStorage.getItem(slot) !== shared.current && activeQuick10(slot, book, prior)) {
          tabOnly.current = true;
          setWarning(tabWarning);
        } else {
          const next = JSON.stringify(progress.parse(value));
          localStorage.setItem(slot, next);
          shared.current = next;
        }
      } catch { setWarning('This browser could not save study progress beyond this tab.'); }
    }
    const persisted = commit(value);
    // A lost claim reply requires the same receiver ID even after a reload.
    return !patch.receiver || persisted;
  }
  // Completion is not owned by the requesting React view. Once this Desk has
  // unmounted, compare against the same verified owner/version slot, not a
  // captured draft. A deleted slot or a superseded operation is never recreated.
  function handoff(update: (value: Saved) => Saved | null): boolean {
    try {
      const value = update(mounted.current ? sync() : readSnapshot(slot, snapshot));
      if (!value) return false;
      if (mounted.current) commit(value);
      else {
        sessionStorage.setItem(slot, JSON.stringify(value));
        window.dispatchEvent(new CustomEvent(handoffEvent, { detail: { slot } }));
      }
      return true;
    } catch { return false; }
  }
  function beginStart() {
    if (!mounted.current) return null;
    const value = sync();
    if (value.startOperation?.pending || (value.mock && value.mock.kind !== 'expired')) return null;
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    commit({ ...value, receiver: undefined, startOperation: { id, pending: true } });
    return id;
  }
  const retainStart: SignedSession['retainStart'] = (id, mock) => handoff(value => {
    if (!value.startOperation?.pending || value.startOperation.id !== id || (value.mock && value.mock.kind !== 'expired')) return null;
    // Keep the completed operation ID until the next draft change so a Desk
    // that missed the completion event can match either success or failure.
    return { ...value, startOperation: { id, pending: false }, mock: mock ?? value.mock };
  });
  function retainReceipt(attempt: string, receipt: string) {
    handoff(value => waitingForReceipt(value, attempt) ? { ...value, mock: { kind: 'submitted', ticket: receipt, attempt, pos: 0 } } : null);
  }
  useLayoutEffect(() => {
    mounted.current = true;
    const receive = (event: Event) => { if ((event as CustomEvent).detail?.slot === slot) sync(); };
    window.addEventListener(handoffEvent, receive);
    sync(); // Completion may have happened between restore and subscription.
    return () => { mounted.current = false; window.removeEventListener(handoffEvent, receive); };
  }, [slot, sync, handoffEvent]);
  const session: SignedSession = { saved, save, denied, beginStart, retainStart, retainReceipt,
    quick10: { key: slot + ':quick10', topic: '' },
    startLimitMessage: mode === 'free' ? 'This browser has reached its mock-start limit. Resume a saved mock or try again after four hours.' : undefined,
    changeModule: value => {
      const area = value ?? 'all';
      const lesson = book.lessons.find(l => l.area === area);
      if (area !== 'all' && !lesson) return;
      save({ practiceModule: lesson?.area ?? 'all', pid: book.practice.find(x => area === 'all' || x.area === area)?.id ?? '', ...(lesson ? { area: lesson.area } : {}) });
    },
  };
  return { saved, save, session, warning };
}
