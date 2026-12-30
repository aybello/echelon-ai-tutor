import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Sparkles } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import AITutor from "@/components/AITutor";
import NextStepCard from "@/components/NextStepCard";
import QuizGate from "@/components/QuizGate";
import { ReviewButton } from "@/components/FeedbackModal";
import { SuggestionInvitation } from "@/components/FeatureSuggestion";
import ProductPulse from "@/components/ProductPulse";
import SiteNav from "@/components/SiteNav";
import StudyNotesTopics from "@/components/StudyNotesTopics";
import TopicNotesDialog, { useTopicNotesHistory } from "@/components/TopicNotesDialog";
import StepSolution from "@/components/StepSolution";
import { TutorPanelPlacement } from "@/components/TutorPanelPlacement";
import "@/components/StudyWorkspace.css";
import "@/components/PracticeWorkspace.css";
import "@/components/QuizPage.css";
import { PracticeActions, PracticeFeedback, PracticeHeader, PracticeQuestion } from "@/components/PracticeQuiz";
import "./Quick10.css";
import { useAssessmentActivity } from "@/hooks/useAssessmentActivity";
import type { AssessmentActivityCapability } from "@shared/assessmentActivity";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { chooseQuick10Course, quick10Href } from "@/lib/nextStepHref";
import { readAccessToken } from "@/lib/readAccessToken";
import { practiceResumeScope } from "@/lib/practiceResume";
import { trpc } from "@/lib/trpc";
import type { ModuleOverview, Question } from "@/lib/questionTypes";
import { StudyLocaleProvider, useStudyText } from "@/lib/studyLocale";
import { withClass4CollectionNotes } from "@/lib/studyNotesTopics";
import { HTML_LANG, localeForCourse, studyText } from "@shared/studyLocale";
import { withUSStudyContext } from "@shared/usStudyContext";
import { usPracticeScope } from "@/lib/usPracticeScope";
import { getCourseByKey, resolveCourseKey, type CourseEntry } from "@shared/courseRegistry";

type Phase = "loading" | "asking" | "checking" | "revealed" | "done" | "empty" | "error";
type SessionQuestion = { id: number; module: string; topic?: string; difficulty?: string | null; isCalc: boolean; question: string; options: string[] };
type Session = { courseKey: string; courseName: string; locked: boolean; attemptToken: string; questions: SessionQuestion[]; progress?: { answered: number; correct: number } | null; activityTracking?: AssessmentActivityCapability | { tracking: false } };
type Reveal = { correct: boolean; correctIndex: number; picked: number; explanation: string; steps?: { l: string; c: string }[]; tip?: string };
export type PendingQuick10Answer = {
  courseKey: string; questionId: number; selectedIndex: number; sessionId: string;
  operationId: string; attemptToken: string; accessToken?: string;
};
/** A transport retry cannot rewrite an ambiguous original answer, receipt or operation. */
export function retainQuick10Answer(pending: PendingQuick10Answer | null, original: PendingQuick10Answer): PendingQuick10Answer {
  return pending ?? Object.freeze({ ...original });
}

// A tab remembers the order, never the questions, answers, score, learner
// identifier or receipt. Only a fresh server read can prove saved progress.
type RoundHint = { sessionId: string; questionIds: number[]; locked: boolean };
function readRound(key: string): RoundHint | null {
  try {
    const value = sessionStorage.getItem(key);
    if (!value) return null;
    const { updatedAt, sessionId, questionIds, locked } = JSON.parse(value);
    if (!Number.isSafeInteger(updatedAt) || updatedAt > Date.now() || Date.now() - updatedAt >= 86400000 ||
        typeof sessionId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(sessionId) ||
        typeof locked !== "boolean" || !Array.isArray(questionIds) || !questionIds.length || questionIds.length > 10 ||
        !questionIds.every(n => Number.isSafeInteger(n) && n > 0) || new Set(questionIds).size !== questionIds.length) return null;
    return { sessionId, questionIds, locked };
  } catch { return null; }
}
function rememberRound(key: string, hint?: RoundHint) {
  try {
    if (hint) sessionStorage.setItem(key, JSON.stringify({ updatedAt: Date.now(), ...hint }));
    else sessionStorage.removeItem(key);
    return true;
  } catch { return false; }
}

