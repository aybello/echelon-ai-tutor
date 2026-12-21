import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Clock3, Flag, PenLine } from "lucide-react";
import { watchIdentityChanges } from "@shared/identityChange";
import { signInHref } from "@shared/funnelNavigation";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getStoredAccessToken } from "@/hooks/useQcAccess";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import "./MockExamShell.css";
import "./MichiganWrittenMock.css";

const path = "/us/mock/mi-wastewater-treatment";
const practice = "/us/practice/mi-wastewater-treatment?country=US&state=MI";
const partNumbers = [1, 2] as const;
type Part = typeof partNumbers[number];
type Props = { grade: "A" | "B"; picker: ReactNode };
const points = (part: Part) => part === 1 ? 40 : 60;
const minutes = (part: Part) => part === 1 ? 150 : 300;
const kindLabels = { math: "Calculation", short: "Short answer", fill: "Fill in the blank", essay: "Essay" };
const limit = 6000;
const form = z.object({
  token: z.string().min(1), grade: z.enum(["A", "B"]), part: z.union([z.literal(1), z.literal(2)]),
  startedAt: z.number().int(), deadline: z.number().int(),
  questions: z.array(z.object({
    id: z.string().min(1), area: z.string().min(1), kind: z.enum(["fill", "short", "math", "essay"]),
    prompt: z.string().min(1), points: z.number().int().positive(),
  })).min(1).max(48),
});
const reviewed = z.object({
  expired: z.boolean(),
  review: z.array(z.object({ id: z.string(), model: z.string().min(1), rubric: z.array(z.string().min(1)) })),
  marks: z.array(z.array(z.boolean())), checked: z.array(z.boolean()),
});
const attempt = form.extend({
  answers: z.array(z.string().max(limit)), flags: z.array(z.boolean()),
  index: z.number().int().nonnegative(), result: reviewed.optional(),
}).refine(a => {
  const n = a.questions.length, r = a.result;
  return a.deadline - a.startedAt === minutes(a.part) * 60_000 &&
    new Set(a.questions.map(q => q.id)).size === n &&
    a.questions.reduce((total, q) => total + q.points, 0) === points(a.part) &&
    a.index < n && a.answers.length === n && a.flags.length === n &&
    (!r || (r.review.length === n && r.marks.length === n && r.checked.length === n &&
      a.questions.every((q, i) => q.id === r.review[i].id && r.review[i].rubric.length === q.points &&
        r.marks[i].length === q.points && (a.answers[i].trim() || !r.marks[i].some(Boolean)))));
});
type Attempt = z.infer<typeof attempt>;
type Book = { parts: Partial<Record<Part, Attempt>>; open?: Part };
const score = (a: Attempt) => a.result?.marks.flat().filter(Boolean).length ?? 0;
const marked = (a?: Attempt) => a?.result?.checked.every(Boolean) === true;
const clock = (seconds: number) => [
  Math.floor(seconds / 3600), String(Math.floor(seconds / 60) % 60).padStart(2, "0"), String(seconds % 60).padStart(2, "0"),
].join(":");

// Drafts are a convenience for this tab only. Neither the access credential
// nor the model answers for an active part are stored with the responses.
function restore(key: string, grade: Props["grade"]): Book {
  const parts: Book["parts"] = {};
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    for (const part of partNumbers) {
      const item = attempt.safeParse(saved?.parts?.[part]);
      if (item.success && item.data.part === part && item.data.grade === grade &&
        Date.now() - item.data.startedAt < 86400000) parts[part] = item.data;
    }
    return { parts, open: partNumbers.find(p => p === saved?.open && parts[p]) };
  } catch { return { parts }; }
}

export default function MichiganWrittenMock(props: Props) {
  const { user, loading } = useAuth();
  const [generation, setGeneration] = useState(0);
  usePageMeta({
    title: "Michigan Class " + props.grade + " written wastewater mock exam",
    description: "Practice written wastewater responses in two timed parts and check your work against a scoring guide.",
    path, noindex: true,
  });
  useEffect(() => {
    let token = getStoredAccessToken();
    const refresh = () => { token = getStoredAccessToken(); setGeneration(n => n + 1); };
    const check = () => { if (token !== getStoredAccessToken()) refresh(); };
    const stop = watchIdentityChanges(refresh);
    const timer = window.setInterval(check, 500);
    window.addEventListener("storage", check);
    window.addEventListener("pageshow", check);
    return () => {
      stop();
      window.clearInterval(timer);
      window.removeEventListener("storage", check);
      window.removeEventListener("pageshow", check);
    };
  }, []);
  return <div className="study-mock-workspace learning-redesign miw">
    <SiteNav currentPath={path} />
    {loading ? <p role="status">Checking your account…</p> :
      <VerifiedExam key={String(user?.id) + ":" + generation} {...props} />}
  </div>;
}

