// ECHELON AI TUTOR — AITutor Panel Component
// Design: Slide-in right panel with gradient header, chat bubbles, quick prompts
// Philosophy: Professional SaaS — Clean Dark-Accent

import { useState, useRef, useEffect, useCallback, useContext } from "react";
import { Question, HistoryEntry } from "@/lib/questionTypes";
import { trpc } from "@/lib/trpc";
import { getTutorDraftError, getTutorFailureMessage, isTutorAllowanceMessage, isTutorDismissKey, isTutorPurchasePrompt, withoutTutorErrors } from "@/lib/tutorInteraction";
import type { TutorDisplayMessage } from "@/lib/tutorInteraction";
import { useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { createPortal } from "react-dom";
import { TutorPanelPlacement } from "./TutorPanelPlacement";
import "./AITutor.css";
import { TutorAssistantMessage } from "@/components/TutorAssistantMessage";
import { boundTutorHistory } from "@shared/tutorHistory";
import { readTutorStudyLocale } from "@shared/usStudyContext";
import { TutorGuideMark } from "@/components/TutorGuideMark";
import { localeForCourse, studyText, type StudyStringKey } from "@shared/studyLocale";
import { resolveCourseKey } from "@shared/courseRegistry";
import { useStudyLocale } from "@/lib/studyLocale";

interface Props {
  question: Question | null;
  userAnswer: number | null;
  history: HistoryEntry[];
  patternMode: boolean;
  onClose: () => void;
  examType: string; // canonical course key for server-owned tutor context
}

export default function AITutor({
  question,
  userAnswer,
  history,
  patternMode,
  onClose,
  examType,
}: Props) {
  const placement = useContext(TutorPanelPlacement);
  const studyLocale = readTutorStudyLocale(examType, typeof window === "undefined" ? "" : window.location.search);
  // The drawer's own language follows the course, exactly like every other
  // study screen: a Quebec course must present French chrome. The context
  // locale is only a fallback for a drawer opened without a known course, and
  // it defaults to English.
  const contextLocale = useStudyLocale();
  const canonicalCourse = resolveCourseKey(examType ?? "");
  const locale = canonicalCourse ? localeForCourse(canonicalCourse) : contextLocale;
  const t = useCallback(
    (key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params),
    [locale],
  );
  const [sessionStartMs] = useState(() => Date.now());
  const saveSessionMutation = trpc.tutor.saveSession.useMutation();
  // Support both OAuth and verified email session users for session saving
  const emailSessionQuery = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, staleTime: 5 * 60 * 1000 });
  const hasSession = !!emailSessionQuery.data?.email;
  // Normalise field names — Ontario uses `correct`, WPI uses `correctAnswer`
  const correctIdx: number | undefined =
    (question as any)?.correctIndex ?? (question as any)?.correctAnswer ?? (question as any)?.correct ?? undefined;
  // Normalise question text — Ontario uses `q`, WPI uses `question`
  const questionText: string =
    (question as any)?.question ?? (question as any)?.q ?? "";
  // Normalise history entries — Ontario uses { q, selected, confidence } at top level,
  // WPI uses { questionId, module, correct, confidence } at top level
  const normHistory = (history as any[]).map((h: any) => ({
    questionId: h.questionId ?? h.q?.id ?? 0,
    module: h.module ?? h.q?.module ?? "Unknown",
    correct: h.correct,
    confidence: h.confidence ?? 3,
  }));
  const [messages, setMessages] = useState<TutorDisplayMessage[]>([]);
  useLearningActivitySession({
    courseKey: examType,
    activityType: "ai_tutor",
    enabled: true,
    topic: (question as any)?.module ?? (question as any)?.topic ?? null,
    unitsCompleted: messages.filter((message) => message.role === "user").length,
  });
  const [input, setInput] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUserMsg, setLastUserMsg] = useState<string | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const accessToken = (() => {
    try { return localStorage.getItem("echelon_access_token") ?? undefined; }
    catch { return undefined; }
  })();

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleClose = useCallback(() => {
    // A tutor opened by the ?panel=tutor deep link must remove that parameter
    // as well as close local state, otherwise later workspace state changes can
    // silently reopen it.
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("panel") === "tutor") {
        url.searchParams.delete("panel");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // The local close action is still safe if browser history is unavailable.
    }

    if (hasSession && examType && messages.some((message) => message.role === "user")) {
      saveSessionMutation.mutate({
        examType,
        messages: withoutTutorErrors(messages),
        sessionStartMs,
        accessToken,
      });
    }
    onClose();
  }, [accessToken, examType, hasSession, messages, onClose, saveSessionMutation, sessionStartMs]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTutorDismissKey(event.key)) handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose]);

  useEffect(() => {
    let initMsg: string;
    const isElectrician309A = examType === "electrician-309a";

    if (patternMode) {
      const byModule: Record<string, { wrong: number; total: number }> = {};
      normHistory.forEach((h) => {
        if (!byModule[h.module]) byModule[h.module] = { wrong: 0, total: 0 };
        byModule[h.module].total++;
        if (!h.correct) byModule[h.module].wrong++;
      });
      const worst = Object.entries(byModule).sort(
        (a, b) => b[1].wrong / b[1].total - a[1].wrong / a[1].total
      )[0];
      if (worst) {
        initMsg = t("tutor.intro.pattern", {
          percent: Math.round((worst[1].wrong / worst[1].total) * 100),
          module: worst[0],
          wrong: worst[1].wrong,
          total: worst[1].total,
        });
      } else {
        initMsg = t("tutor.intro.generic");
      }
    } else if (userAnswer !== null && question && correctIdx !== undefined) {
      const isCorrect = userAnswer === correctIdx;
      const selectedText = question.options?.[userAnswer] ?? t("tutor.fallback.yourSelection");
      const correctText = question.options?.[correctIdx] ?? t("tutor.fallback.correctOption");
      if (isCorrect) {
        initMsg = t("tutor.intro.correct", { selected: selectedText });
      } else {
        initMsg = t("tutor.intro.incorrect", {
          selected: selectedText,
          reason: (question as any).wrongExp?.[userAnswer] || t("tutor.fallback.notQuiteRight"),
          correct: correctText,
        });
      }
    } else {
      initMsg = isElectrician309A
        ? t("tutor.intro.electrician309a")
        : t("tutor.intro.operator", {
            region: t(studyLocale.usCountry === "US" ? "tutor.region.us" : "tutor.region.canadian"),
          });
    }

    setMessages([{ role: "assistant", content: initMsg }]);
  }, []);

  const chatMutation = trpc.tutor.chat.useMutation();

  const sendMessage = async (
    userMsg: string,
    priorMessages: TutorDisplayMessage[] = messages,
    retry = false,
  ) => {
    if (!userMsg.trim() || loading) return;
    const validationError = getTutorDraftError(userMsg);
    setDraftError(validationError);
    if (validationError) return;
    if (!retry) setInput("");
    // Retry reuses the failed learner turn already in the transcript. Only a
    // fresh send appends a turn; identical deliberate questions stay distinct.
    const cleanHistory = withoutTutorErrors(priorMessages);
    const newMessages = retry
      ? cleanHistory
      : [...cleanHistory, { role: "user" as const, content: userMsg }];
    setMessages(newMessages);
    setLoading(true);
    setLastUserMsg(userMsg);

    try {
      const result = await chatMutation.mutateAsync({
        messages: boundTutorHistory(newMessages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: typeof m.content === "string" ? m.content : String(m.content),
        }))),
        examType,
        ...studyLocale,
        // Question.id in the learner model is the bank-scoped questionNum.
        questionNum: question?.id && question.id > 0 ? question.id : undefined,
        selectedIndex: userAnswer,
        patternMode,
        recentPerformance: normHistory.slice(-6).map((entry) => ({
          module: entry.module,
          correct: entry.correct === true,
          confidence: typeof entry.confidence === "number" ? entry.confidence : null,
        })),
        accessToken,
      });
      const replyText = typeof result.reply === "string" ? result.reply : String(result.reply);
      setMessages((prev) => [...prev, { role: "assistant" as const, content: replyText }]);
    } catch (error) {
      const message = getTutorFailureMessage(error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: message,
          uiError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const QUICK = patternMode
    ? [
        t("tutor.quick.thoughtProcess"),
        t("tutor.quick.missingConcept"),
        t("tutor.quick.simplestExplanation"),
        t("tutor.quick.workedExample"),
      ]
    : [
        t("tutor.quick.fullCalculation"),
        t("tutor.quick.whyWrong"),
        t("tutor.quick.similarQuestion"),
        t("tutor.quick.onTheJob"),
      ];

  const headerGradient = patternMode
    ? "linear-gradient(135deg, #B45309, #92400E)"
    : "linear-gradient(135deg, #1D4ED8, #1757B8)";

  const panel = (
    <aside
      className={`ai-tutor-panel ai-tutor-panel--${placement} learning-redesign`}
      aria-label={t("tutor.panelLabel")}
    >
      {/* Header */}
      <div
        style={{
          padding: "18px 20px",
          background: headerGradient,
          color: "#fff",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: patternMode ? 10 : 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 20,
              }}
            >
              <TutorGuideMark mode={patternMode ? "analysis" : "tutor"} size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>
                {patternMode ? t("tutor.patternTitle") : t("tutor.title")}
              </div>
              <div style={{ fontSize: 10, opacity: 0.8 }}>
                {patternMode
                  ? t("tutor.patternSubtitle")
                  : t("tutor.subtitle")}
              </div>
            </div>
          </div>
          <button
            aria-label={t("tutor.closeLabel")}
            onClick={handleClose}
            style={{
              background: "rgba(255,255,255,0.15)",
              border: "1px solid rgba(255,255,255,0.38)",
              color: "#fff",
              minWidth: 78,
              height: 30,
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "inherit",
            }}
          >
            {t("tutor.close")}
          </button>
        </div>
        {patternMode && (
          <div
            style={{
              background: "rgba(255,255,255,0.15)",
              borderRadius: 8,
              padding: "8px 12px",
              fontSize: 11,
            }}
          >
            {t("tutor.patternBanner")}
          </div>
        )}
      </div>

      {/* Context strip */}
      {!patternMode && question && (
        <div className="ai-tutor-context"
          style={{
            padding: "12px 18px",
            background: "#F8FAFC",
            borderBottom: "1px solid #E5E7EB",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              fontSize: 9,
              fontWeight: 700,
              color: "#94A3B8",
              letterSpacing: "0.1em",
              marginBottom: 3,
            }}
          >
            {t("tutor.currentQuestion")}
          </div>
          <div
            style={{ fontSize: 11, fontWeight: 600, color: "#0F172A", lineHeight: 1.4 }}
          >
            {question.module}{(question as any).difficulty ? ` — ${(question as any).difficulty}` : ""}
          </div>
          {(question as any).formula && (
            <div
              style={{
                fontFamily:
                  "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
                fontSize: 11,
                color: "#1D4ED8",
                fontWeight: 700,
                background: "#EFF6FF",
                padding: "4px 8px",
                borderRadius: 6,
                marginTop: 4,
              }}
            >
              {(question as any).formula}
            </div>
          )}
          {(question as any).isCalc && (
            <div style={{ fontSize: 10, color: "#475569", marginTop: 6, lineHeight: 1.45 }}>
              {t("tutor.calcHint")}
            </div>
          )}
        </div>
      )}

      {/* Chat messages */}
      <div
        className="ai-tutor-messages"
        role="log"
        aria-label={t("tutor.conversationLabel")}
        ref={chatRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {/* Spacer pushes messages to bottom when few, collapses when many */}
        <div style={{ marginTop: "auto" }} />
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: m.role === "user" ? "flex-end" : "flex-start",
              animation: "fadeUp 0.3s ease both",
            }}
          >
            {m.role === "assistant" && (
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: headerGradient,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  flexShrink: 0,
                  marginRight: 8,
                  marginTop: 2,
                }}
              >
                <TutorGuideMark mode={patternMode ? "analysis" : "tutor"} size={14} color="#fff" />
              </div>
            )}
            <div
              style={{
                maxWidth: "82%",
                padding: "10px 14px",
                borderRadius:
                  m.role === "user"
                    ? "14px 14px 4px 14px"
                    : "14px 14px 14px 4px",
                background: m.role === "user" ? "#1D4ED8" : (m.uiError ? "#FEF2F2" : "#F1F5F9"),
                color: m.role === "user" ? "#fff" : "#1E293B",
                fontSize: 12,
                lineHeight: 1.65,
              }}
            >
              {m.role === "assistant" && m.uiError ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ color: "#DC2626", fontWeight: 600 }}>⚠️ {m.content}</span>
                  {/*
                    Reaching the free message allowance is not a failure to retry,
                    it is the moment to buy. Showing Retry here would loop the
                    visitor through an action that cannot succeed today. Send them
                    straight to the self-serve purchase page instead.
                  */}
                  {isTutorPurchasePrompt(m.content) ? (
                    <a
                      href="/pricing"
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        background: "#1D4ED8",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: 11,
                        alignSelf: "flex-start",
                        textDecoration: "none",
                        fontFamily: "inherit",
                      }}
                    >
                      {t("tutor.unlockFullAccess")}
                    </a>
                  ) : isTutorAllowanceMessage(m.content) ? null : lastUserMsg &&
                    i === messages.length - 1 ? (
                    <button
                      onClick={() => {
                        void sendMessage(lastUserMsg, messages, true);
                      }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        background: "#1D4ED8",
                        color: "#fff",
                        fontWeight: 700,
                        fontSize: 11,
                        border: "none",
                        cursor: "pointer",
                        alignSelf: "flex-start",
                        fontFamily: "inherit",
                      }}
                    >
                      {t("tutor.retry")}
                    </button>
                  ) : null}
                </div>
              ) : m.role === "assistant" ? (
                <TutorAssistantMessage content={m.content} />
              ) : (
                <span style={{ whiteSpace: "pre-wrap" }}>{m.content}</span>
              )}
            </div>
          </div>
        ))}

        {/* Loading dots */}
        {loading && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: headerGradient,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 13,
              }}
            >
              <TutorGuideMark mode={patternMode ? "analysis" : "tutor"} size={14} color="#fff" />
            </div>
            <div
              style={{
                background: "#F1F5F9",
                padding: "10px 14px",
                borderRadius: "14px 14px 14px 4px",
                display: "flex",
                gap: 4,
                alignItems: "center",
              }}
            >
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#94A3B8",
                    animation: "pulse 1.2s ease infinite",
                    animationDelay: `${i * 0.2}s`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick prompts */}
      {/*
        These were previously inside a collapsed <details>. A closed disclosure
        still laid its content out underneath the composer, so the buttons looked
        clickable but every click landed on the composer instead and nothing was
        sent. They are the highest intent action in the panel, so they stay
        visible and directly clickable.
      */}
      <div className="ai-tutor-prompts"
        style={{
          padding: "10px 16px",
          borderTop: "1px solid #F1F5F9",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: "#94A3B8",
            letterSpacing: "0.1em",
            marginBottom: 6,
          }}
        >
          {t("tutor.quickPromptsHeading")}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {QUICK.map((q) => (
            <button
              key={q}
              onClick={() => sendMessage(q)}
              disabled={loading}
              style={{
                padding: "5px 10px",
                borderRadius: 20,
                border: "1px solid #E5E7EB",
                background: "#F8FAFC",
                color: "#374151",
                fontSize: 10,
                fontWeight: 500,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.5 : 1,
                fontFamily: "inherit",
                transition: "all 0.15s",
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {draftError && <p role="alert" style={{ margin: 0, padding: "8px 16px", color: "#B91C1C", fontSize: 12 }}>{draftError}</p>}
      {/* Input area */}
      <div className="ai-tutor-composer"
        style={{
          padding: "12px 16px",
          borderTop: "1px solid #E5E7EB",
          display: "flex",
          gap: 8,
          flexShrink: 0,
        }}
      >
        <input
          value={input}
          onChange={(e) => { setInput(e.target.value); setDraftError(null); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) sendMessage(input);
          }}
          aria-label={t("tutor.askLabel")}
          placeholder={t("tutor.askPlaceholder")}
          disabled={loading}
          style={{
            flex: 1,
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid #E5E7EB",
            fontSize: 12,
            outline: "none",
            background: "#F8FAFC",
            color: "#0F172A",
            fontFamily: "inherit",
          }}
        />
        <button
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            border: "none",
            background: input.trim() && !loading ? "#1D4ED8" : "#E5E7EB",
            color: input.trim() && !loading ? "#fff" : "#94A3B8",
            fontSize: 12,
            fontWeight: 700,
            cursor: input.trim() && !loading ? "pointer" : "not-allowed",
            fontFamily: "inherit",
            transition: "all 0.15s",
          }}
        >
          {t("tutor.send")}
        </button>
      </div>
    </aside>
  );
  // A body portal avoids transformed page wrappers trapping a fixed drawer.
  return placement === "workspace" ? panel : createPortal(panel, document.body);
}