const LETTERS = ["A", "B", "C", "D"];
function errorText(code: string | undefined, tr: (en: string, fr: string) => string): string {
  if (code === "UNAUTHORIZED") return tr("Sign in to practise questions you haven’t answered yet.", "Connectez-vous pour vous exercer avec les questions auxquelles vous n’avez pas encore répondu.");
  if (code === "FORBIDDEN") return tr("Quick 10 isn't available for this course.", "Le mode 10 rapides n’est pas offert pour ce cours.");
  if (code === "BAD_REQUEST") return tr("Choose a course first, then start your Quick 10.", "Choisissez un cours avant de commencer les 10 rapides.");
  return tr("We couldn't start your Quick 10. Please try again.", "Impossible de démarrer les 10 rapides. Veuillez réessayer.");
}

export default function Quick10() {
  const siteText = useT();
  const requested = resolveCourseKey(new URLSearchParams(useSearch()).get("course") ?? "");
  const tr = (en: string, fr: string) => requested
    ? (localeForCourse(requested) === "fr" ? fr : en)
    : siteText(en, fr);
  const account = trpc.auth.me.useQuery(undefined, { retry: false });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const checking = account.isFetching || email.isFetching;
  const failed = account.isError || email.isError || account.isPaused || email.isPaused;
  const paused = checking || failed || account.isPending || email.isPending;
  // A focus refetch is neither a logout nor a guest session. Hold the last
  // settled round in memory, inaccessible until both checks finish. Match
  // useVerifiedPracticeSaveScope's OAuth precedence and checkpoint identity.
  const lastOwner = useRef<string | null>(null);
  const owner = paused ? lastOwner.current
    : account.data ? `user:${account.data.id}` : email.data?.email?.trim().toLowerCase() || "";
  useLayoutEffect(() => { lastOwner.current = owner; }, [owner]);
  return <>
    {paused && <main className="quick10-page mx-auto max-w-xl p-4" lang={requested && HTML_LANG[localeForCourse(requested)]}>
      <div className="quick10-state-card" role={failed && !checking ? "alert" : "status"}>
        {failed && !checking ? <>
          <p>{tr("We couldn’t verify your account. Keep this tab open and try again when you’re connected.", "Impossible de vérifier votre compte. Gardez cet onglet ouvert et réessayez une fois la connexion rétablie.")}</p>
          <button type="button" className="quick10-primary mt-4 min-h-11 rounded-lg px-4 text-sm font-semibold"
            onClick={() => { void account.refetch(); void email.refetch(); }}>
            {tr("Check account again", "Vérifier le compte à nouveau")}
          </button>
        </> : tr("Checking your account…", "Vérification de votre compte…")}
      </div>
    </main>}
    {owner !== null && <Quick10Round key={owner} owner={owner} paused={paused} />}
  </>;
}

