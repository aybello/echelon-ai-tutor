/**
 * useQuizSession — unified quiz session hook for ALL quiz pages.
 *
 * Encapsulates:
 *   - Two-step confirm → next UX (Ontario pedagogical pattern)
 *   - History tracking with usedIds dedup
 *   - Quick 10 mode (stops at exactly 10, never shows paywall)
 *   - Standard mode paywall gate (after SESSION_SIZE questions for non-unlocked users)
 *   - Missed-questions mode (retry only previously wrong answers)
 *   - Timed mode auto-confirm on timer expiry
 *   - Calc-only filter, module filter
 *   - Session reset, mode change, settings apply
 *   - Back/Next review of saved answers
 *
 * Every quiz page should call this hook and wire the returned values
 * directly into QuizShell props. No quiz logic should live in page files.
 */

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { quebecWastewaterBank } from "@shared/quebecWastewater";
import { legacyQuick10Redirect } from "@/lib/nextStepHref";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { setTrialUnlocked } from "@/components/QuizGate";
import { useAttemptLogger, type QuizMode } from "@/components/QuizModeBar";
import { DEFAULT_QUIZ_SETTINGS, type QuizSettings } from "@/components/QuizSettingsDrawer";
import type { DBQuestion } from "@/hooks/useQuestionBank";
import type { QcStudyScope } from "@/hooks/useQcAccess";
import { clearPracticeResume, practiceItemSignature, practiceResumeScope, readPracticeResume, writePracticeResume, type PracticeResumeDraft, type ResumeItem } from "@/lib/practiceResume";
import { PracticeQueue } from "@/lib/practiceQueue";
import { usPracticeScope } from "@/lib/usPracticeScope";
import { useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { useAssessmentActivity, type ActivityObservation } from "@/hooks/useAssessmentActivity";
import { useStablePracticeActorKey } from "@/components/PracticeSaveStatus";
import { assessmentActivityActions, type AssessmentActivityCapability } from "@shared/assessmentActivity";
// ─── Constants ───────────────────────────────────────────────────────────────
// Default/fallback session size; actual size comes from quizSettings.sessionSize
const DEFAULT_SESSION_SIZE = 15;
export const PRACTICE_QUESTION_REQUEST_TIMEOUT_MS = 15_000;

/**
 * A network request must never strand a learner on a permanent loading state.
 * The underlying tRPC request may complete later, but the active queue treats a
 * timed-out request as failed and offers the learner a deliberate retry.
 */
export function withPracticeQuestionTimeout<T>(
  request: Promise<T>,
  timeoutMs = PRACTICE_QUESTION_REQUEST_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Question delivery is taking too long. Please retry."));
    }, timeoutMs);
    request.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

// ─── Types ───────────────────────────────────────────────────────────────────
export interface HistoryEntry {
  questionId: number;
  module: string;
  difficulty?: string;
  correct?: boolean;
  confidence: number | null;
  selectedOption: number | null;
  questionObj: DBQuestion;
}

interface ForwardNavigationSnapshot {
  question: DBQuestion;
  selected: number | null;
  confidence: number | null;
  confirmed: boolean;
  showSteps: boolean;
  tutorOpen: boolean;
}

// Persist references and choices only. Paid content and attempt tokens must be
// issued again by the server under the current access decision.
function checkpointItem(question: DBQuestion, selected: number | null, confidence: number | null, confirmed: boolean): ResumeItem {
  return { id: question.id, selected, confidence, confirmed, signature: practiceItemSignature(question) };
}

export type QcPracticeScope = QcStudyScope & { onLocked?: () => void; onUnlocked?: () => void; fixedPreview?: boolean };

export interface UseQuizSessionConfig {
  /** The bank key used for tRPC queries, e.g. "class1-water", "wpi-class1-water", "oit" */
  examType: string;
  /** All questions loaded from useQuestionBank */
  allQuestions: DBQuestion[];
  /** Provided only by the keyed Quebec route, after a settled access decision. */
  qcScope?: QcPracticeScope;
  qcPaused?: boolean;
  /** Deliberately free courses use the standard workspace without a trial gate. */
  freeCourse?: boolean;
  /** Let this course expose the AI Tutor during its free preview. Defaults to
   *  true: every course offers a free AI Tutor preview, and the server enforces
   *  the per-course free-message cap. Pass false to hide the tutor entirely. */
  freeTutorPreview?: boolean;
}

export interface UseQuizSessionReturn {
  // ── State ──────────────────────────────────────────────────────────────────
  history: HistoryEntry[];
  current: DBQuestion | null;
  selected: number | null;
  confidence: number | null;
  confirmed: boolean;
  showSteps: boolean;
  tutorOpen: boolean;
  selectedModule: string | null;
  calcOnly: boolean;
  noCalcQuestions: boolean;
  quizMode: QuizMode;
  quizSettings: QuizSettings;
  settingsOpen: boolean;
  trialDone: boolean;
  trialUnlocked: boolean;
  missedCount: number;
  questionStatus: "loading" | "error" | "empty" | undefined;
  questionError: string;
  retryQuestions: () => void;
  availableQuestionCount: number;

  // ── Derived ────────────────────────────────────────────────────────────────
  correctCount: number;
  wrongCount: number;
  sessionSize: number;

  // ── Actions ────────────────────────────────────────────────────────────────
  handleConfirm: () => void;
  handleNext: () => void;
  goBack: () => void;
  resetSession: () => void;
  handleModeChange: (mode: QuizMode) => void;
  handleCalcOnlyToggle: () => void;
  handleModuleChange: (mod: string | null) => void;
  handleTimeUp: () => void;
  handleSettingsApply: (settings: QuizSettings) => void;
  handleGateUnlocked: () => void;
  setSelected: (idx: number | null) => void;
  setConfidence: (v: number | null) => void;
  setShowSteps: React.Dispatch<React.SetStateAction<boolean>>;
  setTutorOpen: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;

  // ── Initialization ─────────────────────────────────────────────────────────
  initialized: boolean;
  initialize: () => void;

