import { useFlashcardPersistence } from "@/hooks/useFlashcardPersistence";
// ECHELON AI TUTOR — FlashcardShell Component
// Flip-card study mode derived from any question bank
// Handles all field name variants: question/q/text, correct/correctAnswer/correctIndex
// Persists mastery state (got it/still learning) per verified learner and course

import { useState, useMemo, useCallback, useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { withUSStudyContext } from "@shared/usStudyContext";
import { trpc } from "@/lib/trpc";
import { watchIdentityChanges } from "@shared/identityChange";
import { useAuth } from "@/_core/hooks/useAuth";
import SiteNav from "@/components/SiteNav";
import {
  flashcardProgressKey,
  normalizeKnownFlashcardIds,
  stillLearningCards,
  summarizeFlashcardProgress,
} from "@/lib/flashcardProgress";
import { advanceReviewQueue } from "@/lib/flashcardStudy";
import { useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { localeForCourse, studyText, type StudyStringKey } from "@shared/studyLocale";
import { resolveCourseKey } from "@shared/courseRegistry";

const FREE_FLIP_LIMIT = 10; // cards that can be flipped before paywall

export interface FlashcardQuestion {
  id: number | string;
  module: string;
  topic?: string;
  question?: string;
  q?: string;
  text?: string;
  options: string[];
  correct?: number;
  correctAnswer?: number;
  correctIndex?: number;
  explanation: string;
  difficulty?: string;
  steps?: { l: string; c: string }[];
  tip?: string;
  diagramId?: string | null;
  /** Calculation questions are excluded from flashcard decks */
  isCalc?: boolean;
  type?: string;
}

export interface FlashcardCardContent {
  kicker?: string;
  topic?: string;
  title?: string;
  prompt: string;
  answer: string;
  explanation: string;
  takeaway?: string;
  diagramNote?: string;
}

interface FlashcardShellProps {
  questions: FlashcardQuestion[];
  examName: string;
  examType: string;   // e.g. "class1-water" — used for persistence key
  backPath: string;
  modules: string[];
  /** If set, show a paywall overlay after this many flips (for free preview pages) */
  freeFlipLimit?: number;
  /** Product key to link to on the paywall CTA */
  productKey?: string;
  /** Whether the learner may dismiss the gate for another preview block. */
  allowMorePreview?: boolean;
  /** Optional course-specific study-card projection from governed question data. */
  cardContent?: (card: FlashcardQuestion) => FlashcardCardContent;
  /** Optional course-specific visual shown on the front of the card. */
  renderFrontSupplement?: (card: FlashcardQuestion) => ReactNode;
}

function shuffleArr<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

function getQText(card: FlashcardQuestion): string {
  return card.question ?? card.q ?? card.text ?? "";
}

function getCorrectIdx(card: FlashcardQuestion): number {
  return card.correct ?? card.correctAnswer ?? card.correctIndex ?? 0;
}

const DIFF_COLOR: Record<string, { bg: string; fg: string }> = {
  easy:   { bg: "#DCFCE7", fg: "#15803D" },
  medium: { bg: "#FEF9C3", fg: "#A16207" },
  hard:   { bg: "#FEE2E2", fg: "#B91C1C" },
};

function guestProgressKey(examType: string): string {
  return `echelon_flashcard_progress:guest:${examType}`;
}

function loadGuestKnown(examType: string): (number | string)[] {
  try {
    const raw = localStorage.getItem(guestProgressKey(examType));
    if (!raw) return [];
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(id => typeof id === "number" || typeof id === "string") : [];
  } catch {
    return [];
  }
}

function saveGuestKnown(examType: string, ids: Set<string>): void {
  try {
    localStorage.setItem(guestProgressKey(examType), JSON.stringify(Array.from(ids)));
  } catch {
    // The in-memory session still works when storage is unavailable.
  }
}

/** Strip calculation questions — they require multi-step math and are not suitable for flip-card study */
function filterConceptual(qs: FlashcardQuestion[]): FlashcardQuestion[] {
  return qs.filter(q => !q.isCalc && q.type !== "calculation");
}

export default function FlashcardShell(props: FlashcardShellProps) {
  const auth = useAuth();
  const session = trpc.dashboardAuth.me.useQuery(undefined, {
    retry: false, staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false,
  });
  const [checking, setChecking] = useState(false);
  const refresh = useRef(() => {});
  const revision = useRef(0);
  refresh.current = () => {
    const check = ++revision.current;
    setChecking(true);
    void Promise.allSettled([auth.refresh(), session.refetch()]).then(() => {
      if (check === revision.current) setChecking(false);
    });
  };
  useEffect(() => watchIdentityChanges(() => refresh.current()), []);

  const locale = localeForCourse(resolveCourseKey(props.examType));
  if (checking || auth.loading || auth.checkingOnMount || session.isPending || session.isLoading ||
      (session.isFetching && !session.isFetchedAfterMount)) {
    return <p role="status">{studyText(locale, "flash.checkingIdentity")}</p>;
  }
  if (auth.error || session.isError) {
    return <p role="alert">{studyText(locale, "flash.identityFailed")}{" "}
      <button type="button" onClick={() => refresh.current()}>{studyText(locale, "flash.retry")}</button>
    </p>;
  }

  const email = (auth.user?.email || session.data?.email || "").trim().toLowerCase();
  return <FlashcardDeck key={JSON.stringify([props.examType, email])} {...props} email={email} />;
}

function FlashcardDeck({ email, questions, examName, examType, backPath: coursePath, modules, freeFlipLimit, productKey, allowMorePreview = true, cardContent, renderFrontSupplement }: FlashcardShellProps & { email: string }) {
  const backPath = withUSStudyContext(coursePath, productKey ?? examType, useSearch());
  // Remove calculation questions once, before any deck operations
  const conceptualQuestions = useMemo(() => filterConceptual(questions), [questions]);
  // The study screens follow the course's own language: a Quebec course is in
  // French because its exam is. Never the browser locale, so an Ontario course
  // cannot be flipped into French and a Quebec course cannot quietly appear in
  // English because of a device setting.
  const canonicalCourse = resolveCourseKey(examType);
  const locale = localeForCourse(canonicalCourse);
  const t = useCallback(
    (key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params),
    [locale],
  );
  const faceId = useId();
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [previewedIds, setPreviewedIds] = useState<Set<number | string>>(new Set());
  const [paywallDismissed, setPaywallDismissed] = useState(false);
  const limit = freeFlipLimit ?? FREE_FLIP_LIMIT;
  // Gate only after the learner has revealed the requested number of distinct
  // cards and finished viewing the final answer.
  const showPaywall =
    freeFlipLimit !== undefined &&
    previewedIds.size >= limit &&
    !flipped &&
    !paywallDismissed;
  const [index, setIndex] = useState(0);
  const [known, setKnown] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState(false);
  const [reviewStartCount, setReviewStartCount] = useState(0);
  const [deck, setDeck] = useState<FlashcardQuestion[]>(() => shuffleArr(conceptualQuestions));
  const [sessionComplete, setSessionComplete] = useState(false);
  const persistence = useFlashcardPersistence(email, examType, conceptualQuestions.length);
  useEffect(() => {
    if (email) setKnown(persistence.known);
    else setKnown(new Set(loadGuestKnown(examType).map(String)));
  }, [email, examType, persistence.known]);
  const persistKnown = useCallback((nextKnown: Set<string>, id: string, value: boolean) => {
    if (email) persistence.change(id, value);
    else saveGuestKnown(examType, nextKnown);
  }, [email, examType, persistence.change]);

  const selectedScope = useMemo(
    () => selectedModule ? conceptualQuestions.filter((question) => question.module === selectedModule) : conceptualQuestions,
    [conceptualQuestions, selectedModule],
  );

  const card = deck[index] ?? null;
  const questionText = card ? getQText(card) : "";
  const correctIdx = card ? getCorrectIdx(card) : 0;
  const answerText = card ? (card.options[correctIdx] ?? "").replace(/^[A-Da-d][.):]\s*/, "") : "";
  const explanation = card?.explanation ?? "";
  const difficulty = card?.difficulty ?? "medium";
  const diffStyle = DIFF_COLOR[difficulty] ?? DIFF_COLOR.medium;
  const projectedContent = card ? cardContent?.(card) : undefined;
  const frontSupplement = card ? renderFrontSupplement?.(card) : undefined;
  const displayPrompt = projectedContent?.prompt ?? questionText;
  const displayAnswer = projectedContent?.answer ?? answerText;
  const displayExplanation = projectedContent?.explanation ?? explanation;
  useLearningActivitySession({
    courseKey: examType,
    activityType: "flashcards",
    enabled: card !== null && !sessionComplete && !showPaywall,
    topic: selectedModule ?? card?.module ?? null,
    unitsCompleted: previewedIds.size,
  });

  const total = deck.length;
  const progress = reviewing && reviewStartCount > 0
    ? Math.round(((reviewStartCount - deck.length) / reviewStartCount) * 100)
    : total > 0 ? Math.round((index / total) * 100) : 0;
  const scopeSummary = summarizeFlashcardProgress(selectedScope, known);
  const sessionSummary = summarizeFlashcardProgress(deck, known);

  const reshuffleDeck = useCallback((qs: FlashcardQuestion[]) => {
    setDeck(shuffleArr(qs));
    setIndex(0);
    setFlipped(false);
    setSessionComplete(false);
  }, []);

  const handleModuleChange = (mod: string | null) => {
    setSelectedModule(mod);
    const base = mod ? conceptualQuestions.filter(q => q.module === mod) : conceptualQuestions;
    const next = reviewing ? stillLearningCards(base, known) : base;
    if (reviewing) setReviewStartCount(next.length);
    reshuffleDeck(next);
  };

  const handleNext = () => {
    if (index + 1 >= deck.length) {
      setSessionComplete(true);
    } else {
      setIndex(i => i + 1);
      setFlipped(false);
    }
  };

  const handlePrev = () => {
    if (index > 0) {
      setIndex(i => i - 1);
      setFlipped(false);
    }
  };

  // Count distinct cards, not repeated flips of the same card. This lets a
  // learner fully view the final preview answer before the gate appears.
  const handleFlip = () => {
    if (showPaywall) return;
    if (!flipped && card) {
      setPreviewedIds(previous => {
        if (previous.has(card.id)) return previous;
        const next = new Set(previous);
        next.add(card.id);
        return next;
      });
    }
    setFlipped(f => !f);
  };

  const markKnown = () => {
    if (!card) return;
    const nextKnown = new Set(known);
    nextKnown.add(flashcardProgressKey(card.id));
    setKnown(nextKnown);
    persistKnown(nextKnown, flashcardProgressKey(card.id), true);

    if (reviewing) {
      const next = advanceReviewQueue(deck, index, "known");
      setDeck(next.deck);
      setIndex(next.index);
      setFlipped(false);
      if (next.complete) setSessionComplete(true);
      return;
    }
    handleNext();
  };

  const markUnknown = () => {
    if (!card) return;
    const nextKnown = new Set(known);
    nextKnown.delete(flashcardProgressKey(card.id));
    setKnown(nextKnown);
    persistKnown(nextKnown, flashcardProgressKey(card.id), false);

    if (reviewing) {
      const next = advanceReviewQueue(deck, index, "learning");
      setDeck(next.deck);
      setIndex(next.index);
      setFlipped(false);
      return;
    }
    handleNext();
  };

  const handleShuffle = () => {
    const base = selectedModule ? conceptualQuestions.filter(q => q.module === selectedModule) : conceptualQuestions;
    const next = reviewing ? stillLearningCards(base, known) : base;
    reshuffleDeck(next);
  };

  const handleReviewUnknown = () => {
    const missed = stillLearningCards(selectedScope, known);
    if (missed.length === 0) return;
    setReviewStartCount(missed.length);
    setReviewing(true);
    reshuffleDeck(missed);
  };

  const handleStudyDeck = () => {
    setReviewStartCount(0);
    setReviewing(false);
    reshuffleDeck(selectedScope);
  };

  if (sessionComplete) {
    // A completed review has removed every mastered card from the queue.
    // Its result is the original review size, excluding cards already known.
    const reviewedTotal = reviewing ? reviewStartCount : deck.length;
    const unknownCount = reviewing ? 0 : sessionSummary.stillLearning;
    const deckKnownCount = reviewedTotal - unknownCount;
    return (
      <div className="learning-redesign flashcard-page--complete" style={{ minHeight: "100vh", background: "var(--echelon-canvas)" }}>
        <SiteNav currentPath={window.location.pathname} />
        {email && persistence.status.startsWith("error") && <p role="status" className="p-3 text-center text-amber-800">{t("flash.saveWaiting")} <button onClick={persistence.retry} className="underline">{t("flash.retry")}</button></p>}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "48px 24px" }}>
        <div style={{ background: "#fff", borderRadius: "18px", padding: "48px 40px", maxWidth: "480px", width: "100%", textAlign: "center", border: "1px solid var(--echelon-line)", boxShadow: "var(--echelon-shadow-md)" }}>
          <div style={{ fontSize: "56px", marginBottom: "16px" }}>🎉</div>
          <h1 style={{ fontSize: "28px", fontWeight: 800, color: "#0f172a", marginBottom: "8px" }}>{t("flash.sessionComplete")}</h1>
          <p style={{ color: "#5B6B82", fontSize: "16px", marginBottom: "32px" }}>{t("flash.reviewedAll", { total: reviewedTotal })}</p>
          <div style={{ display: "flex", gap: "16px", justifyContent: "center", marginBottom: "32px" }}>
            <div style={{ background: "#DCFCE7", borderRadius: "12px", padding: "16px 24px" }}>
              <div style={{ fontSize: "32px", fontWeight: 800, color: "#15803D" }}>{deckKnownCount}</div>
              <div style={{ fontSize: "13px", color: "#15803D", fontWeight: 600 }}>{t("flash.known")}</div>
            </div>
            <div style={{ background: "#FEE2E2", borderRadius: "12px", padding: "16px 24px" }}>
              <div style={{ fontSize: "32px", fontWeight: 800, color: "#B91C1C" }}>{unknownCount}</div>
              <div style={{ fontSize: "13px", color: "#B91C1C", fontWeight: 600 }}>{t("flash.reviewAgain")}</div>
            </div>
          </div>
          {email && (
            <p style={{ color: "#5B6B82", fontSize: "12px", marginBottom: "16px" }}>
              {persistence.status === "saved" ? t("flash.progressSaved", { email }) : persistence.status === "saving" ? t("flash.savingProgress") : t("flash.progressNotSaved")}
              {persistence.status.startsWith("error") && <button onClick={persistence.retry} className="ml-2 underline">{t("flash.retrySaving")}</button>}
            </p>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {unknownCount > 0 && (
              <button onClick={handleReviewUnknown} style={{ background: "#1e40af", color: "#fff", border: "none", borderRadius: "10px", padding: "14px 24px", fontSize: "15px", fontWeight: 700, cursor: "pointer" }}>
                {t("flash.reviewMissed", { count: unknownCount })}
              </button>
            )}
            <button onClick={handleStudyDeck} style={{ background: "#f1f5f9", color: "#0f172a", border: "none", borderRadius: "10px", padding: "14px 24px", fontSize: "15px", fontWeight: 600, cursor: "pointer" }}>
              {t("flash.studyDeckAgain")}
            </button>
            <Link href={backPath} style={{ display: "block", background: "transparent", color: "#5B6B82", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px 24px", fontSize: "14px", cursor: "pointer", width: "100%", textDecoration: "none", boxSizing: "border-box" }}>
              {t("flash.backTo", { examName })}
            </Link>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flashcard-page learning-redesign" style={{ minHeight: "100vh", background: "var(--echelon-canvas)", fontFamily: "'Sora', sans-serif" }}>
      <SiteNav currentPath={window.location.pathname} />
        {email && persistence.status.startsWith("error") && <p role="status" className="p-3 text-center text-amber-800">{t("flash.saveWaiting")} <button onClick={persistence.retry} className="underline">{t("flash.retry")}</button></p>}
      <style>{`
        .fc-wrap { perspective: 1200px; width: 100%; max-width: 680px; margin: 0 auto 8px; }
        .fc-inner { position: relative; display: grid; width: 100%; min-height: 240px; transform-style: preserve-3d; transition: transform 0.5s cubic-bezier(0.4,0,0.2,1); cursor: pointer; }
        .fc-inner.flipped { transform: rotateY(180deg); }
        .fc-face { grid-area: 1 / 1; min-width: 0; overflow-wrap: anywhere; backface-visibility: hidden; -webkit-backface-visibility: hidden; border-radius: 20px; padding: 24px 28px; display: flex; flex-direction: column; justify-content: center; }
        .fc-face.fc-face-projected { justify-content: flex-start; }
        .fc-front { background: #ffffff; border: 1px solid var(--echelon-line); box-shadow: var(--echelon-shadow-md); }
        .fc-back { background: linear-gradient(135deg, #1E3A5F 0%, #0047AB 100%); transform: rotateY(180deg); box-shadow: var(--echelon-shadow-md); }
        .fc-actions-row { position: relative; z-index: 4; padding: 12px 24px 20px; background: var(--echelon-canvas); }
        .fc-mod-tab { display: inline-flex; align-items: center; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; cursor: pointer; border: 2px solid transparent; transition: all 0.15s; white-space: nowrap; }
        .fc-mod-tab.active { border-color: #0047AB; }
        .fc-act-btn { border: none; border-radius: 12px; padding: 14px 20px; font-size: 15px; font-weight: 700; cursor: pointer; transition: all 0.15s; flex: 1; }
        .fc-act-btn:hover { opacity: 0.9; transform: translateY(-1px); }
        .fc-nav-btn { background: #fff; border: 1px solid var(--echelon-line); color: var(--echelon-ink); border-radius: 10px; padding: 10px 20px; font-size: 14px; font-weight: 650; cursor: pointer; transition: all 0.15s; }
        .fc-nav-btn:hover { border-color: #AFC5E3; background: #EEF4FB; color: #1E3A5F; }
        .fc-nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .fc-options { max-width: 880px; margin: 16px auto; background: #fff; border: 1px solid var(--echelon-line); border-radius: 14px; }
        .fc-options > summary { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 12px 16px; cursor: pointer; color: var(--echelon-ink); font-size: 14px; font-weight: 700; }
        .fc-options > summary::after { content: '+'; margin-left: auto; font-size: 20px; color: var(--echelon-blue); }
        .fc-options[open] > summary::after { content: '−'; }
        .fc-options > summary span { color: var(--echelon-copy); font-size: 12px; font-weight: 400; }
        .fc-options-controls { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 16px 12px; }
        .fc-options .fc-mod-tab { min-height: 44px; white-space: normal; text-align: left; }
        .flashcard-page .fc-nav-btn { min-height: 44px; }
        .flashcard-page :is(button, a, summary):focus-visible { outline: 3px solid var(--echelon-focus); outline-offset: 3px; }
        @media (prefers-reduced-motion: reduce) { .fc-inner { transition: none; } }
        @media (max-width: 640px) {
          .fc-inner { min-height: 220px; }
          .fc-face { padding: 20px 18px; }
          .fc-act-btn { padding: 12px 14px; font-size: 14px; }
          .fc-wrap { max-width: 100%; }
          .fc-header { padding: 12px 16px !important; }
          .fc-header-title { font-size: 14px !important; }
          .fc-header-sub { font-size: 12px !important; }
          .fc-options { margin: 12px 16px; }
          .fc-options > summary { flex-wrap: wrap; gap: 8px; }
          .fc-module-row { padding: 8px 16px !important; }
          .fc-progress-row { padding: 0 16px 6px !important; }
          .fc-card-area { padding: 12px 16px 6px !important; }
          .fc-actions-row { padding: 12px 16px 20px !important; }
        }
      `}</style>

      {/* Header */}
      <div className="fc-header" style={{ background: "#fff", borderBottom: "1px solid var(--echelon-line)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Link href={backPath} style={{ background: "#F8FAFC", border: "1px solid var(--echelon-line)", color: "#475569", borderRadius: "8px", padding: "8px 14px", fontSize: "13px", cursor: "pointer", textDecoration: "none" }}>
            {t("flash.back")}
          </Link>
          <div>
            <h1 className="fc-header-title" style={{ margin: 0, lineHeight: 1.35, color: "var(--echelon-ink)", fontWeight: 750, fontSize: "16px" }}>{t("flash.title", { examName })}</h1>
            <div className="fc-header-sub" style={{ color: "#5B6B82", fontSize: "12px" }}>{reviewing ? t("flash.cardCountMissedOnly", { count: deck.length }) : t("flash.cardCount", { count: deck.length })}</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ color: "#5B6B82", fontSize: "13px" }}>
            <span style={{ color: "#22c55e", fontWeight: 700 }}>{scopeSummary.gotIt}</span> {t("flash.masterySummary", { stillLearning: scopeSummary.stillLearning })}
            {email && persistence.status === "saved" && <span style={{ color: "#475569", marginLeft: 6, fontSize: "12px" }}>{t("flash.savedBadge")}</span>}
          </span>
        </div>
      </div>

      <details className="fc-options">
        <summary>{t("flash.options")} <span>{selectedModule ?? t("flash.allModulesShort")} · {reviewing ? t("flash.reviewingStillLearning") : t("flash.studyDeck")}</span></summary>
      <div className="fc-options-controls">
        <button className="fc-nav-btn" onClick={handleStudyDeck} style={{ background: !reviewing ? "#E5EFF9" : "#fff", color: !reviewing ? "#1E3A5F" : undefined }}>
          {t("flash.studyDeck")}
        </button>
        <button className="fc-nav-btn" onClick={handleReviewUnknown} disabled={scopeSummary.stillLearning === 0} style={{ background: reviewing ? "#FEE2E2" : "#fff", color: reviewing ? "#B91C1C" : undefined }}>
          {t("flash.reviewStillLearning", { count: scopeSummary.stillLearning })}
        </button>
        <button className="fc-nav-btn" onClick={handleShuffle}>{t("flash.shuffle")}</button>
      </div>

      {/* Module Filter */}
      {modules.length > 1 && (
        <div className="fc-module-row" role="group" aria-label={t("flash.filterByModule")} style={{ padding: "12px 24px", display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className={"fc-mod-tab" + (selectedModule === null ? " active" : "")}
            style={{ background: selectedModule === null ? "#1E3A5F" : "#fff", color: selectedModule === null ? "#fff" : "#475569", borderColor: selectedModule === null ? "#1E3A5F" : "var(--echelon-line)" }}
            onClick={() => handleModuleChange(null)}
          >
            {t("flash.allModules")}
          </button>
          {modules.map(mod => (
            <button
              type="button"
              key={mod}
              className={"fc-mod-tab" + (selectedModule === mod ? " active" : "")}
              style={{ background: selectedModule === mod ? "#1E3A5F" : "#fff", color: selectedModule === mod ? "#fff" : "#475569", borderColor: selectedModule === mod ? "#1E3A5F" : "var(--echelon-line)" }}
              onClick={() => handleModuleChange(mod)}
            >
              {mod}
            </button>
          ))}
        </div>
      )}
      </details>

      {/* Progress bar */}
      <div className="fc-progress-row" style={{ padding: "0 24px 8px" }}>
        <div style={{ background: "#DBE4EF", borderRadius: "4px", height: "6px", overflow: "hidden" }}>
          <div style={{ background: "#0047AB", height: "100%", width: progress + "%", transition: "width 0.3s ease", borderRadius: "4px" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
          <span aria-live="polite" aria-atomic="true" style={{ color: "#5B6B82", fontSize: "12px" }}>{t("flash.cardCounter", { current: Math.min(index + 1, deck.length), total: deck.length })}</span>
          <span style={{ color: "#5B6B82", fontSize: "12px" }}>{t("flash.percentComplete", { percent: progress })}</span>
        </div>
      </div>

      {/* Card */}
      <div className="fc-card-area" style={{ padding: "16px 24px 8px" }}>
        {card ? (
          <div className="fc-wrap">
            {!flipped && (
              <div style={{ textAlign: "center", color: "#5B6B82", fontSize: "13px", marginBottom: "10px" }}>
                {t("flash.tapToReveal")}
              </div>
            )}
            <button
              type="button"
              className={"fc-inner" + (flipped ? " flipped" : "")}
              data-testid="flashcard-study-card"
              onClick={handleFlip}
              aria-pressed={flipped}
              aria-describedby={flipped ? `${faceId}-answer ${faceId}-explanation` : `${faceId}-prompt`}
              aria-label={flipped ? t("flash.hideAnswer") : t("flash.revealAnswer")}
              style={{ background: "none", border: "none", padding: 0, width: "100%", textAlign: "left" }}
            >
              {/* Front */}
              <div aria-hidden={flipped} className={"fc-face fc-front" + (projectedContent ? " fc-face-projected" : "")}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                  <span style={{ background: "#f1f5f9", color: "#475569", borderRadius: "8px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                    {projectedContent?.kicker ?? card.module}
                  </span>
                  <span style={{ background: diffStyle.bg, color: diffStyle.fg, borderRadius: "8px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                    {difficulty}
                  </span>
                </div>
                {projectedContent?.topic && (
                  <div style={{ color: "#0047AB", fontSize: "13px", fontWeight: 750, marginBottom: "10px" }}>
                    {projectedContent.topic}
                  </div>
                )}
                {projectedContent?.title && (
                  <div style={{ color: "#0f172a", fontSize: "20px", fontWeight: 800, lineHeight: 1.25, marginBottom: "10px" }}>
                    {projectedContent.title}
                  </div>
                )}
                {frontSupplement && (
                  <div style={{ marginBottom: "18px", width: "100%" }}>
                    {frontSupplement}
                  </div>
                )}
                <div id={`${faceId}-prompt`} data-testid="flashcard-prompt" style={{ fontSize: projectedContent ? "15px" : "18px", fontWeight: projectedContent ? 500 : 600, color: "#0f172a", lineHeight: 1.5, flex: 1, display: "flex", alignItems: projectedContent ? "flex-start" : "center" }}>
                  {displayPrompt}
                </div>
                <div style={{ marginTop: "12px", color: "#5B6B82", fontSize: "13px", textAlign: "center" }}>
                  {t("flash.tapToFlip")}
                </div>
              </div>
              {/* Back */}
              <div aria-hidden={!flipped} className={"fc-face fc-back" + (projectedContent ? " fc-face-projected" : "")}>
                <div style={{ marginBottom: "12px" }}>
                  <span style={{ background: "rgba(255,255,255,0.15)", color: "#93c5fd", borderRadius: "8px", padding: "4px 10px", fontSize: "12px", fontWeight: 600 }}>
                    {t("flash.correctAnswer")}
                  </span>
                </div>
                <div id={`${faceId}-answer`} style={{ fontSize: "20px", fontWeight: 800, color: "#ffffff", marginBottom: "16px", lineHeight: 1.4 }}>
                  {displayAnswer}
                </div>
                <div id={`${faceId}-explanation`} style={{ fontSize: "14px", color: "#bfdbfe", lineHeight: 1.6 }}>
                  {displayExplanation}
                </div>
                {projectedContent?.takeaway && (
                  <div style={{ marginTop: "16px", borderTop: "1px solid rgba(255,255,255,0.16)", paddingTop: "14px", color: "#fff", fontSize: "13px", lineHeight: 1.5 }}>
                    <strong>{t("flash.keyTakeaway")}</strong> {projectedContent.takeaway}
                  </div>
                )}
                {projectedContent?.diagramNote && (
                  <div style={{ marginTop: "10px", color: "#BFDBFE", fontSize: "12px", lineHeight: 1.45 }}>
                    {projectedContent.diagramNote}
                  </div>
                )}
                <div style={{ marginTop: "16px", color: "#BFDBFE", fontSize: "12px", textAlign: "center" }}>
                  {t("flash.tapToFlipBack")}
                </div>
              </div>
            </button>
          </div>
        ) : (
          <div style={{ textAlign: "center", color: "#5B6B82", padding: "48px" }}>{t("flash.noCards")}</div>
        )}
      </div>

      {/* Action buttons — only show after flip */}
      {flipped && card && (
        <div className="fc-actions-row">
          <div style={{ maxWidth: "680px", margin: "0 auto", display: "flex", gap: "12px" }}>
            <button
              className="fc-act-btn"
              style={{ background: "#FEE2E2", color: "#B91C1C" }}
              onClick={(e) => { e.stopPropagation(); markUnknown(); }}
            >
              {t("flash.stillLearning")}
            </button>
            <button
              className="fc-act-btn"
              style={{ background: "#DCFCE7", color: "#15803D" }}
              onClick={(e) => { e.stopPropagation(); markKnown(); }}
            >
              {t("flash.gotIt")}
            </button>
          </div>
        </div>
      )}

      {/* Free trial paywall overlay */}
      {showPaywall && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.92)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
          <div style={{ background: "#fff", borderRadius: "20px", padding: "40px 36px", maxWidth: "440px", width: "100%", textAlign: "center", boxShadow: "0 24px 80px rgba(0,0,0,0.5)" }}>
            <div style={{ fontSize: "48px", marginBottom: "12px" }}>🃏</div>
            <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#0f172a", margin: "0 0 10px" }}>{t("flash.previewedFree", { limit })}</h2>
            <p style={{ color: "#475569", fontSize: "14px", lineHeight: 1.6, marginBottom: "24px" }}>
              {t("flash.paywallLead")} <strong>{examName}</strong> {t("flash.paywallRest", { count: questions.length })}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <Link href={productKey ? `/pricing#${productKey}` : "/pricing"} style={{ display: "block", width: "100%", padding: "14px 20px", borderRadius: "12px", background: "linear-gradient(135deg, #1D4ED8 0%, #0EA5E9 100%)", color: "#fff", fontSize: "15px", fontWeight: 700, cursor: "pointer", textDecoration: "none", boxSizing: "border-box" }}>
                {t("flash.getFullAccess")}
              </Link>
              {allowMorePreview && (
                <button
                  onClick={() => setPaywallDismissed(true)}
                  style={{ width: "100%", padding: "12px 20px", borderRadius: "12px", border: "1.5px solid #CBD5E1", background: "#F8FAFC", color: "#374151", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
                >
                  {t("flash.tryMoreFree", { limit })}
                </button>
              )}
              <Link href="/pricing" style={{ display: "block", width: "100%", padding: "10px 20px", borderRadius: "12px", background: "transparent", color: "#5B6B82", fontSize: "12px", cursor: "pointer", textDecoration: "none", boxSizing: "border-box" }}>
                {t("flash.viewAllCourses")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div style={{ padding: "8px 24px 32px" }}>
        <div style={{ maxWidth: "680px", margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <button className="fc-nav-btn" onClick={handlePrev} disabled={index === 0}>
            {t("flash.prev")}
          </button>
          <button
            style={{ background: "#fff", border: "1px solid var(--echelon-line)", color: "#5B6B82", borderRadius: "10px", padding: "10px 20px", fontSize: "13px", cursor: "pointer" }}
            onClick={handleFlip}
          >
            {flipped ? t("flash.showQuestion") : t("flash.showAnswer")}
          </button>
          <button className="fc-nav-btn" onClick={handleNext} disabled={index >= deck.length - 1}>
            {t("flash.next")}
          </button>
        </div>
      </div>
    </div>
  );
}
