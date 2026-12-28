import BrowserRevision from "@/components/BrowserRevision";
import { recordAnswer, type BrowserMark } from "@/lib/browserRevision";
import { revisionConcept } from "@shared/revisionConcepts";
import GuidedCalculation from "@/components/GuidedCalculation";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type ButtonHTMLAttributes } from 'react';
import { SectionQuickNotes } from './SectionNotes';
import { TRPCClientError } from '@trpc/client';
import PracticeOptions from '@/components/PracticeOptions';
import PracticeSessionRail from '@/components/PracticeSessionRail';
import { PracticeResults } from '@/components/PracticeResults';
import QuizModeBar, { type QuizMode } from '@/components/QuizModeBar';
import { shuffle } from '@/lib/utils';
import { PracticeHeader, PracticeQuestion, PracticeFeedback, PracticeActions } from '@/components/PracticeQuiz';
import { QuestionOptions } from '@/components/MachinistCoursePresentation';
import { MockIntroCard, MockExamStats } from '@/components/MockIntroCard';
import { durationLabel, suiteItemId, type CourseSuiteDefinition, type SuitePracticePrompt, type SuitePrompt } from '@shared/courseSuite';
import type { AssessmentDriver, AssessmentProps, MockFormat } from './CourseSuiteHost';
import { CourseSuiteTutor } from './CourseSuiteTutor';
import './SignedPractice.css';

export const card = 'min-w-0 space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm sm:p-6';
export const select = 'block min-h-11 w-full max-w-full rounded-md border border-slate-500 bg-white p-2 text-slate-950';
export const row = 'flex flex-wrap items-center gap-2';
export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type='button' className={`machinist-button min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 disabled:bg-slate-600 disabled:opacity-75 ${className}`.trim()} {...props} />;
}