  // ── Exam context (for AI tutor memory) ─────────────────────────────────────
  examType: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function pickRandom<T>(arr: T[]): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Build the single canonical client-side record for a submitted answer. */
export function createHistoryEntry(
  question: DBQuestion,
  selectedOption: number | null,
  confidence: number | null,
): HistoryEntry {
  return {
    questionId: question.id,
    module: question.module,
    difficulty: question.difficulty ?? undefined,
    correct: selectedOption === null ? undefined : selectedOption === (question.correctIndex ?? 0),
    confidence,
    selectedOption,
    questionObj: question,
  };
}

export function summarizeHistory(history: HistoryEntry[]): {
  correctCount: number;
  wrongCount: number;
} {
  const correctCount = history.filter((entry) => entry.correct === true).length;
  return { correctCount, wrongCount: history.filter(entry => entry.correct === false).length };
}

/**
 * A locked preview is a fixed, small sample. Applying module or calculation
 * filters to that sample can leave a learner with no question even though the
 * paid course bank has questions in that category. Keep those filters for
 * active passes and deliberately free courses only.
 */
export function canUsePracticeFilters(
  freeCourse: boolean,
  trialUnlocked: boolean,
): boolean {
  return freeCourse || trialUnlocked;
}

/**
 * Preserve a deep-linked paid filter until the server has finished deciding
 * whether the learner has a pass. Clearing it before that decision can make a
 * paid learner lose a valid bookmarked, topic, or calculation selection.
 */
export function shouldClearLockedPreviewFilters(input: {
  pageLocked: boolean;
  pageQuestionCount: number;
  selectedModule: string | null;
  calcOnly: boolean;
}): boolean {
  if (!input.pageLocked || input.pageQuestionCount > 0) {
    return false;
  }
  return input.selectedModule !== null || input.calcOnly;
}

/** Only the request made for the currently rendered practice queue may update UI state. */
export function shouldApplyPracticePageResult(
  requestGeneration: number,
  activeGeneration: number,
): boolean {
  return requestGeneration === activeGeneration;
}

/** Only the currently rendered queue may update the learner-facing state. */
export function shouldApplyPracticeQueueResult(
  requestQueue: unknown,
  activeQueue: unknown,
): boolean {
  return requestQueue === activeQueue;
}

// ─── Adaptive next-question selection ────────────────────────────────────────
export function getAdaptiveNext(
  history: HistoryEntry[],
  pool: DBQuestion[],
  trialUnlocked: boolean,
): DBQuestion | null {
  if (pool.length === 0) return null;

  // For trial phase, prefer medium/hard questions
  if (!trialUnlocked && history.length < DEFAULT_SESSION_SIZE) {
    const hardPool = pool.filter(
      (q) => q.difficulty === "medium" || q.difficulty === "hard",
    );
    if (hardPool.length > 0) return pickRandom(hardPool);
  }

  // Adaptive: if recent history has weak modules, bias towards them
  if (history.length >= 3) {
    const recent = history.slice(-6);
    const moduleCounts: Record<string, { wrong: number; total: number }> = {};
    recent.forEach((h) => {
      if (!moduleCounts[h.module])
        moduleCounts[h.module] = { wrong: 0, total: 0 };
      moduleCounts[h.module].total++;
      if (h.correct === false) moduleCounts[h.module].wrong++;
    });
    const weakModules = Object.entries(moduleCounts)
      .filter(([, v]) => v.wrong / v.total >= 0.5)
      .map(([k]) => k);
    if (weakModules.length > 0) {
      const weakQ = pool.filter((q) => weakModules.includes(q.module));
      if (weakQ.length > 0) return pickRandom(weakQ);
    }
  }

  return pickRandom(pool);
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export function useQuizSession({
  examType,
  allQuestions,
  qcScope,
  qcPaused = false,
  freeCourse = false,
  freeTutorPreview = true,
}: UseQuizSessionConfig): UseQuizSessionReturn {
  // ── URL params ─────────────────────────────────────────────────────────────
  const searchString = useSearch();
  const usPractice = usPracticeScope(examType, searchString);
  const _urlParams = new URLSearchParams(qcScope?.fixedPreview ? "" : searchString);
  const canAct = useCallback(() => !qcScope || (!qcPaused && qcScope.isCurrent()), [qcScope, qcPaused]);
  const [, navigateTo] = useLocation();
  // Old links to the in-page Quick 10 now open the Quick 10 screen, which chooses the questions on the server.
  const legacyQuick10Target = legacyQuick10Redirect(_urlParams.get("mode"), examType, searchString);
  useEffect(() => {
    if (legacyQuick10Target) navigateTo(legacyQuick10Target, { replace: true });
  }, [legacyQuick10Target, navigateTo]);
  const initialCalcOnly = _urlParams.get("calcOnly") === "true";
  const initialMode = (() => {
    const m = _urlParams.get("mode");
    if (m === "missed" || m === "bookmarked" || m === "low-confidence" || m === "quick10") return m as QuizMode;
    return "standard" as QuizMode;
  })();
  // A module is a learner-selected chapter filter. Diagnostic recommendations
  // use canonical question topics, which are often different from chapters.
  const initialModule = _urlParams.get("module") ?? null;
  const initialTopic = _urlParams.get("topic") ?? null;

  // ── Core state ─────────────────────────────────────────────────────────────
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [usedIds, setUsedIds] = useState<Set<number>>(new Set());
  const [current, setCurrent] = useState<DBQuestion | null>(null);
  const [selected, setSelectedState] = useState<number | null>(null);
  const [confidence, setConfidenceState] = useState<number | null>(null);
  // Back/Next is view navigation, not a durable attempt undo. Keep the already
  // delivered presentation locally so returning forward never fetches another
  // question or records the same answer twice.
  const forwardNavigationRef = useRef<ForwardNavigationSnapshot[]>([]);
  const clearForwardNavigation = useCallback(() => {
    forwardNavigationRef.current = [];
  }, []);

  // Refs holding the LATEST selected / confidence / handleNext so the timed-mode
  // auto-submit (invoked from a timer closure captured at question load) reads
  // current values instead of stale ones, and the auto-advance uses the
  // post-submit history. Kept in sync by the effect just above handleTimeUp.
  const selectedRef = useRef<number | null>(selected);
  const confidenceRef = useRef<number | null>(confidence);
  const handleNextRef = useRef<() => void>(() => {});
  const timedAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelTimedAdvance = useCallback(() => {
    if (timedAdvanceRef.current !== null) {
      clearTimeout(timedAdvanceRef.current);
      timedAdvanceRef.current = null;
    }
  }, []);

  const [confirmed, setConfirmed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [tutorOpen, setTutorOpenState] = useState(false);
  const [selectedModule, setSelectedModule] = useState<string | null>(initialModule);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(initialTopic);
  const [calcOnly, setCalcOnly] = useState(initialCalcOnly);
  const [noCalcQuestions, setNoCalcQuestions] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // ── Trial / gate state ─────────────────────────────────────────────────────
  // Paid access must be confirmed by the server. Browser flags are not an
  // entitlement source because they can outlive a refunded or expired pass.
  const [trialUnlocked, setTrialUnlockedState] = useState(qcScope ? !!qcScope.owner : freeCourse);
  const [trialDone, setTrialDone] = useState(false);

  // ── Server-side access check — lifts gate for paid users on any device ─────
  // Runs silently in the background. If the server confirms hasAccess:true
  // (e.g. user purchased on another device/browser), unlock the gate immediately.
  // Read stored email and access token for server-side access check (subscription/purchase customers without login)
  const [storedEmailForAccess] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem("echelon_subscription_email")
        ?? localStorage.getItem("echelon_trial_email")
        ?? undefined;
    } catch { return undefined; }
  });
  const [initialAccessToken] = useState<string | undefined>(() => {
    try { return localStorage.getItem("echelon_access_token") ?? undefined; } catch { return undefined; }
  });
  const storedAccessTokenForAccess = qcScope ? qcScope.accessToken : initialAccessToken;
  const { data: accessData } = trpc.stripe.checkAccess.useQuery(
    { examType, email: storedEmailForAccess, accessToken: storedAccessTokenForAccess },
    {
      ...(qcScope && { enabled: false }),
      staleTime: 5 * 60 * 1000,
      retry: false,
      refetchOnWindowFocus: false,
    },
  );
  // Mirror the authoritative server decision so an expired/refunded pass is
  // relocked even when this browser still contains an older unlock flag.
  useEffect(() => {
    if (!qcScope && accessData) {
      const unlocked = freeCourse || accessData.hasAccess === true;
      setTrialUnlockedState(unlocked);
      if (unlocked) {
        setTrialUnlocked();
      }
    }
  }, [accessData, freeCourse, qcScope]);

