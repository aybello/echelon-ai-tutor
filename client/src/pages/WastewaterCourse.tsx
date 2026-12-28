import { editionReturn } from "@shared/wastewaterStudyGrade";
import { Waves } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { labLink, wastewaterUnit } from "@/lib/processLabLinks";
import NewHampshireWritten, { createWrittenDraft, type WrittenDraft } from "@/components/NewHampshireWritten";
import { editionMockGuidance } from "@/lib/usMockGuidance";
import NYPracticeLink from "@/components/NYPracticeLink";
import { nySelection } from "@shared/nyGradePractice";
import { nyExamProfile, nyMockVersion, type NYExamProfile } from "@shared/nyExamPrep";
import { treatmentMockProfile, treatmentMockProfiles, treatmentMockVersion, type TreatmentMockProfile } from "@shared/treatmentGradeMock";
import { outlineMockProfile, outlineMockProfiles, outlineMockVersion, type OutlineGradeProfile } from "@shared/outlineGradeMock";
import { sdExamGuide, sdGeneral, sdMockProfile, sdMockProfiles, sdMockVersion, type SDMockProfile } from "@shared/sdWastewaterMock";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { TRPCClientError } from "@trpc/client";
import { Link, useLocation, useSearch } from "wouter";
import { hasNeweaPractice, neweaGrade } from "@/lib/newea";
import { nyStudyReturn } from "@/lib/usGradeLinks";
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
import { signInHref, usCoursePassHref, wastewaterStudyGrade } from "@shared/funnelNavigation";
import { wastewaterEdition, wastewaterPaths, wastewaterPassName, wastewaterProductKey, wastewaterReviewRoot, wastewaterStreams,
  wastewaterStudyHref, wastewaterVersion, type WastewaterPath, type WastewaterStream } from "@shared/wastewaterPaths";
