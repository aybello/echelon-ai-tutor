import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes } from 'react';
import { TRPCClientError } from '@trpc/client';
import { z } from 'zod';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import PracticeOptions from '@/components/PracticeOptions';
import { CourseTabs, CourseHeading, CourseShell, COURSE_NAME, pageTitles, type CourseStat, TopicBadge, QuestionOptions, AnswerFeedback } from '@/components/MachinistCoursePresentation';
import { FlashcardDeck, MatchGame, StudyNotes, flashcardProgressSchema, matchProgressSchema, buildFlashcards, buildMatchRounds } from '@/components/MachinistStudyTools';

const VERSION = '429a-2026-12-v1';
const N = 135;
const card = 'min-w-0 space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm sm:p-6';
const select = 'block min-h-11 w-full max-w-full rounded-md border border-slate-500 bg-white p-2 text-slate-950';
const row = 'flex flex-wrap items-center gap-2';
function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type='button' className={`machinist-button min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-slate-600 disabled:opacity-75 ${className}`.trim()} {...props} />;
}
function useApi() {
  const utils = trpc.useUtils();
  // Imperative tRPC client, not React Query's data or mutation caches.
  return useMemo(() => utils.client.machinistReview, [utils]);
}
export type Api = ReturnType<typeof useApi>;
type Scope = { owner: string; version: typeof VERSION };
type Catalog = Awaited<ReturnType<Api['open']['mutate']>>;
type Prompt = Catalog['practice'][number];
type Active = Awaited<ReturnType<Api['start']['mutate']>>;
type Report = Awaited<ReturnType<Api['review']['mutate']>>;
type PracticeFeedback = Awaited<ReturnType<Api['practiceAnswer']['mutate']>>;
type Reply = Active | Report | Awaited<ReturnType<Api['resume']['mutate']>>;

