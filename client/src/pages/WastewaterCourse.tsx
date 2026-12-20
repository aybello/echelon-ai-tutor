import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { TRPCClientError } from "@trpc/client";
import { Link, useLocation, useSearch } from "wouter";
import { hasNeweaPractice, neweaGrade } from "@/lib/newea";
import { hasNYGuide, nyGrade } from "@/lib/nyWastewaterGuide";
import { listedWastewater } from "@/lib/wastewaterOffer";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { CourseFrame } from "@/components/MachinistCoursePresentation";
import { bindCourseSuite, CourseSuiteHost, type BoundCourseSuite } from "@/courseSuite/CourseSuiteHost";
import { signedSplitDriver, type SignedAuthority, type SignedSession } from "@/courseSuite/SignedAssessments";
import { useSignedSession } from "@/courseSuite/useSignedSession";
import { courseSuiteRegistry, courseSuiteTabs, type SuitePage } from "@shared/courseSuite";
import { watchIdentityChanges } from "@shared/identityChange";
import { signInHref, usCoursePassHref } from "@shared/funnelNavigation";
import { wastewaterEdition, wastewaterPaths, wastewaterPassName, wastewaterProductKey, wastewaterReviewRoot, wastewaterStreams,
  wastewaterStudyHref, wastewaterVersion, type WastewaterPath, type WastewaterStream } from "@shared/wastewaterPaths";
import WastewaterLessonDiagram from "@/components/WastewaterLessonDiagram";
import "./WastewaterCourse.css";

type Client = ReturnType<typeof trpc.useUtils>["client"]["wastewaterCourse"];
type Book = Awaited<ReturnType<Client["open"]["mutate"]>>;

// A deep link may select a tool, never a bank, attempt or answer.
function studyTab(search: string) {
  const tabs = new URLSearchParams(search).getAll("tab");
  if (tabs.length !== 1) return;
  return courseSuiteTabs("en").find(t => t.id === (tabs[0] === "notes" ? "home" : tabs[0]))?.id;
}

function openHref(stream: WastewaterStream, state?: string, tab?: SuitePage) {
  const path = wastewaterStudyHref(stream, state);
  return tab ? `${path}${path.includes("?") ? "&" : "?"}tab=${tab === "home" ? "notes" : tab}` : path;
}

function Directory({ stream, invalid = false }: { stream?: WastewaterStream; invalid?: boolean }) {
  const tab = studyTab(useSearch());
  const [filter, setFilter] = useState("");
  const editions = wastewaterPaths.filter(p => !stream || p.stream === stream);
  const needle = filter.trim().toLowerCase();
  const paths = editions.filter(p => p.title.toLowerCase().includes(needle) || p.code.toLowerCase() === needle);
  const catalogue = stream ? `/us/courses?stream=wastewater-${stream}` : "/us/courses";
  return <section className="ww-directory">
    {stream ? <>
      <Link href={catalogue} className="ww-back">← US courses</Link>
      <small>Wastewater {stream} · Study Pass</small>
      <h1>Choose your state</h1>
      <p>Your {stream} pass covers all {editions.length} editions below. Each starts with a local credential guide, followed by ten shared technical chapters. Your progress is separate for each state.</p>
      {invalid && <p role="alert">This link doesn’t match one available state. Choose an edition below or check the <Link href={catalogue}>US course list</Link>.</p>}
    </> : <>
      <small>ECHELON INSTITUTE · COURSE REVIEW</small>
      <h1>Wastewater operator courses</h1>
      <p>Each edition pairs a local chapter with ten shared technical chapters. Review the local credential, practice questions and supporting references before release.</p>
    </>}
    <label>{stream ? "Find your state" : "Find a state or stream"}
      <input type="search" value={filter} placeholder={stream ? "New York or NY" : "Maryland or collection"} onChange={e => setFilter(e.target.value)} />
    </label>
    <p role="status">{paths.length} of {editions.length} editions</p>
    {paths.length === 0 && <button type="button" onClick={() => setFilter("")}>Show all editions</button>}
    <div className="ww-editions">{paths.map(p => <Link key={p.key} href={stream ? openHref(stream, p.code, tab) : p.route}>
      <span>{p.code} · {p.stream}</span><strong>{p.state}</strong>Open course →</Link>)}</div>
  </section>;
}

function isDenied(error: unknown) {
  return error instanceof TRPCClientError && ["FORBIDDEN", "UNAUTHORIZED"].includes(error.data?.code);
}