import WastewaterLessonDiagram from "@/components/WastewaterLessonDiagram";
import CollectionStudyCases from "@/components/CollectionStudyCases";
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
      <small>Wastewater {stream}</small>
      <h1>Choose your state</h1>
      <p>Choose where you’re taking your exam. Your course includes all {editions.length} states, and your progress is saved separately for each one.</p>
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
type Verified = { written?: WrittenDraft; scope: Scope; book: Book; deny: () => void };
type GradeSelection = { links: ReactNode; profile?: NYExamProfile; treatment?: TreatmentMockProfile; sd?: SDMockProfile; outline?: OutlineGradeProfile };
function Study({ api, scope, book, written, deny, learner, links, profile, treatment, outline }: Verified & GradeSelection & {
  api: Client; learner: boolean;
}) {
  const slot = [learner ? "echelon.study" : "echelon:review", scope.key, scope.version, encodeURIComponent(scope.owner)].join(":");
  const base = useSignedSession(slot, book, book.suite.exam.questions, deny, { mode: learner ? "paid" : "review" });
  const grades = new URLSearchParams(useSearch()).getAll("grade");
  // On an ungraded South Dakota link, preserve a legacy draft or receipt in
  // this tab. Otherwise offer the full exam. Explicit choices always win.
  // Show expiry when the learner checks a general attempt. On the next
  // visit, that expired marker must no longer hide an active full mock.
  const [expiredAtOpen] = useState(() => base.saved.mock?.kind === "expired" ? base.saved.mock : null);
  const legacy = (base.saved.mock && base.saved.mock !== expiredAtOpen) || base.saved.startOperation?.pending;
  const sd = book.sdMockVersion !== sdMockVersion ? undefined
    : sdMockProfile(scope.key, grades.length === 1 ? grades[0] : !grades.length && !legacy ? "all" : undefined);
  const result = useMemo(() => {
    const sources = book.suite.sources;
    const examScope = profile ? { ...scope, nyMock: { version: nyMockVersion, grade: profile.grade } as const }
      : sd ? { ...scope, sdMock: { version: sdMockVersion, grade: sd.grade } as const }
      : outline ? { ...scope, outlineMock: { version: outlineMockVersion, grade: outline.grade } as const }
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
          resume: (ticket, device) => api.resume.mutate({ ...examScope, ticket, device }),
          ...(learner && book.transferEnabled ? {
            saveTransfer: progress => api.saveTransfer.mutate({ ...examScope, ...progress }),
            claimTransfer: device => api.claimTransfer.mutate({ ...examScope, device }),
          } satisfies Partial<SignedAuthority> : {}),
          review: ticket => api.review.mutate({ ...examScope, ticket, workedReview: true }),
          finish: (ticket, answers, device) => api.finish.mutate({ ...examScope, ticket, answers, device, workedReview: true }),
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
  }, [api, scope, book, deny, profile, treatment, outline, sd, learner]);
  if (!result) return <>{links}<p role="alert">This edition could not be verified. Reload to check its sources.</p></>;
  return <Workspace links={links} written={written} profile={profile} treatment={treatment} outline={outline} sd={sd} slot={slot} base={base}
    learner={learner} binding={result} book={book} deny={deny} />;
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

function RegionalSettings({ path, selected, choose, invalid, ready }: {
  path: WastewaterPath; selected?: TreatmentMockProfile | SDMockProfile | OutlineGradeProfile; choose: (grade: string) => void;
  invalid: boolean; ready: boolean;
}) {
  const sd = path.code === "SD";
  const tn = path.code === "TN";
  const options = sd ? sdMockProfiles(path.key) : [...treatmentMockProfiles(path.key), ...outlineMockProfiles(path.key)];
  const general = sd ? "general" : "";
  const scored = selected && selected.questions - ("unscored" in selected ? selected.unscored : 0);
  const classI = sd && path.stream === "treatment" && (selected?.grade === "I" || selected?.grade === "all");
  const gradeHelp = !ready ? "Grade exams are unavailable in this course version. Reload or choose general practice."
    : invalid ? "This grade is unavailable. Choose an exam above."
    : path.code === "MA" && path.stream === "treatment" ? "Grades 1–4 cover municipal treatment. Grades 5C and 6C include industrial treatment."
    : path.code === "MD" ? "Choose Class 5A if it matches your approval. For other classes, choose general practice. Maryland requires 69.5%. The three-hour timer is for practice."
    : tn && selected ? "TDEC links this grade to a WPI outline with up to 10 unscored questions. This mock includes all 10. The three-hour timer is for practice. Tennessee scales exam scores."
    : tn ? "Choose Grade I, II, III or IV for a timed mock with grade-specific topics and calculations. Biological/Natural System has a separate outline."
    : path.code === "WY" && selected ? "This mock uses the April 2023 ABC outline linked by DEQ and all 10 possible unscored questions. Three hours and 70% are practice settings. Confirm your exam version with DEQ."
    : path.code === "WY" ? "Choose your level to follow the DEQ study outline. Lagoon System has a separate exam."
    : hasNeweaPractice(path.code, "wastewater-" + path.stream) ? "NEWEA offers voluntary regional collection certification. Each exam has 100 multiple-choice questions and a 70% minimum. Three hours is a practice setting."
    : !selected ? "Original practice form. Choose a class for the full exam."
    : selected.grade === "SP" ? "Ponds only. Use this for the Small Wastewater System exam."
    : classI ? "DANR lists two lengths for Class I treatment. Check your exam notice."
    : "Each exam saves separately in this tab.";
  return <section className="ww-benchmark ww-mock-settings" aria-label={path.state + " study settings"}>
    <label>{path.state} practice exam
      <select value={invalid ? "unavailable" : selected?.grade ?? general} onChange={e => choose(e.target.value)}
        aria-invalid={invalid} aria-describedby="ww-treatment-guidance">
        {invalid && <option disabled value="unavailable">Choose an exam</option>}
        {!sd && <option value="">General practice</option>}
        {ready && options.map(p => <option key={p.grade} value={p.grade}>{p.label}</option>)}
        {sd && <option value={general}>General practice · 100 scored</option>}
      </select>
    </label>
    <p id="ww-treatment-guidance" role={invalid ? "alert" : undefined}>
      {gradeHelp}
    </p>
    {selected && "additionalPractice" in selected && selected.additionalPractice &&
      <p>NEWEA’s Grade III weights total 99%. One additional scored practice question comes from a randomly selected topic.</p>}
    {selected && scored && <p><strong>{"outlineUrl" in selected ? "Practice target" : sd ? "Pass with" : "Pass mark " + selected.passPercent + "% · At least"} {Math.ceil(scored * selected.passPercent / 100)} correct out of {scored}</strong></p>}
    {!invalid && !sd && <p>Keep this tab open. Each exam saves separately and the timer keeps running when you switch.</p>}
    {selected &&
      <details><summary>{sd ? "Timing and scored topics" : "See practice topic counts"}</summary>
        {sd && <>
          <p>Keep this tab open. Each mock has its own timer. DANR allows three hours for the entire session, even if you take more than one exam.</p>
          {classI && <p>Question 18 lists 100 questions for Class I treatment. This mock follows question 6 with 100 scored and 10 hidden trial questions. General practice offers 100 questions without trial items.</p>}
          <a href={sdExamGuide} target="_blank" rel="noopener noreferrer">Read the South Dakota certification guide (PDF)</a>
          <p>Echelon’s practice mix</p>
        </>}
        {"math" in selected && <p>Includes {selected.math} calculations in the {scored} scored questions.</p>}
        <ul>{selected.topics.map(t => <li key={t.area}>{t.area} · {t.count}
          {"math" in t && t.math !== undefined && ` (${t.math} calculation${t.math === 1 ? "" : "s"})`}</li>)}</ul>
        {"outlineUrl" in selected && selected.outlineUrl &&
          <a href={selected.outlineUrl} target="_blank" rel="noopener noreferrer">Read the {selected.label} outline (PDF)</a>}
      </details>}
  </section>;
}

function Workspace({ binding, book, written, deny, learner, links, profile, treatment, outline, sd, base, slot }: GradeSelection & {
  learner: boolean;
  written?: WrittenDraft; slot: string; base: ReturnType<typeof useSignedSession>;
  binding: BoundCourseSuite<SignedAuthority, SignedSession>;
  book: Book; deny: () => void;
}) {
  const t = useT();
  const { course } = binding;
  const path = wastewaterPaths.find(p => p.key === course.key)!;
  const { saved, session, save, warning } = base;
  const [, navigate] = useLocation();
  const search = useSearch();
  const hasOutline = outlineMockProfiles(path.key).length > 0;
  const hasGrades = path.code === "SD" || hasOutline || treatmentMockProfiles(path.key).length > 0;
  const grades = new URLSearchParams(search).getAll("grade");
  const requested = hasGrades && grades.length > 0;
  // New York grades can also select untimed study. An invalid grade must
  // neither change the requested tab nor open an unrelated general mock.
  const invalidNY = path.code === "NY" && grades.length > 0 && !profile;
  const invalid = invalidNY || (requested && !treatment && !outline && !sd && !(grades.length === 1 && sdGeneral(path.key, grades[0])));
  const mockFormat = invalid ? null : sd ?? treatment ?? outline ?? profile;
  // Existing NEWEA links can select a free guide without selecting a tab.
  const guideGrade = hasNeweaPractice(path.code, "wastewater-" + path.stream);
  const tab = (learner || hasGrades ? studyTab(search) : undefined) ?? (requested && !guideGrade ? "mock" : undefined);
  const page = tab ?? saved.page;
  useLayoutEffect(() => {
    if (written && (page !== "mock" || saved.mock)) {
      written.grades.clear();
      written.index = 0;
      written.expanded = false;
    }
  }, [written, page, saved.mock]);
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
  const labContext = new URLSearchParams({
    country: "US", state: path.code, stream, course: wastewaterProductKey(path.stream),
  });
  // Only an explicit learner selection follows the lesson. A default form,
  // saved draft or review preview does not select a grade on the return trip.
  const labGrade = learner && grades.length === 1 && wastewaterStudyGrade(path, grades[0]);
  if (labGrade) labContext.set("editionGrade", labGrade);
  const ny = path.code === "NY" && book.nyMockVersion === nyMockVersion;
  const topics = profile && book.nyPractice?.[profile.track];
  // The signed session keeps this filter in this tab, scoped to the verified owner and edition.
  const restored = profile && saved.practiceTopic?.grade === profile.grade ? saved.practiceTopic.topic : undefined;
  const topic = restored && (restored === "chapters" || topics?.some(q =>
    restored === "math" ? q.math : String(q.section) === restored)) ? restored : "all";
  const practiceFocusLabel = topic === "math" ? "Calculations only" : profile?.topics[Number(topic)]?.area;
  function setTopic(next: string) {
    save({
      practiceTopic: profile && next !== "all" ? { grade: profile.grade, topic: next } : undefined,
      calculationModule: undefined,
    });
  }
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
  } : page === "mock" && sd && sd.grade !== "SP" ? (area: string) => {
    const unit = sd.topics.find(t => t.area === area)?.unit;
    const chapter = unit && book.practice.find(q => q.id.startsWith(path.key + "." + unit + ".practice."))?.area;
    if (!chapter) return;
    session.changeModule(chapter);
    changePage("practice");
  } : undefined;
  function practiceSection(area: string) {
    session.changeModule(area);
    if (profile) setTopic("chapters");
    changePage("practice");
  }
  const mockGuidance = page === "mock" && editionMockGuidance(path.code, path.stream);
  const gradeLabel = profile ? "Grade " + profile.grade : page === "mock" ? (sd ?? treatment ?? outline)?.label : undefined;
  const gradeSelector = (ny || invalidNY) && (
    <label>{page === "mock" ? "New York practice exam" : "New York practice grade"}
      <select value={invalidNY ? "unavailable" : profile?.grade ?? ""} onChange={e => chooseGrade(e.target.value)}
        aria-invalid={invalidNY} aria-describedby={invalidNY ? "ny-grade-warning" : undefined}>
        {invalidNY && <option disabled value="unavailable">Choose a grade</option>}
        <option value="">General {path.stream} practice</option>
        {ny && nyGradeGroups(stream).map(group => <optgroup key={group.label} label={group.label}>
          {group.grades.map(g => <option value={g.grade} key={g.grade}>Grade {g.grade} · {group.label}</option>)}
        </optgroup>)}
      </select>
    </label>
  );
  const invalidGradeNotice = invalidNY && <p id="ny-grade-warning" role="alert">{ny
    ? "That grade is unavailable. Choose your approved grade or general practice."
    : "Grade exams are unavailable. Reload to try again or choose general practice."}</p>;
  const practiceFilters = (ny || invalidNY) && <div className="ww-practice-filters">
    {gradeSelector}
    {topics?.length && profile ? <label>Practice focus
      <select value={topic} onChange={e => setTopic(e.target.value)}>
        <option value="all">All grade topics ({topics.length})</option>
        {profile.topics.map(({ area }, i) => <option value={i} key={area}>
          {area} ({topics.filter(q => q.section === i).length})
        </option>)}
        <option value="math">Calculations only ({topics.filter(q => q.math).length})</option>
        <option value="chapters">Browse all chapters, including New York rules</option>
      </select>
    </label> : null}
    {profile && <NYPracticeLink selection={nySelection(stream, profile.grade)!} />}
  </div>;
  const practiceLinks = learner && !saved.seen.length &&
    <button type="button" onClick={() => changePage("home")}>Explore {path.state} study notes</button>;
  const courseInfo = (page === "home" || (page === "mock" && !hasGrades && !profile && !invalidNY)) && <div className="ww-benchmark">
    <strong>About this exam</strong>
    {mockGuidance && <p>{mockGuidance}</p>}
    <p>Technical chapters are shared across states. The local chapter covers credential scope.{" "}
      {mockFormat === undefined && "Echelon’s general mock has 100 questions, a three-hour timer and a 70% target. "}
      Check the issuer’s rules for your exam.</p>
    {path.code === "WA" && path.stream === "collection" && <p>
      Washington’s voluntary WWCPA collection program requires at least 70% on each required module.
      Specialist IV also includes an oral exam. Your combined practice score does not assess those requirements.{" "}
      <a href="https://www.wastewatercpa.com/application.html" target="_blank" rel="noopener noreferrer">Check the WWCPA requirements ↗</a>
    </p>}
    {learner && <p>Practice, cards and game progress stay in this browser until you sign out or clear site data. Keep this tab open for your timed mock and its review.</p>}
    {page === "home" && <details><summary>Chapter references</summary>
      {book.references.map(r => <section key={r.area}>
        <h3>{book.lessons.find(l => l.area === r.area)?.title}</h3>
        {r.sources.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
      </section>)}</details>}
  </div>;
  const renderTools = (current: SignedSession, gradeWarning?: string) =>
    <CourseSuiteHost
      navigation={{
        title: path.title, region: gradeLabel ? path.state + " · " + gradeLabel : path.state,
        name: path.stream === "treatment" ? "Wastewater Treatment" : "Wastewater Collection",
        mark: <Waves size={22} aria-hidden="true" />, links,
      }}
      binding={binding} mockFormat={mockFormat} page={page} onPage={changePage}
      session={{ ...current, practiceGrade: profile?.grade, practiceFocus, practiceFocusLabel, practiceFilters, practiceLinks, practiceArea }}
      renderVisual={area => <>
        <a className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline"
          href={labLink(labContext.toString(), { us: true, course: wastewaterProductKey(path.stream),
            plant: path.stream === "collection" ? "sewer" : "wastewater", unit: wastewaterUnit(path.stream, area) })}
          target="_blank" rel="noopener noreferrer">
          {t("Explore the 3D process lab", "Explorer le laboratoire 3D (en anglais)")} ↗
        </a>
        {area === "1"
        ? <aside className="ww-benchmark" aria-label="Local guidance">
            <strong>{path.state} exam requirements</strong>
            <p>Check the current credential and exam requirements before applying. The issuing authority’s published requirements always take priority.</p>
            <details><summary>Check {path.state} sources</summary>
              {book.references.find(r => r.area === area)?.sources.map(s =>
                <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>)}
            </details>
            <CollectionStudyCases path={path} book={book} onPractice={practiceSection} />
          </aside>
        : <WastewaterLessonDiagram key={area} area={area} stream={path.stream} />}
      </>}
      answered={saved.seen.length} toolPrefix="ww-course" persistProgress={learner}
      flashcards={saved.flashcards} game={saved.game} onFlashcards={flashcards => save({ flashcards })}
      onGame={game => save({ game })} onPracticeSection={practiceSection}
      notice={<>
        {warning && <p role="status">{warning}</p>}
        {gradeWarning && <p role="status">{gradeWarning}</p>}
        {page === "practice" && invalidGradeNotice}
        {page === "home" && courseInfo}
      </>}
      mockSettings={page === "mock" && <>
        {courseInfo}
        {written && !current.saved.mock && book.nhWritten?.length
          ? <NewHampshireWritten sets={book.nhWritten} draft={written} /> : null}
        {hasGrades && <RegionalSettings path={path} selected={sd ?? treatment ?? outline}
          choose={chooseGrade} invalid={invalid} ready={path.code === "SD" ? book.sdMockVersion === sdMockVersion
            : hasOutline ? book.outlineMockVersion === outlineMockVersion : book.treatmentMockVersion === treatmentMockVersion} />}
        {(ny || invalidNY) && <section className="ww-benchmark ww-mock-settings" aria-label="New York study settings">
          {gradeSelector}
          {invalidGradeNotice}
          {profile && <>
            <p><strong>Grade {profile.grade} · {profile.math} calculations in 100 {profile.unscored ? "scored " : ""}questions</strong></p>
            <p>The scored questions follow the topic counts in the WPI study outline linked by NYWEA.
              {path.stream === "collection" ? " Collection certification is voluntary." : " Keep the A suffix for activated sludge."}
              {" "}Your actual exam may differ. Three hours and 70% are practice settings.</p>
            <details><summary>See topic counts</summary>
              <ul>{profile.topics.map(t => <li key={t.area}>{t.area} · {t.count}</li>)}</ul>
              <a href={nyGrade(stream, profile.grade)?.outline} target="_blank" rel="noopener noreferrer">Read the Grade {profile.grade} reference (PDF)</a>
            </details>
          </>}
          <p>Each grade has a separate attempt in this tab. Switching grades keeps the timer running.</p>
        </section>}
      </>}
    />;
  const gradeSlot = mockFormat && page === "mock"
    ? [slot, sd ? sdMockVersion : treatment ? treatmentMockVersion : outline ? outlineMockVersion : nyMockVersion, mockFormat.grade].join(":") : undefined;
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
  const sd = grades.length === 1 ? sdMockProfile(path.key, grades[0]) : undefined;
  const general = grades.length === 1 && sdGeneral(path.key, grades[0]);
  const outline = grades.length === 1 ? outlineMockProfile(path.key, grades[0]) : undefined;
  const requested = profile ?? treatment ?? sd ?? outline;
  const tab = studyTab(search) ?? (treatment || sd || outline || general ? "mock" : undefined);
  const account = signInHref(openHref(path.stream, path.code, tab) + (requested ? "&grade=" + requested.grade : general ? "&grade=general" : ""));
  const inventory = useOperatorInventory();
  const pass = listedWastewater(inventory, path.stream)
    && usCoursePassHref(wastewaterProductKey(path.stream), search);
  return <main className="ww-directory ww-access">
    <small>Wastewater {path.stream} · {path.state}</small>
    <h1>{reason === "signed-out" ? "Sign in to open your course"
      : reason === "pass" ? "Check your Study Pass" : "We couldn’t open your course"}</h1>
    <p role="alert">{reason === "signed-out"
      ? "Use the email you used at checkout. After you confirm the code, you’ll return to this edition."
      : reason === "pass"
      ? `We couldn’t verify an active wastewater ${path.stream} pass. Check that you’re using your checkout email. If you’re signed in to another account, sign out first. Expired or refunded passes no longer give access.`
      : "Check your connection and try again. You can still use the free study guide."}</p>
    {(treatment || sd || outline) && pass && reason !== "unavailable" && <p>Buying a pass? Open Mock Exam after checkout and choose {treatment?.label ?? sd?.label ?? outline?.label}.</p>}
    {grades.length > 0 && !requested && !general && (path.code === "NY" || path.code === "SD" || treatmentMockProfiles(path.key).length > 0 || outlineMockProfiles(path.key).length > 0) &&
      <p>This grade link is unavailable. Choose your exam in the Mock Exam tab after signing in.</p>}
    <div className="ww-actions">
      {reason !== "unavailable" && <Link href={account}>{reason === "signed-out" ? "Sign in" : "Check my account"}</Link>}
      <button type="button" onClick={retry}>Try again</button>
      {pass && reason !== "unavailable" && <Link href={nyStudyReturn(pass, wastewaterProductKey(path.stream), search)}>View pass options</Link>}
    </div>
  </main>;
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
  const outline = grades.length === 1 ? outlineMockProfile(path.key, grades[0]) : undefined;
  const treatment = grades.length === 1 ? treatmentMockProfile(path.key, grades[0]) : undefined;
  const account = signInHref(openHref(path.stream, path.code, studyTab(search))
    + (grades.length === 1 ? "&grade=" + encodeURIComponent(grades[0]) : ""));
  const guide = new URLSearchParams({ state: path.code, stream });
  if (grade) guide.set("grade", grade);
  const selection = editionReturn(new URLSearchParams(search), { study: path.stream });
  if (selection?.state === path.code) guide.set("editionGrade", selection.grade);
  const utils = trpc.useUtils();
  const api = useMemo(() => utils.client.wastewaterCourse, [utils]);
  // Visibility checks unmount Study. Keep only this page's written responses
  // until a fresh authorization confirms the same learner and edition.
  const draft = useRef<WrittenDraft | undefined>(undefined);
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
    const leave = () => { draft.current = undefined; hide(); };
    const identityChanged = () => { draft.current = undefined; reload(); };
    const visibility = () => document.hidden ? hide() : reload();
    const storage = (event: StorageEvent) => {
      if (event.key === null) identityChanged();
      // Another page refreshes its cached profile even for the same learner.
      // Hide immediately and reauthorize before restoring any responses.
      else if (event.key === "manus-runtime-user-info") reload();
    };
    const unwatch = watchIdentityChanges(identityChanged);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", reload);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);

    // Neither a saved slot nor the OAuth-only navbar tells us who owns a pass.
    // Keep the verified owner and paid packet out of the React Query cache.
    function fail(reason: Failure) {
      draft.current = undefined;
      setAccess(reason);
    }
    async function open() {
      let owner = reviewOwner;
      try {
        owner ??= (await api.identity.mutate(undefined, { signal })).owner;
        if (signal.aborted) return;
        if (!owner) return fail("unavailable");
        if (draft.current?.owner !== owner) draft.current = undefined;
        const scope: Scope = { key: path.key, owner, version: wastewaterVersion };
        const book = await api.open.mutate(scope, { signal });
        if (signal.aborted) return;
        // The base session restores a saved draft before grade binding. Only
        // read that slot for a complete edition with the original form size.
        if (book.owner !== owner || book.version !== scope.version || book.suite.key !== path.key
          || book.suite.exam?.questions !== courseSuiteRegistry.byKey(path.key).exam.questions
          || !Array.isArray(book.lessons) || !book.lessons[0] || !Array.isArray(book.practice) || !book.practice.length) {
          fail("unavailable");
          return;
        }
        const deny = () => { if (!signal.aborted) fail("pass"); };
        if (path.code === "NH" && path.stream === "treatment" && book.nhWritten?.length)
          draft.current ??= createWrittenDraft(owner);
        else draft.current = undefined;
        setAccess({ scope, book, deny, written: draft.current });
      } catch (error) {
        if (!signal.aborted) fail(isDenied(error) ? (owner ? "pass" : "signed-out") : "unavailable");
      }
    }
    if (!document.hidden) void open();
    return () => {
      controller.abort();
      unwatch();
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [api, reviewOwner, path, epoch]);
  const links = <nav className="ww-review-links" aria-label="Course navigation">
      {reviewOwner ? <Link href={wastewaterReviewRoot}>← All editions</Link>
        : <Link href={openHref(path.stream, undefined, studyTab(search))}>Change state</Link>}
      <Link href={`/us/courses?${guide}${reviewOwner ? "" : "#free-study"}`}>Free guide</Link>
      {reviewOwner ? <span>Private review</span> : <Link href={account}>My account</Link>}
    </nav>;
  return <>
    {(!access || typeof access === "string") && links}
    {!access ? <p className="ww-directory" role="status">Verifying access to {path.title}…</p>
      : typeof access !== "string" ? <Study links={links} key={access.scope.owner} api={api} learner={!reviewOwner}
        profile={access.book.nyMockVersion === nyMockVersion ? profile : undefined}
        outline={access.book.outlineMockVersion === outlineMockVersion ? outline : undefined}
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
