import { toast } from "sonner";
/**
 * QuizModeBar — Quiz mode selector rendered inside the QuizShell header.
 * Inspired by PocketPrep: icon cards in a horizontal row, not a floating pill bar.
 * Pass the return value of <QuizModeBar ... /> into QuizShell's `headerExtra` prop.
 */
import { useCallback, useEffect, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { createOperationDispatchGuard } from "@/lib/trpcLinks";
import { localeForCourse, studyText, type StudyStringKey } from "@shared/studyLocale";
import { resolveCourseKey } from "@shared/courseRegistry";
import { enqueuePracticeSave, removePendingPracticeSave, type PendingPracticeSave } from "@/lib/practiceSaveOutbox";
import { notifyPracticeSave, usePracticeDispatchReady, usePracticeIdentityPending, useStablePracticeActorKey, useVerifiedPracticeSaveScope } from "./PracticeSaveStatus";

export type QuizMode = "standard" | "quick10" | "missed" | "bookmarked" | "low-confidence";

interface QuizModeBarProps {
  examType: string;          // e.g. "oit" | "wpi-class1-water"
  currentMode: QuizMode;
  /** Scoped or ordered study sessions can describe their actual question order. */
  standardDescription?: string;
  onModeChange: (mode: QuizMode) => void;
  missedCount?: number;
  /** If provided, a "Quiz Settings ⚙️" button is shown to the right of the mode cards */
  onSettingsOpen?: () => void;
}

interface ModeCard {
  id: QuizMode;
  icon: string;
  label: string;
  description: string;
  badge?: string;
  color: string;
  disabled?: boolean;
}

export default function QuizModeBar({
  examType,
  currentMode,
  standardDescription,
  onModeChange,
  missedCount,
  onSettingsOpen,
}: QuizModeBarProps) {
  // The locale is derived from the course, never from the browser.
  const locale = localeForCourse(resolveCourseKey(examType));
  const t = useCallback(
    (key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params),
    [locale],
  );

  const cards: ModeCard[] = [
    {
      id: "standard",
      icon: "📚",
      label: t("mode.standard"),
      description: standardDescription ?? t("mode.standardDesc"),
      color: "#1D4ED8",
    },
    {
      id: "quick10",
      icon: "⚡",
      label: t("mode.quick10"),
      description: t("mode.quick10Desc"),
      badge: t("mode.quick10Badge"),
      color: "#0F766E",
    },
    {
      id: "missed" as QuizMode,
      icon: "🔁",
      label: t("mode.retryMistakes"),
      description: missedCount && missedCount > 0
        ? t(missedCount !== 1 ? "mode.retryCountMany" : "mode.retryCountOne", { count: missedCount })
        : t("mode.noMistakes"),
      badge: missedCount && missedCount > 0 ? `${missedCount}` : undefined,
      color: "#DC2626",
      disabled: !missedCount || missedCount === 0,
    },
  ];

  return (
    <div className="qs-mode-bar-wrap" style={{
      display: "flex",
      alignItems: "flex-start",
      gap: 8,
      flexWrap: "wrap" as const,
    }}>
      {/* Mode cards */}
      {cards.map(card => {
        const active = currentMode === card.id;
        return (
          <button
            key={card.id}
            onClick={() => !card.disabled && onModeChange(card.id)}
            disabled={card.disabled}
            aria-pressed={active}
            title={card.description}
            className="qs-mode-card"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 12px",
              borderRadius: 10,
              border: active
                ? `2px solid rgba(255,255,255,0.9)`
                : "1.5px solid rgba(255,255,255,0.25)",
              background: active
                ? "rgba(255,255,255,0.22)"
                : "rgba(255,255,255,0.08)",
              color: "#fff",
              cursor: card.disabled ? "not-allowed" : "pointer",
              opacity: card.disabled ? 0.45 : 1,
              fontFamily: "'Sora', sans-serif",
              transition: "all 0.15s ease",
              textAlign: "left" as const,
              minWidth: 110,
              flex: "0 0 auto",
            }}
          >
            {/* Icon circle */}
            <div className="qs-mode-card-icon" style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: active ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 15,
              flexShrink: 0,
            }}>
              {card.icon}
            </div>

            {/* Text */}
            <div>
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}>
                <span className="qs-mode-card-label" style={{ fontSize: 12, fontWeight: active ? 800 : 600, lineHeight: 1.2 }}>
                  {card.label}
                </span>
                {card.badge && (
                  <span style={{
                    background: active ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.15)",
                    borderRadius: 8,
                    padding: "1px 6px",
                    fontSize: 12,
                    fontWeight: 700,
                    lineHeight: 1.5,
                  }}>
                    {card.badge}
                  </span>
                )}
              </div>
              <div className="qs-mode-card-desc" style={{ fontSize: 12, opacity: 0.75, marginTop: 1, lineHeight: 1.3 }}>
                {card.description}
              </div>
            </div>
          </button>
        );
      })}

      {/* Quiz Settings button */}
      {onSettingsOpen && (
        <button
          onClick={onSettingsOpen}
          title={t("mode.quizSettings")}
          className="qs-mode-settings-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 12px",
            borderRadius: 10,
            border: "1.5px solid rgba(255,255,255,0.30)",
            background: "rgba(255,255,255,0.10)",
            color: "rgba(255,255,255,0.85)",
            cursor: "pointer",
            fontFamily: "'Sora', sans-serif",
            fontSize: 12,
            fontWeight: 700,
            transition: "all 0.15s ease",
            flex: "0 0 auto",
            letterSpacing: "0.02em",
          }}
        >
          <span style={{ fontSize: 15 }}>⚙️</span>
          <span>{t("mode.quizSettings")}</span>
        </button>
      )}
    </div>
  );
}

