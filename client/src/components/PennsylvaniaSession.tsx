import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Clock3, Flag, RotateCcw } from "lucide-react";
import { Link } from "wouter";
import { pennsylvaniaPartOne, pennsylvaniaStudyHref } from "@shared/pennsylvaniaTechnology";
import { z } from "zod";
import { getCourseByKey } from "@shared/courseRegistry";
import { watchIdentityChanges } from "@shared/identityChange";
import { signInHref } from "@shared/funnelNavigation";
import { paForms, paSessionLimit, paSessionMinutes, paTests, paTestsFor, type PaCourse, type PaTest } from "@shared/pennsylvaniaSession";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getStoredAccessToken } from "@/hooks/useQcAccess";
import { trpc } from "@/lib/trpc";
import PurchaseGate from "@/components/PurchaseGate";
import SiteNav from "@/components/SiteNav";
import "./MockExamShell.css";
import "./PennsylvaniaSession.css";

type Props = { course: PaCourse; children: ReactNode };
type Api = ReturnType<typeof trpc.useUtils>["client"]["pennsylvaniaSession"];
type Sitting = Awaited<ReturnType<Api["start"]["mutate"]>>;
type Scores = Awaited<ReturnType<Api["submit"]["mutate"]>>;
type Access = Awaited<ReturnType<Api["available"]["mutate"]>>;
const context = "?country=US&state=PA";
const practice = (course: PaCourse) => getCourseByKey(course)!.quizPath + context;
const storage = (course: PaCourse, owner: string) => "echelon.pa-session.v1:" + course + ":" + owner;
const draft = z.object({
  token: z.string().min(1).max(16000),
  answers: z.array(z.array(z.number().int().min(0).max(3).nullable()).max(100)).max(paSessionLimit),
  flags: z.array(z.array(z.boolean()).max(100)).max(paSessionLimit),
  section: z.number().int().nonnegative(), index: z.number().int().nonnegative(), submitted: z.boolean(),
});
type Draft = z.infer<typeof draft>;
const message = (error: unknown) => error instanceof Error ? error.message : "Connection interrupted. Please try again.";
const formatTime = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  .map((n, i) => i ? String(n).padStart(2, "0") : String(n)).join(":");

export default function PennsylvaniaSession({ course, children }: Props) {
  const { user, loading } = useAuth();
  const [epoch, setEpoch] = useState(0);
  const [general, setGeneral] = useState(false);
  const current = getCourseByKey(course)!;
  usePageMeta({ title: "Pennsylvania mock exam session", noindex: true, path: current.mockExamPath,
    description: "Prepare for Pennsylvania exams with a shared four-hour practice session and a separate result for each test." });
  useEffect(() => {
    let token = getStoredAccessToken();
    const refresh = () => { token = getStoredAccessToken(); setEpoch(n => n + 1); };
    const check = () => { if (token !== getStoredAccessToken()) refresh(); };
    const stop = watchIdentityChanges(refresh);
    window.addEventListener("storage", check);
    window.addEventListener("pageshow", check);
    const interval = window.setInterval(check, 500);
    return () => {
      stop();
      window.removeEventListener("storage", check);
      window.removeEventListener("pageshow", check);
      window.clearInterval(interval);
    };
  }, []);
  if (general) return <>
    <div className="pa-legacy"><button onClick={() => setGeneral(false)}>Back to Pennsylvania session setup</button></div>
    {children}
  </>;
  return <PurchaseGate examType={course} productKey={current.productKey} backPath={practice(course)}>
    <div className="learning-redesign study-mock-workspace pa-sitting">
      <SiteNav currentPath={current.mockExamPath} />
      {loading ? <p role="status">Checking your account…</p> :
        <Workspace key={String(user?.id) + ":" + epoch} course={course} onLegacy={() => setGeneral(true)} />}
    </div>
  </PurchaseGate>;
}

