import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Clock3, MessagesSquare } from "lucide-react";
import { Link } from "wouter";
import { californiaOral } from "@shared/dedicatedWater";
import { watchIdentityChanges } from "@shared/identityChange";
import { signInHref } from "@shared/funnelNavigation";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getStoredAccessToken } from "@/hooks/useQcAccess";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import "./MockExamShell.css";
import "./MichiganWrittenMock.css";

const path = "/us/mock/ca-water-treatment-t5";
const practice = "/us/practice/ca-water-treatment-t5?country=US&state=CA";
type Props = { picker: ReactNode };
type Draft = { token: string; index: number };
type Scoped = { isCurrent: () => boolean };

// Keep only an opaque signed attempt and position. The server rechecks the
// course pass, owner, revision and original clock before returning the prompts.
function readDraft(key: string): Draft | undefined {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (typeof draft?.token === "string" && Number.isInteger(draft.index)
        && draft.index >= 0 && draft.index < californiaOral.count) return draft;
  } catch { /* Storage is optional. */ }
}

export default function CaliforniaOralMock({ picker }: Props) {
  const { user, loading } = useAuth();
  const [generation, setGeneration] = useState(0);
  const revision = useRef(0);
  const identity = String(user?.id) + ":" + loading;
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;
  const isCurrent = useCallback(() => revision.current === generation && currentIdentity.current === identity,
    [generation, identity]);
  usePageMeta({ title: "California T5 oral rehearsal", path, noindex: true,
    description: "Answer six original water treatment prompts aloud in 30 minutes, then check your responses." });
  useLayoutEffect(() => {
    let token = getStoredAccessToken();
    let mounted = true;
    const refresh = () => {
      if (!mounted) return;
      token = getStoredAccessToken();
      // Invalidate callbacks before React commits, then synchronously retire the
      // entire private working set. A hint is not evidence of the new owner.
      const next = ++revision.current;
      flushSync(() => setGeneration(next));
    };
    const check = () => { if (token !== getStoredAccessToken()) refresh(); };
    const pageshow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); else check(); };
    const stop = watchIdentityChanges(refresh);
    const timer = window.setInterval(check, 500);
    window.addEventListener("storage", check);
    window.addEventListener("pageshow", pageshow);
    return () => {
      mounted = false;
      stop();
      window.clearInterval(timer);
      window.removeEventListener("storage", check);
      window.removeEventListener("pageshow", pageshow);
    };
  }, []);
  return <div className="study-mock-workspace learning-redesign miw">
    <SiteNav currentPath={path} />
    {loading ? <p role="status">Checking your account…</p> :
      <Verified key={identity + ":" + generation} picker={picker} isCurrent={isCurrent} />}
  </div>;
}

function Verified({ picker, isCurrent }: Props & Scoped) {
  const api = trpc.useUtils().client.dedicatedWaterOral;
  const [accessToken] = useState(getStoredAccessToken);
  const [owner, setOwner] = useState<string>();
  const [checking, setChecking] = useState(true);
  const [retry, setRetry] = useState(0);
  const current = useCallback(() => isCurrent() && accessToken === getStoredAccessToken(), [isCurrent, accessToken]);
  useEffect(() => {
    if (!current()) return;
    const controller = new AbortController();
    // This is a distinct POST for this identity generation, never a shared
    // same-query-key read or a cached mutation containing the bearer token.
    void api.access.mutate({ accessToken }, { signal: controller.signal }).then(access => {
      if (!controller.signal.aborted && current()) setOwner(access.owner);
    }).catch(() => {
      if (!controller.signal.aborted && current()) setOwner(undefined);
    }).finally(() => {
      if (!controller.signal.aborted && current()) setChecking(false);
    });
    return () => controller.abort();
  }, [api, accessToken, current, retry]);
  if (checking) return <p role="status">Checking T5 course access…</p>;
  if (!owner) return <main className="miw-intro">
    <section className="mes-intro-card">
      <h1>Check your course access</h1>
      <p role="alert">An active California T5 course pass is required.</p>
      <button className="miw-action" onClick={() => { setOwner(undefined); setChecking(true); setRetry(n => n + 1); }}>Try again</button>
      <Link href={signInHref(path + "?country=US&state=CA&grade=T5")}>Sign in and return to T5</Link>
      <Link href={practice}>Back to California T5 practice</Link>
    </section>
  </main>;
  const storageKey = "echelon.ca-oral.v1:" + owner;
  return <Panel key={storageKey} storageKey={storageKey} picker={picker} accessToken={accessToken} isCurrent={current} />;
}

