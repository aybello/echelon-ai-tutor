import { useEffect, useMemo, useState } from "react";
import { TRPCClientError } from "@trpc/client";
import { Link, useLocation, useSearch } from "wouter";
import { hasNeweaPractice, neweaGrade } from "@/lib/newea";
import { hasNYGuide, nyGrade } from "@/lib/nyWastewaterGuide";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { CourseFrame } from "@/components/MachinistCoursePresentation";
import { bindCourseSuite, CourseSuiteHost, type BoundCourseSuite } from "@/courseSuite/CourseSuiteHost";
import { signedSplitDriver, type SignedAuthority, type SignedSession } from "@/courseSuite/SignedAssessments";
import { useSignedSession } from "@/courseSuite/useSignedSession";
import { courseSuiteRegistry } from "@shared/courseSuite";
import { wastewaterPaths, wastewaterReviewRoot, wastewaterVersion, type WastewaterPath } from "@shared/wastewaterPaths";
import WastewaterLessonDiagram from "@/components/WastewaterLessonDiagram";
import "./WastewaterCourse.css";

type Client = ReturnType<typeof trpc.useUtils>["client"]["wastewaterCourse"];
type Book = Awaited<ReturnType<Client["open"]["mutate"]>>;

function Directory() {
  const [filter, setFilter] = useState("");
  const paths = wastewaterPaths.filter(p => p.title.toLowerCase().includes(filter.trim().toLowerCase()));
  return <main className="ww-directory">
    <small>ECHELON INSTITUTE · COURSE REVIEW</small>
    <h1>Wastewater operator courses</h1>
    <p>Each edition pairs a local chapter with ten shared technical chapters. Review the local credential, practice questions and supporting references before release.</p>
    <label>Find a state or stream<input type="search" value={filter} placeholder="Maryland or collection" onChange={e => setFilter(e.target.value)} /></label>
    <p role="status">{paths.length} of {wastewaterPaths.length} editions</p>
    <div className="ww-editions">{paths.map(p => <Link key={p.key} href={p.route}>
      <span>{p.code} · {p.stream}</span><strong>{p.state}</strong>Open course →</Link>)}</div>
  </main>;
}

type Scope = { owner: string; key: string; version: typeof wastewaterVersion };
function Study({ api, scope, book, deny }: { api: Client; scope: Scope; book: Book; deny: () => void }) {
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
            if (e instanceof TRPCClientError && ["FORBIDDEN", "UNAUTHORIZED"].includes(e.data?.code)) deny();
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
  return <Workspace binding={result} book={book} deny={deny} />;
}

function Workspace({ binding, book, deny }: {
  binding: BoundCourseSuite<SignedAuthority, SignedSession>;
  book: Book; deny: () => void;
}) {
  const { course, owner } = binding;
  const path = wastewaterPaths.find(p => p.key === course.key)!;
  const slot = ["echelon", "review", course.key, course.version, encodeURIComponent(owner)].join(":");
  const { saved, session, save, warning } = useSignedSession(slot, book, course.exam.questions, deny);
  return <CourseFrame><main className="practice-screen-main">
    <CourseSuiteHost binding={binding} session={session} page={saved.page} onPage={page => save({ page })}
      renderVisual={area => <WastewaterLessonDiagram key={area} area={area} stream={path.stream} />}
      answered={saved.seen.length} toolPrefix="ww-course"
      flashcards={saved.flashcards} game={saved.game} onFlashcards={flashcards => save({ flashcards })}
      onGame={game => save({ game })} onPracticeSection={area => { session.changeModule(area); save({ page: "practice" }); }}
      notice={<>
        {warning && <p role="status">{warning}</p>}
        {(saved.page === "home" || saved.page === "mock") && <div className="ww-benchmark">
          <strong>Independent operator preparation</strong>
          <p>Technical chapters are shared across states. The local chapter covers credential scope. Echelon’s 100 questions, three hours and 70% target are study settings. Check the issuer’s rules for your exam.</p>
          {saved.page === "home" && <details><summary>Chapter references</summary>
            {book.references.map(r => <section key={r.area}>
              <h3>{book.lessons.find(l => l.area === r.area)?.title}</h3>
              {r.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
            </section>)}</details>}
        </div>}
      </>}
    />
  </main></CourseFrame>;
}

function Edition({ path, owner }: { path: WastewaterPath; owner: string }) {
  // The grade belongs to the public guide only. Never use it to scope the review bank.
  const grades = new URLSearchParams(useSearch()).getAll("grade");
  const stream = `wastewater-${path.stream}`;
  const grade = grades.length !== 1 ? undefined
    : hasNYGuide(path.code, stream) ? nyGrade(stream, grades[0])?.grade
    : hasNeweaPractice(path.code, stream) ? neweaGrade(grades[0]) : undefined;
  const guide = new URLSearchParams({ state: path.code, stream });
  if (grade) guide.set("grade", grade);
  const utils = trpc.useUtils();
  const api = useMemo(() => utils.client.wastewaterCourse, [utils]);
  const scope = useMemo<Scope>(() => ({ key: path.key, owner, version: wastewaterVersion }), [path, owner]);
  const [book, setBook] = useState<Book>();
  const [failed, setFailed] = useState(false);
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    function reload() { setBook(undefined); setFailed(false); setEpoch(n => n + 1); }
    function hide() { controller.abort(); setBook(undefined); }
    function visibility() { if (document.hidden) hide(); else reload(); }
    function identity(e: StorageEvent) { if (e.key === null || e.key === "manus-runtime-user-info") reload(); }
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", reload);
    window.addEventListener("storage", identity);
    document.addEventListener("visibilitychange", visibility);
    if (!document.hidden) {
      api.open.mutate(scope, { signal: controller.signal }).then(value => {
        if (controller.signal.aborted) return;
        if (value.owner !== owner || value.version !== scope.version || value.suite.key !== path.key) setFailed(true);
        else setBook(value);
      }, () => { if (!controller.signal.aborted) setFailed(true); });
    }
    return () => {
      controller.abort();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("storage", identity);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [api, scope, owner, path, epoch]);
  return <>
    <div className="ww-review-links">
      <Link href={wastewaterReviewRoot}>← All editions</Link>
      <Link href={`/us/courses?${guide}`}>Free guide ↗</Link>
    </div>
    {failed ? <p className="ww-directory" role="alert">Review access could not be verified. Check your account and reload.</p>
      : book ? <Study api={api} scope={scope} book={book} deny={() => { setFailed(true); setBook(undefined); }} />
        : <p className="ww-directory" role="status">Verifying access to {path.title}…</p>}
  </>;
}

export default function WastewaterCourse() {
  const [location] = useLocation();
  const { user, loading } = useAuth({ redirectOnUnauthenticated: false });
  if (loading) return <p role="status">Checking access…</p>;
  if (!user || user.role !== "admin" || user.id == null) return <p className="ww-directory" role="alert">An administrator account is required to review these courses.</p>;
  const route = location.replace(/\/$/, "");
  if (route === wastewaterReviewRoot) return <Directory />;
  const path = wastewaterPaths.find(p => p.route === route);
  return path ? <Edition key={path.key + ":" + user.id} path={path} owner={String(user.id)} /> : <p role="alert">Unknown wastewater course.</p>;
}