function VerifiedExam(props: Props) {
  const [accessToken] = useState(getStoredAccessToken);
  // The surrounding purchase gate can render while a purchase is being
  // rechecked. Wait for a fresh, server-verified owner before opening a draft.
  const access = trpc.michiganWritten.access.useQuery({ accessToken }, {
    retry: false, refetchOnMount: "always", refetchOnWindowFocus: true, staleTime: 0, gcTime: 0,
    trpc: { abortOnUnmount: true },
  });
  if (!access.isFetchedAfterMount) return <p role="status">Checking Michigan course access…</p>;
  if (access.error || !access.data?.owner) return <main className="miw-intro">
    <section className="mes-intro-card">
      <h1>Check your course access</h1>
      <p role="alert">Sign in with your Michigan wastewater pass to open a written exam. If you’re already signed in, try again.</p>
      <button className="miw-action" disabled={access.isFetching} onClick={() => void access.refetch()}>Try again</button>
      <Link href={signInHref(path + "?country=US&state=MI&grade=" + props.grade)}>Sign in and return to Class {props.grade}</Link>
      <Link href={practice}>Back to wastewater practice</Link>
    </section>
  </main>;
  const storageKey = "echelon.mi-written.v1:" + access.data.owner + ":" + props.grade;
  return <WrittenExam key={storageKey} storageKey={storageKey} accessToken={accessToken} {...props} />;
}