  // ── Quiz mode & settings ───────────────────────────────────────────────────
  const [quizMode, setQuizMode] = useState<QuizMode>(initialMode);
  // A focused link only narrows the normal server-issued practice pool.
  // An explicit mode/module change exits that focus.
  const [revisionSkill, setRevisionSkill] = useState(initialTopic ? _urlParams.get("skill") ?? undefined : undefined);
  const [revisionFocus, setRevisionFocus] = useState<"mock" | "fresh" | undefined>(
    !freeCourse && initialMode === "missed" && _urlParams.get("revision") === "mock" ? "mock"
      : !freeCourse && initialMode === "standard" && initialTopic && _urlParams.get("revision") === "fresh" ? "fresh" : undefined,
  );
  const [quizSettings, setQuizSettings] =
    useState<QuizSettings>(DEFAULT_QUIZ_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activityTracking, setActivityTracking] = useState<AssessmentActivityCapability | null>(null);
  const actorKey = useStablePracticeActorKey(examType);
  const { observeFor: enqueueObservation, retry: retryActivity } = useAssessmentActivity(qcPaused ? null : activityTracking, actorKey);
  // Exact-capability writes use the shared same-actor durable worker, including
  // late canonical acknowledgments and terminal Back/Next review.
  type ObservedPage = { cap: AssessmentActivityCapability; ids: Set<number>; answers: Map<number, boolean | null>; left: boolean; closing: boolean; terminal: boolean; observed: boolean };
  const observedPages = useRef(new Map<string, ObservedPage>());
  const registerQuestions = useCallback((questions: DBQuestion[]) => {
    for (const question of questions) {
      const cap = (question as DBQuestion & { activityTracking?: AssessmentActivityCapability }).activityTracking;
      if (!cap?.tracking) continue;
      let page = observedPages.current.get(cap.capability);
      if (!page) {
        page = { cap, ids: new Set(), answers: new Map(), left: false, closing: false, terminal: false, observed: false };
        observedPages.current.set(cap.capability, page);
      }
      page.ids.add(question.id);
    }
  }, []);
  const settleObservedPages = useCallback(() => {
    if (!canAct()) return;
    for (const page of observedPages.current.values()) {
      if (!page.observed || page.terminal || [...page.answers.values()].some(answer => answer === null)) continue;
      const complete = page.ids.size > 0 && [...page.ids].every(id => page.answers.get(id) === true);
      if (!(page.closing || (page.left && [...page.ids].every(id => page.answers.has(id))))) continue;
      page.terminal = true;
      enqueueObservation(page.cap, { action: complete ? "completed" : "abandoned" });
    }
  }, [enqueueObservation, canAct]);
  // "unverified" also includes loading/error. Only use the anonymous tab's
  // preview once both identity queries explicitly report signed out.
  const oauthIdentity = trpc.auth.me.useQuery(undefined, { retry: false });
  const emailIdentity = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const settledAnonymous = !oauthIdentity.isError && !emailIdentity.isError &&
    !oauthIdentity.isFetching && !emailIdentity.isFetching &&
    oauthIdentity.data === null && !emailIdentity.data?.email && emailIdentity.data !== undefined;
  const authorized = qcScope ? !!qcScope.owner : accessData?.hasAccess;
  // Unknown, expired and cross-account grants cannot inherit a paid draft.
  const resumeContext = quizMode === "standard" && !revisionFocus && !revisionSkill && !quizSettings.timedMode && !qcPaused &&
    (freeCourse || typeof authorized === "boolean") &&
    (actorKey !== "unverified" || (settledAnonymous && (freeCourse || authorized === false))) ?
    JSON.stringify([examType, actorKey, !!usPractice, freeCourse ? "free" : authorized ? "paid" : "preview",
      selectedModule, selectedTopic, calcOnly, quizSettings.difficulty, quizSettings.sessionSize,
      revisionFocus, revisionSkill, !!qcScope?.fixedPreview]) : null;
  type ResumeOwner = { key: string; context: string; generation: number; ready: boolean };
  const resumeOwner = useRef<ResumeOwner | null>(null);
  const resumeFailed = useRef(false);
  const forgetDraft = useCallback(() => {
    if (resumeOwner.current) clearPracticeResume(resumeOwner.current.key);
    resumeOwner.current = null;
    resumeFailed.current = false;
  }, []);
  const resumeInitialized = useRef(false);
  const previousScope = useRef({ actorKey, examType, usPractice, authorized });
  useEffect(() => {
    // Do not carry an old answer or Back target across a market switch.
    if (qcScope || (previousScope.current.actorKey === actorKey && previousScope.current.examType === examType && previousScope.current.usPractice === usPractice && previousScope.current.authorized === authorized)) return;
    previousScope.current = { actorKey, examType, usPractice, authorized };
    setCurrent(null);
    setConfirmed(false);
    setSelectedState(null);
    setConfidenceState(null);
    setTrialDone(false);
    if (freeCourse) {
      resumeInitialized.current = false;
      setInitialized(false);
    }
    setHistory([]);
    setUsedIds(new Set());
    clearForwardNavigation();
    observedPages.current.clear();
    setActivityTracking(null);
  }, [actorKey, examType, usPractice, authorized, freeCourse, clearForwardNavigation, qcScope]);
  const questionTracking = (current as (DBQuestion & { activityTracking?: AssessmentActivityCapability }) | null)?.activityTracking;
  const ownsActivityItem = Boolean(questionTracking?.tracking);
  useEffect(() => { setActivityTracking(questionTracking?.tracking ? questionTracking : null); }, [questionTracking]);
  const observe = useCallback((event: ActivityObservation) => {
    if (questionTracking?.tracking) enqueueObservation(questionTracking, event);
  }, [questionTracking, enqueueObservation]);
  const startedCapabilities = useRef(new Set<string>());
  const previousQuestionCapability = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (freeCourse) registerQuestions(allQuestions);
    const previous = previousQuestionCapability.current;
    if (previous && previous !== questionTracking?.capability) {
      const page = observedPages.current.get(previous);
      if (page) page.left = true;
      settleObservedPages();
    }
    previousQuestionCapability.current = questionTracking?.capability;
  }, [allQuestions, freeCourse, questionTracking, registerQuestions, settleObservedPages]);
  const presentationRef = useRef("");
  useEffect(() => {
    if (!canAct() || !current || !ownsActivityItem) return;
    const page = observedPages.current.get(questionTracking!.capability);
    if (page) page.observed = true;
    if (!startedCapabilities.current.has(questionTracking!.capability)) {
      startedCapabilities.current.add(questionTracking!.capability);
      observe({ action: "started" });
    }
    const key = `${questionTracking?.sessionId}:${current.id}`;
    if (presentationRef.current === key) return;
    presentationRef.current = key;
    observe({ action: "item_presented", itemId: String(current.id) });
  }, [activityTracking, current, ownsActivityItem, observe, canAct]);
  // An explanation is displayed automatically, not proof it was read or requested.
  const explanationRef = useRef("");
  useEffect(() => {
    if (!canAct() || !current || !confirmed || !ownsActivityItem || !current.explanation) return;
    const key = `${questionTracking?.sessionId}:${current.id}`;
    if (explanationRef.current === key) return;
    explanationRef.current = key;
    observe({ action: "explanation_opened", itemId: String(current.id) });
  }, [activityTracking, confirmed, current, ownsActivityItem, observe, canAct]);
  const setShowStepsObserved: React.Dispatch<React.SetStateAction<boolean>> = useCallback(value => {
    const next = typeof value === "function" ? value(showSteps) : value;
    if (next && !showSteps && confirmed && current?.steps?.length && ownsActivityItem) {
      observe({ action: "explanation_opened", itemId: String(current.id) });
    }
    setShowSteps(next);
  }, [confirmed, current, ownsActivityItem, observe, showSteps]);
  const analyticsMutation = trpc.funnelAnalytics.track.useMutation();
  const analyticsStartedRef = useRef(false);
  const analyticsCompletedRef = useRef(false);

  const resetAnalyticsTracking = useCallback(() => {
    analyticsStartedRef.current = false;
    analyticsCompletedRef.current = false;
  }, []);

  const trackQuizCompleted = useCallback((
    completedHistory: HistoryEntry[],
    completionReason: "session_limit" | "preview_gate" | "pool_exhausted",
  ) => {
    if (analyticsCompletedRef.current || completedHistory.length === 0) return;
    analyticsCompletedRef.current = true;
    const totals = summarizeHistory(completedHistory);
    analyticsMutation.mutate({
      event: "quiz_completed",
      visitorId: getAnonymousAnalyticsId(),
      examType,
      quizMode,
      questionCount: completedHistory.length,
      correctCount: totals.correctCount,
      completionReason,
    });
  }, [analyticsMutation, examType, quizMode]);

  // ── Missed-questions data ──────────────────────────────────────────────────
  const [missedIds, setMissedIds] = useState<number[]>([]);
  const { data: missedData, refetch: refetchMissed } =
    trpc.quiz.getMissedQuestions.useQuery(
      { examType, limit: 50 },
      { ...(qcPaused && { enabled: false }), refetchOnWindowFocus: false },
    );
  const missedCount = missedData?.total ?? 0;

  // ── Bookmarked questions data ──────────────────────────────────────────────
  const { data: bookmarkedData } = trpc.dashboard.bookmarkedQuestions.useQuery(
    { examType },
    { enabled: freeCourse && quizMode === "bookmarked", refetchOnWindowFocus: false },
  );
  const bookmarkedIds = useMemo(() => new Set((bookmarkedData ?? []).map(r => r.questionId).filter((id): id is number => id != null)), [bookmarkedData]);

  // ── Low-confidence questions data ─────────────────────────────────────────
  // Uses the dedicated lowConfidenceQuestions endpoint (confidence = "low"),
  // not missedQuestions (incorrect answers) — these are distinct concepts.
  const { data: lowConfidenceData } = trpc.dashboard.lowConfidenceQuestions.useQuery(
    { examType, limit: 100 },
    { enabled: freeCourse && quizMode === "low-confidence", refetchOnWindowFocus: false },
  );
  const lowConfidenceIds = useMemo(() => new Set((lowConfidenceData ?? []).map(r => r.questionId).filter((id): id is number => id != null)), [lowConfidenceData]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const { correctCount, wrongCount } = summarizeHistory(history);
  // Request sizing: quick10 is always 10; the free preview is always fixed at
  // DEFAULT_SESSION_SIZE (so the counter/limit shown to a locked user can never
  // disagree with the actual paywall); paid users get their configured setting.
  const configuredSessionSize =
    revisionFocus === "fresh" && trialUnlocked ? 1 :
    quizMode === "quick10"
      ? 10
      : !trialUnlocked
      ? DEFAULT_SESSION_SIZE
      : (quizSettings.sessionSize ?? DEFAULT_SESSION_SIZE);

  const practiceFiltersEnabled = canUsePracticeFilters(freeCourse, trialUnlocked);

  useLearningActivitySession({
    courseKey: examType,
    activityType: "quiz",
    enabled: !qcPaused && initialized && current !== null && !tutorOpen && !trialDone,
    topic: selectedTopic ?? selectedModule ?? current?.topic ?? current?.module ?? null,
    unitsCompleted: history.length,
    score: correctCount,
    total: history.length || undefined,
  });

  // ── Filtered pool ──────────────────────────────────────────────────────────
  const pool = useMemo(() => {
    let qs = allQuestions.filter((q) => !usedIds.has(q.id));
    if (quizMode === "missed" && missedIds.length > 0) {
      const missedSet = new Set(missedIds);
      qs = allQuestions.filter(
        (q) => missedSet.has(q.id) && !usedIds.has(q.id),
      );
    } else if (quizMode === "bookmarked" && bookmarkedIds.size > 0) {
      qs = allQuestions.filter((q) => bookmarkedIds.has(q.id) && !usedIds.has(q.id));
    } else if (quizMode === "low-confidence" && lowConfidenceIds.size > 0) {
      qs = allQuestions.filter((q) => lowConfidenceIds.has(q.id) && !usedIds.has(q.id));
    } else {
      if (selectedModule)
        qs = qs.filter((q) => q.module === selectedModule);
      if (selectedTopic)
        qs = qs.filter((q) => (q.topic ?? q.module) === selectedTopic);
      if (calcOnly) qs = qs.filter((q) => q.isCalc === true);
    }
    // Apply difficulty filter from quiz settings (only when a specific difficulty is chosen)
    if (quizSettings.difficulty && quizSettings.difficulty !== "all") {
      const filtered = qs.filter((q) => q.difficulty === quizSettings.difficulty);
      // Only apply the filter if there are enough questions — otherwise fall back to full pool
      if (filtered.length > 0) qs = filtered;
    }
    return qs;
  }, [allQuestions, usedIds, selectedModule, selectedTopic, calcOnly, quizMode, missedIds, bookmarkedIds, lowConfidenceIds, quizSettings.difficulty]);

  // ── Clear UI state helper ──────────────────────────────────────────────────
  const clearUI = useCallback(() => {
    cancelTimedAdvance();
    setSelectedState(null);
    setConfidenceState(null);
    setConfirmed(false);
    setShowSteps(false);
    setTutorOpenState(false);
  }, [cancelTimedAdvance]);

  // ── Set selected (only when not confirmed) ─────────────────────────────────
  const setSelected = useCallback(
    (idx: number | null) => {
      if (!confirmed) {
        if (idx !== null && idx !== selected && current && ownsActivityItem && (assessmentActivityActions as readonly string[]).includes("selection_changed")) {
          observe({ action: "selection_changed" as typeof assessmentActivityActions[number], itemId: String(current.id), chosenAnswer: String(idx) });
        }
        setSelectedState(idx);
      }
    },
    [confirmed, selected, current, ownsActivityItem, observe],
  );

  const setConfidence = useCallback(
    (v: number | null) => {
      if (!confirmed) setConfidenceState(v);
    },
    [confirmed],
  );

  const tutorHasAccess = qcScope ? trialUnlocked : accessData?.hasAccess === true;
  const setTutorOpen = useCallback((v: boolean) => {
    if (v && !freeTutorPreview && !tutorHasAccess) {
      toast("AI Tutor is included with an active course pass", {
        description: "Unlock this course with a paid pass to ask the tutor questions.",
      });
      return;
    }
    if (v && !tutorOpen) {
      analyticsMutation.mutate({ event: "ai_tutor_opened", examType, visitorId: getAnonymousAnalyticsId() });
    }
    setTutorOpenState(v);
  }, [tutorHasAccess, analyticsMutation, examType, freeTutorPreview, tutorOpen]);

  const utils = trpc.useUtils();
  const [revision, setRevision] = useState(0);
  const [questionStatus, setQuestionStatus] = useState<"loading" | "error" | "empty" | undefined>(freeCourse ? undefined : "loading");
  const [questionError, setQuestionError] = useState("");
  const [availableQuestionCount, setAvailableQuestionCount] = useState(allQuestions.length);
  const visited = useMemo(() => new Set<number>(), [examType, usPractice, actorKey, authorized]);
  // An unfilled QC replacement inherits only evidence of a drain for the
  // same configuration, never the retired queue or its rows.
  const drainedQcGeneration = useRef<number | null>(null);
  const fetchRef = useRef(utils.client.quiz.getRandomQuestions.query);
  fetchRef.current = utils.client.quiz.getRandomQuestions.query;
  const queueConfig = useMemo(() => JSON.stringify({
    examType,
    usPractice,
    selectedModule,
    selectedTopic,
    calcOnly,
    difficulty: quizSettings.difficulty,
    quizMode,
    revisionFocus,
    revisionSkill,
    revision,
    actorKey: qcScope ? undefined : actorKey,
    effectiveTier: qcScope ? undefined : authorized,
    timed: quizSettings.timedMode,
    accessToken: qcScope ? undefined : storedAccessTokenForAccess ?? null,
  }), [examType, usPractice, selectedModule, selectedTopic, calcOnly, quizSettings.difficulty, quizSettings.timedMode, quizMode, revisionFocus, revisionSkill, revision, actorKey, authorized, storedAccessTokenForAccess, qcScope]);
  const practiceQueueScope = qcScope ? JSON.stringify([queueConfig, qcScope.key, qcPaused, actorKey]) : queueConfig;
  const logAttemptFn = useAttemptLogger(examType, quizMode, practiceQueueScope);
  const observeAcknowledgedFinish = useCallback(() => {
    if (!canAct()) return;
    for (const page of observedPages.current.values()) page.closing = true;
    settleObservedPages();
  }, [settleObservedPages, canAct]);
  const saveCanonicalAnswer = useCallback((question: DBQuestion, save: Promise<boolean>) => {
    const cap = (question as DBQuestion & { activityTracking?: AssessmentActivityCapability }).activityTracking;
    const page = cap?.tracking ? observedPages.current.get(cap.capability) : undefined;
    if (!page || page.terminal) return;
    page.answers.set(question.id, null);
    const settle = (saved: boolean) => {
      if (!canAct() || observedPages.current.get(page.cap.capability) !== page) return;
      page.answers.set(question.id, saved === true);
      settleObservedPages();
    };
    void save.then(settle, () => settle(false));
  }, [settleObservedPages, canAct]);
  const practiceQueueGenerationRef = useRef(0);
  const practiceQueueGeneration = useMemo(() => {
    practiceQueueGenerationRef.current += 1;
    return practiceQueueGenerationRef.current;
  }, [queueConfig]);
  const seen = useMemo(() => ["standard", "quick10"].includes(quizMode) ? visited : new Set<number>(), [practiceQueueGeneration, quizMode, freeCourse, visited]);
  const activePracticeQueueGeneration = useRef(practiceQueueGeneration);
  activePracticeQueueGeneration.current = practiceQueueGeneration;
  const [initialMissedTotal, setInitialMissedTotal] = useState<{ generation: number; total: number } | null>(null);
  // Review runs to exhaustion. Keep its first eligible total, not the badge or
  // a later page's shrinking latest-miss count, and never reuse a retired total.
  const sessionSize = quizMode === "missed" && trialUnlocked && !freeCourse
    ? (initialMissedTotal?.generation === practiceQueueGeneration ? initialMissedTotal.total : 0)
    : configuredSessionSize;
  const queue = useMemo(() => freeCourse || qcPaused ? null : new PracticeQueue<DBQuestion>(async excludeIds => {
    if (qcScope && !qcScope.isCurrent()) throw new Error("L’accès au cours a changé.");
    const page = await withPracticeQuestionTimeout(fetchRef.current({ bankKey: examType, module: selectedModule ?? undefined, topic: selectedTopic ?? undefined, calcOnly,
      ...(usPractice && { usPractice }), difficulty: quizSettings.difficulty, reviewMode: quizMode === "quick10" ? "standard" : quizMode,
      revision: revisionFocus, skill: revisionSkill,
      excludeIds, limit: revisionFocus === "fresh" ? 1 : Math.min(configuredSessionSize, 50), activityTimed: quizSettings.timedMode, accessToken: storedAccessTokenForAccess }));
    const active = shouldApplyPracticePageResult(practiceQueueGeneration, activePracticeQueueGeneration.current);
    if (qcScope && (!active || !qcScope.isCurrent())) {
      throw new Error("L’accès au cours a changé.");
    }
    if (!active) return page;
    if (qcScope && !qcScope.owner && page.locked !== true) {
      // Only an owner-backed forced preview can switch. Discard even the
      // confirming page: the new paid queue must make its own filtered read.
      if (qcScope.fixedPreview && page.locked === false) qcScope.onUnlocked?.();
      throw new Error("L’accès au cours a changé.");
    }
    if (qcScope?.owner && page.locked !== false) {
      qcScope.onLocked?.();
      throw new Error("L’accès au cours a changé.");
    }
    if (quizMode === "missed") {
      setInitialMissedTotal(previous => previous?.generation === practiceQueueGeneration
        ? previous : { generation: practiceQueueGeneration, total: page.total });
    }
    registerQuestions(page.questions);
    if (!revisionFocus && "topicUnavailable" in page && page.topicUnavailable === true) {
      setSelectedTopic(null);
    }
    if (qcScope) {
      setTrialUnlockedState(!!qcScope.owner && page.locked === false);
    } else if (page.locked === false) {
      setTrialUnlockedState(true);
      setTrialUnlocked();
    } else if (page.locked === true) {
      setTrialUnlockedState(false);
    }
    if (shouldClearLockedPreviewFilters({
      pageLocked: page.locked === true,
      pageQuestionCount: page.questions.length,
      selectedModule,
      calcOnly,
    })) {
      setSelectedModule(null);
      setCalcOnly(false);
    }
    return page;
  }, seen),
    [freeCourse, examType, usPractice, selectedModule, selectedTopic, calcOnly, quizSettings.difficulty, quizMode, revisionFocus, revisionSkill, revision, storedAccessTokenForAccess, practiceQueueGeneration, registerQuestions, qcScope, qcPaused, seen]);
  const activeQueue = useRef(queue);
  activeQueue.current = queue;
  const retireActivity = useCallback(() => {
    forgetDraft();
    observeAcknowledgedFinish();
  }, [forgetDraft, observeAcknowledgedFinish]);
  // A delayed answer belongs to its original queue and mounted session only.
  useEffect(() => cancelTimedAdvance, [queue, cancelTimedAdvance]);
  const fetching = useRef<PracticeQueue<DBQuestion> | null>(null);
  const requestNext = useCallback(async (request: "first" | "advance") => {
    if (!queue || fetching.current === queue || (qcScope && !qcScope.isCurrent())) return;
    fetching.current = queue;
    setQuestionStatus("loading");
    setQuestionError("");
    try {
      const next = await queue.take(pool => qcScope && (!qcScope.isCurrent() || queue !== activeQueue.current) ? null : getAdaptiveNext(history, pool, trialUnlocked));
      if (!shouldApplyPracticeQueueResult(queue, activeQueue.current) || (qcScope && !qcScope.isCurrent())) return;
      if (qcScope) drainedQcGeneration.current = null; // This live queue now has its own result.
      if (resumeOwner.current?.generation === practiceQueueGeneration) resumeOwner.current.ready = true;
      setAvailableQuestionCount(queue.total);
      setCurrent(next);
      clearUI();
      if (next) clearForwardNavigation();
      // A module change keeps past answers. Only advancing past the final
      // question should open results, even if the new filter has no matches.
      const completed = !next && request === "advance" && history.length > 0;
      setQuestionStatus(next || completed ? undefined : "empty");
      if (completed) {
        forgetDraft();
        observeAcknowledgedFinish();
        trackQuizCompleted(history, "pool_exhausted");
      }
    } catch (error) {
      if (!shouldApplyPracticeQueueResult(queue, activeQueue.current) || (qcScope && !qcScope.isCurrent())) return;
      setQuestionError(error instanceof Error ? error.message : "Questions could not be loaded.");
      setQuestionStatus("error");
    } finally { if (fetching.current === queue) fetching.current = null; }
  }, [queue, history, trialUnlocked, clearUI, trackQuizCompleted, clearForwardNavigation, observeAcknowledgedFinish, qcScope, practiceQueueGeneration, forgetDraft]);
  const requestNextRef = useRef(requestNext);
  requestNextRef.current = requestNext;
  // Rehydrate the visible question, review stack, and answered rows together.
  // Never invoke handleConfirm/logAttempt: these answers have already been recorded.
  const restoreView = (draft: PracticeResumeDraft, questions: DBQuestion[]) => {
    const rows = new Map(questions.map(q => [q.id, q]));
    const items = [...draft.history, draft.current, ...draft.forward];
    if (draft.history.length > configuredSessionSize ||
        !items.every(item => {
          const q = rows.get(item.id);
          return q && practiceItemSignature(q) === item.signature &&
            (item.selected === null || (item.selected >= 0 && item.selected < q.options.length));
        })) return false;
    const ids = new Set(draft.history.map(i => i.id));
    if (ids.size !== draft.history.length || !draft.history.every(i => i.confirmed) ||
        ![draft.current, ...draft.forward].every(i => i.confirmed === ids.has(i.id)) ||
        (draft.history.length >= configuredSessionSize && !draft.current.confirmed)) return false;
    const prior = draft.history.map(i => createHistoryEntry(rows.get(i.id)!, i.selected, i.confidence));
    const q = draft.current;
    registerQuestions(questions);
    for (const item of items) seen.add(item.id);
    setHistory(prior);
    setUsedIds(ids);
    setCurrent(rows.get(q.id)!);
    setSelectedState(q.selected);
    setConfidenceState(q.confidence);
    setConfirmed(q.confirmed);
    setTrialDone(!freeCourse && authorized === false && prior.length >= configuredSessionSize);
    setShowSteps(false);
    setTutorOpenState(false);
    forwardNavigationRef.current = draft.forward.map(i => ({
      question: rows.get(i.id)!, selected: i.selected, confidence: i.confidence,
      confirmed: i.confirmed, showSteps: false, tutorOpen: false,
    }));
    analyticsStartedRef.current = true;
    analyticsCompletedRef.current = prior.length >= configuredSessionSize;
    setQuestionStatus(undefined);
    setQuestionError("");
    return true;
  };
  const restoreViewRef = useRef(restoreView);
  restoreViewRef.current = restoreView;
  const liveContext = useRef(resumeContext);
  liveContext.current = resumeContext;
  const lastSetup = useRef<number | null>(null);
  const view = useRef({ hasQuestion: !!current, questionStatus });
  view.current = { hasQuestion: !!current, questionStatus };
  useEffect(() => {
    if (!queue) return;
    const resume = !!qcScope && lastSetup.current === practiceQueueGeneration &&
      (!resumeContext || (resumeOwner.current?.ready && resumeOwner.current.context === resumeContext));
    lastSetup.current = practiceQueueGeneration;
    activeQueue.current = queue;
    let cancelled = false;
    const currentSetup = () => !cancelled && activeQueue.current === queue && liveContext.current === resumeContext;
    setInitialized(true);
    if (!resume) {
      setActivityTracking(null);
      setCurrent(null);
      clearForwardNavigation();
      resumeOwner.current = null;
      resumeFailed.current = false;
      setQuestionStatus("loading");
      const start = async () => {
        if (!resumeContext) { void requestNextRef.current("first"); return; }
        const key = await practiceResumeScope(resumeContext, actorKey !== "unverified");
        if (!currentSetup()) return;
        if (key) {
          const owner = { key, context: resumeContext, generation: practiceQueueGeneration, ready: false };
          resumeOwner.current = owner;
          const draft = readPracticeResume(key);
          if (draft) {
            const ids = [...new Set([...draft.history, draft.current, ...draft.forward].map(i => i.id))];
            const rows: DBQuestion[] = [];
            let total = 0;
            try {
              for (let offset = 0; offset < ids.length; offset += 50) {
                const batch = ids.slice(offset, offset + 50);
                const page = await withPracticeQuestionTimeout(fetchRef.current({ bankKey: examType,
                  module: selectedModule ?? undefined, topic: selectedTopic ?? undefined, calcOnly,
                  ...(usPractice && { usPractice }), difficulty: quizSettings.difficulty,
                  reviewMode: "standard", excludeIds: [], resumeIds: batch, limit: batch.length,
                  accessToken: storedAccessTokenForAccess, activityTimed: false }));
                if (!currentSetup() || (qcScope && !qcScope.isCurrent())) return;
                if (page.locked !== !authorized || page.questions.length !== batch.length ||
                    !page.questions.every((question, i) => question.id === batch[i])) break;
                rows.push(...page.questions);
                total = page.total;
              }
              if (rows.length === ids.length && restoreViewRef.current(draft, rows)) {
                setAvailableQuestionCount(total);
                owner.ready = true;
                return;
              }
              // A withdrawn/changed item or changed access invalidates the whole
              // draft. Do not replay a stale answer against replacement content.
              clearPracticeResume(key);
            } catch {
              if (!currentSetup()) return;
              resumeFailed.current = true;
              setQuestionError("Your practice could not be restored. Retry to keep your place.");
              setQuestionStatus("error");
              return;
            }
          }
        }
        void requestNextRef.current("first");
      };
      void start();
    } else if (view.current.questionStatus === "loading") {
      if (view.current.hasQuestion) setQuestionStatus(undefined);
      else void requestNextRef.current("first");
    }
    return () => {
      cancelled = true;
      // Snapshot the actual queue (including any completed background fill).
      // Another recheck of an untouched replacement must not erase this fact.
      if (qcScope && queue.exhausted && queue.size === 0) drainedQcGeneration.current = practiceQueueGeneration;
      observeAcknowledgedFinish();
      if (activeQueue.current === queue) activeQueue.current = null;
    };
  }, [queue, clearForwardNavigation, observeAcknowledgedFinish, qcScope, practiceQueueGeneration, resumeContext, actorKey,
    authorized, examType, selectedModule, selectedTopic, calcOnly, usPractice, quizSettings.difficulty, storedAccessTokenForAccess]);

  // ── Initialize (call once when allQuestions loads) ──────────────────────────
  const initialize = useCallback(() => {
    if (!freeCourse || initialized || allQuestions.length === 0 || resumeInitialized.current) return;
    resumeInitialized.current = true;
    // Prefer medium/hard for trial phase
    const trialPool = allQuestions.filter(
      (q) => q.difficulty === "medium" || q.difficulty === "hard",
    );
    const startPool = trialPool.length >= 15 ? trialPool : allQuestions;
    setCurrent(pickRandom(startPool));
    setInitialized(true);
  }, [freeCourse, initialized, allQuestions]);

  const freeQuestionsRef = useRef(allQuestions);
  freeQuestionsRef.current = allQuestions;
  const freeBankReady = freeCourse && initialized && allQuestions.length > 0;
  useEffect(() => {
    if (!freeBankReady || !resumeContext) return;
    let cancelled = false;
    void (async () => {
      const key = await practiceResumeScope(resumeContext, actorKey !== "unverified");
      if (!key || cancelled || liveContext.current !== resumeContext) return;
      const owner = { key, context: resumeContext, generation: practiceQueueGeneration, ready: true };
      const draft = readPracticeResume(key);
      if (draft && !restoreViewRef.current(draft, freeQuestionsRef.current)) clearPracticeResume(key);
      resumeOwner.current = owner;
    })();
    return () => { cancelled = true; };
  }, [freeBankReady, resumeContext, actorKey, practiceQueueGeneration]);

  useEffect(() => {
    const owner = resumeOwner.current;
    if (!owner?.ready || owner.generation !== practiceQueueGeneration || owner.context !== resumeContext ||
        !current || questionStatus || (!history.length && selected === null && !confirmed)) return;
    writePracticeResume(owner.key, {
      history: history.map(h => checkpointItem(h.questionObj, h.selectedOption, h.confidence, true)),
      current: checkpointItem(current, selected, confidence, confirmed),
      forward: forwardNavigationRef.current.map(f => checkpointItem(f.question, f.selected, f.confidence, f.confirmed)),
    });
  }, [practiceQueueGeneration, resumeContext, current, history, selected, confidence, confirmed, questionStatus]);

  useEffect(() => {
    if (!canAct() || !initialized || !current || analyticsStartedRef.current) return;
    analyticsStartedRef.current = true;
    analyticsMutation.mutate({ event: "quiz_started", examType, quizMode, visitorId: getAnonymousAnalyticsId() });
  }, [analyticsMutation, current, examType, initialized, quizMode, canAct]);

  // ── Confirm answer (step 1: lock answer, show explanation) ─────────────────
  const handleConfirm = useCallback(() => {
    if (selected === null || !current || confirmed) return;
    const correctIdx = current.correctIndex ?? 0;
    const isCorrect = selected === correctIdx;

    const entry = createHistoryEntry(current, selected, confidence);

    if (ownsActivityItem) observe({ action: "answer_submitted", itemId: String(current.id), chosenAnswer: String(selected), observedCorrect: isCorrect });
    const updatedHistory = [...history, entry];
    setHistory(updatedHistory);
    setUsedIds((s) => new Set([...Array.from(s), current.id]));
    setConfirmed(true);
    setShowSteps(false);

    // Map numeric confidence (0-100 from ConfidenceMeter) to 1/2/3 level
    const confLevel = confidence != null
      ? (confidence <= 4 ? (confidence >= 3 ? 3 : 1) : confidence <= 33 ? 1 : confidence <= 66 ? 2 : 3)
      : null;
    // Log attempt to backend
    saveCanonicalAnswer(current, logAttemptFn({
      questionId: current.id,
      attemptToken: current.attemptToken,
      selectedIndex: selected ?? 0,
      bankKey: examType,
      confidenceLevel: confLevel,
    }));

    // Refetch missed questions if wrong
    if (!isCorrect) setTimeout(() => { if (!qcScope || qcScope.isCurrent()) void refetchMissed(); }, 500);

    // Toast warning at 2 questions before paywall
    if (
      quizMode !== "quick10" &&
      !trialUnlocked &&
      updatedHistory.length === sessionSize - 2
    ) {
      if (qcScope && quebecWastewaterBank(examType)) {
        toast("Il reste 2 questions gratuites");
      } else if (qcScope) {
        toast("Il reste 2 questions gratuites", { description: "Un paiement unique donne accès à ce cours pendant 12 mois." });
      } else {
        toast("2 free questions left", { description: "A one-time payment gives you this course for 12 months." });
      }
    }

    // Check if paywall should trigger (only in standard/missed mode, not quick10)
    if (
      quizMode !== "quick10" &&
      !trialUnlocked &&
      updatedHistory.length >= sessionSize
    ) {
      setTrialDone(true);
      trackQuizCompleted(updatedHistory, "preview_gate");
    } else if ((quizMode === "standard" || quizMode === "quick10") && updatedHistory.length >= sessionSize) {
      trackQuizCompleted(updatedHistory, "session_limit");
    }
  }, [
    selected,
    confidence,
    confirmed,
    current,
    history,
    trialUnlocked,
    logAttemptFn,
    refetchMissed,
    quizMode,
    sessionSize,
    trackQuizCompleted,
    ownsActivityItem,
    observe,
    practiceQueueScope,
    qcScope,
    saveCanonicalAnswer,
  ]);

  // ── Next question (step 2: advance to next question) ───────────────────────
  const handleNext = useCallback(() => {
    // Manual Next must win even while the next page is still loading.
    cancelTimedAdvance();
    const forwardSnapshot = forwardNavigationRef.current.pop();
    if (forwardSnapshot) {
      if (ownsActivityItem) observe({ action: "resumed" });
      setCurrent(forwardSnapshot.question);
      setSelectedState(forwardSnapshot.selected);
      setConfidenceState(forwardSnapshot.confidence);
      setConfirmed(forwardSnapshot.confirmed);
      setShowSteps(forwardSnapshot.showSteps);
      setTutorOpenState(forwardSnapshot.tutorOpen);
      setQuestionStatus(undefined);
      setQuestionError("");
      return;
    }
    // Quick 10 stop: end session cleanly at 10 (never paywalled)
    if (quizMode === "quick10" && history.length >= 10) {
      observeAcknowledgedFinish();
      trackQuizCompleted(history, "session_limit");
      setCurrent(null);
      return;
    }

    // Free (locked) users are capped at the free preview in every mode except
    // quick10 (which self-limits at 10). sessionSize is clamped to 15 for them.
    if (!trialUnlocked && quizMode !== "quick10" && history.length >= sessionSize) {
      observeAcknowledgedFinish();
      trackQuizCompleted(history, "preview_gate");
      setTrialDone(true);
      return;
    }

    // Paid (unlocked) users: a STANDARD session ends at their configured size,
    // showing the Session Complete screen. Missed-review is intentionally
    // exempt — it runs until the missed pool is exhausted.
    if (trialUnlocked && quizMode === "standard" && history.length >= sessionSize) {
      observeAcknowledgedFinish();
      trackQuizCompleted(history, "session_limit");
      forgetDraft();
      setCurrent(null);
      return;
    }

    if (queue) { void requestNext("advance"); return; }

    // Get next question adaptively
    let next = getAdaptiveNext(history, pool, trialUnlocked);
    if (!next) {
      // Pool exhausted — recycle by clearing usedIds (keeping only this session's answers)
      // so the user can keep studying without hitting a premature "Session Complete".
      const sessionIds = new Set(history.map(h => h.questionId));
      setUsedIds(sessionIds);
      // Build a recycled pool from all questions not answered this session
      let recycledPool = allQuestions.filter(q => !sessionIds.has(q.id));
      if (selectedModule) recycledPool = recycledPool.filter(q => q.module === selectedModule);
      if (calcOnly) recycledPool = recycledPool.filter(q => q.isCalc === true);
      next = getAdaptiveNext(history, recycledPool, trialUnlocked);
      if (!next) {
        // Truly exhausted (very small bank + long session) — end session cleanly
        observeAcknowledgedFinish();
        trackQuizCompleted(history, "pool_exhausted");
        forgetDraft();
        setCurrent(null);
        return;
      }
    }
    setCurrent(next);
    clearUI();
    clearForwardNavigation();
  }, [history, pool, allQuestions, selectedModule, calcOnly, trialUnlocked, quizMode, sessionSize, clearUI, trackQuizCompleted, queue, requestNext, cancelTimedAdvance, clearForwardNavigation, observeAcknowledgedFinish, ownsActivityItem, observe, forgetDraft]);

  // ── Back (view an earlier delivered question without changing saved answers) ─
  const goBack = useCallback(() => {
    if (!current) return;
    cancelTimedAdvance();
    const currentHistoryIndex = confirmed
      ? history.findIndex(entry => entry.questionId === current.id)
      : history.length;
    const previousHistoryIndex = currentHistoryIndex - 1;
    if (previousHistoryIndex < 0) return;

    forwardNavigationRef.current.push({
      question: current,
      selected,
      confidence,
      confirmed,
      showSteps,
      tutorOpen,
    });
    const previous = history[previousHistoryIndex];
    setCurrent(previous.questionObj);
    setSelectedState(previous.selectedOption);
    setConfidenceState(previous.confidence);
    setConfirmed(true);
    setShowSteps(false);
    setTutorOpenState(false);
  }, [history, current, selected, confidence, confirmed, showSteps, tutorOpen, cancelTimedAdvance]);

  // ── Reset session ──────────────────────────────────────────────────────────
  const resetSession = useCallback(() => {
    retireActivity();
    resetAnalyticsTracking();
    clearForwardNavigation();
    setHistory([]);
    setUsedIds(new Set());
    setTrialDone(false);
    clearUI();
    if (queue) {
      if ((queue.exhausted && queue.size === 0) ||
          (qcScope && drainedQcGeneration.current === practiceQueueGeneration)) visited.clear();
      setRevision(v => v + 1);
      return;
    }
    // Respect the currently-active filters so the fresh question matches what
    // the user is studying (module / calc-only / difficulty).
    let newPool = allQuestions;
    if (selectedModule) newPool = newPool.filter((q) => q.module === selectedModule);
    if (calcOnly) newPool = newPool.filter((q) => q.isCalc === true);
    if (quizSettings.difficulty && quizSettings.difficulty !== "all") {
      const filtered = newPool.filter((q) => q.difficulty === quizSettings.difficulty);
      if (filtered.length > 0) newPool = filtered;
    }
    setRevision(v => v + 1);
    setCurrent(pickRandom(newPool.length > 0 ? newPool : allQuestions));
  }, [allQuestions, selectedModule, calcOnly, quizSettings.difficulty, clearUI, resetAnalyticsTracking, queue, clearForwardNavigation, retireActivity, qcScope, practiceQueueGeneration, visited]);

  // ── Mode change ────────────────────────────────────────────────────────────
  const handleModeChange = useCallback(
    (mode: QuizMode) => {
      retireActivity();
      setRevisionSkill(undefined);
      setRevisionFocus(undefined);
      setQuizMode(mode);
      resetAnalyticsTracking();
      clearForwardNavigation();
      setHistory([]);
      setUsedIds(new Set());
      setTrialDone(false);
      clearUI();

      if (queue) { setRevision(v => v + 1); return; }
      if (mode === "missed") {
        const ids = missedData?.questionIds ?? [];
        setMissedIds(ids);
        if (ids.length > 0) {
          const missedSet = new Set(ids);
          const mPool = allQuestions.filter((q) => missedSet.has(q.id));
          setCurrent(pickRandom(mPool));
        } else {
          setCurrent(null);
        }
      } else {
        setCurrent(pickRandom(allQuestions));
      }
    },
    [missedData, allQuestions, clearUI, resetAnalyticsTracking, queue, clearForwardNavigation, retireActivity],
  );

  // ── Settings apply ─────────────────────────────────────────────────────────
  const handleSettingsApply = useCallback(
    (settings: QuizSettings) => {
      retireActivity();
      setQuizSettings(settings);
      resetAnalyticsTracking();
      clearForwardNavigation();
      setSettingsOpen(false);
      setHistory([]);
      setUsedIds(new Set());
      setTrialDone(false);
      clearUI();
      if (queue) { setRevision(v => v + 1); return; }
      // Build a filtered pool using the NEW settings synchronously
      // (can't rely on the pool memo since setQuizSettings is async)
      let newPool = allQuestions;
      if (selectedModule) newPool = newPool.filter((q) => q.module === selectedModule);
      if (calcOnly) newPool = newPool.filter((q) => q.isCalc === true);
      if (settings.difficulty && settings.difficulty !== "all") {
        const filtered = newPool.filter((q) => q.difficulty === settings.difficulty);
        if (filtered.length > 0) newPool = filtered;
      }
      setCurrent(pickRandom(newPool.length > 0 ? newPool : allQuestions));
    },
    [allQuestions, selectedModule, calcOnly, clearUI, resetAnalyticsTracking, queue, clearForwardNavigation, retireActivity],
  );

  // ── Calc-only toggle ───────────────────────────────────────────────────────
  const handleCalcOnlyToggle = useCallback(() => {
    if (!practiceFiltersEnabled && !calcOnly) {
      toast("Calculation-only practice is included with an active course pass", {
        description: "The free preview uses a balanced fixed sample of this course.",
      });
      return;
    }
    const next = !calcOnly;
    const newPool = allQuestions.filter((q) => !next || q.isCalc);
    const filtered = selectedModule
      ? newPool.filter((q) => q.module === selectedModule)
      : newPool;
    // Guard: if toggling ON but no calc questions exist, don't toggle — keep current state
    if (!queue && next && filtered.length === 0) {
      setNoCalcQuestions(true);
      return;
    }
    retireActivity();
    setNoCalcQuestions(false);
    resetAnalyticsTracking();
    setCalcOnly(next);
    clearForwardNavigation();
    setHistory([]);
    setUsedIds(new Set());
    clearUI();
    if (queue) return;
    setCurrent(pickRandom(filtered));
  }, [practiceFiltersEnabled, calcOnly, allQuestions, selectedModule, clearUI, resetAnalyticsTracking, queue, clearForwardNavigation, retireActivity]);

  // ── Module change ──────────────────────────────────────────────────────────
  const handleModuleChange = useCallback(
    (mod: string | null) => {
      if (mod !== null && !practiceFiltersEnabled) {
        toast("Module practice is included with an active course pass", {
          description: "The free preview uses a balanced fixed sample of this course.",
        });
        return;
      }
      retireActivity();
      cancelTimedAdvance();
      clearForwardNavigation();
      setRevisionSkill(undefined);
      setRevisionFocus(undefined);
      setSelectedTopic(null);
      setSelectedModule(mod);
      if (queue) { clearUI(); return; }
      let newPool = allQuestions.filter((q) => !usedIds.has(q.id));
      if (mod) newPool = newPool.filter((q) => q.module === mod);
      if (calcOnly) newPool = newPool.filter((q) => q.isCalc === true);
      if (newPool.length > 0) {
        setCurrent(pickRandom(newPool));
        clearUI();
      }
    },
    [practiceFiltersEnabled, allQuestions, usedIds, calcOnly, clearUI, queue, cancelTimedAdvance, clearForwardNavigation, retireActivity],
  );

  // Keep the latest-value refs in sync after every render (handleNext is defined
  // above). The timed-mode handler reads these so it never acts on stale state.
  useEffect(() => {
    selectedRef.current = selected;
    confidenceRef.current = confidence;
    handleNextRef.current = handleNext;
  });

  // ── Time-up handler (auto-confirm + advance) ──────────────────────────────
  const handleTimeUp = useCallback(() => {
    if (confirmed || !current) return;
    const correctIdx = current.correctIndex ?? 0;
    // Read the LATEST selection/confidence via refs — if the user had picked an
    // answer but not confirmed before the timer expired, honour that pick.
    const latestSelected = selectedRef.current;
    const latestConfidence = confidenceRef.current;
    const effectiveSelected = latestSelected;
    const effectiveConfidence = latestConfidence ?? 50;

    const entry = createHistoryEntry(current, effectiveSelected, effectiveConfidence);

    setHistory((h) => [...h, entry]);
    setUsedIds((s) => new Set([...Array.from(s), current.id]));
    // Map numeric confidence (1-3 scale from ConfidenceMeter) to level
    const confLevel = latestConfidence != null
      ? (latestConfidence <= 4 ? (latestConfidence >= 3 ? 3 : 1) : latestConfidence <= 33 ? 1 : latestConfidence <= 66 ? 2 : 3)
      : null;
    // An unanswered timeout is neither a canonical answer nor an incorrect choice.
    if (effectiveSelected !== null) {
      if (ownsActivityItem) observe({ action: "answer_submitted", itemId: String(current.id), chosenAnswer: String(effectiveSelected), observedCorrect: effectiveSelected === correctIdx });
      saveCanonicalAnswer(current, logAttemptFn({
      questionId: current.id,
      attemptToken: current.attemptToken,
      selectedIndex: effectiveSelected,
      bankKey: examType,
      confidenceLevel: confLevel,
      }));
    } else if (ownsActivityItem && (assessmentActivityActions as readonly string[]).includes("timed_out")) {
      observe({ action: "timed_out" as typeof assessmentActivityActions[number], itemId: String(current.id) });
    }
    setSelectedState(effectiveSelected);
    setConfidenceState(effectiveConfidence);
    setConfirmed(true);
    // Auto-advance after a brief delay. Call through the ref so we run the
    // freshest handleNext — the one built from the just-updated history — which
    // keeps the session-boundary check (history.length >= sessionSize) correct.
    cancelTimedAdvance();
    timedAdvanceRef.current = setTimeout(() => {
      timedAdvanceRef.current = null;
      if (canAct()) handleNextRef.current();
    }, 800);
  }, [confirmed, current, logAttemptFn, cancelTimedAdvance, ownsActivityItem, observe, examType, saveCanonicalAnswer, canAct]);

  // ── Gate unlocked handler ──────────────────────────────────────────────────
  const handleGateUnlocked = useCallback(() => {
    if (qcScope) return; // The route will mount a new session on verified approval.
    if (ownsActivityItem) observe({ action: "resumed" });
    setTrialUnlocked();
    setTrialUnlockedState(true);
    setTrialDone(false);
    clearForwardNavigation();
    clearUI();
    if (queue) { setRevision(v => v + 1); return; }
    // Resume with next question from pool
    const next = getAdaptiveNext(history, pool, true);
    if (next) setCurrent(next);
  }, [history, pool, clearUI, queue, clearForwardNavigation, qcScope, ownsActivityItem, observe]);

  // A handler retained by a timer or child belongs to the grant that issued it.
  function guard<A extends unknown[]>(action: (...args: A) => void) {
    return qcScope ? (...args: A) => { if (canAct()) action(...args); } : action;
  }

  return {
    // State
    history,
    current,
    selected,
    confidence,
    confirmed,
    showSteps,
    tutorOpen,
    selectedModule,
    calcOnly,
    noCalcQuestions,
    quizMode,
    quizSettings,
    settingsOpen,
    trialDone,
    trialUnlocked,
    missedCount,
    questionStatus, questionError, retryQuestions: guard(() => {
      void retryActivity();
      if (resumeFailed.current) { setRevision(v => v + 1); return; }
      void requestNext(current && confirmed ? "advance" : "first");
    }),
    availableQuestionCount: freeCourse ? allQuestions.length : availableQuestionCount,

    // Derived
    correctCount,
    wrongCount,
    sessionSize,

    // Actions
    handleConfirm: guard(handleConfirm),
    handleNext: guard(handleNext),
    goBack: guard(goBack),
    resetSession: guard(resetSession),
    handleModeChange: guard(handleModeChange),
    handleCalcOnlyToggle: guard(handleCalcOnlyToggle),
    handleModuleChange: guard(handleModuleChange),
    handleTimeUp: guard(handleTimeUp),
    handleSettingsApply: guard(handleSettingsApply),
    handleGateUnlocked,
    setSelected: guard(setSelected),
    setConfidence: guard(setConfidence),
    setShowSteps: guard(setShowStepsObserved),
    setTutorOpen: guard(setTutorOpen),
    setSettingsOpen: guard(setSettingsOpen),

    // Initialization
    initialized,
    initialize,

    // Exam context (for AI tutor memory)
    examType,
  };
}