function Workspace({ course, onLegacy }: { course: PaCourse; onLegacy: () => void }) {
  const api = trpc.useUtils().client.pennsylvaniaSession;
  const [accessToken] = useState(getStoredAccessToken);
  const [access, setAccess] = useState<Access>();
  const [selected, setSelected] = useState<PaTest[]>(() => paTestsFor(course));
  const [pending, setPending] = useState(true);
  const [restore, setRestore] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [attempt, setAttempt] = useState<{ sitting: Sitting; draft: Draft; offset: number }>();
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    setPending(true);
    setError("");
    void (async () => {
      const check = await api.available.mutate({ course, accessToken });
      if (!active) return;
      setAccess(check);
      // A pass may lapse during setup. Drop hidden tests without resetting the other choices.
      setSelected(current => current.filter(test => check.tests.includes(test)));
      let raw: string | null;
      try { raw = sessionStorage.getItem(storage(course, check.owner)); } catch { return; }
      if (!raw) return;
      setRestore(true);
      const saved = draft.safeParse(JSON.parse(raw));
      if (!saved.success) throw new Error("The saved session is incomplete. Start a new session.");
      const state = saved.data;
      const started = Date.now();
      const sitting = await api.resume.mutate({ course, owner: check.owner, accessToken, token: state.token });
      if (!active) return;
      if (sitting.sections.length !== state.answers.length || sitting.sections.length !== state.flags.length ||
        sitting.sections.some(({ questions }, i) => state.answers[i].length !== questions.length || state.flags[i].length !== questions.length) ||
        state.section >= sitting.sections.length || state.index >= sitting.sections[state.section].questions.length) {
        throw new Error("The saved responses do not match this session.");
      }
      setAttempt({ sitting, draft: state, offset: sitting.serverTime - started });
    })().catch(reason => { if (active) setError(message(reason)); })
      .finally(() => { if (active) setPending(false); });
    return () => { active = false; };
  }, [api, course, accessToken, retry]);

  const reset = () => {
    if (access) { try { sessionStorage.removeItem(storage(course, access.owner)); } catch { /* private browsing */ } }
    setRestore(false);
    setAttempt(undefined);
    setError("");
    window.scrollTo(0, 0);
  };

  async function start() {
    if (lock.current || !access || !selected.length || restore) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const started = Date.now();
      const sitting = await api.start.mutate({ course, accessToken, owner: access.owner, tests: selected });
      const state: Draft = { token: sitting.token, section: 0, index: 0, submitted: false,
        answers: sitting.sections.map(s => s.questions.map(() => null)),
        flags: sitting.sections.map(s => s.questions.map(() => false)) };
      setAttempt({ sitting, draft: state, offset: sitting.serverTime - started });
      window.scrollTo(0, 0);
    } catch (reason) { setError(message(reason)); }
    finally { setPending(false); lock.current = false; }
  }

  if (attempt && access) return <Exam {...attempt} api={api} course={course} owner={access.owner} accessToken={accessToken} reset={reset} />;
  const count = selected.reduce((n, test) => n + paForms[test].count, 0);
  const entry = selected.some(test => paForms[test].course === course);
  return <main className="pa-wrap">
    <section className="mes-intro-card pa-card">
      <span className="pa-eyebrow">Pennsylvania · Mock Exam</span>
      <h1>Plan your exam session</h1>
      <p>Choose the tests on your exam notice. One four-hour clock covers the whole session. Each test has its own score.</p>
      {error && <div className="pa-alert" role="alert">{error}
        <div className="pa-actions">
          <button onClick={() => setRetry(n => n + 1)} disabled={pending}>Try again</button>
          {access && restore && <button onClick={reset} disabled={pending}>Discard saved session</button>}
          <Link href={signInHref(getCourseByKey(course)!.mockExamPath + context)}>Check sign-in</Link>
        </div>
      </div>}
      {pending && !access && <p role="status">Checking your courses…</p>}
      {access && !restore && <>
        <fieldset disabled={pending}>
          <legend>Tests included with your passes</legend>
          {access.tests.map(test => {
            const profile = paForms[test];
            return <label key={test} className="pa-pick">
              <input type="checkbox" checked={selected.includes(test)}
                onChange={e => setSelected(e.target.checked ? [...selected, test] : selected.filter(t => t !== test))} />
              <span><strong>{profile.name}</strong><small>{profile.count} questions · {profile.minimum} correct to pass</small></span>
            </label>;
          })}
        </fieldset>
        {!entry ? <p role="status">Choose at least one test from this course.</p> :
          <p className="pa-total">{selected.length} {selected.length === 1 ? "test" : "tests"} · {count} questions · {paSessionMinutes / 60} hours</p>}
        <button className="mes-start-button pa-primary" disabled={!entry || pending} onClick={() => void start()}>
          {pending ? "Preparing questions…" : "Start timed session"} <ArrowRight size={17} />
        </button>
        {course === pennsylvaniaPartOne && <p className="pa-muted">
          The wastewater test covers Part I. <Link href={pennsylvaniaStudyHref("activated-sludge")}>Study the three Part II treatment technologies</Link> separately.
        </p>}
        <p className="pa-muted">Keep this tab open to resume. The timer keeps running when you leave. Unanswered questions count as incorrect.</p>
        <details>
          <summary>How the Pennsylvania format works</summary>
          <p>DEP allows up to {paSessionLimit} tests per sitting. Echelon covers five across four courses. Your course passes determine which tests you can practice together.</p>
          <p>These targets follow Appendix A of the DEP handbook. Confirm the current combination with your provider. Wastewater Part I alone does not cover treatment technology exams.</p>
          {paTests.some(test => !access.tests.includes(test)) && <Link href="/us/states/pennsylvania">Explore other Pennsylvania courses</Link>}
        </details>
      </>}
      <div className="pa-actions">
        <Link href={practice(course)}>Back to practice</Link>
        <button onClick={onLegacy}>Open 100-question practice or resume an older mock</button>
      </div>
    </section>
  </main>;
}