const pos = z.number().int().min(0).max(N - 1);
const ticket = z.string().min(1).max(16384);
const draft = z.union([
  z.object({ kind: z.enum(['open', 'sending']), pos, ticket, answers: z.array(z.number().int().nonnegative().nullable()).length(N) }),
  z.object({ kind: z.literal('submitted'), pos, ticket, attempt: ticket }), z.object({ kind: z.literal('expired'), attempt: ticket.optional() }),
]);
const snapshot = z.object({ page: z.enum(['home', 'practice', 'mock', 'flashcards', 'games']), area: z.enum(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
  practiceModule: z.enum(['all', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']).default('all'), pid: z.string(), seen: z.array(z.string()).max(115), mock: draft.nullable(),
  flashcards: flashcardProgressSchema.optional().catch(undefined), game: matchProgressSchema.optional().catch(undefined) });
type Saved = z.infer<typeof snapshot>;
type Base = { api: Api; scope: Scope; catalog: Catalog; denied: () => void; publicCourse?: boolean };
type Board = Base & { saved: Saved; save: (patch: Partial<Saved>) => void; retainReceipt: (attempt: string, receipt: string) => void };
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

function useCall(denied: () => void) {
  const lifetime = useRef<symbol | null>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    lifetime.current = Symbol();
    return () => { lifetime.current = null; };
  }, []);
  async function run<T>(request: () => Promise<T>, accept: (value: T, started: number) => void) {
    const tag = lifetime.current;
    if (!tag || pending.current) return;
    pending.current = true; setBusy(true); setError('');
    try {
      const started = performance.now();
      const value = await request();
      if (lifetime.current === tag) accept(value, started);
    } catch (e) {
      const code = e instanceof TRPCClientError ? e.data?.code : undefined;
      if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED') denied();
      else if (lifetime.current !== tag) return;
      else if (code === 'TOO_MANY_REQUESTS') setError('This browser has reached its mock-start limit. Resume a saved mock or try again after four hours.');
      else if (code === 'BAD_REQUEST' || code === 'CONFLICT') setError('Request not accepted. Check the selection. If a saved mock is unavailable, discard it to start again.');
      else setError('The course service did not complete the request. Check the connection and retry.');
    } finally {
      if (lifetime.current === tag) { pending.current = false; setBusy(false); }
    }
  }
  return { run, busy, error };
}
function Notice({ busy, error }: { busy: boolean; error: string }) {
  return <>{busy && <p role='status'>Contacting course service…</p>}{error && <p className='font-semibold text-red-800' role='alert'>{error}</p>}</>;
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
  return <Desk api={api} catalog={book} scope={scope} publicCourse={publicCourse} denied={() => { if (alive.current) { setBook(null); setFailed(true); } }} />;
}
function Desk(base: Base) {
  const slot = `echelon:private:429a:${VERSION}:${encodeURIComponent(base.catalog.owner)}`;
  const [initial] = useState(() => restore(slot, base.catalog, base.publicCourse));
  const [saved, setSaved] = useState(initial.value);
  const current = useRef(saved);
  const [warning, setWarning] = useState(initial.warning);
  function save(patch: Partial<Saved>) {
    // Reconcile a receipt completed by the previous hidden Desk before any
    // navigation save can overwrite it. Explicit discard remains explicit.
    if (!Object.prototype.hasOwnProperty.call(patch, 'mock') && (current.current.mock?.kind === 'sending' || current.current.mock?.kind === 'expired')) {
      try {
        const stored = snapshot.parse(JSON.parse(sessionStorage.getItem(slot) ?? 'null'));
        if (stored.mock?.kind === 'submitted' && stored.mock.attempt === (current.current.mock.kind === 'sending' ? current.current.mock.ticket : current.current.mock.kind === 'expired' ? current.current.mock.attempt : undefined)) current.current = { ...current.current, mock: stored.mock };
      } catch { /* Keep current draft if storage is unavailable. */ }
    }
    // A delivered accepted receipt outranks any later expiry for the same attempt.
    const change = patch.mock;
    if (change?.kind === 'expired' && current.current.mock?.kind === 'submitted' && change.attempt === current.current.mock.attempt) return;
    const value = { ...current.current, ...patch };
    current.current = value; setSaved(value);
    // Only navigation, study progress metadata, answered practice IDs and the mock draft/receipt.
    // No profile, lesson text, prompts, feedback, computed grade, or answer key is serialized.
    try { sessionStorage.setItem(slot, JSON.stringify(value)); }
    catch { setWarning('Tab storage is unavailable. Leaving this view may lose progress.'); }
  }
  const mounted = useRef(false);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function retainReceipt(attempt: string, receipt: string) {
    // Retain only the opaque receipt, not private content or a computed score.
    // Storage is actor/version scoped, and rendering still requires fresh open.
    try {
      const value = mounted.current ? current.current : snapshot.parse(JSON.parse(sessionStorage.getItem(slot) ?? 'null'));
      if (!value.mock || !((value.mock.kind === 'sending' && value.mock.ticket === attempt) || (value.mock.kind === 'expired' && value.mock.attempt === attempt))) return;
      const mock: Saved['mock'] = { kind: 'submitted', ticket: receipt, attempt, pos: 0 };
      if (mounted.current) save({ mock });
      else {
        sessionStorage.setItem(slot, JSON.stringify({ ...value, mock }));
        window.dispatchEvent(new CustomEvent('echelon:429a:receipt', { detail: { slot, attempt, receipt } }));
      }
    } catch { /* No valid matching draft remains. Do not recreate a discarded attempt. */ }
  }
  useLayoutEffect(() => {
    const receiveReceipt = (event: Event) => {
      const message = (event as CustomEvent).detail;
      if (message?.slot === slot && typeof message.attempt === 'string' && typeof message.receipt === 'string') {
        retainReceipt(message.attempt, message.receipt);
      }
    };
    window.addEventListener('echelon:429a:receipt', receiveReceipt);
    // Completion may have happened after render restored the draft but before
    // this subscription. Reconcile after subscribing to close that interval.
    try {
      const stored = snapshot.parse(JSON.parse(sessionStorage.getItem(slot) ?? 'null'));
      if ((current.current.mock?.kind === 'sending' || current.current.mock?.kind === 'expired') && stored.mock?.kind === 'submitted' && stored.mock.attempt === (current.current.mock.kind === 'sending' ? current.current.mock.ticket : current.current.mock.kind === 'expired' ? current.current.mock.attempt : undefined)) {
        save({ mock: stored.mock });
      }
    } catch { /* Invalid or unavailable tab storage is handled by restore/save. */ }
    return () => window.removeEventListener('echelon:429a:receipt', receiveReceipt);
  }, [slot]);
  const board = { ...base, saved, save, retainReceipt };
  const book = base.catalog;
  const changeModule = (value: string | null) => {
    const area = value ?? 'all';
    save({ practiceModule: area as Saved['practiceModule'], pid: book.practice.find(x => area === 'all' || x.area === area)?.id ?? '', ...(area === 'all' ? {} : { area: area as Saved['area'] }) });
  };
  const stats: CourseStat[] = saved.page === 'practice' ? [{ value: `${saved.seen.length} / 115`, label: 'answered' }, { value: 8, label: 'sections' }]
    : saved.page === 'mock' ? [{ value: 135, label: 'questions' }, { value: '4 hr', label: 'time limit' }, { value: '70%', label: 'to pass' }]
    : saved.page === 'flashcards' ? [{ value: buildFlashcards(book.lessons).length, label: 'cards' }, { value: 8, label: 'sections' }]
    : saved.page === 'games' ? [{ value: buildMatchRounds(book.lessons).length, label: 'rounds' }, { value: 8, label: 'sections' }]
    : [{ value: 8, label: 'sections' }, { value: `${saved.seen.length} / 115`, label: 'answered' }];
  const header = base.publicCourse ? <CourseHeading eyebrow={`${COURSE_NAME} · Free course`} title={pageTitles[saved.page]} stats={stats}>
    <CourseTabs page={saved.page} onChange={page => save({ page })} />
    {saved.page === 'practice' && <PracticeOptions modules={book.lessons.map(l => ({ name: l.area }))} moduleLabels={Object.fromEntries(book.lessons.map(l => [l.area, l.title]))}
      selectedModule={saved.practiceModule === 'all' ? null : saved.practiceModule} onModuleChange={changeModule} hasCalcOnly={false} calcOnly={false} onCalcOnlyToggle={() => {}} />}
  </CourseHeading> : null;
  const content = <>
    {base.publicCourse ? null : <nav aria-label='Course review sections' className={row}>
      {(['home', 'practice', 'mock'] as const).map((page, i) => <Button key={page} aria-pressed={saved.page === page} onClick={() => save({ page })}>{(base.publicCourse ? ['Lessons', 'Practice Quiz', 'Mock Exam'] : ['Overview', 'Section practice', 'Timed mock'])[i]}</Button>)}
    </nav>}
    {warning && <p role='status'>{warning}</p>}
    {saved.page === 'practice' ? (base.publicCourse ? <Practice {...board} /> : <LegacyPractice {...board} />) : saved.page === 'mock' ? <Mock {...board} /> : base.publicCourse && saved.page === 'flashcards' ? <FlashcardDeck lessons={base.catalog.lessons} initialState={saved.flashcards} onStateChange={flashcards => save({ flashcards })} onExit={() => save({ page: 'home' })} /> : base.publicCourse && saved.page === 'home' ? <StudyNotes lessons={base.catalog.lessons} answered={saved.seen.length} total={115} /> : base.publicCourse && saved.page === 'games' ? <MatchGame lessons={base.catalog.lessons} initialState={saved.game} onStateChange={game => save({ game })} onExit={() => save({ page: 'home' })} /> : <section className={`${card} ${base.publicCourse ? 'machinist-panel' : ''}`}>
      <h2 className='text-xl font-semibold'>{base.publicCourse ? 'Your free machinist course' : 'Review workspace'}</h2>
      <p>Study eight section lessons and work through 115 practice items. The four-hour mock uses a separate set of 135 items.</p>
      {base.publicCourse && base.catalog.lessons.map(lesson => <details key={lesson.area} className='rounded-md border border-slate-200 p-3'>
        <summary className='cursor-pointer font-semibold'><TopicBadge area={lesson.area} label={lesson.title} /></summary>
        <div className='space-y-3 pt-3'>{lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}<p><strong>Worked example: </strong>{lesson.workedExample}</p><p>{lesson.takeaway}</p></div>
      </details>)}
      <p>{saved.seen.length} / 115 {base.publicCourse ? 'practice questions answered.' : 'practice items answered. Progress is local to this browser tab when tab storage is available.'}</p>
      <div className={row}><Button onClick={() => save({ page: 'practice' })}>{base.publicCourse ? 'Practice Quiz' : 'Open section practice'}</Button><Button onClick={() => save({ page: 'mock' })}>{base.publicCourse ? 'Mock Exam' : 'Open mock workspace'}</Button></div>
    </section>}
  </>;
  return base.publicCourse ? <>{header}<div className='practice-content machinist-body'>{content}</div></> : content;
}

function Jump({ at, labels, go, disabled = false }: { at: number; labels: string[]; go: (i: number) => void; disabled?: boolean }) {
  return <nav aria-label='Question navigation' className='space-y-2'>
    <label className='block'>Jump to item<select className={select} value={at} disabled={disabled} onChange={e => go(Number(e.target.value))}>
      {labels.map((label, i) => <option key={i} value={i}>{i + 1}. {label}</option>)}
    </select></label>
    <div className={row}><Button disabled={disabled || at === 0} onClick={() => go(at - 1)}>Back</Button><Button disabled={disabled || at + 1 === labels.length} onClick={() => go(at + 1)}>Next</Button><span>Item {at + 1} of {labels.length}</span></div>
  </nav>;
}
function Options({ q, value, choose, locked = false }: { q: Prompt; value: number | null; choose: (i: number) => void; locked?: boolean }) {
  const group = useId();
  return <fieldset className='min-w-0 space-y-2' disabled={locked}>
    <legend className='mb-2 font-semibold'>{q.stem}</legend>
    {q.options.map((label, i) => <label key={i} className={`flex min-h-11 items-center gap-3 rounded-lg border p-3 ${value === i ? 'border-blue-900 bg-blue-100 text-blue-950' : 'border-slate-500 bg-white text-slate-950'}`}>
      <input type='radio' name={group} checked={value === i} onChange={() => choose(i)} /><span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold' aria-hidden='true'>{String.fromCharCode(65 + i)}</span><span>{label}</span>
    </label>)}
  </fieldset>;
}
function LegacyPractice(b: Board) {
  const { catalog: book, saved: s, save } = b;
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
    <PracticeItem key={q.id} b={b} q={q} />
    <Button disabled={!next} onClick={() => next && save({ pid: next.id })}>Next unanswered in section</Button>
    {!next && <p role='status'>Section complete. Choose another section or revisit an item.</p>}
  </section>;
}
function Practice(b: Board) {
  const { catalog: book, saved: s, save } = b;
  const module = s.practiceModule;
  const list = book.practice.filter(q => module === 'all' || q.area === module);
  const at = Math.max(0, list.findIndex(q => q.id === s.pid));
  const q = list[at]!;
  const lesson = book.lessons.find(l => l.area === q.area)!;
  const seen = new Set(s.seen);
  const lessonContent = <details key={lesson.area} className='space-y-2 rounded-md border border-slate-300 p-3'>
    <summary className='cursor-pointer font-semibold'>Lesson: {lesson.title}</summary>
    <ul className='list-disc pl-5'>{lesson.objectives.map((line, i) => <li key={i}>{line}</li>)}</ul>
    {lesson.lesson.map((line, i) => <p key={i}>{line}</p>)}
    <p><strong>Worked example: </strong>{lesson.workedExample}</p><p><strong>Takeaway: </strong>{lesson.takeaway}</p>
  </details>;
  const modules = book.lessons.map(l => ({ name: l.area }));
  return <section className='machinist-practice'>
    <div className='qs-question-card machinist-question'>
      <div className='qs-badges-row machinist-question-meta'><TopicBadge area={q.area} label={lesson.title} /><span className='text-xs text-slate-600'>Task {q.task} · {q.topic}</span><span className='qs-q-counter'>Question {at + 1} of {list.length}</span></div>
      <PracticeItem key={q.id} b={b} q={q} />
      <div className={`${row} machinist-navigation`}><Button className='machinist-secondary' disabled={at === 0} onClick={() => save({ pid: list[at - 1]!.id })}>Previous question</Button>
        {at + 1 < list.length ? <Button onClick={() => save({ pid: list[at + 1]!.id })}>Next Question</Button> : <Button onClick={() => save({ pid: list[0]!.id })}>Start again</Button>}
      </div>
    </div>
    <div className='machinist-lesson'>{lessonContent}</div>
  </section>;
}

function PracticeItem({ b, q }: { b: Board; q: Prompt }) {
  const [pick, setPick] = useState<number | null>(null);
  const [fb, setFeedback] = useState<PracticeFeedback | null>(null);
  const { busy, error, run } = useCall(b.denied);
  function answer() {
    if (pick === null) return;
    void run(() => b.api.practiceAnswer.mutate({ ...b.scope, id: q.id, choice: pick }), value => {
      if (value.id !== q.id) return;
      setFeedback(value);
      if (!b.saved.seen.includes(q.id)) b.save({ seen: [...b.saved.seen, q.id] });
    });
  }
  return <div className='space-y-3'>
    {!b.publicCourse && <h3 className='font-semibold'>Task {q.task} · {q.topic}</h3>}
    {b.publicCourse ? <QuestionOptions q={q} value={pick} locked={busy || fb !== null} answerKey={fb?.key} choose={i => { setPick(i); setFeedback(null); }} /> : <Options q={q} value={pick} locked={busy} choose={i => { setPick(i); setFeedback(null); }} />}
    {(!b.publicCourse || fb === null) && <Button className={b.publicCourse ? 'machinist-confirm' : ''} disabled={busy || pick === null || fb !== null} onClick={answer}>{b.publicCourse ? "Confirm Answer" : "Check practice answer"}</Button>}
    <Notice busy={busy} error={error} />
    {fb && b.publicCourse && <AnswerFeedback correct={fb.correct} answer={q.options[fb.key]!} explanation={fb.explanation} steps={fb.steps} />}
    {fb && !b.publicCourse && <div role='status' className='rounded-md bg-blue-50 p-3'><strong>{fb.correct ? 'Correct.' : 'Not correct.'} Answer: {q.options[fb.key]}</strong><p>{fb.explanation}</p>{fb.steps.length > 0 && <ol className='list-decimal pl-5'>{fb.steps.map((line, i) => <li key={i}>{line}</li>)}</ol>}</div>}
  </div>;
}

function useSeconds(end: number | null) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (end === null) return;
    const id = window.setInterval(() => { tick(n => n + 1); if (performance.now() >= end) window.clearInterval(id); }, 500);
    return () => window.clearInterval(id);
  }, [end]);
  return end === null ? 0 : Math.max(0, Math.ceil((end - performance.now()) / 1000));
}
function clock(s: number) { return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, '0')).join(':'); }
function Mock(b: Board) {
  const d = b.saved.mock;
  const { busy, error, run } = useCall(b.denied);
  const [packet, setPacket] = useState<Active | Report | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const seconds = useSeconds(end);
  function receive(p: Reply, started: number) {
    setConfirm(null);
    if (p.status === 'expired' || p.status === 'sealed') {
      setPacket(null); setEnd(null);
      if (p.status === 'expired') b.save({ mock: { kind: 'expired', attempt: d && 'ticket' in d ? d.ticket : undefined } });
      else if (d?.kind === 'open') b.save({ mock: { ...d, kind: 'sending' } });
      return;
    }
    if (p.status === 'active') {
      const old = d?.kind === 'open' && d.ticket === p.ticket ? d : null;
      b.save({ mock: old ?? { kind: 'open', pos: 0, ticket: p.ticket, answers: Array<number | null>(N).fill(null) } });
      setEnd(started + Math.max(0, p.deadline - p.serverNow));
    } else {
      b.save({ mock: { kind: 'submitted', ticket: p.ticket, attempt: d?.kind === 'submitted' ? d.attempt : d && 'ticket' in d ? d.ticket : p.ticket, pos: d?.kind === 'submitted' && d.ticket === p.ticket ? d.pos : 0 } });
      setEnd(null);
    }
    setPacket(p);
  }
  function start() { void run(() => b.api.start.mutate(b.scope), receive); }
  function resume() {
    if (d?.kind === 'open') void run(() => b.api.resume.mutate({ ...b.scope, ticket: d.ticket }), receive);
    if (d?.kind === 'submitted') void run(() => b.api.review.mutate({ ...b.scope, ticket: d.ticket }), receive);
  }
  function finish() {
    if (!d || !('answers' in d) || busy) return;
    // Save the exact outgoing selections BEFORE the POST. A lost response can
    // be retried, not edited into a second submission for the same attempt.
    b.save({ mock: { ...d, kind: 'sending' } }); setConfirm(null); setPacket(null); setEnd(null);
    void run(async () => {
      const reply = await b.api.finish.mutate({ ...b.scope, ticket: d.ticket, answers: d.answers });
      if (reply.status === 'submitted') b.retainReceipt(d.ticket, reply.ticket);
      return reply;
    }, receive);
  }
  function discard() { setPacket(null); setEnd(null); setConfirm(null); b.save({ mock: null }); }
  const live = d?.kind === 'open' && packet?.status === 'active' && packet.ticket === d.ticket ? packet : null;
  const result = d?.kind === 'submitted' && packet?.status === 'submitted' && packet.ticket === d.ticket ? packet : null;
  const at = d && 'pos' in d ? d.pos : 0;
  const detail = result?.items[at];
  const items = live?.items ?? result?.items;
  const q = items?.[at];
  const picks = d && 'answers' in d ? d.answers : [];
  const gaps = picks.filter(a => a === null).length;
  const timeout = live !== null && seconds === 0;
  function choose(i: number | null) {
    if (!live || d?.kind !== 'open' || end === null || performance.now() >= end || busy || confirm) return;
    const answers = [...d.answers]; answers[at] = i; b.save({ mock: { ...d, answers } });
  }
  return <section className={`${card} ${b.publicCourse ? 'machinist-panel' : ''}`}>
    <h2 className='text-xl font-semibold'>{result ? 'Submitted mock review' : b.publicCourse ? 'Four-hour mock exam' : 'Four-hour private mock'}</h2>
    <p>135 reserved questions. Pass at 70% of all 135; unanswered items count wrong. Exiting an open attempt does not pause its server deadline.</p>
    <Notice busy={busy} error={error} />
    {(!d || d.kind === 'expired') && <div className='space-y-2'>
      {d?.kind === 'expired' && <p role='status'>The server deadline passed. This attempt has no score or review. Start a new mock when ready.</p>}
      <Button disabled={busy} onClick={start}>{d ? 'Start a new four-hour mock' : 'Start four-hour mock now'}</Button>
    </div>}
    {d?.kind === 'sending' && <div className='space-y-2'><p>The final answer set is locked. If delivery was interrupted, retry these same selections before the deadline.</p><Button disabled={busy} onClick={finish}>Retry final submission</Button></div>}
    {d?.kind === 'open' && !live && <Button disabled={busy} onClick={resume}>Resume existing attempt</Button>}
    {d?.kind === 'submitted' && !result && <Button disabled={busy} onClick={resume}>Open submitted review</Button>}
    {live && <p className='font-semibold'>Time remaining: <span className='tabular-nums'>{clock(seconds)}</span> · {N - gaps} / {N} answered</p>}
    {timeout && <div className='space-y-2'><p role='alert'>Time has elapsed. Editing is closed. Check server status to confirm expiry.</p><Button disabled={busy} onClick={resume}>Check server status</Button></div>}
    {result && <div className='space-y-2 rounded-md bg-blue-50 p-3'>
      <p className='text-lg font-bold'>{result.correct} / {result.total} · {result.passed ? 'Pass' : 'Below pass threshold'}</p><p>{result.unanswered} unanswered</p>
      <ul aria-label='Correct by section' className='grid grid-cols-2 gap-1 sm:grid-cols-4'>{result.breakdown.map(x => <li key={x.area}>{x.area}: {x.correct}/{x.total}</li>)}</ul>
    </div>}
    {q && items && !timeout && <>
      <Jump at={at} disabled={busy || confirm !== null} labels={items.map((x, i) => {
        const r = result?.items[i];
        return `${x.area} · ${r ? r.selected === null ? 'unanswered' : r.selected === r.key ? 'correct' : 'incorrect' : picks[i] == null ? 'unanswered' : 'answered'}`;
      })} go={i => { if (d && 'pos' in d) b.save({ mock: { ...d, pos: i } }); }} />
      <p>Section {q.area} · Task {q.task} · {q.topic}</p>
      {b.publicCourse ? <QuestionOptions q={q} value={detail ? detail.selected : picks[at] ?? null} answerKey={detail?.key} choose={choose} locked={!live || busy || confirm !== null} /> : <Options q={q} value={detail ? detail.selected : picks[at] ?? null} choose={choose} locked={!live || busy || confirm !== null} />}
      {detail && <div className='space-y-2 rounded-md bg-blue-50 p-3'>
        <p><strong>Your selection: </strong>{detail.selected === null ? 'Unanswered' : q.options[detail.selected]}</p>
        <p><strong>Correct answer: </strong>{q.options[detail.key]}</p><p>{detail.explanation}</p>
        {detail.steps.length > 0 && <ol className='list-decimal pl-5'>{detail.steps.map((line, i) => <li key={i}>{line}</li>)}</ol>}
      </div>}
      {live && confirm !== 'finish' && <div className={row}><Button disabled={busy || !!confirm || picks[at] == null} onClick={() => choose(null)}>Clear selection</Button><Button disabled={busy || !!confirm} onClick={() => setConfirm('finish')}>Finish mock…</Button></div>}
      {live && confirm === 'finish' && <div className='space-y-2 rounded-md border border-blue-900 p-3'><p>Submit these final selections? {gaps} unanswered will count wrong. You cannot change this submission.</p><div className={row}><Button onClick={() => setConfirm(null)}>Keep working</Button><Button disabled={busy} onClick={finish}>Submit final answers</Button></div></div>}
    </>}
    <div className={row}><Button disabled={busy} onClick={() => b.save({ page: 'home' })}>Exit to overview</Button>
      {d && d.kind !== 'expired' && confirm !== 'discard' && <Button disabled={busy || confirm === 'finish' && !timeout} onClick={() => setConfirm('discard')}>Discard saved mock…</Button>}
    </div>
    {confirm === 'discard' && <div className='space-y-2'><p>Remove this tab’s saved attempt or receipt? No new timer will start.</p><div className={row}><Button onClick={() => setConfirm(null)}>Keep saved mock</Button><Button disabled={busy} onClick={discard}>Discard from tab</Button></div></div>}
  </section>;
}
