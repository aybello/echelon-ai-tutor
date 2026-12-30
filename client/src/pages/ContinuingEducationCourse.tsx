import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { onlineManager } from "@tanstack/react-query";
import { PersonalBillingSession } from "@/components/PersonalBillingSession";
import { useCourseVerification } from "@/components/academy/useCourseVerification";
import { useExamHistoryGuard } from "@/components/academy/examHistoryGuard";
import { ExamReview, firstPendingQuestion, type ExamConflict, type ExamDraft } from "@/components/academy/ExamRecovery";
import { Link, useRoute } from "wouter";
import { marked } from "marked";
import DOMPurify from "dompurify";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleHelp,
  Clock3,
  FileDown,
  Flag,
  FlagTriangleRight,
  LockKeyhole,
  Menu,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import SiteNav, { ECHELON_LOGO_URL } from "@/components/SiteNav";
import { CoursePractice, useAcademyResume } from "@/components/academy/CoursePractice";
import { CourseCover } from "@/components/academy/CourseCover";
import { LessonExperiment } from "@/components/academy/LessonExperiment";
import { ModuleScope } from "@/components/academy/ModuleScope";
import CeuLearningDiagram from "@/components/CeuLearningDiagram";
import { observeCeuShellLayout } from "@/lib/ceuShellLayout";
import { ceuModuleSlides } from "@shared/ceuSlides";
import { ceuDiagramSlideId } from "@shared/ceuDiagrams";
import { getCeuCourseByKey } from "@shared/ceuCourses";
import { ceuFinalEntry } from "@shared/ceuFinalEntry";
import type { CeuLearningRecord, CeuQuestion } from "@shared/ceuLearning";
import "./ContinuingEducationCourse.css";
import "./ContinuingEducationFoundations.css";

export function LessonMarkdown({ text }: { text: string }) {
  const html = useMemo(
    () => DOMPurify.sanitize(marked.parse(text, { async: false }) as string),
    [text]
  );
  return <div className="ceu-reading" dangerouslySetInnerHTML={{ __html: html }} />;
}

type CourseView = "overview" | "lesson" | "exam" | "results" | "certificate";

function moduleComplete(record: CeuLearningRecord | null | undefined, moduleId: string) {
  const module = record?.modules[moduleId];
  return Boolean(module?.completedAt || module?.exerciseAttempts.some(attempt => attempt.passed));
}

function coursePresentationIntro(title: string) {
  return `${title} is a self-paced operator learning pilot built around focused lessons, practice scenarios and a protected final exam. Progress is saved securely when you sign in.`;
}

function ChoiceList({
  question,
  value,
  onChange,
  disabled,
}: {
  question: CeuQuestion;
  value?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="ceu-choice-list" aria-label={question.prompt}>
      <legend className="sr-only">{question.prompt}</legend>
      {question.choices.map((choice, index) => (
        <label
          className={`ceu-choice${value === index ? " is-selected" : ""}`}
          key={`${question.id}-${index}`}
        >
          <input
            type="radio"
            name={question.id}
            checked={value === index}
            disabled={disabled}
            onChange={() => onChange(index)}
          />
          <span className="ceu-radio" aria-hidden="true" />
          <span>{choice}</span>
        </label>
      ))}
    </fieldset>
  );
}

