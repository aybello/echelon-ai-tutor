import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TRPCClientError } from '@trpc/client';
import { useSignedSession, type Saved } from '@/courseSuite/useSignedSession';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import { PracticeHeader } from '@/components/PracticeQuiz';
import { CourseShell } from '@/components/MachinistCoursePresentation';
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
type Base = { api: Api; scope: Scope; catalog: Catalog; denied: () => void; publicCourse?: boolean };
type Suite = BoundCourseSuite<SignedAuthority, SignedSession>;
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
function Desk(base: Base & { authority: SignedAuthority; suite?: Suite }) {
  const slot = `echelon:private:429a:${VERSION}:${encodeURIComponent(base.catalog.owner)}`;
  const book = base.catalog;
  const { saved, save, session, warning } = useSignedSession(slot, book, N, base.denied, { mode: base.publicCourse ? 'free' : 'review', handoffEvent: 'echelon:429a:handoff' });
  if (base.suite) return <CourseSuiteHost binding={base.suite} session={session} page={saved.page} onPage={page => save({ page })} answered={saved.seen.length}
    flashcards={saved.flashcards} game={saved.game} onFlashcards={flashcards => save({ flashcards })} onGame={game => save({ game })} toolPrefix='machinist' notice={warning && <p role='status'>{warning}</p>}
    onPracticeSection={area => { session.changeModule(area); save({ page: 'practice' }); }} />;
  return <>
    <nav aria-label='Course review sections' className={row}>
      {(['home', 'practice', 'mock'] as const).map((page, i) => <Button key={page} aria-pressed={saved.page === page} onClick={() => save({ page })}>{['Overview', 'Section practice', 'Timed mock'][i]}</Button>)}
    </nav>
    {warning && <p role='status'>{warning}</p>}
    {saved.page === 'practice' ? <ReviewPractice book={book} s={saved} save={save} session={session} authority={base.authority} /> : saved.page === 'mock' ? <Mock session={session} authority={base.authority} course={course} /> : <section className={card}>
      <h2 className='text-xl font-semibold'>Review workspace</h2>
      <p>Study eight section lessons and work through 115 practice items. The four-hour mock uses a separate set of 135 items.</p>
      <p>{saved.seen.length} / 115 practice items answered. Progress is local to this browser tab when tab storage is available.</p>
      <div className={row}><Button onClick={() => save({ page: 'practice' })}>Open section practice</Button><Button onClick={() => save({ page: 'mock' })}>Open mock workspace</Button></div>
    </section>}
  </>;
}
function ReviewPractice({ book, s, save, session, authority }: { book: Catalog; s: Saved; save: (patch: Partial<Saved>) => void; session: SignedSession; authority: SignedAuthority }) {
  const lesson = book.lessons.find(l => l.area === s.area)!;
  const list = book.practice.filter(q => q.area === lesson.area);
  const at = Math.max(0, list.findIndex(q => q.id === s.pid));
  const q = list[at]!;
  const seen = new Set(s.seen);
  const next = [...list.slice(at + 1), ...list.slice(0, at + 1)].find(item => !seen.has(item.id));
  return <section className="practice-screen learning-redesign focused-practice suite-practice">
    <PracticeHeader headingAs="h2" position={at + 1} total={list.length}
      answered={list.filter(item => seen.has(item.id)).length} subtitle="Administrator review · You can revise a graded answer." />
    <div className="practice-content space-y-4">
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
    <PracticeItem key={q.id} b={session} authority={authority} q={q} module={lesson.title}
      onBack={at > 0 ? () => save({ pid: list[at - 1]!.id }) : undefined}
      onNext={() => save({ pid: next?.id ?? list[0]!.id })}
      nextLabel={next ? 'Next unanswered in section' : 'Start again'} />
    {!next && <p role="status">Section complete. Choose another section or revisit an item.</p>}
    </div>
  </section>;
}