type Scope = { owner: string; key: string; version: typeof wastewaterVersion };
type Verified = { scope: Scope; book: Book; deny: () => void };
function Study({ api, scope, book, deny, learner }: Verified & { api: Client; learner: boolean }) {
  const result = useMemo(() => {
    const sources = book.suite.sources;
    try {
      for (const name of ["practiceAnswer", "start", "resume", "finish", "review", "tutor"] as const) {
        if (typeof api[name]?.mutate !== "function") throw new Error("Incomplete course transport");
      }
      return bindCourseSuite(courseSuiteRegistry, {
        owner: scope.owner, key: scope.key, metadata: book.suite,
        assessment: {
          practiceAnswer: (id, choice) => api.practiceAnswer.mutate({ ...scope, id, choice }),
          start: () => api.start.mutate(scope),
          resume: ticket => api.resume.mutate({ ...scope, ticket }),
          review: ticket => api.review.mutate({ ...scope, ticket }),
          finish: (ticket, answers) => api.finish.mutate({ ...scope, ticket, answers }),
        },
        tutor: async (reference, messages, signal) => {
          try { return await api.tutor.mutate({ ...scope, reference, messages }, { signal }); }
          catch (e) {
            if (isDenied(e)) deny();
            throw e;
          }
        },
      }, signedSplitDriver, {
        practice: { [sources.practice]: book.practice }, lessons: { [sources.lessons]: book.lessons },
        cards: { [sources.cards]: book.cards },
      });
    } catch { return null; }
  }, [api, scope, book, deny]);
  if (!result) return <p role="alert">This edition could not be verified. Reload to check its sources.</p>;
  return <Workspace learner={learner} binding={result} book={book} deny={deny} />;
}

