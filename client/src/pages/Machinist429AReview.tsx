import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TRPCClientError } from '@trpc/client';
import { z } from 'zod';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import { CourseShell } from '@/components/MachinistCoursePresentation';
import { flashcardProgressSchema, matchProgressSchema } from '@/components/MachinistStudyTools';
import { MACHINIST_FLASHCARDS } from '@/components/machinistFlashcardDeck';
import { courseSuiteMetadataSchema, courseSuiteRegistry, MACHINIST_429A_SUITE as course } from '@shared/courseSuite';
import { bindCourseSuite, CourseSuiteHost, type BoundCourseSuite } from '@/courseSuite/CourseSuiteHost';
import { Button, card, select, row, Jump, Mock, PracticeItem, signedSplitDriver, type SignedAuthority, type SignedSession } from '@/courseSuite/SignedAssessments';

const VERSION = course.version;
const N = course.exam.questions;
function useApi() {
  const utils = trpc.useUtils();
  // Imperative tRPC client, not React Query's data or mutation caches.
  return useMemo(() => utils.client.machinistReview, [utils]);
}
export type Api = ReturnType<typeof useApi>;
type Scope = { owner: string; version: typeof VERSION };
type Catalog = Awaited<ReturnType<Api['open']['mutate']>>;
const pos = z.number().int().min(0).max(N - 1);
const ticket = z.string().min(1).max(16384);
const draft = z.union([
  z.object({ kind: z.enum(['open', 'sending']), pos, ticket, answers: z.array(z.number().int().nonnegative().nullable()).length(N) }),
  z.object({ kind: z.literal('submitted'), pos, ticket, attempt: ticket }), z.object({ kind: z.literal('expired'), attempt: ticket.optional() }),
]);
const snapshot = z.object({ page: z.enum(['home', 'practice', 'mock', 'flashcards', 'games']), area: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
  practiceModule: z.enum(['all', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).default('all'), pid: z.string(), seen: z.array(z.string()).max(115), mock: draft.nullable(),
  startOperation: z.object({ id: z.string().min(1).max(128), pending: z.boolean() }).optional(),
  flashcards: flashcardProgressSchema.optional().catch(undefined), game: matchProgressSchema.optional().catch(undefined) });
type Saved = z.infer<typeof snapshot>;
type Base = { api: Api; scope: Scope; catalog: Catalog; denied: () => void; publicCourse?: boolean };
type Suite = BoundCourseSuite<SignedAuthority, SignedSession>;
function restore(slot: string, book: Catalog, publicCourse = false) {
  const empty: Saved = { page: publicCourse ? 'practice' : 'home', area: book.lessons[0]!.area, practiceModule: 'all', pid: '', seen: [], mock: null };
  try {
    const raw = sessionStorage.getItem(slot);
    if (raw === null) return { value: empty, warning: '' };
    const value = snapshot.parse(JSON.parse(raw));
    const ids = new Set(book.practice.map(q => q.id));
    value.seen = [...new Set(value.seen.filter(id => ids.has(id)))];
    if (!ids.has(value.pid)) value.pid = '';
    return { value, warning: '' };
  } catch {
    return { value: empty, warning: 'Tab progress is unavailable or could not be restored. No mock was started.' };
  }
}

export default function Machinist429AReview() {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: false });
  const api = useApi();
  return <main className='mx-auto w-full max-w-3xl space-y-4 px-3 py-6 text-slate-950 sm:px-6'>
    <header className='space-y-2 rounded-xl bg-blue-950 p-5 text-white'>
      <p className='font-semibold'>Echelon · Private administrator preview</p>
      <h1 className='text-2xl font-bold'>Ontario 429A Machinist course review</h1>
      <p>Original review material for private evaluation. Not an endorsed exam, supervised training, or a released course offering.</p>
    </header>
    {loading ? <p role='status'>Checking access…</p> : !user || user.role !== 'admin' || user.id == null
      ? <p role='alert'>An authenticated administrator account is required.</p>
      : <IdentityBoundary key={`${VERSION}:${user.id}`} api={api} owner={String(user.id)} />}
  </main>;
}
export function IdentityBoundary({ api, owner, publicCourse = false }: { api: Api; owner: string; publicCourse?: boolean }) {
  const [epoch, setEpoch] = useState(0);
  const [away, setAway] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const hide = () => { setAway(true); setEpoch(n => n + 1); };
    const check = () => { setAway(document.hidden); setEpoch(n => n + 1); };
    const storage = (e: StorageEvent) => { if (e.key === null || e.key === 'manus-runtime-user-info') check(); };
    window.addEventListener('pagehide', hide); window.addEventListener('pageshow', check);
    window.addEventListener('blur', hide); window.addEventListener('focus', check);
    window.addEventListener('storage', storage); document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('pagehide', hide); window.removeEventListener('pageshow', check);
      window.removeEventListener('blur', hide); window.removeEventListener('focus', check);
      window.removeEventListener('storage', storage); document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return away ? (publicCourse ? <CourseShell><p>Course paused while this tab is inactive. The mock timer keeps running.</p></CourseShell> : <p>Private review hidden.</p>) : <Fresh key={epoch} api={api} owner={owner} publicCourse={publicCourse} retry={() => setEpoch(n => n + 1)} />;
}
function Fresh({ api, owner, retry, publicCourse = false }: { api: Api; owner: string; retry: () => void; publicCourse?: boolean }) {
  const scope = useMemo<Scope>(() => ({ owner, version: VERSION }), [owner]);
  const [book, setBook] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const alive = useRef(false);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    api.open.mutate(scope, { signal: controller.signal }).then(value => {
      if (controller.signal.aborted) return;
      if (value.owner !== owner || value.version !== VERSION) setFailed(true);
      else setBook(value);
    }, () => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [api, owner, scope]);
  if (failed) { const failure = <section className={card}><p role='alert'>{publicCourse ? 'Course progress could not be verified. Reload this page to restore guest access, then try again. If this keeps happening, clear this site’s machinist_429a_guest cookie and reload. This removes access to saved mocks.' : 'Private access or content could not be verified. If the account changed, reload and check sign-in.'}</p><Button onClick={retry}>Recheck access</Button></section>; return publicCourse ? <CourseShell>{failure}</CourseShell> : failure; }
  // No storage read or results render from cached auth.me alone.
  if (!book) return publicCourse ? <CourseShell><p role='status'>Loading your free course…</p></CourseShell> : <p role='status'>Verifying this administrator session…</p>;
  return <VerifiedDesk api={api} catalog={book} scope={scope} publicCourse={publicCourse} denied={() => { if (alive.current) { setBook(null); setFailed(true); } }} />;
}
function VerifiedDesk(base: Base) {
  const { api, scope } = base;
  const authority = useMemo<SignedAuthority>(() => ({
    practiceAnswer: (id, choice) => api.practiceAnswer.mutate({ ...scope, id, choice }), start: () => api.start.mutate(scope),
    resume: ticket => api.resume.mutate({ ...scope, ticket }), review: ticket => api.review.mutate({ ...scope, ticket }), finish: (ticket, answers) => api.finish.mutate({ ...scope, ticket, answers }),
  }), [api, scope]);
  return base.publicCourse ? <PublicBinding {...base} authority={authority} /> : <Desk {...base} authority={authority} />;
}
function PublicBinding(base: Base & { authority: SignedAuthority }) {
  const utils = trpc.useUtils();
  const { api, catalog, scope, authority, denied } = base;
  const result = useMemo(() => {
    try {
      for (const name of ['start', 'resume', 'review', 'finish', 'practiceAnswer'] as const) if (typeof api[name]?.mutate !== 'function') throw new Error(`Missing course procedure: ${name}`);
      const tutor = utils.client.machinistCourse.tutor;
      if (typeof tutor?.mutate !== 'function') throw new Error('Missing course tutor procedure');
      const metadata = courseSuiteMetadataSchema.safeParse('suite' in catalog ? catalog.suite : undefined);
      if (!metadata.success) throw new Error('Course suite: missing or invalid catalog metadata');
      const suite = bindCourseSuite(courseSuiteRegistry, { key: course.key, metadata: metadata.data, owner: scope.owner, assessment: authority,
        tutor: async (reference, messages, signal) => {
          // The signed proof is POST data on the imperative transport, never mutation cache state.
          try { return await tutor.mutate({ ...scope, reference, messages }, { signal }); }
          catch (e) { if (e instanceof TRPCClientError && (e.data?.code === 'FORBIDDEN' || e.data?.code === 'UNAUTHORIZED')) denied(); throw e; }
        },
      }, signedSplitDriver, { practice: { [metadata.data.sources.practice]: catalog.practice }, lessons: { [metadata.data.sources.lessons]: catalog.lessons }, cards: { '429a.study-cards': MACHINIST_FLASHCARDS } });
      return { suite };
    } catch (e) { return { error: e instanceof Error ? e.message : 'Invalid study sources' }; }
  }, [api, utils, catalog, scope, authority, denied]);
  if (!result.suite) return <CourseShell><p role='alert'>Course unavailable: {result.error}</p></CourseShell>;
  return <Desk {...base} suite={result.suite} />;
}
function matchesAttempt(mock: Saved['mock'], attempt: string) {
  return !!mock && ('answers' in mock ? mock.ticket : mock.attempt) === attempt;
}
function waitingForReceipt(value: Saved, attempt: string) {
  const mock = value.mock;
  return !value.startOperation?.pending && (mock?.kind === 'sending' || mock?.kind === 'expired') && matchesAttempt(mock, attempt);
}
function readSnapshot(slot: string) { return snapshot.parse(JSON.parse(sessionStorage.getItem(slot) ?? 'null')); }
// Merge only the operation result, never the hidden view's page or other study state.
function reconcile(slot: string, value: Saved): Saved {
  const op = value.startOperation;
  if (!op?.pending && (!value.mock || value.mock.kind === 'submitted')) return value;
  try {
    const stored = readSnapshot(slot);
    if (op?.pending && (!value.mock || value.mock.kind === 'expired') && stored.startOperation?.id === op.id && !stored.startOperation.pending) {
      return { ...value, startOperation: stored.startOperation, mock: stored.mock };
    }
    if (!op?.pending && stored.mock?.kind === 'submitted' && matchesAttempt(value.mock, stored.mock.attempt)) return { ...value, mock: stored.mock };
  } catch { /* Keep the current state if tab storage is unavailable. */ }
  return value;
}
function Desk(base: Base & { authority: SignedAuthority; suite?: Suite }) {
  const slot = `echelon:private:429a:${VERSION}:${encodeURIComponent(base.catalog.owner)}`;
  const [initial] = useState(() => restore(slot, base.catalog, base.publicCourse));
  const [saved, setSaved] = useState(initial.value);
  const current = useRef(saved);
  const mounted = useRef(false);
  const [warning, setWarning] = useState(initial.warning);
  const sync = useCallback(() => {
    const value = reconcile(slot, current.current);
    if (value !== current.current) { current.current = value; setSaved(value); }
    return value;
  }, [slot]);
  function commit(value: Saved) {
    current.current = value; setSaved(value);
    try { sessionStorage.setItem(slot, JSON.stringify(value)); }
    catch { setWarning('Tab storage is unavailable. Leaving this view may lose progress.'); }
  }
  function save(patch: Partial<Saved>) {
    const changesMock = Object.prototype.hasOwnProperty.call(patch, 'mock');
    const change = patch.mock;
    const prior = change === null ? current.current : sync();
    // Explicit discard is allowed; a stale edit, retry latch or expiry is not.
    if (change && change.kind !== 'submitted' && prior.mock?.kind === 'submitted' && matchesAttempt(change, prior.mock.attempt)) return false;
    const value = { ...prior, ...patch };
    if (changesMock) delete value.startOperation;
    commit(value);
    return true;
  }
  // Completion is not owned by the requesting React view. Once this Desk has
  // unmounted, compare against the same verified owner/version slot, not a
  // captured draft. A deleted slot or a superseded operation is never recreated.
  function handoff(update: (value: Saved) => Saved | null): boolean {
    try {
      const value = update(mounted.current ? sync() : readSnapshot(slot));
      if (!value) return false;
      if (mounted.current) commit(value);
      else {
        sessionStorage.setItem(slot, JSON.stringify(value));
        window.dispatchEvent(new CustomEvent('echelon:429a:handoff', { detail: { slot } }));
      }
      return true;
    } catch { return false; }
  }
  function beginStart() {
    if (!mounted.current) return null;
    const value = sync();
    if (value.startOperation?.pending || (value.mock && value.mock.kind !== 'expired')) return null;
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    commit({ ...value, startOperation: { id, pending: true } });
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
    window.addEventListener('echelon:429a:handoff', receive);
    sync(); // Completion may have happened between restore and subscription.
    return () => { mounted.current = false; window.removeEventListener('echelon:429a:handoff', receive); };
  }, [slot, sync]);
  const book = base.catalog;
  const session: SignedSession = { saved, save, denied: base.denied, beginStart, retainStart, retainReceipt,
    startLimitMessage: 'This browser has reached its mock-start limit. Resume a saved mock or try again after four hours.',
    changeModule: value => {
      const area = value ?? 'all';
      const lesson = book.lessons.find(l => l.area === area);
      if (area !== 'all' && !lesson) return;
      save({ practiceModule: lesson?.area ?? 'all', pid: book.practice.find(x => area === 'all' || x.area === area)?.id ?? '', ...(lesson ? { area: lesson.area } : {}) });
    },
  };
  if (base.suite) return <CourseSuiteHost binding={base.suite} session={session} page={saved.page} onPage={page => save({ page })} answered={saved.seen.length}
    flashcards={saved.flashcards} game={saved.game} onFlashcards={flashcards => save({ flashcards })} onGame={game => save({ game })} toolPrefix='machinist' notice={warning && <p role='status'>{warning}</p>}
    onPracticeSection={area => { session.changeModule(area); save({ page: 'practice' }); }} />;
  return <>
    <nav aria-label='Course review sections' className={row}>
      {(['home', 'practice', 'mock'] as const).map((page, i) => <Button key={page} aria-pressed={saved.page === page} onClick={() => save({ page })}>{['Overview', 'Section practice', 'Timed mock'][i]}</Button>)}
    </nav>
    {warning && <p role='status'>{warning}</p>}
    {saved.page === 'practice' ? <LegacyPractice book={book} s={saved} save={save} session={session} authority={base.authority} /> : saved.page === 'mock' ? <Mock session={session} authority={base.authority} course={course} /> : <section className={card}>
      <h2 className='text-xl font-semibold'>Review workspace</h2>
      <p>Study eight section lessons and work through 115 practice items. The four-hour mock uses a separate set of 135 items.</p>
      <p>{saved.seen.length} / 115 practice items answered. Progress is local to this browser tab when tab storage is available.</p>
      <div className={row}><Button onClick={() => save({ page: 'practice' })}>Open section practice</Button><Button onClick={() => save({ page: 'mock' })}>Open mock workspace</Button></div>
    </section>}
  </>;
}
function LegacyPractice({ book, s, save, session, authority }: { book: Catalog; s: Saved; save: (patch: Partial<Saved>) => void; session: SignedSession; authority: SignedAuthority }) {
  const lesson = book.lessons.find(l => l.area === s.area)!;
  const list = book.practice.filter(q => q.area === lesson.area);
  const at = Math.max(0, list.findIndex(q => q.id === s.pid));
  const q = list[at]!;
  const seen = new Set(s.seen);
  const next = [...list.slice(at + 1), ...list.slice(0, at + 1)].find(item => !seen.has(item.id));
  return <section className={card}>
    <h2 className='text-xl font-semibold'>Section practice</h2>
    <label className='block'>Study section<select className={select} value={lesson.area} onChange={e => {
      const selected = book.lessons.find(l => l.area === e.target.value);
      if (selected) save({ area: selected.area, pid: book.practice.find(x => x.area === selected.area && !seen.has(x.id))?.id ?? '' });
    }}>{book.lessons.map(l => <option key={l.area} value={l.area}>{l.area}: {l.title}</option>)}</select></label>
    <details key={lesson.area} className='space-y-2 rounded-md border border-slate-300 p-3' open>
      <summary className='cursor-pointer font-semibold'>Lesson: {lesson.title}</summary>
      <h3 className='font-semibold'>Objectives</h3><ul className='list-disc pl-5'>{lesson.objectives.map((line, i) => <li key={i}>{line}</li>)}</ul>
      {lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}
      <p><strong>Worked example: </strong>{lesson.workedExample}</p><p><strong>Takeaway: </strong>{lesson.takeaway}</p>
    </details>
    <p>{list.filter(x => seen.has(x.id)).length} / {list.length} answered in section {lesson.area}; {seen.size} / 115 overall.</p>
    <Jump at={at} labels={list.map(x => `${x.topic} · ${seen.has(x.id) ? 'answered' : 'unanswered'}`)} go={i => save({ pid: list[i]!.id })} />
    <PracticeItem key={q.id} b={session} authority={authority} q={q} />
    <Button disabled={!next} onClick={() => next && save({ pid: next.id })}>Next unanswered in section</Button>
    {!next && <p role='status'>Section complete. Choose another section or revisit an item.</p>}
  </section>;
}