type ExamProps = { api: Api; course: PaCourse; owner: string; accessToken?: string; sitting: Sitting; draft: Draft; offset: number; reset: () => void };
function Exam({ api, course, owner, accessToken, sitting, draft: initial, offset, reset }: ExamProps) {
  const [state, setState] = useState(initial);
  const [scores, setScores] = useState<Scores>();
  const [reviewing, setReviewing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [storageBlocked, setStorageBlocked] = useState(false);
  const end = sitting.deadline - offset;
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((end - Date.now()) / 1000)));
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const nav = useRef<HTMLDetailsElement>(null);
  const { section, index, answers, flags, submitted } = state;
  const current = sitting.sections[section];
  const question = current.questions[index];
  const answer = answers[section][index];
  const key = storage(course, owner);
  const total = answers.flat().length;
  const completed = answers.flat().filter(value => value !== null).length;
  const flagged = flags.flat().filter(Boolean).length;
  const review = scores?.[section].review[index];
  const locked = submitted || !!scores || busy || !seconds;
  const last = index === current.questions.length - 1 && section === sitting.sections.length - 1;

  useLayoutEffect(() => {
    // Store only a signed receipt and learner input. Questions and keys are
    // delivered again only after server verification of this exact session.
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch { setStorageBlocked(true); }
  }, [key, state]);

  useEffect(() => {
    if (scores || submitted) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [end, scores, submitted]);

  useEffect(() => {
    if (!seconds && !submitted) setState(s => ({ ...s, submitted: true }));
  }, [seconds, submitted]);

  useEffect(() => {
    if (!submitted || lock.current || error || scores) return;
    lock.current = true;
    setBusy(true);
    void api.submit.mutate({ course, owner, accessToken, token: sitting.token, answers })
      .then(result => { setScores(result); window.scrollTo(0, 0); })
      .catch(reason => setError(message(reason))).finally(() => { lock.current = false; setBusy(false); });
  }, [api, submitted, course, owner, accessToken, answers, sitting.token, error, scores]);

  function go(nextSection: number, nextIndex: number) {
    setState(previous => ({ ...previous, section: nextSection, index: nextIndex }));
    if (nav.current && window.innerWidth <= 768) nav.current.open = false;
    setConfirm(false);
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function choose(choice: number | null) {
    if (locked || Date.now() >= end) return;
    setState(previous => ({ ...previous, answers: previous.answers.map((row, i) =>
      i === section ? row.map((value, j) => j === index ? choice : value) : row) }));
  }

  if (scores && !reviewing) return <main className="pa-wrap">
    <section className="pa-card mes-results-hero">
      <span className="pa-eyebrow">Pennsylvania · Results</span>
      <h1>Session complete</h1>
      <p>Each test is scored separately. Your results are saved to the matching courses.</p>
      {scores.map(result => <div key={result.test} className="pa-score">
        <strong>{paForms[result.test].name}</strong>
        <span>{result.score} / {paForms[result.test].count} · {paForms[result.test].minimum} required</span>
        <strong className={result.passed ? "pa-pass" : "pa-miss"}>{result.passed ? "Passed" : "Keep practicing"}</strong>
        <div className="pa-actions">
          <button onClick={() => { setReviewing(true); go(scores.indexOf(result), 0); }}>Review answers</button>
          <Link href={practice(paForms[result.test].course)}>Study this course</Link>
        </div>
      </div>)}
      <button className="pa-primary" onClick={reset}><RotateCcw size={16} /> New session</button>
    </section>
  </main>;

  if (submitted && !scores) return <main className="pa-wrap"><section className="pa-card">
    <h1>{error ? "Check your submission" : "Submitting all tests…"}</h1>
    {error && <><p role="alert">{error}</p><div className="pa-actions">
      <button onClick={() => setError("")} disabled={busy}>Retry submission</button>
      <button onClick={reset}>Discard and start over</button>
    </div></>}
  </section></main>;

  return <main className="pa-active">
    <header className="mes-active-header pa-bar">
      <div><strong>{review ? "Answer review" : "Pennsylvania session"}</strong>
        <small>{completed} of {total} answered · {flagged} flagged</small></div>
      {review ? <button onClick={() => setReviewing(false)}>Back to results</button> : <>
        <span className="mes-active-header-right pa-clock" role="timer"><Clock3 size={17} />{formatTime(seconds)}</span>
        <button onClick={() => setConfirm(true)}>Finish session</button></>}
    </header>
    {storageBlocked && <p role="status" className="pa-alert">Storage unavailable. Keep this page open until you finish.</p>}
    {confirm && <section className="pa-card pa-confirm">
      <h2>Submit all {sitting.sections.length} {sitting.sections.length === 1 ? "test" : "tests"}?</h2>
      <p>{total - completed} unanswered · {flagged} flagged. You cannot change answers after submission.</p>
      <div className="pa-actions">
        <button onClick={() => setConfirm(false)}>Continue exam</button>
        <button className="pa-primary" onClick={() => setState(s => ({ ...s, submitted: true }))}>Submit all answers</button>
      </div>
    </section>}
    <div className="mes-active-grid pa-grid">
      <section className="mes-question-card pa-card">
        <span className="pa-eyebrow">{paForms[current.test].name}</span>
        <div className="pa-between">
          <strong>Question {index + 1} of {current.questions.length}</strong>
          {!review && <button aria-pressed={flags[section][index]} disabled={locked}
            onClick={() => setState(s => ({ ...s, flags: s.flags.map((row, i) =>
              i === section ? row.map((value, j) => j === index ? !value : value) : row) }))}>
              <Flag size={15} />{flags[section][index] ? "Flagged" : "Flag"}
          </button>}
        </div>
        <h1 ref={heading} tabIndex={-1}>{question.question}</h1>
        {question.options.map((option, i) => <button key={i} className="mes-option-btn"
          aria-pressed={answer === i} disabled={locked} onClick={() => choose(i)}>
          <span>{String.fromCharCode(65 + i)}</span>{option}
        </button>)}
        {review ? <div className="pa-feedback">
          <strong>{answer === null ? "Unanswered" : review.correctIndex === answer ? "Correct" : "Incorrect"} · Correct answer {String.fromCharCode(65 + review.correctIndex)}</strong>
          <p>{review.explanation}</p>
        </div> : <button onClick={() => choose(null)} disabled={answer === null || locked}>Clear answer</button>}
        <div className="mes-nav-btns pa-actions">
          <button disabled={!section && !index} onClick={() => index ? go(section, index - 1) :
            go(section - 1, sitting.sections[section - 1].questions.length - 1)}><ArrowLeft size={16} />Previous</button>
          {last ? <button className="pa-primary" onClick={() => { window.scrollTo(0, 0); review ? setReviewing(false) : setConfirm(true); }}>
            {review ? "See scores" : "Finish session"}
          </button> : <button className="pa-primary" onClick={() => index + 1 < current.questions.length ?
            go(section, index + 1) : go(section + 1, 0)}>Next<ArrowRight size={16} /></button>}
        </div>
      </section>
      <aside>
        <label htmlFor="pa-test">Jump to test</label>
        <select id="pa-test" value={section} onChange={e => go(Number(e.target.value), 0)}>
          {sitting.sections.map(({ test }, i) => <option key={test} value={i}>{paForms[test].name}</option>)}
        </select>
        <details ref={nav} className="mes-navigator pa-card" open={window.innerWidth > 768}>
          <summary>Questions in this test</summary>
          <div className="pa-map">
            {answers[section].map((answer, i) => <button key={i} aria-current={i === index ? "step" : undefined}
              className={answer === null ? "" : "pa-answered"} onClick={() => go(section, i)}
              aria-label={"Question " + (i + 1) + (answer === null ? ", unanswered" : ", answered") + (flags[section][i] ? ", flagged" : "")}>
              {i + 1}{flags[section][i] && <sup>★</sup>}
            </button>)}
          </div>
        </details>
      </aside>
    </div>
  </main>;
}