function Workspace({ binding, book, deny, learner }: {
  learner: boolean;
  binding: BoundCourseSuite<SignedAuthority, SignedSession>;
  book: Book; deny: () => void;
}) {
  const { course, owner } = binding;
  const path = wastewaterPaths.find(p => p.key === course.key)!;
  const slot = [learner ? "echelon.study" : "echelon:review", course.key, course.version, encodeURIComponent(owner)].join(":");
  const { saved, session, save, warning } = useSignedSession(slot, book, course.exam.questions, deny, { mode: learner ? "paid" : "review" });
  const [, navigate] = useLocation();
  const search = useSearch();
  const tab = learner ? studyTab(search) : undefined;
  const page = tab ?? saved.page;
  useEffect(() => {
    if (tab && tab !== saved.page) save({ page: tab });
  }, [tab, saved.page, save]);
  function changePage(next: SuitePage) {
    save({ page: next });
    if (tab) {
      const query = new URLSearchParams(search);
      query.set("tab", next === "home" ? "notes" : next);
      navigate(`${wastewaterStudyHref(path.stream)}?${query}`, { replace: true });
    }
  }
  return <CourseFrame><section className="practice-screen-main">
    <CourseSuiteHost binding={binding} session={session} page={page} onPage={changePage}
      renderVisual={area => area === "1"
        ? <aside className="ww-benchmark" aria-label="Local guidance">
            <strong>Independent exam guidance and field practice</strong>
            <p>Check the current credential and exam requirements before applying. The issuing authority’s published requirements always take priority.</p>
            <details><summary>Check {path.state} sources</summary>
              {book.references.find(r => r.area === area)?.sources.map(s =>
                <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
            </details>
          </aside>
        : <WastewaterLessonDiagram key={area} area={area} stream={path.stream} />}
      answered={saved.seen.length} toolPrefix="ww-course" persistProgress={learner}
      flashcards={saved.flashcards} game={saved.game} onFlashcards={flashcards => save({ flashcards })}
      onGame={game => save({ game })} onPracticeSection={area => { session.changeModule(area); changePage("practice"); }}
      notice={<>
        {warning && <p role="status">{warning}</p>}
        {learner && page === "practice" && !saved.seen.length && <p className="ww-intro">
          Confirm an answer for feedback and AI Tutor.{" "}
          <button type="button" onClick={() => changePage("home")}>Explore {path.state} study notes</button>
        </p>}
        {(page === "home" || page === "mock") && <div className="ww-benchmark">
          <strong>Independent operator preparation</strong>
          <p>Technical chapters are shared across states. The local chapter covers credential scope. Echelon’s 100 questions, three hours and 70% target are study settings. Check the issuer’s rules for your exam.</p>
          {learner && <p>Practice, cards and game progress stay in this browser until you sign out or clear site data. Keep this tab open for your timed mock and its review.</p>}
          {page === "home" && <details><summary>Chapter references</summary>
            {book.references.map(r => <section key={r.area}>
              <h3>{book.lessons.find(l => l.area === r.area)?.title}</h3>
              {r.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
            </section>)}</details>}
        </div>}
      </>}
    />
  </section></CourseFrame>;
}

type Failure = "signed-out" | "pass" | "unavailable";

function AccessHelp({ path, reason, retry }: { path: WastewaterPath; reason: Failure; retry: () => void }) {
  const account = signInHref(openHref(path.stream, path.code, studyTab(useSearch())));
  const inventory = useOperatorInventory();
  const pass = listedWastewater(inventory, path.stream)
    && usCoursePassHref(wastewaterProductKey(path.stream), `country=US&state=${path.code}`);
  return <section className="ww-directory ww-access">
    <small>Wastewater {path.stream} · {path.state}</small>
    <h1>{reason === "signed-out" ? "Sign in to open your course"
      : reason === "pass" ? "Check your Study Pass" : "We couldn’t open your course"}</h1>
    <p role="alert">{reason === "signed-out"
      ? "Use the email you used at checkout. After you confirm the code, you’ll return to this edition."
      : reason === "pass"
      ? `We couldn’t verify an active wastewater ${path.stream} pass. Check that you’re using your checkout email. If you’re signed in to another account, sign out first. Expired or refunded passes no longer give access.`
      : "Check your connection and try again. You can still use the free study guide."}</p>
    <div className="ww-actions">
      {reason !== "unavailable" && <Link href={account}>{reason === "signed-out" ? "Sign in" : "Check my account"}</Link>}
      <button type="button" onClick={retry}>Try again</button>
      {pass && reason !== "unavailable" && <Link href={pass}>View pass options</Link>}
    </div>
  </section>;
}

function Edition({ path, reviewOwner }: { path: WastewaterPath; reviewOwner?: string }) {
  // The grade belongs to the public guide only. Never use it to scope a paid bank.
  const search = useSearch();
  const grades = new URLSearchParams(search).getAll("grade");
  const stream = `wastewater-${path.stream}`;
  const grade = grades.length !== 1 ? undefined
    : hasNYGuide(path.code, stream) ? nyGrade(stream, grades[0])?.grade
    : hasNeweaPractice(path.code, stream) ? neweaGrade(grades[0]) : undefined;
  const guide = new URLSearchParams({ state: path.code, stream });
  if (grade) guide.set("grade", grade);
  const utils = trpc.useUtils();
  const api = useMemo(() => utils.client.wastewaterCourse, [utils]);
  const [access, setAccess] = useState<Verified | Failure>();
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const hide = () => {
      controller.abort();
      flushSync(() => setAccess(undefined));
    };
    const reload = () => { hide(); setEpoch(n => n + 1); };
    const visibility = () => document.hidden ? hide() : reload();
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key === "manus-runtime-user-info") reload();
    };
    const unwatch = watchIdentityChanges(reload);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", reload);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);

    // Neither a saved slot nor the OAuth-only navbar tells us who owns a pass.
    // Keep the verified owner and paid packet out of the React Query cache.
    async function open() {
      let owner = reviewOwner;
      try {
        owner ??= (await api.identity.mutate(undefined, { signal })).owner;
        if (signal.aborted) return;
        if (!owner) return setAccess("unavailable");
        const scope: Scope = { key: path.key, owner, version: wastewaterVersion };
        const book = await api.open.mutate(scope, { signal });
        if (signal.aborted) return;
        if (book.owner !== owner || book.version !== scope.version || book.suite.key !== path.key) {
          setAccess("unavailable");
          return;
        }
        const deny = () => { if (!signal.aborted) setAccess("pass"); };
        setAccess({ scope, book, deny });
      } catch (error) {
        if (!signal.aborted) setAccess(isDenied(error) ? (owner ? "pass" : "signed-out") : "unavailable");
      }
    }
    if (!document.hidden) void open();
    return () => {
      controller.abort();
      unwatch();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [api, reviewOwner, path, epoch]);
  return <>
    <nav className="ww-review-links" aria-label="Course navigation">
      {reviewOwner ? <Link href={wastewaterReviewRoot}>← All editions</Link>
        : <Link href={openHref(path.stream, undefined, studyTab(search))}>← Change state</Link>}
      <Link href={`/us/courses?${guide}${reviewOwner ? "" : "#free-study"}`}>Free guide ↗</Link>
      {reviewOwner ? <span>Private review</span> : <Link href="/account">My account</Link>}
    </nav>
    {!access ? <p className="ww-directory" role="status">Verifying access to {path.title}…</p>
      : typeof access !== "string" ? <Study key={access.scope.owner} api={api} learner={!reviewOwner} {...access} />
      : reviewOwner ? <p className="ww-directory" role="alert">Review access could not be verified. Check your account and reload.</p>
      : <AccessHelp path={path} reason={access} retry={() => { setAccess(undefined); setEpoch(n => n + 1); }} />}
  </>;
}

function Review({ route }: { route: string }) {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: false });
  if (loading) return <p role="status">Checking access…</p>;
  if (!user || user.role !== "admin" || user.id == null) return <p className="ww-directory" role="alert">An administrator account is required to review these courses.</p>;
  if (route === wastewaterReviewRoot) return <Directory />;
  const path = wastewaterPaths.find(p => p.route === route);
  return path ? <Edition key={path.key + ":" + user.id} path={path} reviewOwner={String(user.id)} /> : <p role="alert">Unknown wastewater course.</p>;
}

export default function WastewaterCourse() {
  const [location] = useLocation();
  const route = location.replace(/\/$/, "");
  const states = new URLSearchParams(useSearch()).getAll("state");
  const stream = wastewaterStreams.find(s => wastewaterStudyHref(s) === route);
  const path = stream && states.length === 1 && wastewaterEdition(stream, states[0]);
  usePageMeta({
    title: path ? path.title : stream ? wastewaterPassName(stream) : "Wastewater course review",
    description: "Independent wastewater operator preparation with state guidance, practice questions and timed mock exams.",
    noindex: true, locale: "en",
  });
  if (!stream) return <Review route={route} />;
  return path ? <Edition key={path.key} path={path} /> : <Directory key={stream} stream={stream} invalid={states.length > 0} />;
}