type Active = { transferable?: boolean; status: 'active'; ticket: string; deadline: number; serverNow: number; items: readonly SuitePrompt[] };
type ReviewItem = SuitePrompt & { unscored?: boolean; selected: number | null; key: number; explanation: string; steps: readonly string[] };
type Report = { status: 'submitted'; ticket: string; items: readonly ReviewItem[]; correct: number; total: number; passed: boolean; unanswered: number; breakdown: readonly { area: string; correct: number; total: number }[] };
type Reply = Active | Report | { status: 'expired' } | { status: 'sealed' };
// The standalone administrator operation does not issue practice tutor receipts.
type PracticeFeedback = { id: string; correct: boolean; key: number; explanation: string; steps: readonly string[]; tutorReceipt?: string };
/** All operations are bound to a verified course scope. No grading or clock authority moves into the driver. */
export interface SignedAuthority {
  practiceAnswer(id: string, choice: number): Promise<PracticeFeedback>;
  start(): Promise<Active>;
  saveTransfer?(progress: Selections): Promise<boolean>;
  claimTransfer?(device: string): Promise<{ active: Active; pos: number; answers: (number | null)[] }>;
  resume(ticket: string, device?: string): Promise<Reply>;
  review(receipt: string): Promise<Report>;
  finish(ticket: string, answers: (number | null)[], device?: string): Promise<Exclude<Reply, Active>>;
}
type Selections = { device?: string; pos: number; ticket: string; answers: (number | null)[] };
export type SignedDraft = ({ kind: 'open' | 'sending' } & Selections) | { kind: 'submitted'; pos: number; ticket: string; attempt: string } | { kind: 'expired'; attempt?: string };
export type SignedSession = {
  /** An optional course-specific practice filter. The source book and scoring stay unchanged. */
  practiceFocus?: ReadonlySet<string>;
  /** A new grade starts a fresh round even when it shares the same pool. */
  practiceGrade?: string;
  practiceFocusLabel?: string;
  practiceFilters?: ReactNode;
  practiceLinks?: ReactNode;
  /** Available when a course can map a submitted mock area to a separate practice pool. */
  practiceArea?: (area: string) => void;
  saved: { receiver?: string; calculationModule?: string; practiceModule: string; pid: string; seen: string[]; grades?: Record<string, boolean>; revision?: Record<string, BrowserMark>; mock: SignedDraft | null; startOperation?: { id: string; pending: boolean } };
  // A refused sending patch must not be followed by a finish POST.
  save: (patch: { receiver?: string; calculationModule?: string; pid?: string; seen?: string[]; grades?: Record<string, boolean>; revision?: Record<string, BrowserMark>; mock?: SignedDraft | null; page?: 'home' }) => boolean;
  beginStart: () => string | null; retainStart: (operation: string, mock: ({ kind: 'open' } & Selections) | null) => boolean;
  changeModule: (value: string | null) => void; retainReceipt: (attempt: string, receipt: string) => void; denied: () => void; startLimitMessage?: string;
};
type Props = AssessmentProps<SignedAuthority, SignedSession>;
class InvalidCourseReply extends Error {}
function validTicket(value: unknown) {
  return typeof value === 'string' && value.length <= 16384 && value.trim().length > 0;
}
function validPrompt(q: SuitePrompt) {
  return q && suiteItemId.safeParse(q.id).success && typeof q.stem === 'string' && !!q.stem.trim() && typeof q.area === 'string' && !!q.area.trim() && (q.topic === undefined || typeof q.topic === 'string') && (q.task === undefined || typeof q.task === 'string' || typeof q.task === 'number' && Number.isFinite(q.task)) && Array.isArray(q.options) && q.options.length === 4 && q.options.every((s: unknown) => typeof s === 'string' && s.trim());
}
export function validateActiveMock(p: Active, count: number, durationMinutes: number) {
  const invalid = () => new InvalidCourseReply('The course service returned an inconsistent mock packet. It cannot be opened for editing.');
  if (p?.status !== 'active' || !validTicket(p.ticket) || !Number.isSafeInteger(p.deadline) || p.deadline <= 0 || !Number.isSafeInteger(p.serverNow) || p.serverNow < 0 || p.deadline - p.serverNow > durationMinutes * 60000 || !Array.isArray(p.items) || p.items.length !== count) throw invalid();
  const ids = new Set<string>();
  for (const q of p.items) {
    // The learner must get the same prompt shape for every active item.
    if (!validPrompt(q) || ids.has(q.id) || 'unscored' in q) throw invalid();
    ids.add(q.id);
  }
}
export function validateSubmittedMock(p: Report, count: number, passPercent: number, unscored = 0) {
  const invalid = () => new InvalidCourseReply('The course service returned an inconsistent submitted report. Your saved submission has not been replaced. Retry to reopen the verified result.');
  const integer = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
  const scored = count - unscored;
  if (!integer(unscored, count - 1) || p?.status !== 'submitted' || !validTicket(p.ticket)
      || !Array.isArray(p.items) || p.items.length !== count || p.total !== scored
      || !integer(p.correct, scored) || !integer(p.unanswered, scored) || p.correct + p.unanswered > scored
      || p.passed !== (p.correct * 100 >= scored * passPercent) || !Array.isArray(p.breakdown)) throw invalid();
  const ids = new Set<string>();
  const sections = new Map<string, { correct: number; total: number }>();
  let excluded = 0, correct = 0, unanswered = 0;
  for (const q of p.items) {
    if (!validPrompt(q) || ids.has(q.id) || !integer(q.key, 3)
        || (q.selected !== null && !integer(q.selected, 3))
        || typeof q.explanation !== 'string' || !q.explanation.trim()
        || !Array.isArray(q.steps) || !q.steps.every((s: unknown) => typeof s === 'string' && s.trim())) throw invalid();
    ids.add(q.id);
    // Every item gets a full, verified review. Only the scored subset
    // contributes to the outcome, topic totals and practice suggestion.
    if ('unscored' in q) {
      if (q.unscored !== true) throw invalid();
      excluded++;
      continue;
    }
    const section = sections.get(q.area) ?? { correct: 0, total: 0 };
    section.total++;
    if (q.selected === q.key) { section.correct++; correct++; }
    if (q.selected === null) unanswered++;
    sections.set(q.area, section);
  }
  if (excluded !== unscored || unanswered !== p.unanswered || correct !== p.correct) throw invalid();
  for (const part of p.breakdown) {
    const section = part && sections.get(part.area);
    if (!section || part.correct !== section.correct || part.total !== section.total) throw invalid();
    sections.delete(part.area);
  }
  if (sections.size) throw invalid();
}
function useCall(b: SignedSession) {
  const lifetime = useRef<symbol | null>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLayoutEffect(() => { lifetime.current = Symbol(); return () => { lifetime.current = null; }; }, []);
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
      if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED') b.denied();
      else if (lifetime.current !== tag) return;
      else if (e instanceof InvalidCourseReply) setError(e.message);
      else if (code === 'TOO_MANY_REQUESTS') setError(b.startLimitMessage ?? 'This browser has reached its mock-start limit. Resume a saved mock or try again later.');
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
export function Jump({ at, labels, go, disabled = false }: { at: number; labels: string[]; go: (i: number) => void; disabled?: boolean }) {
  return <nav aria-label='Question navigation' className='signed-mock-navigation space-y-2'>
    <label className='block'>Jump to item<select className={select} value={at} disabled={disabled} onChange={e => go(Number(e.target.value))}>
      {labels.map((label, i) => <option key={i} value={i}>{i + 1}. {label}</option>)}
    </select></label>
    <div className={row}><Button disabled={disabled || at === 0} onClick={() => go(at - 1)}>Back</Button><Button disabled={disabled || at + 1 === labels.length} onClick={() => go(at + 1)}>Next</Button><span>Item {at + 1} of {labels.length}</span></div>
  </nav>;
}
function Options({ q, value, choose, locked = false }: { q: SuitePrompt; value: number | null; choose: (i: number) => void; locked?: boolean }) {
  const group = useId();
  return <fieldset className='min-w-0 space-y-2' disabled={locked}>
    <legend className='mb-2 font-semibold'>{q.stem}</legend>
    {q.options.map((label, i) => <label key={i} className={`flex min-h-11 items-center gap-3 rounded-lg border p-3 ${value === i ? 'border-blue-900 bg-blue-100 text-blue-950' : 'border-slate-500 bg-white text-slate-950'}`}>
      <input type='radio' name={group} checked={value === i} onChange={() => choose(i)} /><span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold' aria-hidden='true'>{String.fromCharCode(65 + i)}</span><span>{label}</span>
    </label>)}
  </fieldset>;
}
type Mode = Extract<QuizMode, 'standard' | 'quick10' | 'missed'>;
type Mark = Pick<PracticeFeedback, 'correct' | 'key' | 'explanation'>;
type Round = {
  mode: Mode;
  questions: readonly SuitePracticePrompt[];
  cursor: number;
  marks: Map<string, Mark>;
  revision: number;
};

function Practice(props: Props) {
  const { practiceFocus, saved } = props.session;
  const pool = props.study.practice.filter(q => practiceFocus
    ? practiceFocus.has(q.id) : saved.practiceModule === 'all' || q.area === saved.practiceModule);
  if (!pool.length) return <p role="alert">The saved section is unavailable. Choose another practice section.</p>;
  // A grade or chapter change replaces even a short round that shared its first question.
  const scope = practiceFocus ? ['focus', ...pool.map(q => q.id)] : ['chapter', saved.practiceModule];

  // A new chapter or grade gets a fresh filter. New York grade topics already
  // define their own calculation subset in the course's focus selector.
  const calculations = pool.filter(q => q.isCalculation);
  const canFilter = !practiceFocus && calculations.length > 0 && calculations.length < pool.length;
  const calcOnly = canFilter && saved.calculationModule === saved.practiceModule;
  return <PracticeRound key={JSON.stringify([props.session.practiceGrade, scope, calcOnly])} {...props} pool={calcOnly ? calculations : pool}
    hasCalcOnly={canFilter} calcOnly={calcOnly} toggleCalc={() => props.session.save({
      calculationModule: calcOnly ? undefined : saved.practiceModule,
    })} />;
}

function PracticeRound({ pool, study, session: b, authority, course, notice, hasCalcOnly, calcOnly, toggleCalc }: Props & {
  pool: SuitePracticePrompt[]; hasCalcOnly: boolean; calcOnly: boolean; toggleCalc: () => void;
}) {
  const { saved: s, save } = b;
  const [grading, setGrading] = useState(false);
  const [round, setRound] = useState<Round>({ mode: 'standard', questions: pool, cursor: 0, marks: new Map(), revision: 0 });
  const { mode, questions, marks, revision } = round;
  const standard = mode === 'standard';
  const at = standard ? Math.max(0, questions.findIndex(item => item.id === s.pid)) : round.cursor;
  const q = questions[at];
  const questionRef = useRef<HTMLParagraphElement>(null);
  const itemKey = revision + ':' + q?.id;
  const lastQuestion = useRef(itemKey);
  useEffect(() => {
    if (lastQuestion.current === itemKey) return;
    lastQuestion.current = itemKey;
    questionRef.current?.focus({ preventScroll: true });
    questionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [itemKey]);

  const labels = Object.fromEntries(study.lessons.map(lesson => [lesson.area, lesson.title]));
  const seen = new Set(s.seen);
  const missed = pool.filter(item => seen.has(item.id) && s.grades?.[item.id] === false);
  // Preserve the standard course position during quick and retry rounds.
  // Retain only verified marks in memory. Never store tutor receipts in review data.
  function begin(next: QuizMode, retry = missed) {
    if (next !== 'standard' && next !== 'quick10' && next !== 'missed') return;
    if ((next === 'quick10' && pool.length < 10) || (next === 'missed' && !retry.length)) return;
    setRound({
      mode: next, questions: next === 'quick10' ? shuffle(pool).slice(0, 10) : next === 'missed' ? retry : pool,
      cursor: 0, marks: new Map(), revision: revision + 1,
    });
  }
  function move(cursor: number) {
    if (!standard) {
      setRound(prev => ({ ...prev, cursor }));
      return;
    }
    save({ pid: questions[cursor % questions.length]!.id });
    // A one-question section still needs to unlock when the learner restarts.
    if (cursor === questions.length) begin('standard');
  }
  const history = questions.flatMap(item => {
    const mark = marks.get(item.id);
    return mark ? [{ module: labels[item.area], correct: mark.correct,
      questionObj: { question: item.stem, options: item.options, correctIndex: mark.key, explanation: mark.explanation } }] : [];
  });
  const mistakes = questions.filter(item => marks.get(item.id)?.correct === false);
  const title = course.displayName;
  const subtitle = standard ? title : title + (mode === 'quick10' ? ' · Quick 10' : ' · Retry mistakes');
  if (!q) return <PracticeResults history={history} correctCount={history.length - mistakes.length}
    wrongCount={mistakes.length} courseLabel={subtitle} onRestart={() => begin(mode === 'missed' && !mistakes.length ? 'standard' : mode, mistakes)}>
    <div className="practice-result-actions">
      {mistakes.length > 0 && <button type="button" onClick={() => begin('missed', mistakes)}>Retry mistakes ({mistakes.length})</button>}
      <button type="button" onClick={() => begin('standard')}>Return to course practice</button>
    </div>
    {notice}
  </PracticeResults>;

  const lesson = study.lessons.find(l => l.area === q.area)!;
  const answered = standard ? pool.filter(item => seen.has(item.id)) : questions.filter(item => marks.has(item.id));
  // Legacy sessions recorded completion alone. A missing grade is never a wrong answer.
  const correctCount = standard
    ? answered.every(item => typeof s.grades?.[item.id] === 'boolean')
      ? answered.filter(item => s.grades?.[item.id]).length : undefined
    : history.length - mistakes.length;
  const controls = <PracticeOptions key={revision} modules={b.practiceFocus ? [] : study.lessons.map(l => ({ name: l.area }))}
    moduleLabels={labels} focusLabel={b.practiceFocusLabel} selectedModule={b.practiceFocus || s.practiceModule === 'all' ? null : s.practiceModule}
    onModuleChange={b.changeModule} filters={b.practiceFilters} hasCalcOnly={hasCalcOnly} calcOnly={calcOnly} onCalcOnlyToggle={toggleCalc}>
    <div className="practice-title-row"><strong>{course.displayName}</strong></div>
    {pool.length >= 10
      ? <QuizModeBar examType={course.key} currentMode={mode} missedCount={missed.length} onModeChange={begin}
          standardDescription="Continue the selected questions in course order" />
      : missed.length > 0 && <div className="practice-quick-links">
          <button type="button" onClick={() => begin('missed')}>Retry {missed.length} missed {missed.length === 1 ? 'question' : 'questions'}</button>
        </div>}
  </PracticeOptions>;
  const last = at + 1 === questions.length;
  return <section className={'practice-page practice-screen focused-practice learning-redesign suite-practice' + (history.length ? ' has-session-rail' : '')}>
    {/* Changing the grade, topic or mode unmounts the pending answer before it can be saved. */}
    <fieldset className="practice-screen-main" style={{ border: 0, padding: 0, margin: 0 }} disabled={grading} aria-label="Practice session">
      <PracticeHeader headingAs="h2" savedProgress={standard} position={at + 1} total={questions.length} answered={answered.length}
        correctCount={correctCount} options={!b.practiceFilters && b.practiceFocus && pool.length < 10 && !missed.length ? undefined : controls} subtitle={standard ? `${study.practice.length} questions · ${course.displayName.replace(' · ', ' ')}` : mode === 'quick10' ? 'Quick 10' : 'Retry mistakes'} />
      <div className="practice-content" tabIndex={0} role="region" aria-label="Practice question and explanation">
        {notice}
        {standard && course.subject === "water-operations" && <BrowserRevision
          items={pool.map(item => ({ id: item.id, topic: labels[item.area] ?? item.area,
            seen: seen.has(item.id), mark: s.revision?.[item.id] }))}
          start={pid => { save({ pid }); begin("standard"); }} />}
        <PracticeItem key={itemKey} b={b} authority={authority} q={q} inSuite module={lesson.title} onGrading={setGrading}
          questionRef={questionRef} onBack={at > 0 ? () => move(at - 1) : undefined}
          onGraded={mark => setRound(prev => ({ ...prev, marks: new Map(prev.marks).set(q.id, mark) }))}
          onNext={() => move(at + 1)} nextLabel={last ? standard ? 'Start again' : 'See results' : 'Next Question'} />
        <div className="machinist-lesson"><SectionQuickNotes key={lesson.area} lesson={lesson} /></div>
        <div className="practice-quick-links" role="group" aria-label="Practice shortcuts">
          {b.practiceLinks}
          {mode !== 'quick10' && pool.length >= 10 && <button type="button" onClick={() => begin('quick10')}>Quick 10</button>}
          {mode !== 'missed' && missed.length > 0 && <button type="button" onClick={() => begin('missed')}>Retry mistakes ({missed.length})</button>}
          {!standard && <button type="button" onClick={() => begin('standard')}>Return to course practice</button>}
        </div>
      </div>
    </fieldset>
    {history.length > 0 && <PracticeSessionRail history={history} missedCount={mistakes.length} />}
  </section>;
}

export function PracticeItem({ b, authority, q, inSuite = false, module, onNext, onBack, nextLabel, questionRef, onGraded, onGrading }: {
  onGrading?: (busy: boolean) => void;
  b: SignedSession; authority: SignedAuthority; q: SuitePracticePrompt; inSuite?: boolean; module: string;
  onNext: () => void; onBack?: () => void; nextLabel: string; questionRef?: Ref<HTMLParagraphElement>; onGraded?: (mark: Mark) => void;
}) {
  const [confidence, setConfidence] = useState<number | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [fb, setFeedback] = useState<PracticeFeedback | null>(null);
  const { busy, error, run } = useCall(b);
  useLayoutEffect(() => { onGrading?.(busy); }, [onGrading, busy]);
  const confirmed = fb !== null;
  useEffect(() => {
    if (!confirmed) return;
    feedbackRef.current?.focus({ preventScroll: true });
    feedbackRef.current?.scrollIntoView({ block: 'nearest' });
  }, [confirmed]);
  function answer() {
    if (pick === null) return;
    void run(() => authority.practiceAnswer(q.id, pick), value => {
      if (!value || value.id !== q.id || typeof value.correct !== 'boolean' || !Number.isInteger(value.key) || value.key < 0 || value.key >= q.options.length || value.correct !== (pick === value.key) || typeof value.explanation !== 'string' || !value.explanation.trim() || !Array.isArray(value.steps) || !value.steps.every((step: unknown) => typeof step === 'string' && step.trim()) || inSuite && !validTicket(value.tutorReceipt)) throw new InvalidCourseReply('Practice feedback could not be verified. Please check the answer again.');
      setFeedback(value);
      onGraded?.({ correct: value.correct, key: value.key, explanation: value.explanation });
      // The owner-scoped study slot holds marks and timing only.
      // An answer refresh or a second attempt cannot inflate the question count.
      const { seen, grades, revision } = b.saved;
      b.save({
        seen: seen.includes(q.id) ? seen : [...seen, q.id],
        grades: { ...grades, [q.id]: value.correct },
        ...(!fb && inSuite && (!seen.includes(q.id) || revision?.[q.id])
          ? { revision: { ...revision, [q.id]: recordAnswer(revision?.[q.id], value.correct, Date.now()) } } : {}),
      });
    });
  }
  const guided = inSuite && fb && !fb.correct ? revisionConcept(q.stem) : undefined;
  return <div className="qs-question-card">
    <PracticeQuestion question={q.stem} difficulty={q.difficulty} isCalculation={q.isCalculation} questionRef={questionRef} options={q.options} radio
      module={module} selected={pick} answerKey={fb?.key} disabled={busy || (inSuite && !!fb)}
      supplement={q.task != null && <p className="mb-3 text-sm text-slate-600">Task {q.task} · {q.topic}</p>}
      onSelect={choice => { setPick(choice); setFeedback(null); }} />
    <Notice busy={busy} error={error} />
    {fb && <PracticeFeedback selected={pick} answerKey={fb.key} answer={q.options[fb.key]!}
      explanation={fb.explanation} feedbackRef={feedbackRef}>
      {!inSuite && <strong>Answer: {q.options[fb.key]}</strong>}
      {fb.steps.length > 0 && <ol className="practice-solution-list">
        {fb.steps.map((step, i) => <li key={i}>{step}</li>)}
      </ol>}
      {guided && <GuidedCalculation concept={guided} />}
      {inSuite && <>
        {confidence === 1 && fb.correct && <p>Try explaining why this answer works before moving on.</p>}
        {confidence === 4 && !fb.correct && <p>What made your choice seem right? Compare it with the explanation above.</p>}
        <div className="practice-study-tools">
          <CourseSuiteTutor reference={{ kind: 'practice', id: q.id, feedback: fb.tutorReceipt! }} />
        </div>
        <div className="practice-resource-actions practice-refresh"><button type="button" disabled={busy} onClick={answer} title="Renew access if your tutor session has expired">Refresh answer confirmation</button></div>
      </>}
    </PracticeFeedback>}
    <PracticeActions selected={pick} confirmed={!!fb} disabled={busy} onConfirm={answer}
      onNext={onNext} onBack={onBack} nextLabel={nextLabel} confirmLabel={inSuite ? undefined : 'Check practice answer'}
      confidence={confidence} onConfidenceChange={inSuite ? setConfidence : undefined}
      accent={inSuite ? 'linear-gradient(135deg, #0369A1 0%, #0E7490 100%)' : undefined} />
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
function durationName(minutes: number) {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${['', 'one', 'two', 'three', 'four', 'five', 'six'][hours] ?? hours}-hour` : `${minutes}-minute`;
}
export function Mock({ session: b, authority, course, mockFormat, onExit, inSuite = false, notice, mockSettings }: { notice?: ReactNode; mockSettings?: ReactNode; mockFormat?: MockFormat; onExit?: () => void; session: SignedSession; authority: SignedAuthority; course: CourseSuiteDefinition; inSuite?: boolean }) {
  const durationMinutes = mockFormat?.durationMinutes ?? course.exam.durationMinutes;
  const passPercent = mockFormat?.passPercent ?? course.exam.passPercent;
  const d = b.saved.mock, duration = durationName(durationMinutes);
  const N = (mockFormat ?? course.exam).questions;
  const unscored = mockFormat?.unscored ?? 0;
  const scored = N - unscored;
  const [moved, setMoved] = useState(false);
  const starting = b.saved.startOperation?.pending === true;
  const { busy, error, run } = useCall(b);
  const [packet, setPacket] = useState<Active | Report | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const seconds = useSeconds(end);
  function showActive(p: Active, started: number) {
    setMoved(false); setConfirm(null); setEnd(started + Math.max(0, p.deadline - p.serverNow)); setPacket(p);
  }
  function receive(p: Reply, started: number) {
    setConfirm(null);
    const attempt = d?.kind === 'submitted' ? d.attempt : d && 'ticket' in d ? d.ticket : undefined;
    if (p.status === 'expired' || p.status === 'sealed') {
      setPacket(null); setEnd(null);
      if (p.status === 'expired') b.save({ mock: { kind: 'expired', attempt } });
      else if (d?.kind === 'open') b.save({ mock: { ...d, kind: 'sending' } });
      return;
    }
    if (p.status === 'active') {
      validateActiveMock(p, N, durationMinutes);
      if (d?.kind !== 'open' || d.ticket !== p.ticket) throw new InvalidCourseReply('The course service returned an inconsistent mock packet for this saved attempt. Your selections have not been replaced.');
      if (b.save({ mock: d })) showActive(p, started);
    } else {
      validateSubmittedMock(p, N, passPercent, unscored);
      if (d?.kind === 'submitted' && p.ticket !== d.ticket) throw new InvalidCourseReply('The course service returned an inconsistent submitted report for this saved receipt. Your saved submission has not been replaced. Retry to reopen the verified result.');
      b.save({ mock: { kind: 'submitted', ticket: p.ticket, attempt: attempt ?? p.ticket, pos: d?.kind === 'submitted' && d.ticket === p.ticket ? d.pos : 0 } });
      setEnd(null); setPacket(p);
    }
  }
  function start() {
    void run(async () => {
      const operation = b.beginStart();
      if (!operation) return null;
      try {
        const p = await authority.start();
        validateActiveMock(p, N, durationMinutes);
        const retained = b.retainStart(operation, { kind: 'open', pos: 0, ticket: p.ticket, answers: Array<number | null>(N).fill(null) });
        return retained ? p : null;
      } catch (e) { b.retainStart(operation, null); throw e; }
    }, (p, started) => { if (p) showActive(p, started); });
  }
  function send() {
    if (!live?.transferable || d?.kind !== 'open' || !authority.saveTransfer || seconds <= 30 || confirm) return;
    if (!window.confirm('Save and leave this device? The timer keeps running. Resume the same exam on your other device.')) return;
    const progress = { ticket: d.ticket, pos: d.pos, answers: [...d.answers], device: d.device };
    void run(() => authority.saveTransfer!(progress), ok => {
      if (ok !== true) throw new InvalidCourseReply('Could not verify the transfer. Please retry.');
      discard();
      setMoved(true);
    });
  }
  function claim() {
    if ((d && d.kind !== 'expired') || starting || !authority.claimTransfer) return;
    void run(async () => {
      // Retry with this tab's original receiver if delivery was interrupted.
      const device = b.saved.receiver ?? crypto.randomUUID();
      if (!b.save({ receiver: device })) throw new InvalidCourseReply('Enable tab storage on this device before resuming a transfer. Your exam is still available.');
      try { return { device, reply: await authority.claimTransfer!(device) }; }
      catch (error) {
        if (error instanceof TRPCClientError && error.data?.code === 'NOT_FOUND')
          throw new InvalidCourseReply('No saved transfer for this course and grade. Save on your other device first, then return here before time runs out.');
        throw error;
      }
    }, ({ device, reply: { active, pos, answers } }, started) => {
      validateActiveMock(active, N, durationMinutes);
      if (!active.transferable || !Number.isInteger(pos) || pos < 0 || pos >= N ||
          !Array.isArray(answers) || answers.length !== N ||
          answers.some(a => a !== null && (!Number.isInteger(a) || a < 0 || a > 3)))
        throw new InvalidCourseReply('The saved answers could not be verified. Retry to restore the mock.');
      if (b.save({ mock: { kind: 'open', device, ticket: active.ticket, pos, answers } })) showActive(active, started);
    });
  }
  function resume() {
    if (d?.kind === 'open') void run(() => authority.resume(d.ticket, d.device), receive);
    if (d?.kind === 'submitted') void run(() => authority.review(d.ticket), receive);
  }
  function finish() {
    if (!d || !('answers' in d) || busy) return;
    // Snapshot and latch exactly the outgoing selections before the first POST.
    const answers = [...d.answers];
    const latched = b.save({ mock: { ...d, answers, kind: 'sending' } }); setConfirm(null); setPacket(null); setEnd(null);
    if (!latched) return;
    void run(async () => {
      const reply = await authority.finish(d.ticket, [...answers], d.device);
      if (reply.status === 'submitted') {
        validateSubmittedMock(reply, N, passPercent, unscored);
        if (reply.items.some((item, index) => item.selected !== answers[index])) throw new InvalidCourseReply('The course service returned an inconsistent submitted report for these final selections. Your saved submission has not been replaced. Retry the locked selections.');
        b.retainReceipt(d.ticket, reply.ticket);
      }
      return reply;
    }, (reply, started) => {
      // Retention already chose the receipt. Do not write it again from this view.
      if (reply.status === 'submitted') setPacket(reply);
      else receive(reply, started);
    });
  }
  function discard() { setPacket(null); setEnd(null); setConfirm(null); b.save({ mock: null }); }
  const live = d?.kind === 'open' && packet?.status === 'active' && packet.ticket === d.ticket ? packet : null;
  const result = d?.kind === 'submitted' && packet?.status === 'submitted' && packet.ticket === d.ticket ? packet : null;
  const at = d && 'pos' in d ? d.pos : 0;
  const priority = b.practiceArea && result?.breakdown
    .filter(row => row.total > row.correct)
    .sort((a, b) => (b.total - b.correct) - (a.total - a.correct))[0];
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
  const body = <section className={inSuite ? 'suite-mock-body space-y-4' : card}>
    <h2 className={inSuite && !result ? 'sr-only' : 'text-xl font-semibold'}>{result ? 'Submitted mock review' : `${duration[0]!.toUpperCase()}${duration.slice(1)} ${inSuite ? 'mock exam' : 'private mock'}`}</h2>
    {unscored > 0 ? <>
      <p className="font-semibold">{N} questions · {scored} scored · {unscored} unscored</p>
      {!result && !live && <p>Answer every question. The review marks the unscored items. Blank scored answers count as incorrect. Leaving won’t pause your timer.</p>}
    </> : mockFormat?.passPercent !== undefined
      ? !result && <p>All {N} questions count toward your score. Unanswered questions count as incorrect.</p>
      : !live && !result && <p>Answer all {N} questions. Unanswered questions count as incorrect. Leaving the exam won’t pause the timer.</p>}
    <Notice busy={busy} error={error} />
    {(!d || d.kind === 'expired') && <div className='space-y-2'>
      {d?.kind === 'expired' && <p role='status'>{mockFormat?.passPercent !== undefined ? 'Time ran out.' : 'The server deadline passed.'} This attempt has no score or review. Start a new mock when ready.</p>}
      {moved && <p role="status">Saved for transfer. Sign in on the other device, open this same course and grade and choose “Resume a transferred exam”. The timer keeps running.</p>}
      {!starting && authority.claimTransfer && <div><button type="button" className="min-h-11 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-60" disabled={busy} onClick={claim}>Resume a transferred exam</button></div>}
      {starting ? <p role='status'>Waiting for the mock start. If delivery was interrupted, discard this request before starting again.</p> : <Button className={inSuite ? "mes-start-button" : undefined} disabled={busy} onClick={start}>{d ? `Start a new ${duration} mock` : `Start ${duration} mock now`}</Button>}
    </div>}
    {d?.kind === 'sending' && <div className='space-y-2'><p>The final answer set is locked. If delivery was interrupted, retry these same selections before the deadline.</p><Button disabled={busy} onClick={finish}>Retry final submission</Button></div>}
    {d?.kind === 'open' && !live && <Button disabled={busy} onClick={resume}>Resume existing attempt</Button>}
    {d?.kind === 'submitted' && !result && <Button disabled={busy} onClick={resume}>Open submitted review</Button>}
    {live && <p className='font-semibold'>Time remaining: <span className='tabular-nums'>{clock(seconds)}</span> · {N - gaps} / {N} answered</p>}
    {timeout && <div className='space-y-2'><p role='alert'>Time has elapsed. Editing is closed. Check server status to confirm expiry.</p><Button disabled={busy} onClick={resume}>Check server status</Button></div>}
    {result && <div className='space-y-2 rounded-md bg-blue-50 p-3'>
      <p className='text-lg font-bold'>{result.correct} / {result.total} · {result.passed ? 'Pass' : 'Below pass threshold'}</p>
      {unscored > 0 ? <>
        <p>{result.unanswered} unanswered among the {result.total} scored questions.</p>
        <p>{unscored} unscored questions are marked in the review.</p>
      </> : <p>{result.unanswered} unanswered</p>}
      <ul aria-label='Correct by section' className={b.practiceArea ? 'grid gap-2 sm:grid-cols-2' : 'grid grid-cols-2 gap-1 sm:grid-cols-4'}>{result.breakdown.map(x => <li key={x.area}>{x.area}: {x.correct}/{x.total}</li>)}</ul>
      {priority && <div className="space-y-2">
        <p>You missed the most questions in {priority.area}. Try this topic with a different set of questions.</p>
        <Button type="button" className="h-auto max-w-full whitespace-normal" onClick={() => b.practiceArea?.(priority.area)}>Practice {priority.area}</Button>
      </div>}
    </div>}
    {q && items && !timeout && <>
      {detail?.unscored && <p className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-slate-800">
        <strong>Unscored question</strong> · This question did not affect your score.
      </p>}
      <p className="signed-mock-topic">Section {q.area}{q.task != null && <> · Task {q.task}</>}{q.topic && <> · {q.topic}</>}</p>
      {inSuite ? <QuestionOptions q={q} value={detail ? detail.selected : picks[at] ?? null} answerKey={detail?.key} choose={choose} locked={!live || busy || confirm !== null} /> : <Options q={q} value={detail ? detail.selected : picks[at] ?? null} choose={choose} locked={!live || busy || confirm !== null} />}
      {detail && <div className='space-y-2 rounded-md bg-blue-50 p-3'>
        <p><strong>Your selection: </strong>{detail.selected === null ? 'Unanswered' : q.options[detail.selected]}</p>
        <p><strong>Correct answer: </strong>{q.options[detail.key]}</p><p>{detail.explanation}</p>
        {detail.steps.length > 0 && <ol className='list-decimal pl-5'>{detail.steps.map((line, i) => <li key={i}>{line}</li>)}</ol>}
        {inSuite && result && <CourseSuiteTutor reference={{ kind: 'review', id: detail.id, receipt: result.ticket }} />}
      </div>}
      <Jump at={at} disabled={busy || confirm !== null} labels={items.map((x, i) => {
        const r = result?.items[i];
        const status = r ? r.selected === null ? 'unanswered' : r.selected === r.key ? 'correct' : 'incorrect'
          : picks[i] == null ? 'unanswered' : 'answered';
        return `${r?.unscored ? 'Unscored · ' : ''}${x.area} · ${status}`;
      })} go={i => { if (d && 'pos' in d) b.save({ mock: { ...d, pos: i } }); }} />
      {live && confirm !== 'finish' && <div className={row}><Button disabled={busy || !!confirm || picks[at] == null} onClick={() => choose(null)}>Clear selection</Button><Button disabled={busy || !!confirm} onClick={() => setConfirm('finish')}>Finish mock…</Button></div>}
      {live?.transferable && authority.saveTransfer && !confirm && <div className="space-y-2 border-t border-slate-200 pt-3">
        <p className="text-sm">Your exam timer keeps running during a transfer.</p>
        <button type="button" className="min-h-11 rounded-lg border bg-white px-3 py-2 font-semibold text-blue-800 disabled:opacity-60" disabled={busy || seconds <= 30} onClick={send}>Save and switch device</button>
      </div>}
      {live && confirm === 'finish' && <div className='space-y-2 rounded-md border border-blue-900 p-3'><p>Submit these final selections? {unscored > 0
        ? <>{gaps} of {N} unanswered. Any unanswered scored question counts as incorrect.</>
        : <>{gaps} unanswered will count wrong.</>} You cannot change this submission.</p><div className={row}><Button onClick={() => setConfirm(null)}>Keep working</Button><Button disabled={busy} onClick={finish}>Submit final answers</Button></div></div>}
    </>}
    <div className={`${row} signed-mock-actions`}><Button disabled={busy} onClick={onExit ?? (() => b.save({ page: 'home' }))}>Exit to overview</Button>
      {(starting || d && d.kind !== 'expired') && confirm !== 'discard' && <Button onClick={() => { if (confirm !== 'finish' || timeout) setConfirm('discard'); }} disabled={busy || confirm === 'finish' && !timeout}>Discard saved mock…</Button>}
    </div>
    {confirm === 'discard' && <div className='space-y-2'><p>Remove this tab’s saved attempt or receipt? No new timer will start.</p><div className={row}><Button onClick={() => setConfirm(null)}>Keep saved mock</Button><Button disabled={busy} onClick={discard}>Discard from tab</Button></div></div>}
  </section>;
  if (!inSuite) return body;
  return <div className="study-mock-workspace learning-redesign suite-exam">
    {live || result ? (
      <div className="practice-content machinist-body">
        <h1 className="sr-only">Mock Exam</h1>
        {notice}
        <div className="mes-question-card machinist-panel">{body}</div>
        {mockSettings}
      </div>
    ) : (
      <MockIntroCard title="Mock Exam" badge={course.displayName}>
        {notice}
        {mockSettings}
        <MockExamStats items={[
          { icon: "📝", label: "Questions", value: N },
          { icon: "⏱️", label: "Time limit", value: durationLabel(durationMinutes) },
          { icon: "🎯", label: "Practice target", value: passPercent + "%" },
          { icon: "📊", label: "Scored questions", value: scored },
        ]} />
        {body}
      </MockIntroCard>
    )}
  </div>;
}

export const signedSplitDriver: AssessmentDriver<SignedAuthority, SignedSession> = {
  family: 'signed-split', Practice, Mock,
  check(authority, study) {
    for (const name of ['practiceAnswer', 'start', 'resume', 'review', 'finish'] as const) {
      if (typeof authority?.[name] !== 'function') throw new Error(`Course suite: missing assessment operation ${name}`);
    }
    if (study.practice.some(q => q.options.length !== 4)) throw new Error('Course suite: signed practice requires four options per prompt');
  },
};