function QuickCheck({ question, savedChoice, previousAnsweredAt, disabled, signedIn, onCheck }: {
  question: CeuQuestion; savedChoice?: number; disabled: boolean; signedIn: boolean;
  previousAnsweredAt?: string;
  onCheck: (choice: number) => Promise<string>;
}) {
  const [choice, setChoice] = useState<number | undefined>(savedChoice);
  const [feedback, setFeedback] = useState("");
  return <section className="ceu-quick-check"><p>Optional and ungraded</p><h2>{question.prompt}</h2>
    {previousAnsweredAt && <p>You answered an earlier version of this check on {previousAnsweredAt}. That response remains in your history, but its selection and grading do not apply to this revised check. You may answer the revised check separately; module completion is unchanged.</p>}
    <ChoiceList question={question} value={choice} disabled={disabled} onChange={value => { setChoice(value); setFeedback(""); }} />
    {signedIn ? <button type="button" className="ceu-secondary-button" disabled={disabled || choice === undefined}
      onClick={() => { if (choice !== undefined) onCheck(choice).then(setFeedback).catch(() => setFeedback("Not saved. Please retry.")); }}>Check answer</button>
      : <p>Sign in to save your answer and see feedback.</p>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}

function PilotDisclosure() {
  return (
    <p className="ceu-pilot-disclosure">
      <ShieldCheck size={15} aria-hidden="true" />
      Non-credit pilot. This course does not award approved CEUs, operator qualification or regulatory recognition.
    </p>
  );
}

export default function ContinuingEducationCourse() {
  const [, params] = useRoute("/continuing-education/:courseKey");
  const [visit, setVisit] = useState(0);
  // Retire the entire working set, including printable records and queued
  // requests, on account changes, persisted history restores and course exits.
  return (
    <PersonalBillingSession key={`${params?.courseKey}:${visit}`} guardTransport>
      {() => <CourseWorkspace courseKey={params?.courseKey ?? ""} restart={() => setVisit(value => value + 1)} />}
    </PersonalBillingSession>
  );
}

function CourseWorkspace({ courseKey, restart }: { courseKey: string; restart: () => void }) {
  const identity = trpc.ceu.identity.useQuery(undefined, { retry: false, staleTime: 0 });
  const courseQuery = trpc.ceu.course.useQuery({ courseKey }, { retry: false });
  const recordQuery = trpc.ceu.myRecord.useQuery(
    { courseKey },
    { enabled: identity.data?.signedIn === true, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false }
  );
  const utils = trpc.useUtils();
  const [view, setView] = useState<CourseView>("overview");
  const [activeModuleId, setActiveModuleId] = useState("");
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [learnerName, setLearnerName] = useState("");
  const [operatorNumber, setOperatorNumber] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef<HTMLElement>(null);
  const certificateTracked = useRef(false);
  const restoredSavedPosition = useRef(false);
  const [rating, setRating] = useState(0);
  const [courseFeedback, setCourseFeedback] = useState("");
  const [edit, setEdit] = useState<ExamDraft>();
  const [conflict, setConflict] = useState<ExamConflict>();
  const [failedSlide, setFailedSlide] = useState<{ moduleId: string; slideIndex: number }>();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [submittedAttemptId, setSubmittedAttemptId] = useState<string | undefined>();

  const course = courseQuery.data;
  const verification = useCourseVerification(courseKey, recordQuery.data, restart);
  const loading = courseQuery.isLoading || identity.isLoading || (identity.data?.signedIn && recordQuery.isLoading);
  const record = identity.data?.signedIn && !identity.isError ? recordQuery.data : null;
  const draft = edit ?? record?.assessmentDraft;
  const flags = draft?.flaggedQuestionIndexes ?? [];
  const activeModule = course?.modules.find(module => module.id === activeModuleId) ?? course?.modules[0];
  const slides = useMemo(
    () => (activeModule ? ceuModuleSlides(activeModule) : []),
    [activeModule]
  );
  const activeSlide = slides[activeSlideIndex] ?? slides[0];
  const diagramSlideId = useMemo(
    () => (activeModule ? ceuDiagramSlideId(activeModule, slides) : ""),
    [activeModule, slides]
  );
  const completedModules = course?.modules.filter(module => moduleComplete(record, module.id)).length ?? 0;
  const allModulesComplete = !!course && completedModules === course.modules.length;
  useAcademyResume(
    course && identity.data?.signedIn && !identity.isFetching && !recordQuery.isFetching && !recordQuery.isError ? record : null,
    allModulesComplete, setView, setSubmittedAttemptId
  );
  const finalEntry = ceuFinalEntry(record);

  const assessment = trpc.ceu.assessment.useQuery(
    { courseKey, attemptId: record?.assessmentDraft?.attemptId },
    { enabled: view === "exam" && !!record?.assessmentDraft && allModulesComplete && !record.completion, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false }
  );
  const finalPreview = trpc.ceu.finalPreview.useQuery(
    { courseKey },
    { enabled: view === "exam" && (!record || !allModulesComplete), retry: false, refetchOnWindowFocus: false }
  );
  const results = trpc.ceu.results.useQuery(
    { courseKey, attemptId: submittedAttemptId },
    { enabled: view === "results" && !!record && !!submittedAttemptId, retry: false, refetchOnWindowFocus: false }
  );

  const cache = (next: CeuLearningRecord | null) => utils.ceu.myRecord.setData({ courseKey }, next);
  const start = trpc.ceu.start.useMutation({
    onSuccess: next => {
      cache(next);
      setStatus("Your course is ready. Progress saves as you learn.");
      setView("lesson");
    },
    onError: () => setStatus("We could not create your learning record right now. Please try again."),
  });
  // A second click can arrive before React paints the pending state.
  const submittingFinal = useRef(false);
  const save = trpc.ceu.save.useMutation({
    onSettled: (_result, _error, variables) => {
      if (variables.action.type === "exam") submittingFinal.current = false;
    },
    // Fail promptly offline. A paused mutation could replay a discarded edit.
    networkMode: "always",
    retry: false,
    onSuccess: ({ record: next, feedback }, variables) => {
      cache(next);
      setSaveFailed(false);
      if (["slideProgress", "resume", "completeModule"].includes(variables.action.type)) setFailedSlide(undefined);
      if (variables.action.type === "resume") {
        const moduleId = variables.action.moduleId;
        setActiveModuleId(moduleId);
        setActiveSlideIndex(next.modules[moduleId]?.resumeSlideIndex ?? next.modules[moduleId]?.slideIndex ?? 0);
        setDrawerOpen(false);
        setView("lesson");
        setStatus("Progress saved");
      } else if (variables.action.type === "beginExam") {
        setEdit(undefined);
        setCurrentQuestionIndex(firstPendingQuestion(next.assessmentDraft));
        utils.ceu.assessment.invalidate({ courseKey });
        setStatus("Final exam ready");
      } else if (variables.action.type === "check" && typeof feedback === "string") {
        setStatus("Quick check saved. This does not affect your final exam.");
      } else if (variables.action.type === "slideProgress") {
        setActiveSlideIndex(variables.action.slideIndex);
        setStatus("Progress saved");
      } else if (variables.action.type === "completeModule") {
        const action = variables.action;
        const moduleIndex = course?.modules.findIndex(module => module.id === action.moduleId) ?? -1;
        const nextModule = course?.modules[moduleIndex + 1];
        setStatus("Module completed. Your progress is saved.");
        if (nextModule) {
          setActiveModuleId(nextModule.id);
          setActiveSlideIndex(next.modules[nextModule.id]?.resumeSlideIndex ?? next.modules[nextModule.id]?.slideIndex ?? 0);
        } else {
          setView("overview");
        }
      } else if (variables.action.type === "evaluation") {
        setStatus("Thank you. Your course feedback is saved.");
      } else if (variables.action.type === "examDraft") {
        setEdit(undefined);
        setStatus("Answers saved");
      } else if (variables.action.type === "exam") {
        setSubmittedAttemptId(variables.action.attemptId);
        setStatus(next.completion ? "Final exam submitted. Your certificate is ready." : "Final exam submitted. Review your feedback.");
        setView("results");
        utils.ceu.results.invalidate({ courseKey, attemptId: variables.action.attemptId });
      }
    },
    onError: (error, variables) => {
      setSaveFailed(true);
      if (variables.action.type === "slideProgress") setFailedSlide(variables.action);
      if (error.data?.code === "CONFLICT") {
        if (variables.action.type === "exam" || variables.action.type === "examDraft") {
          setStatus("This exam changed in another session. Review the saved version.");
          void checkLatestExam();
          return;
        }
        void recordQuery.refetch();
      }
      if (variables.action.type === "examDraft") {
        setStatus("Your latest final-exam change did not save. Retry before leaving this page.");
        return;
      }
      setStatus("We could not save that change right now. Please try again.");
    },
  });

  const pending = start.isPending || save.isPending;
  const examLocked = pending || !!conflict;
  usePageMeta({
    title: course ? `${course.shortTitle} | Echelon Institute` : "Continuing education | Echelon Institute",
    description: "Echelon Institute non-credit pilot course.",
    noindex: true,
  });

  useEffect(() => {
    if (verification.state || view !== "certificate" || !record?.completion || pending || certificateTracked.current || record.audit.some(a => a.action === "certificateViewed")) return;
    certificateTracked.current = true;
    save.mutate({ courseKey, revision: record.revision, action: { type: "certificateViewed" } });
  }, [view, record, pending, courseKey, verification.state]);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view]);

  useLayoutEffect(() => {
    if (shellRef.current && contextRef.current) {
      return observeCeuShellLayout(shellRef.current, contextRef.current);
    }
  }, [view, course, loading, verification.state]);

  useLayoutEffect(() => {
    if (!course) return;
    const nextModuleId = record?.currentModule ?? course.modules[0]?.id ?? "";
    const module = course.modules.find(item => item.id === nextModuleId) ?? course.modules[0];
    if (module && (!activeModuleId || (record && !restoredSavedPosition.current))) {
      if (record) restoredSavedPosition.current = true;
      setActiveModuleId(module.id);
      setActiveSlideIndex(record?.modules[module.id]?.resumeSlideIndex ?? record?.modules[module.id]?.slideIndex ?? 0);
    }
  }, [course, record, activeModuleId]);

  // A save acknowledgement should never jump the learner to another item.
  useLayoutEffect(() => {
    if (view === "exam") setCurrentQuestionIndex(firstPendingQuestion(record?.assessmentDraft));
  }, [view, record?.assessmentDraft?.attemptId]);

  useExamHistoryGuard(!!edit, confirmDiscardUnsavedExam);

  function chooseModule(moduleId: string) {
    if (!course || pending) return;
    const module = course.modules.find(item => item.id === moduleId);
    if (!module) return;
    if (record && !record.completion) {
      setStatus("Saving progress…");
      save.mutate({ courseKey, revision: record.revision, action: { type: "resume", moduleId } });
      return;
    }
    setActiveModuleId(moduleId);
    setActiveSlideIndex(record?.modules[moduleId]?.resumeSlideIndex ?? record?.modules[moduleId]?.slideIndex ?? 0);
    setDrawerOpen(false);
    setView("lesson");
  }

  function saveSlide(nextIndex: number) {
    if (pending) return;
    if (!record || record.completion || !activeModule) {
      setActiveSlideIndex(nextIndex);
      return;
    }
    setStatus("Saving progress…");
    save.mutate({
      courseKey,
      revision: record.revision,
      action: { type: "slideProgress", moduleId: activeModule.id, slideIndex: nextIndex },
    });
  }

  function completeCurrentModule() {
    if (!record || !activeModule || pending) return;
    save.mutate({
      courseKey,
      revision: record.revision,
      action: { type: "completeModule", moduleId: activeModule.id, slideIndex: slides.length - 1 },
    });
  }

  async function checkLatestExam() {
    setConflict("loading");
    try {
      // Do not publish a new version to the working cache until the learner
      // has compared it to the exact draft they edited.
      const latest = await utils.client.ceu.myRecord.query({ courseKey });
      setConflict({ latest });
    } catch {
      setConflict("failed");
    }
  }

  function saveExam(next: ExamDraft, base = record) {
    if (pending || !base?.assessmentDraft || base.assessmentDraft.attemptId !== next.attemptId) return;
    setEdit(next);
    if (!navigator.onLine || !onlineManager.isOnline()) {
      setSaveFailed(true);
      setStatus("Your latest final-exam change did not save. Reconnect and retry before leaving this page.");
      return;
    }
    save.mutate({
      courseKey,
      revision: base.revision,
      action: {
        type: "examDraft",
        attemptId: next.attemptId,
        answers: next.answers,
        flaggedQuestionIndexes: next.flaggedQuestionIndexes ?? [],
      },
    });
  }

  function answerExam(index: number, choice: number) {
    if (!draft || examLocked) return;
    const answers = [...draft.answers];
    answers[index] = choice;
    saveExam({ ...draft, answers });
  }

  function toggleFlag(questionIndex: number) {
    if (!draft || examLocked) return;
    const nextFlags = flags.includes(questionIndex)
      ? flags.filter(index => index !== questionIndex)
      : [...flags, questionIndex].sort((a, b) => a - b);
    saveExam({ ...draft, flaggedQuestionIndexes: nextFlags });
  }

  function resolveExam(latest: CeuLearningRecord | null, merged?: ExamDraft) {
    setConflict(undefined);
    setEdit(undefined);
    setSaveFailed(false);
    setStatus("");
    cache(latest);
    if (merged) saveExam(merged, latest);
    else if (!latest?.assessmentDraft || latest.assessmentDraft.attemptId !== draft?.attemptId ||
      JSON.stringify(latest.assessmentDraft.manifest) !== JSON.stringify(draft.manifest)) {
      setView("overview");
      void utils.ceu.assessment.reset({ courseKey });
    }
  }

  function resetForRetake() {
    setEdit(undefined);
    setCurrentQuestionIndex(0);
    setSubmittedAttemptId(undefined);
    setView("exam");
    save.mutate({ courseKey, revision: record!.revision, action: { type: "beginExam" } });
  }

  function openFinal() {
    if (pending) return;
    const entry = ceuFinalEntry(record);
    if (entry.view === "results") {
      setSubmittedAttemptId(entry.attemptId);
      setView("results");
      return;
    }
    if (entry.view === "certificate") {
      setView("certificate");
      return;
    }
    setCurrentQuestionIndex(0);
    setView("exam");
    if (record && allModulesComplete && !record.assessmentDraft && !pending) {
      save.mutate({ courseKey, revision: record.revision, action: { type: "beginExam" } });
    }
  }

  function confirmDiscardUnsavedExam() {
    if (!edit && !conflict) return true;
    if (pending || conflict === "loading") return false;
    if (edit && !window.confirm("Your latest final-exam change has not saved. Leave and discard it?")) return false;
    if (typeof conflict === "object") cache(conflict.latest);
    setConflict(undefined);
    setEdit(undefined);
    setSaveFailed(false);
    setStatus("");
    return true;
  }

  function changeView(nextView: CourseView) {
    if (!pending && (nextView === view || confirmDiscardUnsavedExam())) setView(nextView);
  }

  if (verification.state === "failed") {
    return <div className="ceu-loading ops-ceu-loading" role="alert">
      We could not verify your course record. Reconnect to continue.
      <button type="button" onClick={verification.check}>Retry</button>
    </div>;
  }
  if (verification.state || loading) return <div className="ceu-loading ops-ceu-loading">Loading course…</div>;
  if (identity.isError && identity.data?.signedIn) {
    return <div className="ceu-loading ops-ceu-loading" role="alert">
      We could not verify your sign-in. Reconnect to continue.
      <button type="button" onClick={() => identity.refetch()}>Retry</button>
    </div>;
  }
  if (!course || !activeModule || !activeSlide) {
    return (
      <div className="ceu-loading ops-ceu-loading">
        <h1>Course unavailable</h1>
        <p>We could not load this course. Please return to the catalogue or try again.</p>
        <Link href="/continuing-education">Course catalogue</Link>
      </div>
    );
  }

  const finalPreviewMode = !record || !allModulesComplete;
  const assessmentQuestions = finalPreviewMode ? (finalPreview.data ?? []) : (assessment.data ?? []);
  const question = assessmentQuestions[currentQuestionIndex];
  const answers = Object.fromEntries(assessmentQuestions.flatMap((item, index) => {
    const answer = draft?.answers[index];
    return answer == null ? [] : [[item.id, answer] as const];
  }));
  const signedIn = identity.data?.signedIn === true;
  const activeModuleIndex = course.modules.findIndex(module => module.id === activeModule.id);
  const activeModuleRecord = record?.modules[activeModule.id];
  const nextModule = course.modules[activeModuleIndex + 1];

  return (
    <div className="ceu-screen ops-ceu-workspace" ref={shellRef} data-site-header={view === "overview" ? "visible" : "hidden"}>
      {view === "overview" && <SiteNav currentPath={`/continuing-education/${courseKey}`} variant="marketing" />}
      <section className="ceu-course-context" ref={contextRef} aria-label="Continuing education course workspace">
        <div className="ceu-course-context-inner">
          <div className="ceu-course-context-identity">
            <Link href="/continuing-education" onClick={event => {
              if (!confirmDiscardUnsavedExam()) event.preventDefault();
            }}>
              <span>Continuing education</span>
              <strong>{course.shortTitle}</strong>
            </Link>
            <small>{getCeuCourseByKey(course.key)?.regionLabel ?? (course.stream === "drinking_water" ? "Drinking water" : "Wastewater")} · Pilot learning</small>
          </div>
          <nav className="ceu-course-context-tabs" aria-label="Course workspace navigation">
            <button type="button" aria-current={view === "overview" ? "page" : undefined} className={view === "overview" ? "is-active" : ""} onClick={() => changeView("overview")}>Overview</button>
            <button type="button" aria-current={view === "lesson" ? "page" : undefined} className={view === "lesson" ? "is-active" : ""} onClick={() => changeView("lesson")}>Lessons</button>
            <button type="button" aria-current={view === "exam" || view === "results" ? "page" : undefined} className={view === "exam" || view === "results" ? "is-active" : ""} onClick={() => {
              if (confirmDiscardUnsavedExam()) openFinal();
            }}>Final exam</button>
            <button type="button" aria-current={view === "certificate" ? "page" : undefined} className={view === "certificate" ? "is-active" : ""} disabled={!record?.completion} onClick={() => changeView("certificate")}>Certificate</button>
          </nav>
          <div className="ceu-course-context-actions">
            {(pending || status) && <span className="ceu-save-status" role="status">{saveFailed ? <CircleHelp size={15} aria-hidden="true" /> : null} {pending ? "Saving…" : status}</span>}
            {view !== "overview" && <button type="button" className="ceu-exit-button" onClick={() => changeView("overview")}>Course overview</button>}
          </div>
        </div>
      </section>

      {view === "overview" && (
        <div className="ceu-overview-shell">
          <section className="ceu-overview-main">
            <p className="ceu-breadcrumb"><Link href="/continuing-education">My courses</Link> / {course.stream === "drinking_water" ? "Drinking water" : "Wastewater"}</p>
            <div className="ceu-pills"><span>Self-paced</span><span>Non-credit pilot</span></div>
            <h1>{course.title}</h1>
            <p className="ceu-course-intro">{coursePresentationIntro(course.title)}</p>
            <div className="ceu-course-facts">
              <span><Clock3 size={19} /> Self-paced · duration being validated</span>
              <span><FileDown size={19} /> {course.modules.length} modules</span>
              <span><Award size={19} /> Final exam, {course.finalQuestionCount} questions</span>
            </div>

            {!signedIn ? (
              <section className="ceu-enrol-card">
                <div>
                  <h2>Preview this course</h2>
                  <p>Explore all lessons for free. Sign in to save your place, take the final exam and earn a non-credit pilot certificate.</p>
                </div>
                <div className="ceu-enrol-actions">
                  <button type="button" className="ceu-primary-button" onClick={() => setView("lesson")}>Open all lessons <ArrowRight size={18} /></button>
                  <button type="button" className="ceu-secondary-button" onClick={openFinal}>Preview sample questions <ArrowRight size={18} /></button>
                </div>
              </section>
            ) : recordQuery.isLoading ? (
              <section className="ceu-enrol-card"><p>Loading your saved course…</p></section>
            ) : recordQuery.isError ? (
              <section className="ceu-enrol-card" role="alert"><p>We could not load your saved course right now. Your learning record has not been changed.</p><button type="button" onClick={() => recordQuery.refetch()}>Retry</button></section>
            ) : !record ? (
              <section className="ceu-enrol-card ceu-enrol-form">
                <div>
                  <h2>Create your learning record</h2>
                  <p>Your name and operator ID appear on the non-credit pilot certificate after a passing final exam.</p>
                </div>
                <div className="ceu-form-grid">
                  <label>Your full name<input value={learnerName} maxLength={150} onChange={event => setLearnerName(event.target.value)} /></label>
                  <label>Operator ID<input value={operatorNumber} maxLength={32} onChange={event => setOperatorNumber(event.target.value)} /></label>
                </div>
                <button
                  type="button"
                  className="ceu-primary-button"
                  disabled={pending || learnerName.trim().length < 2 || operatorNumber.trim().length < 3}
                  onClick={() => start.mutate({ courseKey, learnerName, operatorNumber })}
                >
                  Start and save my learning <ChevronRight size={18} />
                </button>
              </section>
            ) : (
              <section className="ceu-progress-card">
                <div className="ceu-progress-copy">
                  <h2>Your progress</h2>
                  <strong>{Math.round((completedModules / course.modules.length) * 100)}% complete</strong>
                </div>
                <div className="ceu-progress-track" aria-label={`${completedModules} of ${course.modules.length} modules complete`}><span style={{ width: `${(completedModules / course.modules.length) * 100}%` }} /></div>
                <p>{record.completion ? "Course passed. Your pilot certificate is ready." : `Next: ${activeModule.title}, slide ${(activeModuleRecord?.resumeSlideIndex ?? activeModuleRecord?.slideIndex ?? 0) + 1} of ${slides.length}`}</p>
                <button type="button" className="ceu-primary-button" onClick={() => setView(record.completion ? "certificate" : "lesson")}>{record.completion ? "View certificate" : "Continue learning"} <ChevronRight size={18} /></button>
              </section>
            )}

            <CoursePractice courseKey={course.key} moduleIds={course.modules.map(module => module.id)} />

            <section className="ceu-module-list" aria-labelledby="ceu-module-list-title">
              <div className="ceu-section-row"><h2 id="ceu-module-list-title">Course modules</h2><span>{completedModules} of {course.modules.length} modules done</span></div>
              {course.modules.map((module, index) => {
                const done = moduleComplete(record, module.id);
                const current = module.id === activeModule.id && !done;
                return (
                  <button className={`ceu-module-row${current ? " is-current" : ""}`} type="button" key={module.id} disabled={pending} onClick={() => chooseModule(module.id)}>
                    <span className={`ceu-module-marker${done ? " is-done" : ""}`}>{done ? <Check size={18} /> : index + 1}</span>
                    <span className="ceu-module-row-title"><small>Module {index + 1}</small><strong>{module.title}</strong></span>
                    <span className="ceu-module-duration">Self-paced</span>
                    <span className={`ceu-module-status${done ? " is-done" : ""}`}>{done ? "Complete" : current ? "In progress" : "Not started"}</span>
                  </button>
                );
              })}
              <button className="ceu-module-row ceu-final-row" type="button" onClick={openFinal}>
                <span className="ceu-module-marker">{finalPreviewMode ? <CircleHelp size={17} /> : <LockKeyhole size={17} />}</span>
                <span className="ceu-module-row-title"><small>Final exam</small><strong>{finalPreviewMode ? "Sample questions, read-only preview" : finalEntry.view === "results" ? "View latest results" : `${course.finalQuestionCount} questions, 80% to pass`}</strong></span>
                <span className="ceu-module-duration">No timer</span>
                <span className="ceu-module-status">{finalPreviewMode ? "Open to inspect" : finalEntry.view === "results" ? "Results available" : "Available"}</span>
              </button>
            </section>
          </section>

          <aside className="ceu-overview-side">
            <CourseCover courseKey={course.key} variant="overview" />
            <section className="ceu-info-card"><h2>How this course works</h2><ol><li><b>1</b><span>Work through the lesson slides at your own pace.</span></li><li><b>2</b><span>Use optional quick checks to reinforce the ideas.</span></li><li><b>3</b><span>Pass the final exam with 80% or higher.</span></li><li><b>4</b><span>Download your non-credit pilot certificate after you pass.</span></li></ol></section>
            <section className="ceu-info-card"><h2>What you will be able to do</h2><ul>{course.modules.flatMap(module => module.objectives).slice(0, 5).map(objective => <li key={objective}><Check size={17} />{objective}</li>)}</ul></section>
            <section className="ceu-reminder-card"><CircleCheck size={20} /><span>{record ? "Check the saving status before you leave." : "Sign in and start a learning record to save your place."}</span></section>
            <PilotDisclosure />
          </aside>
        </div>
      )}

      {view === "lesson" && (
        <div className="ceu-player-shell">
          <button className="ceu-module-drawer-trigger" type="button" onClick={() => setDrawerOpen(open => !open)} aria-expanded={drawerOpen}><Menu size={18} /> Course modules</button>
          <aside className={`ceu-player-sidebar${drawerOpen ? " is-open" : ""}`} aria-label="Course progress">
            <div className="ceu-sidebar-progress"><div><strong>Course progress</strong><span>{Math.round((completedModules / course.modules.length) * 100)}%</span></div><div className="ceu-progress-track"><span style={{ width: `${(completedModules / course.modules.length) * 100}%` }} /></div></div>
            <nav>
              {course.modules.map((module, index) => {
                const done = moduleComplete(record, module.id);
                const active = module.id === activeModule.id;
                return <div className="ceu-sidebar-module" key={module.id}>
                  <button type="button" className={`${active ? "is-active" : ""}${done ? " is-complete" : ""}`} onClick={() => chooseModule(module.id)} disabled={pending}>
                    <span>{done ? <Check size={17} /> : index + 1}</span><strong>{module.title}</strong>
                  </button>
                  {active && <ol>{slides.map((slide, index) => <li key={slide.id}><button type="button" aria-current={index === activeSlideIndex ? "step" : undefined} className={index === activeSlideIndex ? "is-current" : ""} disabled={pending || (!!record && !record.completion && index > (record.modules[module.id]?.slideIndex ?? 0) + 1)} onClick={() => { saveSlide(index); setDrawerOpen(false); }}><small>{index + 1}</small>{slide.kind === "quick_check" ? "Quick check" : slide.kind === "takeaways" ? "Key takeaways" : slide.title}</button></li>)}</ol>}
                </div>;
              })}
              <button className="ceu-sidebar-final" type="button" onClick={() => { openFinal(); setDrawerOpen(false); }}>{finalPreviewMode ? <CircleHelp size={16} /> : <LockKeyhole size={16} />} {finalPreviewMode ? "Preview sample questions" : finalEntry.view === "results" ? "View latest results" : "Final exam"}</button>
            </nav>
          </aside>
          <section className="ceu-lesson-stage">
            <div className="ceu-lesson-kicker"><span>MODULE {activeModuleIndex + 1} · {activeModule.title.toUpperCase()}</span><span>Slide {activeSlideIndex + 1} of {slides.length}</span></div>
            <article className="ceu-lesson-card">
              <p className="ceu-slide-eyebrow">{activeSlide.eyebrow}</p>
              <h1>{activeSlide.title}</h1>
              {activeSlide.id === diagramSlideId && <CeuLearningDiagram module={activeModule} />}
              <LessonMarkdown text={activeSlide.body} />
              <LessonExperiment key={activeSlide.id} slideId={activeSlide.id} />
              {course.key === "ceu-basic-safety" && activeSlide.kind === "overview" && (
                <img className="ceu-safety-illustration" src="/manus-storage/ceu-basic-safety-cover_008a7f91.jpg" alt={`${activeModule.title}: illustrative training scene, not a work procedure`} />
              )}
              {activeSlide.kind === "quick_check" && activeModule.checks.map(check => (
                <QuickCheck key={`${activeModule.id}-${check.id}`} question={check}
                  savedChoice={activeModuleRecord?.checks[check.id]?.selectedIndex}
                  previousAnsweredAt={check.previousQuestionId ? activeModuleRecord?.checks[check.previousQuestionId]?.answeredAt : undefined}
                  disabled={pending || !!record?.completion} signedIn={!!record}
                  onCheck={choice => save.mutateAsync({ courseKey, revision: record!.revision,
                    action: { type: "check", moduleId: activeModule.id, questionId: check.id, choice }
                  }).then(result => typeof result.feedback === "string" ? result.feedback : "Answer saved")} />
              ))}
              {activeSlide.kind === "evidence" && <p className="ceu-fictional-note">All facility names, records, values and scenarios in this lesson are fictional training material.</p>}
              {activeSlide.kind === "evidence" && activeSlide.caseSolution && (
                <details key={activeSlide.id} className="ceu-case-solution">
                  <summary>Show a worked solution (optional)</summary>
                  <p>Try your own response first, then compare your reasoning. This feedback is ungraded and is not an operating procedure.</p>
                  <LessonMarkdown text={activeSlide.caseSolution} />
                </details>
              )}
            </article>
            <ModuleScope sourceIds={activeModule.sourceIds} />
            <section className="ceu-source-strip"><strong>Sources for this module</strong>{course.sources.filter(source => activeModule.sourceIds.includes(source.id)).map(source => <div key={source.id}>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title} <ArrowRight size={14} /></a> : <strong className="ceu-print-reference">{source.title} <span>Print reference</span></strong>}<p>{source.section}</p><p><strong>Jurisdiction:</strong> {source.jurisdiction}</p></div>)}</section>
            <footer className="ceu-lesson-footer">
              {failedSlide?.moduleId === activeModule.id && (
                <div className="ceu-exam-save-warning" role="alert">
                  Slide progress did not save. You are still on slide {activeSlideIndex + 1}.
                  <button type="button" disabled={pending} onClick={() => saveSlide(failedSlide.slideIndex)}>Retry</button>
                </div>
              )}
              <button type="button" className="ceu-back-button" disabled={pending || activeSlideIndex === 0} onClick={() => saveSlide(Math.max(0, activeSlideIndex - 1))}><ArrowLeft size={18} /> Back</button>
              <div className="ceu-slide-dots" aria-label={`Slide ${activeSlideIndex + 1} of ${slides.length}`}>{slides.map((slide, index) => <span key={slide.id} className={index === activeSlideIndex ? "is-active" : ""} />)}</div>
              {activeSlideIndex === slides.length - 1 ? record ? <button type="button" className="ceu-primary-button" disabled={pending || moduleComplete(record, activeModule.id)} onClick={completeCurrentModule}>{moduleComplete(record, activeModule.id) ? "Module complete" : "Complete module"} <Check size={18} /></button> : nextModule ? <button type="button" className="ceu-primary-button" onClick={() => chooseModule(nextModule.id)}>Next module <ArrowRight size={18} /></button> : <button type="button" className="ceu-primary-button" onClick={openFinal}>Preview sample questions <ArrowRight size={18} /></button> : <button type="button" className="ceu-primary-button" disabled={pending} onClick={() => saveSlide(activeSlideIndex + 1)}>Next <ArrowRight size={18} /></button>}
            </footer>
            {!record && <p className="ceu-signin-note">Sign in to save slide progress and complete this module.</p>}
          </section>
        </div>
      )}

      {view === "exam" && (
        <div className="ceu-exam-shell">
          <section className="ceu-exam-main">
            <div className="ceu-exam-status"><strong>Question {currentQuestionIndex + 1} of {assessmentQuestions.length || course.finalQuestionCount}</strong><span>{finalPreviewMode ? "Read-only inspection" : `${Object.keys(answers).length} answered`}</span></div>
            <div className="ceu-progress-track ceu-exam-track"><span style={{ width: `${assessmentQuestions.length ? ((currentQuestionIndex + 1) / assessmentQuestions.length) * 100 : 0}%` }} /></div>
            {finalPreviewMode ? finalPreview.isLoading ? <section className="ceu-empty-state"><h1>Loading sample questions…</h1></section> : finalPreview.isError ? <section className="ceu-empty-state"><h1>Sample questions unavailable</h1><p>We could not load the read-only question set right now. Your saved learning has not changed.</p><button type="button" onClick={() => finalPreview.refetch()}>Retry</button></section> : question ? <>
              <article className="ceu-exam-question-card">
                <div className="ceu-question-top"><span>Read-only inspection. Answers and scoring are unavailable in preview.</span></div>
                <h1>{question.prompt}</h1>
                <ChoiceList question={question} disabled onChange={() => undefined} />
              </article>
              <footer className="ceu-exam-footer"><button type="button" className="ceu-back-button" disabled={currentQuestionIndex === 0} onClick={() => setCurrentQuestionIndex(index => index - 1)}><ArrowLeft size={18} /> Previous</button>{currentQuestionIndex === assessmentQuestions.length - 1 ? <button type="button" className="ceu-primary-button" onClick={() => setView("overview")}>Return to course</button> : <button type="button" className="ceu-primary-button" onClick={() => setCurrentQuestionIndex(index => index + 1)}>Next question <ArrowRight size={18} /></button>}</footer>
            </> : null : !record?.assessmentDraft ? <section className="ceu-empty-state"><h1>{pending ? "Preparing your final exam…" : "Open your final exam"}</h1><button type="button" disabled={pending} onClick={openFinal}>Open final exam</button></section> : assessment.isLoading ? <section className="ceu-empty-state"><h1>Loading final exam…</h1></section> : assessment.isError ? <section className="ceu-empty-state"><h1>Final exam unavailable</h1><p>The final exam is temporarily unavailable. Your saved learning has not changed.</p><button type="button" onClick={() => assessment.refetch()}>Retry</button></section> : question ? <>
              <article className="ceu-exam-question-card">
                <div className="ceu-question-top"><span>Choose one answer.</span><button type="button" className={`ceu-flag-button${flags.includes(currentQuestionIndex) ? " is-flagged" : ""}`} disabled={examLocked} onClick={() => toggleFlag(currentQuestionIndex)}><Flag size={17} /> {flags.includes(currentQuestionIndex) ? "Flagged for review" : "Flag for review"}</button></div>
                <h1>{question.prompt}</h1>
                <ChoiceList question={question} value={answers[question.id]} disabled={examLocked} onChange={choice => answerExam(currentQuestionIndex, choice)} />
              </article>
              {conflict ? (
                <ExamReview conflict={conflict} base={record.assessmentDraft} local={edit}
                  questions={assessmentQuestions} retry={checkLatestExam} resolve={resolveExam} />
              ) : edit && <p className="ceu-exam-save-warning" role="alert">Your latest change has not saved. <button type="button" onClick={() => saveExam(edit)} disabled={pending}>Retry save</button></p>}
              <footer className="ceu-exam-footer"><button type="button" className="ceu-back-button" disabled={pending || currentQuestionIndex === 0} onClick={() => setCurrentQuestionIndex(index => index - 1)}><ArrowLeft size={18} /> Previous</button>{currentQuestionIndex === assessmentQuestions.length - 1 ? <button type="button" className="ceu-primary-button" disabled={examLocked || !!edit || !assessmentQuestions.every(item => answers[item.id] !== undefined)} onClick={() => {
                if (submittingFinal.current || !record?.assessmentDraft || examLocked || edit) return;
                if (!window.confirm("Submit your final exam? You can review your results after submission.")) return;
                submittingFinal.current = true;
                save.mutate({ courseKey, revision: record.revision, action: {
                  type: "exam", attemptId: record.assessmentDraft.attemptId,
                  answers: assessmentQuestions.map(item => answers[item.id]),
                } });
              }}>Submit exam</button> : <button type="button" className="ceu-primary-button" disabled={pending} onClick={() => setCurrentQuestionIndex(index => index + 1)}>Next question <ArrowRight size={18} /></button>}</footer>
            </> : null}
          </section>
          <aside className="ceu-exam-sidebar">
            <h2>Questions</h2>
            <div className="ceu-question-grid">{assessmentQuestions.map((item, index) => <button type="button" key={item.id} onClick={() => setCurrentQuestionIndex(index)} aria-current={index === currentQuestionIndex ? "step" : undefined} className={`${!finalPreviewMode && answers[item.id] !== undefined ? "is-answered" : ""}${index === currentQuestionIndex ? " is-current" : ""}${!finalPreviewMode && flags.includes(index) ? " is-flagged" : ""}`} aria-label={`Question ${index + 1}${!finalPreviewMode && answers[item.id] !== undefined ? ", answered" : ""}${!finalPreviewMode && flags.includes(index) ? ", flagged" : ""}`}>{index + 1}</button>)}</div>
            {finalPreviewMode ? <section className="ceu-exam-note"><h3>Open for inspection</h3><p>These samples come from lesson checks. Your graded final uses a separate server-issued question and answer order.</p><p>Sign in and complete the modules to take the final exam. Samples do not count toward a certificate.</p><PilotDisclosure /></section> : <><div className="ceu-exam-legend"><span><i className="is-answered" /> Answered</span><span><i className="is-current" /> Current question</span><span><i className="is-flagged" /> Flagged for review</span></div><section className="ceu-exam-note"><h3>Before you submit</h3><p>You need {Math.ceil((assessmentQuestions.length || course.finalQuestionCount) * 0.8)} of {assessmentQuestions.length || course.finalQuestionCount} to pass.</p><p>There is no timer. Your answers save as you go.</p><p>If you do not pass, review the course and try again.</p><PilotDisclosure /></section></>}
          </aside>
        </div>
      )}

      {view === "results" && (
        <div className="ceu-results-shell">
          {results.isLoading ? <section className="ceu-empty-state"><h1>Loading your results…</h1></section> : results.isError ? <section className="ceu-empty-state"><h1>Results unavailable</h1><p>We could not retrieve this completed final result. Please retry from the course overview.</p></section> : results.data ? <>
            <section className="ceu-result-hero">
              <div className={`ceu-score-orb${results.data.passed ? " is-passed" : ""}`}><strong>{Math.round((results.data.score / results.data.total) * 100)}%</strong><span>{results.data.score} of {results.data.total}</span></div>
              <div><p className={results.data.passed ? "ceu-pass-label" : "ceu-review-label"}>{results.data.passed ? "Passed · pass mark 80%" : "Review needed · pass mark 80%"}</p><h1>{results.data.passed ? "You have completed the course." : "You are close. Review and try again."}</h1><p>{results.data.passed ? "Your non-credit pilot certificate is ready now." : "Review the missed answers, revisit the related lessons and retake the final when you are ready."}</p><div className="ceu-inline-actions">{results.data.passed ? <button type="button" className="ceu-primary-button" onClick={() => setView("certificate")}><FileDown size={18} /> View certificate</button> : <button type="button" className="ceu-primary-button" onClick={resetForRetake}><RotateCcw size={18} /> Retake final exam</button>}<button type="button" className="ceu-secondary-button" onClick={() => setView("overview")}>Back to my course</button></div></div>
            </section>
            <section className="ceu-results-review"><div className="ceu-section-row"><h2>Review your answers</h2><span>{results.data.review.length ? `${results.data.review.length} to review` : "All answers correct"}</span></div>{results.data.review.length ? results.data.review.map((item, index) => <article key={item.id} className="ceu-missed-answer"><p className="ceu-missed-eyebrow">Question {index + 1} · review</p><h3>{item.prompt}</h3><div className="ceu-answer-compare"><div><small>Your answer</small><strong>{item.choices[item.selectedIndex] ?? "No answer"}</strong></div><div><small>Correct answer</small><strong>{item.choices[item.correctIndex]}</strong></div></div><p>{item.explanation}</p><button type="button" className="ceu-text-link" onClick={() => { const module = course.modules.find(module => module.id === item.objective); if (module) { setActiveModuleId(module.id); setActiveSlideIndex(0); setView("lesson"); } }}>Revisit this lesson <ArrowRight size={15} /></button></article>) : <p className="ceu-all-correct"><CheckCircle2 size={20} /> Excellent work. Every final-exam answer was correct.</p>}</section>
            <section className="ceu-info-card"><h2>How useful was this course?</h2>
              {record?.evaluation ? <p>Thank you. Your feedback has been saved.</p> : <>
                <label>Rating <select value={rating} onChange={event => setRating(Number(event.target.value))}><option value={0} disabled>Choose a rating</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} out of 5</option>)}</select></label>
                <label>What would help you at work? (optional)<textarea value={courseFeedback} maxLength={2000} onChange={event => setCourseFeedback(event.target.value)} /></label>
                <button type="button" className="ceu-secondary-button" disabled={pending || rating < 1} onClick={() => save.mutate({ courseKey, revision: record!.revision, action: { type: "evaluation", rating, useful: courseFeedback, improve: "" } })}>Send feedback</button>
              </>}
            </section>
          </> : null}
        </div>
      )}

      {view === "certificate" && (
        <div className="ceu-certificate-page">
          {record?.completion ? <article className="ceu-certificate" id="ceu-certificate">
            <div className="ceu-certificate-top"><img src={ECHELON_LOGO_URL} alt="Echelon Institute" width={40} height={40} /><strong>Echelon Institute</strong></div>
            <p className="ceu-certificate-eyebrow">Certificate of completion</p>
            <p>This certifies that</p>
            <h1>{record.completion.name}</h1>
            <p className="ceu-certificate-operator">Operator ID: {record.completion.operatorNumber}</p>
            <p>has successfully completed the self-paced online pilot course</p>
            <h2>{course.title}</h2>
            <div className="ceu-certificate-stats"><div><small>Completion</small><strong>Self-paced pilot</strong></div><div><small>Final exam score</small><strong>{Math.round((record.completion.finalScore / record.completion.finalTotal) * 100)}%</strong></div><div><small>Date completed</small><strong>{new Date(record.completion.at).toLocaleDateString("en-CA")}</strong></div><div><small>Certificate ID</small><strong>{record.completion.id.slice(0, 8).toUpperCase()}</strong></div></div>
            <div className="ceu-certificate-footer"><div><span>Ayoola Bello</span><strong>Ayoola Bello</strong><small>Founder and CEO, Echelon Institute</small></div><p>{record.completion.statement}</p></div>
          </article> : <section className="ceu-empty-state"><h1>Your certificate will be ready after a passing final exam.</h1><button type="button" className="ceu-primary-button" onClick={() => setView("overview")}>Back to course</button></section>}
          {record?.completion && <div className="ceu-certificate-actions"><button type="button" className="ceu-primary-button" onClick={() => window.print()}><FileDown size={18} /> Print certificate</button><button type="button" className="ceu-secondary-button" onClick={() => setView("overview")}>Back to my courses</button></div>}
        </div>
      )}
    </div>
  );
}