// ─── Attempt Logger ───────────────────────────────────────────────────────────
export function useAttemptLogger(examType: string, quizMode: QuizMode = "standard", roundKey: string | number = 0) {
  // A lost acknowledgement is ambiguous. Persist exact input and UUID before
  // the first send; recovery is an explicit action, never an automatic replay.
  const dispatchGuard = useRef(createOperationDispatchGuard()).current;
  const logAttempt = trpc.quiz.logAttempt.useMutation({ retry: false, networkMode: "always", trpc: dispatchGuard.trpc });
  const locale = localeForCourse(resolveCourseKey(examType));
  const text = (key: StudyStringKey) => studyText(locale, key);
  const scope = useVerifiedPracticeSaveScope(examType);
  const actorKey = scope ? JSON.stringify(scope) : "unverified";
  const retainedActor = useStablePracticeActorKey(examType);
  const pending = usePracticeIdentityPending();
  const active = useRef({ actor: retainedActor, generation: 0, pending });
  active.current = { actor: retainedActor, pending,
    generation: active.current.generation + (active.current.actor === retainedActor ? 0 : 1) };
  const generation = active.current.generation;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const dispatchReady = usePracticeDispatchReady(examType);
  const canDispatch = () => mounted.current && !active.current.pending && active.current.generation === generation &&
    active.current.actor === retainedActor && dispatchReady(retainedActor);
  // New rounds and changed verified actors must never reuse a prior run UUID.
  const sessionId = useMemo(() => crypto.randomUUID(), [examType, quizMode, roundKey, actorKey]);

  return function log(params: {
    questionId: number;
    attemptToken?: string;
    selectedIndex: number;
    bankKey?: string;
    /** Confidence self-rating (1=low, 2=medium, 3=high) mapped to enum */
    confidenceLevel?: number | null;
    bookmarked?: boolean;
  }, onQueued?: (item: PendingPracticeSave) => void) {
    // A retained callback cannot send under a pending or replacement identity.
    // Verified guests intentionally still have no account-scoped durable outbox.
    if (pending || !canDispatch()) return Promise.resolve(false);
    const confidenceMap: Record<number, "low" | "medium" | "high"> = { 1: "low", 2: "medium", 3: "high" };
    const confidence = params.confidenceLevel != null ? (confidenceMap[params.confidenceLevel] ?? null) : null;

    let accessToken: string | undefined;
    try { accessToken = localStorage.getItem("echelon_access_token") ?? undefined; } catch { /* unavailable */ }
    const operationId = crypto.randomUUID();
    const item: PendingPracticeSave | null = scope ? {
      version: 1, operationId, idempotencyVersion: 1, examType, scope,
      questionId: params.questionId, attemptToken: params.attemptToken,
      selectedIndex: params.selectedIndex, bankKey: params.bankKey ?? examType,
      quizMode, sessionId, confidence, bookmarked: params.bookmarked ?? false, createdAt: Date.now(),
    } : null;
    let durable = false;
    if (item) {
      try { durable = enqueuePracticeSave(window.localStorage, item); } catch { /* private browsing */ }
      if (durable) onQueued?.(item);
      notifyPracticeSave(item.scope, durable ? text("mode.savingAnswer") : text("mode.savingAnswerNoStorage"), { operationId, sending: true, unavailable: !durable });
    }
    const request = {
      operationId, accessToken, attemptToken: params.attemptToken, examType,
      questionId: params.questionId, selectedIndex: params.selectedIndex,
      bankKey: params.bankKey ?? examType, quizMode, sessionId, confidence,
      bookmarked: params.bookmarked ?? false,
    };
    return logAttempt.mutateAsync(dispatchGuard.bind(request, canDispatch)).then(result => {
        if (item && result.success) {
          let removed = !durable;
          if (durable) { try { removed = removePendingPracticeSave(window.localStorage, item.operationId); } catch { /* retain warning */ } }
          notifyPracticeSave(item.scope, removed ? text("mode.answerSaved") : text("mode.answerSavedPendingNotCleared"), { operationId });
        } else if (!result.success) {
          if (item) notifyPracticeSave(item.scope, durable ? text("mode.saveNotConfirmedRetained") : text("mode.saveNotConfirmedNoStorage"), { operationId, unavailable: !durable });
          toast.error(text("mode.saveNotConfirmedScore"));
        }
        return result.success === true;
      }).catch(() => {
        if (item) notifyPracticeSave(item.scope, durable ? text("mode.saveNotConfirmedNoRetryRetained") : text("mode.saveNotConfirmedNoStorage"), { operationId, unavailable: !durable });
        toast.error(text("mode.saveNotConfirmedNoRetry"));
        return false;
      });
  };
}