function WrittenExam({ grade, picker, storageKey, accessToken }: Props & { storageKey: string; accessToken?: string }) {
  const [book, setBook] = useState(() => restore(storageKey, grade));
  const [saved, setSaved] = useState(true);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [expanded, setExpanded] = useState(() => window.innerWidth > 768);
  const busyRef = useRef(false);
  const prompt = useRef<HTMLHeadingElement>(null);
  const autoSubmitted = useRef<string | null>(null);
  const start = trpc.michiganWritten.start.useMutation({ retry: false, gcTime: 0 });
  const submit = trpc.michiganWritten.submit.useMutation({ retry: false, gcTime: 0 });
  const active = book.open && book.parts[book.open];
  const remaining = active ? Math.max(0, Math.ceil((active.deadline - now) / 1000)) : 0;
  const total = partNumbers.reduce((n, part) => n + (book.parts[part] ? score(book.parts[part]!) : 0), 0);
  const complete = partNumbers.every(p => marked(book.parts[p]));
  const overtime = partNumbers.some(p => book.parts[p]?.result?.expired);
  const running = partNumbers.find(p => book.parts[p] && !book.parts[p]?.result);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 769px)");
    const sync = () => setExpanded(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(book));
      setSaved(true);
    } catch { setSaved(false); }
  }, [book, storageKey]);

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  useEffect(() => {
    setPasteBlocked(false);
    if (book.open && prompt.current) {
      prompt.current.focus({ preventScroll: true });
      prompt.current.scrollIntoView({ block: "start" });
    }
  }, [book.open, active?.index, !!active?.result]);

  function update(next: Attempt) {
    setBook(current => ({ open: next.part, parts: { ...current.parts, [next.part]: next } }));
  }
  function show(open?: Part) {
    setError("");
    setNow(Date.now());
    setBook(current => ({ ...current, open }));
    window.scrollTo(0, 0);
  }

  async function startPart(part: Part) {
    if (busyRef.current || running) return;
    if (book.parts[part] && !window.confirm("Replace your answers and self-assessment for part " + part + "? The other part stays as it is.")) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const issued = form.parse(await start.mutateAsync({ grade, part, accessToken }));
      if (issued.grade !== grade || issued.part !== part) throw new Error("Mismatched part");
      update(attempt.parse({ ...issued, answers: issued.questions.map(() => ""), flags: issued.questions.map(() => false), index: 0 }));
      setNow(Date.now());
    } catch {
      setError("This part couldn’t start. Check your connection and course access, then try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function submitPart(a: Attempt) {
    if (busyRef.current || a.result) return;
    if (Date.now() < a.deadline &&
      !window.confirm("Submit part " + a.part + "? You answered " + a.answers.filter(v => v.trim()).length +
        " of " + a.questions.length + " questions. You won’t be able to edit your answers after submission.")) return;
    busyRef.current = true;
    if (Date.now() >= a.deadline) autoSubmitted.current = a.token;
    setBusy(true);
    setError("");
    try {
      const reply = await submit.mutateAsync({ token: a.token, answers: a.answers, accessToken });
      if (reply.grade !== grade || reply.part !== a.part) throw new Error("Mismatched review");
      update(attempt.parse({
        ...a, index: 0, result: {
          expired: reply.expired, review: reply.review,
          marks: a.questions.map(q => Array(q.points).fill(false)), checked: a.answers.map(v => !v.trim()),
        },
      }));
    } catch {
      setError("This part couldn’t be submitted. Check your connection or sign in again, then retry.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (active && !active.result && remaining === 0 && autoSubmitted.current !== active.token) void submitPart(active);
  }, [active, remaining]);

  const notice = <>
    {!saved && <p role="alert" className="miw-alert">Your browser can’t save this draft. Keep this page open and copy your work before leaving.</p>}
    {error && <p role="alert" className="miw-alert">{error}</p>}
  </>;
  if (!active) return <main className="miw-intro">
    <section className="mes-intro-card">
      <div className="miw-icon"><PenLine size={32} aria-hidden /></div>
      <span className="miw-badge">Michigan · Wastewater treatment</span>
      <h1 ref={prompt} tabIndex={-1}>Class {grade} written mock exam</h1>
      {picker}
      {notice}
      <div className="miw-summary">
        <strong>{complete ? "Your self-assessment · " + total + "/100" : "Practice target · 70/100 overall"}</strong>
        {complete && <span>{total >= 70 ? "You met" : "You’re below"} the 70-point practice target.</span>}
        {overtime && <span>Includes a part submitted after time expired.</span>}
        <span>Give yourself one point per criterion. Your self-assessment stays in this tab for up to 24 hours and does not count toward exam readiness.</span>
      </div>
      {running && <p role="status">The part {running} timer keeps running. Submit that part before starting another.</p>}
      {partNumbers.map(part => {
        const a = book.parts[part];
        return <section className="miw-part" key={part}>
          <div>
            <h2>Part {part} · {points(part)} points</h2>
            <span>{part === 1 ? "2 hr 30 min" : "5 hr"} · {grade === "B" && part === 1 ? "Fill-ins, short answers and math" : "Short answers, math and essays"}</span>
            {a && <strong>{a.result ? "Self-assessed " + score(a) + "/" + points(part) + (marked(a) ? "" : " so far") :
              a.deadline > now ? clock(Math.ceil((a.deadline - now) / 1000)) + " left" : "Time expired"}</strong>}
          </div>
          <div className="miw-actions">
            <button className="miw-action mes-start-button" disabled={busy || (!a && !!running)}
              onClick={() => a ? show(part) : void startPart(part)}>
              {a ? a.result ? "Review" : "Resume" : "Start"} part {part}
            </button>
            {a?.result && <button className="miw-action" disabled={busy || !!running} onClick={() => void startPart(part)}>Retake part {part}</button>}
          </div>
        </section>;
      })}
      <Link href={practice}>Back to Michigan wastewater practice</Link>
    </section>
  </main>;

  const a = active, i = a.index, question = a.questions[i], result = a.result;
  const flagged = a.flags.filter(Boolean).length, answered = a.answers.filter(v => v.trim()).length;
  const checked = result?.checked.filter((done, n) => done && a.answers[n].trim()).length;
  const locked = busy || !remaining;
  function select(index: number) {
    if (window.innerWidth <= 768) setExpanded(false);
    update({ ...a, index });
  }
  function markNext() {
    if (!result) return;
    const updated = result.checked.map((v, n) => n === i || v);
    const index = i + 1 < a.questions.length ? i + 1 : updated.indexOf(false);
    update({ ...a, index: Math.max(0, index), result: { ...result, checked: updated } });
    if (index === -1) show();
  }
  function discard() {
    if (!window.confirm("Discard this part and its answers? You cannot undo this.")) return;
    const parts = { ...book.parts };
    delete parts[a.part];
    setBook({ parts });
    setError("");
    window.scrollTo(0, 0);
  }
  return <main>
    <div className="miw-top">
      <div className="mes-active-header">
        <button className="miw-action" disabled={busy} onClick={() => show()}><ArrowLeft size={16} aria-hidden /> Parts</button>
        <strong>Class {grade} · Part {a.part} · Q{i + 1} / {a.questions.length}</strong>
        <div className="mes-active-header-right">
          {result ? <>
            <strong>{score(a)}/{points(a.part)} points</strong>
            <button className="miw-action" onClick={() => show()}>View scores</button>
          </> : <>
            <span role="timer" className={remaining <= 300 ? "miw-low" : ""}><Clock3 size={16} aria-hidden /> {clock(remaining)}</span>
            <button className="miw-action" disabled={busy} onClick={() => void submitPart(a)}>
              {busy ? "Submitting…" : error ? "Retry submission" : "Submit part " + a.part}
            </button>
          </>}
        </div>
      </div>
    </div>
    <div className="mes-active-grid">
      <article className="mes-question-card">
        {notice}
        {error && <button className="miw-action" disabled={busy} onClick={discard}>Discard this part</button>}
        {!result && !remaining && <p role="alert" className="miw-alert">Time expired. Your answers are locked for review.</p>}
        {result && <p className="miw-review" role="status">Self-assessment · Part {a.part}{result.expired && " · Submitted after time expired"}</p>}
        <div className="miw-meta">
          <span className="miw-badge">{question.area}</span>
          <span>{kindLabels[question.kind]} · {question.points} {question.points === 1 ? "point" : "points"}</span>
        </div>
        <h1 id="miw-question" tabIndex={-1} ref={prompt}>{question.prompt}</h1>
        {result ? <>
          <section className="miw-response">
            <h2>Your answer</h2>
            <p>{a.answers[i].trim() || "Unanswered · 0 points"}</p>
          </section>
          <section className="miw-response miw-model">
            <h2>Model answer</h2>
            <p>{result.review[i].model}</p>
          </section>
          <fieldset className="miw-criteria" disabled={!a.answers[i].trim()}>
            <legend>Mark your answer · {result.marks[i].filter(Boolean).length}/{question.points}</legend>
            <p>Check each point you covered in your own response. Leave missing points unchecked.</p>
            {result.review[i].rubric.map((criterion, j) =>
              <label key={j}>
                <input type="checkbox" checked={result.marks[i][j]} onChange={event => {
                  const marks = result.marks.map((row, n) => n !== i ? row : row.map((v, k) => k === j ? event.target.checked : v));
                  update({ ...a, result: { ...result, marks } });
                }} />
                {criterion}
              </label>)}
          </fieldset>
        </> : <>
          <label className="miw-label" htmlFor="miw-answer">Your answer</label>
          <textarea key={question.id} id="miw-answer" aria-describedby={"miw-question miw-hint" + (pasteBlocked ? " miw-limit" : "")}
            rows={question.kind === "essay" ? 10 : question.kind === "fill" ? 3 : 6}
            maxLength={limit} readOnly={locked} value={a.answers[i]}
            onPaste={e => {
              const { value, selectionStart, selectionEnd } = e.currentTarget;
              if (value.length - (selectionEnd - selectionStart) + e.clipboardData.getData("text/plain").length > limit) {
                e.preventDefault();
                setPasteBlocked(true);
              }
            }}
            onChange={e => {
              if (busyRef.current || Date.now() >= a.deadline) return;
              setPasteBlocked(false);
              update({ ...a, answers: a.answers.map((v, n) => n === i ? e.target.value : v) });
            }} />
          <div className="miw-meta" id="miw-hint">
            <span>{question.kind === "math" ? "Include your steps and units." : saved ? "Draft saved in this tab" : "Draft unavailable"}</span>
            <span>{a.answers[i].length.toLocaleString("en-US")} / 6,000</span>
          </div>
          {pasteBlocked && <p className="miw-limit" id="miw-limit" role="alert">Paste canceled. Shorten the answer to 6,000 characters or fewer. Your existing text is unchanged.</p>}
        </>}
        <div className="miw-nav">
          <button className="miw-action" disabled={!i || busy} onClick={() => select(i - 1)}>Previous</button>
          {!result && <button className="miw-action" disabled={locked} aria-pressed={a.flags[i]}
            onClick={() => update({ ...a, flags: a.flags.map((v, n) => i === n ? !v : v) })}>
            <Flag size={15} aria-hidden />{a.flags[i] ? "Unflag" : "Flag"}
          </button>}
          {result ? <button className="miw-action miw-primary" onClick={markNext}>
            {i + 1 < a.questions.length ? "Save and next" : result.checked.some((v,n) => !v && n !== i) ? "Next unmarked" : "Finish review"}
          </button> :
          <button className="miw-action miw-primary" disabled={busy}
            onClick={() => i + 1 < a.questions.length ? select(i + 1) : void submitPart(a)}>
            {i + 1 < a.questions.length ? <>Next<ArrowRight size={15} aria-hidden /></> : "Submit answers"}
          </button>}
        </div>
      </article>
      <details className="mes-navigator" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
        <summary>Questions · {result ? checked + "/" + answered + " marked" : answered + " answered"}</summary>
        <div>
          {a.questions.map((q, n) => {
            const status = !a.answers[n].trim() ? "unanswered" : !result ? "answered" : result.checked[n] ? "reviewed" : "unmarked";
            return <button key={q.id} disabled={busy} className="miw-number" aria-current={i === n ? "step" : undefined}
              aria-label={"Question " + (n + 1) + ", " + status + (a.flags[n] ? ", flagged" : "")}
              data-done={status === "reviewed" || status === "answered"} data-blank={!!result && status === "unanswered"}
              data-flagged={a.flags[n]} onClick={() => select(n)}>
              {n + 1}{a.flags[n] && <Flag size={11} aria-hidden />}
            </button>;
          })}
        </div>
        <small>{flagged} flagged · {a.questions.length - answered} unanswered{result && " (0 points each)"}</small>
      </details>
    </div>
  </main>;
}