// Mounted only for the visible reader. Cancel its request on close or identity
// recheck, and never reuse the previous account's in-flight response.
function Quick10Notes({ course, catalogueId, practiceModule, selectedTopic, onSelect }: {
  course: CourseEntry;
  catalogueId: string;
  practiceModule: string;
  selectedTopic: string | null;
  onSelect: (topic: string) => void;
}) {
  const t = useStudyText();
  const api = trpc.useUtils().client;
  const bankKey = course.questionBankKey;
  const notes = useQuery({
    queryKey: ["quick10-notes", catalogueId, bankKey],
    queryFn: ({ signal }) => api.quiz.getModuleOverviews.query({ bankKey }, { signal }),
    gcTime: 0, retry: false, networkMode: "always", refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  if (notes.isPending || notes.isFetching) {
    return <p className="p-5 text-sm" role="status">{t("notes.loading")}</p>;
  }
  if (notes.isError || (notes.data != null && (typeof notes.data !== "object" || Array.isArray(notes.data)))) {
    return <div className="p-5 text-sm" role="alert">
      <p>{t("notes.failed")}</p>
      <button type="button" className="min-h-11 font-semibold text-blue-800 underline" onClick={() => void notes.refetch()}>
        {t("notes.retry")}
      </button>
    </div>;
  }
  const book = notes.data as Record<string, ModuleOverview> | null;
  const overviews = course.courseKey === "wpi-class4-water-coll" ? withClass4CollectionNotes(book) : book;
  return <StudyNotesTopics courseKey={course.courseKey} practiceModule={practiceModule}
    selectedTopic={selectedTopic} overviews={overviews ?? {}} modules={[]} onSelect={onSelect} />;
}

function Quick10Round({ owner, paused }: { owner: string; paused: boolean }) {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  const requestedCourse = params.get("course") ?? undefined;
  const firstAttemptsOnly = params.get("questions") === "new";
  const sessionLength = params.get("questions") === "1" ? 1 : 10;
  // Never subscribe to the previous owner's in-flight course list. This
  // component remounts on verified account changes, not on focus checks.
  const api = trpc.useUtils().client;
  const [catalogueId] = useState(() => crypto.randomUUID());
  const courses = useQuery({
    queryKey: ["quick10-catalogue", catalogueId],
    queryFn: () => api.quick10.courses.query(),
    retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  const catalogue = courses.data;
  const waitingForCourse = !requestedCourse && courses.isPending;
  const defaultCourse = chooseQuick10Course([catalogue?.currentCourseKey], catalogue?.courses.map(c => c.courseKey) ?? []);
  const selectedCourse = resolveCourseKey(requestedCourse ?? defaultCourse ?? "");
  const courseKey = selectedCourse?.courseKey;
  const locale = localeForCourse(selectedCourse);
  const tr = useCallback((en: string, fr: string) => locale === "fr" ? fr : en, [locale]);
  const usPractice = usPracticeScope(courseKey, search);
  const actorScope = owner && courseKey ? { identity: owner, courseKey } : null;
  const actorKey = actorScope ? JSON.stringify(actorScope) : "unverified";
  const activeActor = useRef(actorKey);
  activeActor.current = actorKey;
  // Never let an offline mutation wait for a different account's reconnect.
  // A failed answer already has an explicit retry of the original operation.
  const start = trpc.quick10.start.useMutation({ retry: false, networkMode: "always" });
  const answer = trpc.quick10.answer.useMutation({ retry: false, networkMode: "always" });
  const [phase, setPhase] = useState<Phase>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [index, setIndex] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [message, setMessage] = useState("");
  const [roundNotice, setRoundNotice] = useState("");
  const roundHint = useRef<{ key: string; hint: RoundHint } | null>(null);
  const [round, setRound] = useState(0);
  const [pendingAnswer, setPendingAnswer] = useState<PendingQuick10Answer | null>(null);
  const [tutorContext, setTutorContext] = useState<string | null>(null);
  const tutorDeepLink = useRef(params.get("panel") === "tutor");
  const pendingRef = useRef<PendingQuick10Answer | null>(null);
  const sessionId = useRef<string>(crypto.randomUUID());
  const generation = useRef(0);
  const busy = useRef(false);
  const nextButton = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const startedKey = useRef("");
  const checkingIdentity = useRef(paused);
  useLayoutEffect(() => { checkingIdentity.current = paused; }, [paused]);
  const { observe, retry, saveError } = useAssessmentActivity(session?.activityTracking?.tracking ? session.activityTracking : null, actorKey);
  const course = session ? getCourseByKey(session.courseKey) : undefined;
  usePageMeta({
    title: tr("Quick 10", "10 rapides"),
    description: tr("Ten practice questions for your course, started with one tap.", "Démarrez une série de dix questions de pratique de votre cours en un seul geste."),
    noindex: true,
  });

  const begin = useCallback(async () => {
    const requestGeneration = ++generation.current;
    const requestActor = actorKey;
    setSession(null); setPhase("loading"); setMessage(""); setReveal(null); setIndex(0); setResults([]);
    setTutorContext(null);
    setPendingAnswer(null); pendingRef.current = null; busy.current = false;
    sessionId.current = crypto.randomUUID();
    roundHint.current = null;
    setRoundNotice("");
    try {
      if (!courseKey) {
        setPhase("error");
        setMessage(errorText(!requestedCourse && courses.isError ? undefined : "BAD_REQUEST", tr));
        return;
      }
      const scope = actorScope && sessionLength === 10
        ? await practiceResumeScope(JSON.stringify(["quick10", actorKey, usPractice, firstAttemptsOnly]))
        : null;
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      if (checkingIdentity.current) { startedKey.current = ""; return; }
      const key = scope ? "echelon:quick10:v1:" + scope : null;
      const resume = key && readRound(key);
      const result = await start.mutateAsync({
        courseKey, questionCount: sessionLength, ...(usPractice && { usPractice }),
        ...(firstAttemptsOnly && { firstAttemptsOnly }), ...(resume && { resume }), accessToken: readAccessToken(),
      });
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      const canRemember = key && result.courseKey === actorScope?.courseKey;
      const progress = result.progress;
      if (progress && resume && canRemember) {
        sessionId.current = resume.sessionId;
        setRoundNotice(tr("Resumed from your last saved answer.", "Reprise après votre dernière réponse enregistrée."));
      } else if (resume && key) {
        rememberRound(key);
        setRoundNotice(tr("We couldn’t verify the previous round. Your saved answers are still recorded.", "La série précédente n’a pas pu être vérifiée. Vos réponses enregistrées sont conservées."));
      } else if (sessionLength === 10 && !canRemember) {
        setRoundNotice(tr("Refreshing starts a new round. Keep this tab open to finish.", "Actualiser lance une nouvelle série. Gardez cet onglet ouvert pour terminer."));
      }
      if (!result.questions.length && !progress) { setPhase("empty"); return; }
      if (canRemember && key) {
        if (!result.questions.length) rememberRound(key);
        else roundHint.current = { key, hint: progress && resume ? resume : {
          sessionId: sessionId.current, questionIds: result.questions.map(q => q.id), locked: result.locked,
        } };
      }
      setSession(result);
      setPhase(result.questions.length ? "asking" : "done");
    } catch (error) {
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      setMessage(errorText((error as { data?: { code?: string } })?.data?.code, tr));
      setPhase("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseKey, requestedCourse, courses.isError, usPractice, firstAttemptsOnly, sessionLength, actorKey, tr]);

  const roundKey = JSON.stringify([requestedCourse, courseKey, usPractice, firstAttemptsOnly, sessionLength, round, actorKey]);
  useLayoutEffect(() => () => { generation.current++; startedKey.current = ""; }, [roundKey]);
  useLayoutEffect(() => {
    if (paused || waitingForCourse || startedKey.current === roundKey) return;
    startedKey.current = roundKey;
    void begin();
  }, [begin, roundKey, paused, waitingForCourse]);
  useEffect(() => { if (phase === "revealed" && !paused) nextButton.current?.focus(); }, [phase, paused]);
  useEffect(() => {
    // A keyboard user should land back on the prompt when the Next button disappears.
    if (index > 0) questionRef.current?.focus();
  }, [index]);

  const current = session?.questions[index];
  // Include the request scope so a course/actor transition hides the old panel
  // immediately, even before the replacement session effect starts.
  const tutorContextKey = session && current && ["asking", "checking", "revealed"].includes(phase)
    ? JSON.stringify([requestedCourse, usPractice, firstAttemptsOnly, sessionLength, round, actorKey, sessionId.current, session.courseKey, current.id])
    : null;
  const notes = useTopicNotesHistory(tutorContextKey ?? undefined, phase === "revealed");
  const notesTrigger = useRef<HTMLButtonElement>(null);
  const [reader, setReader] = useState<{ context: string; topic: string | null } | null>(null);
  const canRead = course?.isActive && tutorContextKey && startedKey.current === roundKey;
  function openNotes(source: "workspace" | "question") {
    if (paused || !canRead || !tutorContextKey) return;
    setReader({ context: tutorContextKey, topic: null });
    notes.show(source);
  }
  const tutorOpen = tutorContextKey !== null && tutorContext === tutorContextKey;
  const dismissTutor = useCallback(() => {
    setTutorContext(null);
    tutorDeepLink.current = false;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("panel") === "tutor") {
        url.searchParams.delete("panel");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Local dismissal still works if browser history is unavailable.
    }
  }, []);
  useEffect(() => {
    if (paused || !tutorDeepLink.current || !tutorContextKey || phase !== "asking") return;
    // Consume the entry deep link once; subsequent questions/sessions stay closed.
    tutorDeepLink.current = false;
    setTutorContext(tutorContextKey);
  }, [tutorContextKey, phase, paused]);
  const tutorQuestion: Partial<Question> | null = current ? {
    id: current.id, module: current.module, q: current.question,
    options: current.options, isCalc: current.isCalc,
    // Quick10 deliberately receives no answer key until the save is confirmed.
    ...(reveal ? { correct: reveal.correctIndex, explanation: reveal.explanation, steps: reveal.steps, tip: reveal.tip } : {}),
  } : null;
  const presentation = useRef("");
  const activityStarted = useRef("");
  useEffect(() => {
    if (paused || !session || !current || !["asking", "checking", "revealed"].includes(phase)) return;
    if (activityStarted.current !== sessionId.current) {
      activityStarted.current = sessionId.current;
      observe({ action: "started" });
    }
    const key = `${sessionId.current}:${current.id}`;
    if (presentation.current === key) return;
    presentation.current = key;
    observe({ action: "item_presented", itemId: String(current.id) });
  }, [session, current, phase, observe, paused]);
  const explanation = useRef("");
  useEffect(() => {
    if (paused || !current || !reveal || phase !== "revealed") return;
    const key = `${sessionId.current}:${current.id}`;
    if (explanation.current === key) return;
    explanation.current = key;
    const checkpoint = roundHint.current;
    if (checkpoint && !rememberRound(checkpoint.key, checkpoint.hint)) {
      setRoundNotice(tr("Refreshing starts a new round. Keep this tab open to finish.", "Actualiser lance une nouvelle série. Gardez cet onglet ouvert pour terminer."));
    }
    // Automatically displayed explanation/solution/tip: shown, not a hint request or step attempt.
    observe({ action: "explanation_opened", itemId: String(current.id) });
  }, [current, reveal, phase, observe, paused, tr]);

  async function choose(picked: number) {
    if (paused || !session || !current || phase !== "asking" || busy.current) return;
    const requestGeneration = generation.current;
    const requestActor = actorKey;
    const isRetry = pendingRef.current !== null;
    const pending = retainQuick10Answer(pendingRef.current, {
      courseKey: session.courseKey, questionId: current.id, selectedIndex: picked, sessionId: sessionId.current,
      operationId: crypto.randomUUID(), attemptToken: session.attemptToken, accessToken: readAccessToken(),
    });
    pendingRef.current = pending; setPendingAnswer(pending);
    if (!isRetry) observe({ action: "answer_submitted", itemId: String(current.id), chosenAnswer: String(pending.selectedIndex) });
    busy.current = true; setPhase("checking"); setMessage("");
    try {
      const result = await answer.mutateAsync(pending);
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      if (!result.saved) {
        setMessage(tr("Save not confirmed. Your original answer is retained. Retry that answer below.", "Enregistrement non confirmé. Votre réponse initiale est conservée. Renvoyez-la ci-dessous."));
        setPhase("asking"); return;
      }
      setReveal({ correct: result.correct, correctIndex: result.correctIndex, picked: pending.selectedIndex, explanation: result.explanation, steps: result.steps, tip: result.tip });
      setResults(previous => [...previous, result.correct]);
      pendingRef.current = null; setPendingAnswer(null);
      setPhase("revealed");
    } catch {
      if (generation.current !== requestGeneration || activeActor.current !== requestActor) return;
      setMessage(tr("We couldn't reach the server. Your original answer is retained; keep this page open and retry below.", "Impossible de joindre le serveur. Votre réponse initiale est conservée. Gardez cette page ouverte et réessayez ci-dessous."));
      setPhase("asking");
    } finally {
      if (generation.current === requestGeneration) busy.current = false;
    }
  }

  function next() {
    if (paused || !session || phase !== "revealed" || !reveal || pendingRef.current) return;
    dismissTutor();
    setReveal(null);
    if (index + 1 >= session.questions.length) {
      // Explicit finish after every canonical answer acknowledgement, never cleanup.
      if (results.length === session.questions.length) observe({ action: "completed" });
      if (roundHint.current) rememberRound(roundHint.current.key);
      setPhase("done"); return;
    }
    setIndex(index + 1); setPhase("asking");
  }

  const offset = session?.progress?.answered ?? 0;
  const position = offset + index + 1;
  const total = session ? offset + session.questions.length : sessionLength;
  const score = (session?.progress?.correct ?? 0) + results.filter(Boolean).length;
  // SiteNav resolves course tabs from registered study paths, not /quick-10.
  const navigationCourse = course ?? getCourseByKey(courseKey ?? "");
  const listed = catalogue?.courses ?? [];
  const courseList = navigationCourse?.isActive && navigationCourse.courseKey !== "electrician-309a"
    && !listed.some(item => item.courseKey === navigationCourse.courseKey)
    ? [navigationCourse, ...listed] : listed;
  const dashboardHref = navigationCourse
    ? withUSStudyContext(`/dashboard?course=${encodeURIComponent(navigationCourse.courseKey)}${firstAttemptsOnly ? "&view=progress" : ""}`, navigationCourse.courseKey, search)
    : "/dashboard";
  const courseControls = (
    <div className="quick10-header-actions">
      <Link href={dashboardHref}>← {tr("Dashboard", "Tableau de bord")}</Link>
      {courseList.length > 1 && (
        <label className="quick10-course-select">
          <span className="sr-only">{tr("Course", "Cours")}</span>
          <select className="quick10-course-input"
            value={session?.courseKey ?? courseKey ?? ""}
            onChange={event => navigate(quick10Href(event.target.value, search, firstAttemptsOnly ? "new" : sessionLength === 1 ? 1 : undefined))}>
            {courseList.map(c => <option key={c.courseKey} value={c.courseKey}>{c.shortName}</option>)}
          </select>
        </label>
      )}
    </div>
  );
  return (
    <StudyLocaleProvider locale={locale}>
    <div lang={HTML_LANG[locale]} className={`practice-page practice-screen focused-practice learning-redesign quick10-page${tutorOpen ? " has-tutor" : ""}`}
      hidden={paused} inert={paused} style={paused ? { display: "none" } : undefined}>
      <SiteNav currentPath={navigationCourse?.quizPath ?? "/quick-10"} variant="learning"
        quick10CourseKey={session?.courseKey} onQuizNotes={!paused && canRead ? () => openNotes("workspace") : undefined} />
      <main className="practice-screen-main">
        {session && phase !== "done" ? (
          <PracticeHeader position={position} total={total} answered={offset + results.length} correctCount={score}
            options={courseControls}
            subtitle={firstAttemptsOnly ? tr(`First attempts · ${session.courseName} · Up to 10 unanswered questions`, `Premiers essais · ${session.courseName} · Jusqu’à 10 questions sans réponse`) : tr(`Quick 10 · ${session.courseName} · Answers are checked immediately.`, `10 rapides · ${session.courseName} · Chaque réponse est corrigée immédiatement.`)}>
            {session.locked && <div className="practice-preview-banner"><p>{tr("You're trying the free preview questions.", "Vous essayez les questions de l’aperçu gratuit.")}</p></div>}
          </PracticeHeader>
        ) : (
          <header className="practice-header">
            <div className="practice-header-inner">
              <h1 className="practice-position">{tr("Quick 10", "10 rapides")}</h1>
              {courseControls}
              {session && <p className="practice-exam-context">{session.courseName}</p>}
            </div>
          </header>
        )}
        <div className="practice-content" tabIndex={0} role="region" aria-label={studyText(locale, "practice.contentAria")}>
        {roundNotice && phase !== "done" && <p role="status" className="my-2 text-sm text-muted-foreground">{roundNotice}</p>}
        {saveError && <p role="status" className="mt-2 text-sm">{tr("Activity observations not saved; your answer score is separate.", "Le suivi de l’activité n’a pas été enregistré. Votre résultat est calculé séparément.")} <button type="button" onClick={() => void retry()} className="underline">{tr("Retry activity save", "Réessayer d’enregistrer l’activité")}</button></p>}
        {phase === "loading" && <p role="status" className="mt-8 text-muted-foreground">{tr("Getting your questions…", "Chargement de vos questions…")}</p>}
        {(phase === "error" || phase === "empty") && (
          <div role="alert" className="quick10-state-card">
            <p className="font-semibold">{phase === "empty" ? (firstAttemptsOnly ? tr("No unanswered questions remain in this set. Try a mixed review.", "Aucune question sans réponse dans cet ensemble. Essayez une révision mixte.") : tr("There are no questions to practise yet.", "Aucune question de pratique n’est disponible pour le moment.")) : message}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {firstAttemptsOnly && navigationCourse && <Link href={quick10Href(navigationCourse.courseKey, search)} className="quick10-primary inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold">{tr("Mixed practice", "Révision mixte")}</Link>}
              {phase === "error" && <button type="button" onClick={() => {
                if (!requestedCourse && !courseKey) void courses.refetch();
                setRound(r => r + 1);
              }} className="quick10-primary min-h-11 rounded-lg px-4 text-sm font-semibold">{tr("Try again", "Réessayer")}</button>}
              <Link href="/account" className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold">{tr("My courses", "Mes cours")}</Link>
            </div>
          </div>
        )}
        {!paused && session && current && (phase === "asking" || phase === "checking" || phase === "revealed") && (
          <section aria-label={studyText(locale, "quiz.questionCounter", { current: position, total })} className="quick10-question">
            <div className="qs-question-card">
              <PracticeQuestion
                questionRef={questionRef}
                id={current.id}
                module={current.module}
                difficulty={current.difficulty ?? undefined}
                isCalculation={current.isCalc}
                question={current.question}
                options={current.options}
                selected={reveal?.picked ?? pendingAnswer?.selectedIndex ?? null}
                answerKey={reveal?.correctIndex}
                disabled={phase !== "asking" || pendingAnswer !== null}
                onSelect={i => void choose(i)}
              />
              {phase === "checking" && <p role="status" className="mt-4 text-sm text-muted-foreground">{tr("Checking your answer…", "Vérification de votre réponse…")}</p>}
              {message && phase === "asking" && <p role="alert" className="mt-4 text-sm text-destructive">{message}</p>}
              {pendingAnswer && phase === "asking" && <button type="button" onClick={() => void choose(pendingAnswer.selectedIndex)} className="mt-3 min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">{tr("Retry original answer", "Renvoyer la réponse initiale")} {LETTERS[pendingAnswer.selectedIndex]}</button>}
              <div aria-live="polite">
                {phase === "revealed" && reveal && (
                  <PracticeFeedback selected={reveal.picked} answerKey={reveal.correctIndex}
                    answer={current.options[reveal.correctIndex]!} explanation={reveal.explanation}>
                    {reveal.steps && reveal.steps.length > 0 && <StepSolution steps={reveal.steps} tip={reveal.tip} />}
                    {reveal.tip && !reveal.steps?.length && <p className="mt-3 text-sm text-muted-foreground">{tr("Tip:", "Conseil :")} {reveal.tip}</p>}
                  </PracticeFeedback>
                )}
              </div>
              <div className="practice-study-tools">
                <button type="button" aria-expanded={tutorOpen}
                  aria-controls={tutorOpen ? "quick10-tutor" : undefined}
                  onClick={() => setTutorContext(tutorContextKey)}>
                  <Sparkles size={16} aria-hidden="true" /> {tr("Ask AI Tutor", "Demander au tuteur IA")}
                </button>
                {canRead && phase === "revealed" && reveal && (
                  <button ref={notesTrigger} type="button" aria-haspopup="dialog"
                    onClick={() => openNotes("question")}>
                    <BookOpen size={16} aria-hidden /> {studyText(locale, "quiz.readTopicNotes")}
                  </button>
                )}
              </div>
              {phase === "revealed" && reveal && (
                <PracticeActions selected={reveal.picked} confirmed nextButtonRef={nextButton}
                  onNext={next} nextLabel={position >= total ? tr("See my result", "Voir mon résultat") : tr("Next question", "Question suivante")}
                  accent="var(--blue)" />
              )}
            </div>
          </section>
        )}
        {phase === "done" && session && !paused && <section aria-label={tr("Your result", "Votre résultat")} className="quick10-state-card">
          <p className="text-sm text-muted-foreground">{firstAttemptsOnly ? tr("First attempts", "Premiers essais") : tr("Your result", "Votre résultat")}</p>
          <p className="mt-1 text-4xl font-extrabold">{score} {tr("of", "sur")} {total}</p>
          <p className="mt-2 text-base">{score === total ? tr("Every answer correct.", "Toutes vos réponses sont bonnes.")
            : score >= Math.ceil(total * 0.7) ? tr("A solid session.", "Belle séance!")
            : tr("Each miss is a chance to learn. Your missed questions will come back.", "Chaque erreur est une occasion d’apprendre. Vous reverrez les questions manquées.")}</p>
          {session.locked ? course && <QuizGate questionsAnswered={offset + results.length} onUnlocked={() => window.location.reload()} productKey={course.productKey} examType={course.courseKey} diagnosticAvailable={false} previewName={tr("Quick 10 questions", "questions du mode 10 rapides")} backPath={dashboardHref} />
            : <><NextStepCard courseKey={session.courseKey} className="mt-6" /><div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={() => setRound(r => r + 1)} className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold">{firstAttemptsOnly ? tr("Try more unanswered questions", "Essayer d’autres questions sans réponse") : tr("Another Quick 10", "Refaire une série de 10 rapides")}</button>
              <Link href={dashboardHref} className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold">{tr("Back to dashboard", "Retour au tableau de bord")}</Link>
            </div></>}
          <div className="mt-5"><ReviewButton examType={session.courseKey} feedbackType="quick10" /></div>
          <SuggestionInvitation courseKey={session.courseKey} source="quick10" />
          <ProductPulse courseKey={session.courseKey} source="quick10" />
        </section>}
        </div>
      </main>
      {canRead && course && current && reader && reader.context === tutorContextKey && notes.open && (
          <TopicNotesDialog suspended={paused} courseLabel={course.shortName} position={position} onDismiss={notes.close}
            returnFocus={notes.open === "question" ? notesTrigger : questionRef}>
            <Quick10Notes course={course} catalogueId={catalogueId} practiceModule={current.module}
              selectedTopic={reader.topic} onSelect={topic => setReader({ ...reader, topic })} />
          </TopicNotesDialog>
      )}
      {tutorOpen && session && tutorQuestion && (
        <TutorPanelPlacement.Provider value="workspace">
          <div id="quick10-tutor" className="practice-tutor-slot">
            <AITutor key={tutorContextKey}
              // AITutor's legacy bank type requires answer fields. Do not invent
              // them for an unanswered Quick10 question; the runtime supports omissions.
              question={tutorQuestion as Question}
              userAnswer={reveal?.picked ?? pendingAnswer?.selectedIndex ?? null}
              history={[]} patternMode={false} onClose={dismissTutor} examType={session.courseKey} />
          </div>
        </TutorPanelPlacement.Provider>
      )}
    </div>
    </StudyLocaleProvider>
  );
}