function Panel({ picker, storageKey, accessToken, isCurrent }: Props & Scoped & { storageKey: string; accessToken?: string }) {
  const api = trpc.useUtils().client.dedicatedWaterOral;
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [active, setActive] = useState<Awaited<ReturnType<typeof api.start.mutate>>>();
  const [review, setReview] = useState<Awaited<ReturnType<typeof api.finish.mutate>>>();
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const lifetime = useRef<AbortController | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = () => !!lifetime.current && !lifetime.current.signal.aborted && isCurrent();
  const remaining = active ? Math.max(0, Math.ceil((active.deadline - now) / 1000)) : 0;
  const clock = Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0");
  useLayoutEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!active || review) return;
    const tick = () => { if (current()) setNow(Date.now()); };
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [active, review, isCurrent]);
  useEffect(() => {
    if (!active || review || !current()) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ token: active.token, index })); }
    catch { setSaved(false); }
  }, [storageKey, active, index, review, isCurrent]);
  useEffect(() => { if (current()) heading.current?.focus(); }, [active, index, review, !remaining, isCurrent]);

  async function begin() {
    if (!current() || pending.current) return;
    const signal = lifetime.current!.signal;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const form = draft ? await api.resume.mutate({ token: draft.token, accessToken }, { signal }) :
        await api.start.mutate({ accessToken }, { signal });
      if (signal.aborted || !current()) return;
      setIndex(draft?.index ?? 0);
      setNow(Date.now());
      setActive(form);
    } catch {
      if (!signal.aborted && current()) setError(draft ? "Could not reopen this rehearsal. Check your connection or discard the saved attempt." :
        "Could not start the rehearsal. Check your course access and try again.");
    } finally {
      if (!signal.aborted && current()) { pending.current = false; setBusy(false); }
    }
  }

  function clearDraft() {
    if (!current()) return;
    setDraft(undefined);
    try { sessionStorage.removeItem(storageKey); } catch { setSaved(false); }
  }

  async function complete() {
    if (!active || review || !current() || pending.current) return;
    const signal = lifetime.current!.signal;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api.finish.mutate({ token: active.token, accessToken }, { signal });
      if (signal.aborted || !current()) return;
      setReview(result);
      clearDraft();
      setIndex(0);
    } catch {
      if (!signal.aborted && current()) setError("Could not open the review. Check your connection and try again.");
    } finally {
      if (!signal.aborted && current()) { pending.current = false; setBusy(false); }
    }
  }

  const notice = error && <p role="alert" className="miw-alert">{error}</p>;
  if (!active) return <main className="miw-intro">
    <section className="mes-intro-card">
      <div className="miw-icon"><MessagesSquare size={32} aria-hidden /></div>
      <span className="miw-badge">California · Water treatment</span>
      <h1 tabIndex={-1} ref={heading}>T5 oral rehearsal</h1>
      {picker}
      <div className="miw-summary">
        <strong>6 questions · 30 minutes</strong>
        <span>Act as chief operator of a utility using both wells and surface water. Explain your decisions, who you would involve and how you would protect the public.</span>
      </div>
      <p>Practice aloud on your own or with a partner. No microphone or recording is used. The same six original scenarios appear on each attempt. You’ll get a checklist for self-review without a pass or fail result.</p>
      {draft && <p>The original timer keeps running while you’re away.</p>}
      {notice}
      <button className="miw-action mes-start-button" disabled={busy} onClick={() => void begin()}>
        {draft ? "Resume rehearsal" : "Start oral rehearsal"}
      </button>
      {draft && error && <button className="miw-action" disabled={busy} onClick={() => { clearDraft(); setError(""); }}>Discard saved attempt</button>}
      <a href={californiaOral.source} target="_blank" rel="noreferrer">State Water Board T5 exam description (PDF)</a>
      <Link href={practice}>Back to California T5 practice</Link>
    </section>
  </main>;

  const question = active.questions[index];
  const last = index === active.questions.length - 1;
  return <main className="miw-intro">
    <section className="mes-question-card">
      <div className="miw-meta">
        <span className="miw-badge">T5 · {review ? "Self-review" : "Oral rehearsal"}</span>
        {!review && <span role="timer" className={remaining <= 300 ? "miw-low" : ""}><Clock3 size={16} aria-hidden /> {clock}</span>}
      </div>
      {!saved && <p role="alert">This browser can’t save your place. Keep this tab open.</p>}
      {notice}
      {!remaining && !review ? <>
        <h1 ref={heading} tabIndex={-1}>Time’s up</h1>
        <button className="miw-action miw-primary" disabled={busy} onClick={() => void complete()}>Review all six questions</button>
      </> : <>
        <p className="miw-review" role="status">Question {index + 1} of 6 · {question.area}</p>
        <h1 ref={heading} tabIndex={-1}>{question.prompt}</h1>
        {review ? <>
          {review.expired && <p>Submitted after time expired.</p>}
          <h2>Did your response cover these points?</h2>
          <ul className="list-disc pl-5 space-y-3">{review.review[index].map(point => <li key={point}>{point}</li>)}</ul>
        </> : <p>Answer aloud, then continue. One timer covers all six questions.</p>}
        <div className="miw-nav">
          <button className="miw-action" disabled={!index || busy} onClick={() => { if (current()) setIndex(index - 1); }}>Previous</button>
          {!last ? <button className="miw-action miw-primary" disabled={busy} onClick={() => { if (current()) setIndex(index + 1); }}>Next question</button>
            : review ? <button className="miw-action miw-primary" onClick={() => { if (current()) { setActive(undefined); setReview(undefined); } }}>Finish review</button>
            : <button className="miw-action miw-primary" disabled={busy} onClick={() => void complete()}>Finish and review</button>}
        </div>
      </>}
      {review && <Link href={practice}>Back to California T5 practice</Link>}
    </section>
  </main>;
}
