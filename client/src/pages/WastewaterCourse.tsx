import NYPracticeLink from "@/components/NYPracticeLink";
import { nySelection } from "@shared/nyGradePractice";
import { nyExamProfile, nyMockVersion, type NYExamProfile } from "@shared/nyExamPrep";
import { treatmentMockProfile, treatmentMockProfiles, treatmentMockVersion, type TreatmentMockProfile } from "@shared/treatmentGradeMock";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { TRPCClientError } from "@trpc/client";
import { Link, useLocation, useSearch } from "wouter";
import { hasNeweaPractice, neweaGrade } from "@/lib/newea";
import { hasNYGuide, nyGrade, nyGradeGroups } from "@/lib/nyWastewaterGuide";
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
type GradeSelection = { profile?: NYExamProfile; treatment?: TreatmentMockProfile };
function Study({ api, scope, book, deny, learner, profile, treatment }: Verified & GradeSelection & {
  api: Client; learner: boolean;
}) {
  const result = useMemo(() => {
    const sources = book.suite.sources;
    const examScope = profile ? { ...scope, nyMock: { version: nyMockVersion, grade: profile.grade } as const }
      : treatment ? { ...scope, treatmentMock: { version: treatmentMockVersion, grade: treatment.grade } as const }
      : scope;
    try {
      for (const name of ["practiceAnswer", "start", "resume", "finish", "review", "tutor"] as const) {
        if (typeof api[name]?.mutate !== "function") throw new Error("Incomplete course transport");
      }
      return bindCourseSuite(courseSuiteRegistry, {
        owner: scope.owner, key: scope.key, metadata: book.suite,
        assessment: {
          practiceAnswer: (id, choice) => api.practiceAnswer.mutate({ ...scope, id, choice }),
          start: () => api.start.mutate(examScope),
          resume: ticket => api.resume.mutate({ ...examScope, ticket }),
          review: ticket => api.review.mutate({ ...examScope, ticket }),
          finish: (ticket, answers) => api.finish.mutate({ ...examScope, ticket, answers }),
        },
        tutor: async (reference, messages, signal) => {
          try { return await api.tutor.mutate({ ...(reference.kind === "review" ? examScope : scope), reference, messages }, { signal }); }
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
  }, [api, scope, book, deny, profile, treatment]);
  if (!result) return <p role="alert">This edition could not be verified. Reload to check its sources.</p>;
  return <Workspace profile={profile} treatment={treatment} learner={learner} binding={result} book={book} deny={deny} />;
}

// A grade owns only its tab-local timed draft and receipt. Switching grades
// cannot overwrite a general mock or reset shared study progress.
function GradeDraft({ slot, book, deny, questions, children }: {
  questions: number;
  slot: string; book: Book; deny: () => void;
  children: (session: SignedSession, warning: string) => ReactNode;
}) {
  const { session, warning } = useSignedSession(slot, book, questions, deny, { mode: "review" });
  return children(session, warning);
}

function TreatmentSettings({ path, selected, choose, invalid, ready }: {
  path: WastewaterPath; selected?: TreatmentMockProfile; choose: (grade: string) => void;
  invalid: boolean; ready: boolean;
}) {
  const options = treatmentMockProfiles(path.key);
  return <section className="ww-benchmark ww-mock-settings" aria-label={path.state + " study settings"}>
    <label>{path.state} practice exam
      <select value={invalid ? "unavailable" : selected?.grade ?? ""} onChange={e => choose(e.target.value)}
        aria-invalid={invalid} aria-describedby="ww-treatment-guidance">
        {invalid && <option disabled value="unavailable">Choose an exam</option>}
        <option value="">General practice</option>
        {ready && options.map(p => <option key={p.grade} value={p.grade}>{p.label}</option>)}
      </select>
    </label>
    <p id="ww-treatment-guidance" role={invalid ? "alert" : undefined}>
      {!ready ? "Grade exams are unavailable in this course version. Reload or choose general practice."
        : invalid ? "This grade is unavailable. Choose an exam above."
        : path.code === "MA" ? "Grades 1–4 cover municipal treatment. Grades 5C and 6C include industrial treatment."
        : "Choose Class 5A if it matches your approval. For other classes, choose general practice."}
    </p>
    {selected && <p><strong>Pass mark {selected.passPercent}% · At least {Math.ceil(selected.questions * selected.passPercent / 100)} correct out of {selected.questions}</strong></p>}
    {!invalid && <p>Keep this tab open. Each exam saves separately and the timer keeps running when you switch.</p>}
    {selected &&
      <details><summary>See practice topic counts</summary>
        <ul>{selected.topics.map(t => <li key={t.area}>{t.area} · {t.count}</li>)}</ul>
      </details>}
  </section>;
}

function Workspace({ binding, book, deny, learner, profile, treatment }: GradeSelection & {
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
  const hasTreatmentGrades = treatmentMockProfiles(path.key).length > 0;
  const requested = hasTreatmentGrades && new URLSearchParams(search).has("grade");
  const invalid = requested && !treatment;
  const mockFormat = invalid ? null : treatment ?? profile;
  const tab = (learner || hasTreatmentGrades ? studyTab(search) : undefined) ?? (requested ? "mock" : undefined);
  const page = tab ?? saved.page;
  useEffect(() => {
    if (tab && tab !== saved.page) save({ page: tab });
  }, [tab, saved.page, save]);
  function changePage(next: SuitePage) {
    save({ page: next });
    if (tab) {
      const query = new URLSearchParams(search);
      query.set("tab", next === "home" ? "notes" : next);
      navigate(`${learner ? wastewaterStudyHref(path.stream) : path.route}?${query}`, { replace: true });
    }
  }
  const stream = `wastewater-${path.stream}` as const;
  const ny = path.code === "NY" && book.nyMockVersion === nyMockVersion;
  const [topic, setTopic] = useState("all");
  const topics = profile && book.nyPractice?.[profile.track];
  const focused = topics?.filter(q => topic === "all" || (topic === "math" ? q.math : String(q.section) === topic));
  const practiceFocus = page === "practice" && focused?.length ? new Set(focused.map(q => q.id)) : undefined;
  function chooseGrade(grade: string) {
    setTopic("all");
    const query = new URLSearchParams();
    if (learner) query.set("state", path.code);
    query.set("tab", page);
    if (grade) query.set("grade", grade);
    navigate((learner ? wastewaterStudyHref(path.stream) : path.route) + "?" + query);
  }
  const practiceArea = page === "mock" && profile && topics?.length ? (area: string) => {
    const section = profile.topics.findIndex(t => t.area === area);
    if (section < 0 || !topics.some(t => t.section === section)) return;
    setTopic(String(section));
    changePage("practice");
  } : undefined;
  const renderTools = (current: SignedSession, gradeWarning?: string) =>
    <CourseSuiteHost binding={binding} mockFormat={mockFormat} session={{ ...current, practiceFocus, practiceArea }} page={page} onPage={changePage}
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
      onGame={game => save({ game })} onPracticeSection={area => {
        session.changeModule(area);
        if (profile) setTopic("chapters");
        changePage("practice");
      }}
      notice={<>
        {warning && <p role="status">{warning}</p>}
        {gradeWarning && <p role="status">{gradeWarning}</p>}
        {hasTreatmentGrades && page === "mock" && <TreatmentSettings path={path} selected={treatment}
          choose={chooseGrade} invalid={invalid} ready={book.treatmentMockVersion === treatmentMockVersion} />}
        {ny && (page === "mock" || page === "practice") && <section className="ww-benchmark ww-mock-settings" aria-label="New York study settings">
          <label>{page === "mock" ? "New York practice exam" : "New York practice grade"}
            <select value={profile?.grade ?? ""} onChange={e => chooseGrade(e.target.value)}>
              <option value="">General {path.stream} practice</option>
              {nyGradeGroups(stream).map(group => <optgroup key={group.label} label={group.label}>
                {group.grades.map(g => <option value={g.grade} key={g.grade}>Grade {g.grade} · {group.label}</option>)}
              </optgroup>)}
            </select>
          </label>
          {new URLSearchParams(search).has("grade") && !profile && <p role="alert">That grade is unavailable. Choose your approved grade above.</p>}
          {page === "practice" && profile && <NYPracticeLink selection={nySelection(stream, profile.grade)!} />}
          {page === "practice" && topics?.length && profile ? <label>Practice focus
            <select value={topic} onChange={e => setTopic(e.target.value)}>
              <option value="all">All grade topics ({topics.length})</option>
              {profile.topics.map(({ area }, i) => <option value={i} key={area}>
                {area} ({topics.filter(q => q.section === i).length})
              </option>)}
              <option value="math">Calculations only ({topics.filter(q => q.math).length})</option>
              <option value="chapters">Browse all chapters, including New York rules</option>
            </select>
          </label> : null}
          {page === "mock" && profile && <>
            <p><strong>Grade {profile.grade} · {profile.math} calculations in 100 {profile.unscored ? "scored " : ""}questions</strong></p>
            <p>The scored questions follow the topic counts in the WPI study outline linked by NYWEA.
              {path.stream === "collection" ? " Collection certification is voluntary." : " Keep the A suffix for activated sludge."}
              {" "}Your actual exam may differ. Three hours and 70% are practice settings.</p>
            <details><summary>See topic counts</summary>
              <ul>{profile.topics.map(t => <li key={t.area}>{t.area} · {t.count}</li>)}</ul>
              <a href={nyGrade(stream, profile.grade)?.outline} target="_blank" rel="noopener noreferrer">Read the Grade {profile.grade} reference (PDF)</a>
            </details>
          </>}
          {page === "mock" && <p>Each grade has a separate attempt in this tab. Switching grades keeps the timer running.</p>}
        </section>}
        {learner && page === "practice" && !saved.seen.length && <p className="ww-intro">
          Confirm an answer for feedback and AI Tutor.{" "}
          <button type="button" onClick={() => changePage("home")}>Explore {path.state} study notes</button>
        </p>}
        {(page === "home" || (page === "mock" && !hasTreatmentGrades && !profile)) && <div className="ww-benchmark">
          <strong>Independent operator preparation</strong>
          <p>Technical chapters are shared across states. The local chapter covers credential scope.{" "}
            {mockFormat === undefined && "Echelon’s general mock has 100 questions, a three-hour timer and a 70% target. "}
            Check the issuer’s rules for your exam.</p>
          {learner && <p>Practice, cards and game progress stay in this browser until you sign out or clear site data. Keep this tab open for your timed mock and its review.</p>}
          {page === "home" && <details><summary>Chapter references</summary>
            {book.references.map(r => <section key={r.area}>
              <h3>{book.lessons.find(l => l.area === r.area)?.title}</h3>
              {r.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
            </section>)}</details>}
        </div>}
      </>}
    />;
  const gradeSlot = mockFormat && page === "mock"
    ? [slot, treatment ? treatmentMockVersion : nyMockVersion, mockFormat.grade].join(":") : undefined;
  return <CourseFrame><section className="practice-screen-main">
    {gradeSlot && mockFormat ? <GradeDraft questions={mockFormat.questions} key={gradeSlot} slot={gradeSlot} book={book} deny={deny}>{renderTools}</GradeDraft> : renderTools(session)}
  </section></CourseFrame>;
}

type Failure = "signed-out" | "pass" | "unavailable";

function AccessHelp({ path, reason, retry }: { path: WastewaterPath; reason: Failure; retry: () => void }) {
  const search = useSearch();
  const grades = new URLSearchParams(search).getAll("grade");
  const profile = path.code === "NY" && grades.length === 1 ? nyExamProfile("wastewater-" + path.stream, grades[0]) : undefined;
  const treatment = grades.length === 1 ? treatmentMockProfile(path.key, grades[0]) : undefined;
  const requested = profile ?? treatment;
  const tab = studyTab(search) ?? (treatment ? "mock" : undefined);
  const account = signInHref(openHref(path.stream, path.code, tab) + (requested ? "&grade=" + requested.grade : ""));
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
    {treatment && pass && reason !== "unavailable" && <p>Buying a pass? Open Mock Exam after checkout and choose {treatment.label}.</p>}
    {grades.length > 0 && !treatment && treatmentMockProfiles(path.key).length > 0 &&
      <p>This grade link is unavailable. Choose your exam in the Mock Exam tab after signing in.</p>}
    <div className="ww-actions">
      {reason !== "unavailable" && <Link href={account}>{reason === "signed-out" ? "Sign in" : "Check my account"}</Link>}
      <button type="button" onClick={retry}>Try again</button>
      {pass && reason !== "unavailable" && <Link href={pass}>View pass options</Link>}
    </div>
  </section>;
}

function Edition({ path, reviewOwner }: { path: WastewaterPath; reviewOwner?: string }) {
  // A grade selects study materials within one stream. It never selects an entitlement.
  const search = useSearch();
  const grades = new URLSearchParams(search).getAll("grade");
  const stream = `wastewater-${path.stream}`;
  const grade = grades.length !== 1 ? undefined
    : hasNYGuide(path.code, stream) ? nyGrade(stream, grades[0])?.grade
    : hasNeweaPractice(path.code, stream) ? neweaGrade(grades[0]) : undefined;
  const profile = useMemo(() => path.code === "NY" ? nyExamProfile(stream, grade) : undefined, [path.code, stream, grade]);
  const treatment = grades.length === 1 ? treatmentMockProfile(path.key, grades[0]) : undefined;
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
      : typeof access !== "string" ? <Study key={access.scope.owner} api={api} learner={!reviewOwner}
        profile={access.book.nyMockVersion === nyMockVersion ? profile : undefined}
        treatment={access.book.treatmentMockVersion === treatmentMockVersion ? treatment : undefined} {...access} />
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
