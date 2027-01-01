// ECHELON AI TUTOR — shared drawer, independently bound turn transport.
import { useState, useRef, useEffect, useLayoutEffect, useCallback, useContext } from "react";
import type { Question, HistoryEntry } from "@/lib/questionTypes";
import { trpc } from "@/lib/trpc";
import { getTutorDraftError, getTutorFailureMessage, isTutorAllowanceMessage, isTutorDismissKey, isTutorPurchasePrompt, withoutTutorErrors } from "@/lib/tutorInteraction";
import type { TutorDisplayMessage } from "@/lib/tutorInteraction";
import { useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { createPortal } from "react-dom";
import { TutorPanelPlacement } from "./TutorPanelPlacement";
import "./AITutor.css";
import { preloadTutorMarkdown, TutorAssistantMessage } from "@/components/TutorAssistantMessage";
import { newStudySaveId } from "@/lib/studySaveId";
import { toast } from "sonner";
import { watchIdentityChanges } from "@shared/identityChange";
import { boundTutorHistory, boundTutorSession, tutorSessionOwner, type TutorHistoryMessage } from "@shared/tutorHistory";
import { readTutorStudyLocale } from "@shared/usStudyContext";
import { TutorGuideMark } from "@/components/TutorGuideMark";
import { localeForCourse, studyText, type StudyLocale, type StudyStringKey } from "@shared/studyLocale";
import { resolveCourseKey } from "@shared/courseRegistry";
import type { LabFocus } from "@shared/processLab";
import { useStudyLocale } from "@/lib/studyLocale";
import { PracticeIdentityVerificationOwned } from "./PracticeIdentityVerification";

type Send = (input: { messages: TutorHistoryMessage[] }, signal: AbortSignal) => Promise<{ reply: string }>;
export interface TutorAdapter {
  send: Send; locale: StudyLocale; introduction: string;
}
interface Props {
  question: Question | null;
  userAnswer: number | null;
  history: HistoryEntry[];
  patternMode: boolean;
  onClose: () => void;
  examType: string;
  adapter?: TutorAdapter;
  lab?: { focus: LabFocus; title: string; label: string; introduction: string };
  equipment?: { slug: string; partId: string; label: string; title: string; introduction: string };
}
function normalizeHistory(history: HistoryEntry[]) {
  return (history as any[]).map(h => ({ questionId: h.questionId ?? h.q?.id ?? 0, module: h.module ?? h.q?.module ?? 'Unknown', correct: h.correct, confidence: h.confidence ?? 3 }));
}
export default function AITutor(props: Props) {
  return props.adapter ? <TutorDrawer {...props} send={props.adapter.send} /> : <AccountTutor {...props} />;
}
// These hooks and credentials belong only to the existing product-backed path.
function AccountTutor(props: Props) {
  const parentOwnsVerification = useContext(PracticeIdentityVerificationOwned);
  const mountObservation = parentOwnsVerification ? { refetchOnMount: false as const } : {};
  const account = trpc.auth.me.useQuery(undefined, { retry: false, staleTime: 0, refetchOnWindowFocus: false, ...mountObservation });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, staleTime: 0, refetchOnWindowFocus: false, ...mountObservation });
  const locale = localeForCourse(resolveCourseKey(props.examType));
  const close = useRef(props.onClose);
  close.current = props.onClose;
  useLayoutEffect(() => watchIdentityChanges(() => close.current()), []);
  const checking = account.isPending || email.isPending ||
    (account.isFetching && !account.isFetchedAfterMount) || (email.isFetching && !email.isFetchedAfterMount);
  if (checking || account.isError || email.isError) {
    return <aside className="ai-tutor-panel" role="status">
      {studyText(locale, checking ? "tutor.checkIdentity" : "tutor.identityError")}
      {!checking && <button type="button" onClick={() => { void account.refetch(); void email.refetch(); }}>
        {studyText(locale, "tutor.retry")}
      </button>}
      <button type="button" onClick={props.onClose}>{studyText(locale, "tutor.close")}</button>
    </aside>;
  }
  const owner = tutorSessionOwner(account.data?.id, email.data?.email);
  return <AccountSession key={JSON.stringify([props.examType, owner])} {...props} owner={owner} />;
}

function AccountSession(props: Props & { owner: string }) {
  const { question, userAnswer, history, patternMode, examType, owner } = props;
  const [sessionStartMs] = useState(() => Date.now());
  const [operationId] = useState(newStudySaveId);
  const submitted = useRef(false);
  const saveSessionMutation = trpc.tutor.saveSession.useMutation({ networkMode: "always", retry: false });
  const chatMutation = trpc.tutor.chat.useMutation();
  const accessToken = (() => {
    try { return localStorage.getItem("echelon_access_token") ?? undefined; }
    catch { return undefined; }
  })();
  const send: Send = ({ messages }) => chatMutation.mutateAsync({
    messages, examType, expectedOwner: owner, ...readTutorStudyLocale(examType, typeof window === 'undefined' ? '' : window.location.search),
    questionNum: question?.id && question.id > 0 ? question.id : undefined,
    selectedIndex: userAnswer, patternMode,
    ...(props.lab && { processLab: props.lab.focus }),
    ...(props.equipment && { equipment: {slug: props.equipment.slug, partId: props.equipment.partId} }),
    recentPerformance: normalizeHistory(history).slice(-6).map(entry => ({ module: entry.module, correct: entry.correct === true, confidence: typeof entry.confidence === 'number' ? entry.confidence : null })),
    accessToken,
  });
  const save = (messages: TutorDisplayMessage[]) => {
    if (submitted.current || owner === "guest" || !examType) return;
    const savedMessages = boundTutorSession(withoutTutorErrors(messages));
    if (!savedMessages.some(m => m.role === "user")) return;
    submitted.current = true;
    const locale = localeForCourse(resolveCourseKey(examType));
    const input = { operationId, expectedOwner: owner, examType, messages: savedMessages, sessionStartMs, accessToken };
    // The global toast survives navigation. Retry only the original payload,
    // with its original account precondition and receipt. Keep chats off disk.
    const attempt = async () => {
      try {
        const result = await saveSessionMutation.mutateAsync(input);
        if (result.saved) return;
      } catch { /* A failed or lost acknowledgment needs the same retry. */ }
      toast.error(studyText(locale, "tutor.saveFailed"), {
        duration: Infinity, closeButton: true,
        action: { label: studyText(locale, "tutor.retrySave"), onClick: () => void attempt() },
      });
    };
    void attempt();
  };
  return <TutorDrawer {...props} send={send} save={save} />;
}
function TutorDrawer({ question, userAnswer, history, patternMode, onClose, examType, adapter, equipment, lab, send, save }: Props & { send: Send; save?: (messages: TutorDisplayMessage[]) => void }) {
  const placement = useContext(TutorPanelPlacement);
  const covering = !!(adapter || equipment || lab) && placement !== 'workspace';
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => { void preloadTutorMarkdown(); }, []);
  const contextLocale = useStudyLocale();
  const canonicalCourse = adapter ? null : resolveCourseKey(examType ?? '');
  const locale = adapter?.locale ?? (canonicalCourse ? localeForCourse(canonicalCourse) : contextLocale);
  const t = useCallback((key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params), [locale]);
  const correctIdx: number | undefined = (question as any)?.correctIndex ?? (question as any)?.correctAnswer ?? (question as any)?.correct ?? undefined;
  const [messages, setMessages] = useState<TutorDisplayMessage[]>(() => adapter ? [{ role: 'assistant', content: adapter.introduction }] : []);
  // The process lab already records this activity through GuideStudyRecording.
  useLearningActivitySession({ courseKey: examType, activityType: 'ai_tutor', enabled: !adapter && !lab,
    topic: lab?.title ?? equipment?.title ?? (question as any)?.module ?? (question as any)?.topic ?? null, unitsCompleted: messages.filter(message => message.role === 'user').length });
  const [input, setInput] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUserMsg, setLastUserMsg] = useState<string | null>(null);
  // A denial may include a reservation that is subsequently refunded. A later
  // drawer can ask the server again; this one cannot keep resending on denial.
  const [limited, setLimited] = useState(false);
  const exhausted = !!adapter && limited;
  const unavailable = loading || exhausted;
  const allowanceText = locale === 'fr' ? 'Vous avez utilisé les messages du tuteur pour ce cours. Vous pouvez continuer à étudier.' : 'You have used the AI Tutor allowance for this course. You can still practice and review.';
  const request = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => { request.current?.abort(); request.current = null; }, []);
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; }, [messages]);

  const latest = useRef({ messages, save });
  useLayoutEffect(() => { latest.current = { messages, save }; }, [messages, save]);
  useLayoutEffect(() => () => {
    const session = latest.current;
    session.save?.(session.messages);
  }, []);

  const handleClose = useCallback(() => {
    // Only the legacy drawer supports ?panel=tutor and account session saving.
    if (!adapter) {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.get('panel') === 'tutor') {
          url.searchParams.delete('panel');
          window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
        }
      } catch { /* The local close action is still safe. */ }
    }
    try { save?.(messages); } finally { onClose(); }
  }, [adapter, messages, onClose, save]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTutorDismissKey(event.key)) { handleClose(); return; }
      const panel = panelRef.current;
      if (event.key !== 'Tab' || !covering || !panel) return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>('button, input, a[href], select, textarea, [tabindex]'))
        .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible');
      const first = controls[0], last = controls[controls.length - 1];
      if (first && last && (!panel.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last))) {
        event.preventDefault(); (event.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [covering, handleClose]);

  useEffect(() => {
    if (adapter) return;
    let initMsg: string;
    if (lab) {
      initMsg = (lab.title === lab.label ? lab.title : lab.title + " · " + lab.label) + "\n\n" + lab.introduction;
    } else if (equipment) {
      initMsg = equipment.title + " · " + equipment.label + "\n\n" + equipment.introduction;
    } else if (patternMode) {
      const byModule: Record<string, { wrong: number; total: number }> = {};
      normalizeHistory(history).forEach(h => {
        if (!byModule[h.module]) byModule[h.module] = { wrong: 0, total: 0 };
        byModule[h.module].total++;
        if (!h.correct) byModule[h.module].wrong++;
      });
      const worst = Object.entries(byModule).sort((a, b) => b[1].wrong / b[1].total - a[1].wrong / a[1].total)[0];
      initMsg = worst ? t('tutor.intro.pattern', { percent: Math.round((worst[1].wrong / worst[1].total) * 100), module: worst[0], wrong: worst[1].wrong, total: worst[1].total }) : t('tutor.intro.generic');
    } else if (userAnswer !== null && question && correctIdx !== undefined) {
      const selectedText = question.options?.[userAnswer] ?? t('tutor.fallback.yourSelection');
      const correctText = question.options?.[correctIdx] ?? t('tutor.fallback.correctOption');
      initMsg = userAnswer === correctIdx ? t('tutor.intro.correct', { selected: selectedText }) : t('tutor.intro.incorrect', {
        selected: selectedText, reason: (question as any)?.wrongExp?.[userAnswer] || t('tutor.fallback.notQuiteRight'), correct: correctText,
      });
    } else {
      const studyLocale = readTutorStudyLocale(examType, typeof window === 'undefined' ? '' : window.location.search);
      initMsg = examType === 'electrician-309a' ? t('tutor.intro.electrician309a') : examType === 'tx-journeyman-electrician' ? t('tutor.intro.texasElectrician') : t('tutor.intro.operator', { region: t(studyLocale.usCountry === 'US' ? 'tutor.region.us' : 'tutor.region.canadian') });
    }
    setMessages([{ role: 'assistant', content: initMsg }]);
  }, []);

  const sendMessage = async (userMsg: string, priorMessages: TutorDisplayMessage[] = messages, retry = false) => {
    if (!userMsg.trim() || unavailable || request.current) return;
    const validationError = getTutorDraftError(userMsg) || (adapter && /eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/.test(userMsg) ? 'Remove private tickets from your message before sending.' : null);
    setDraftError(validationError);
    if (validationError) return;
    const controller = new AbortController();
    request.current = controller;
    if (!retry) setInput('');
    const cleanHistory = withoutTutorErrors(priorMessages);
    const newMessages = retry ? cleanHistory : [...cleanHistory, { role: 'user' as const, content: userMsg }];
    setMessages(newMessages); setLoading(true); setLastUserMsg(userMsg);
    try {
      // Suite greeting is display-only, not an asserted model/learner turn.
      const result = await send({ messages: boundTutorHistory((adapter ? newMessages.slice(1) : newMessages).map(m => ({ role: m.role, content: String(m.content) }))) }, controller.signal);
      if (controller.signal.aborted) return;
      const replyText = typeof result.reply === 'string' ? result.reply : String(result.reply);
      setMessages(prev => [...prev, { role: 'assistant', content: replyText }]);
    } catch (error) {
      if (controller.signal.aborted) return;
      let message = getTutorFailureMessage(error);
      if (adapter && ((error as { data?: { code?: string } } | null)?.data?.code === 'TOO_MANY_REQUESTS' || isTutorAllowanceMessage(message) || /(?:lifetime (?:message|allowance)|allowance (?:reached|exhausted))/i.test(message))) {
        setLimited(true); message = allowanceText;
      }
      setMessages(prev => [...prev, { role: 'assistant', content: message, uiError: true }]);
    } finally {
      if (request.current === controller) { request.current = null; setLoading(false); }
    }
  };

  const QUICK = lab ? [
    "Explain what I’m looking at.",
    lab.focus.fault ? "What evidence should I compare?" : "How could this affect the next step?",
    "Give me a practice question.",
  ] : equipment ? [
    equipment.slug === "centrifugal-pump" && equipment.partId === "suction"
      ? "Why can low inlet pressure cause cavitation?"
      : "How does this part affect the next step?",
    "What would an operator notice?", "Give me a practice question.",
  ] : patternMode
    ? [t('tutor.quick.thoughtProcess'), t('tutor.quick.missingConcept'), t('tutor.quick.simplestExplanation'), t('tutor.quick.workedExample')]
    : [t('tutor.quick.fullCalculation'), t('tutor.quick.whyWrong'), t('tutor.quick.similarQuestion'), t('tutor.quick.onTheJob')];
  const headerGradient = patternMode ? 'linear-gradient(135deg, #B45309, #92400E)' : 'linear-gradient(135deg, #1D4ED8, #1757B8)';

  const panel = (
    <aside ref={panelRef} className={`ai-tutor-panel ai-tutor-panel--${placement} learning-redesign`} aria-label={t('tutor.panelLabel')}>
      <div style={{ padding: '18px 20px', background: headerGradient, color: '#fff', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: patternMode ? 10 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
              <TutorGuideMark mode={patternMode ? 'analysis' : 'tutor'} size={20} color='#fff' />
            </div>
            <div><div style={{ fontSize: 13, fontWeight: 700 }}>{patternMode ? t('tutor.patternTitle') : t('tutor.title')}</div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>{patternMode ? t('tutor.patternSubtitle') : t('tutor.subtitle')}</div></div>
          </div>
          <button type='button' aria-label={t('tutor.closeLabel')} onClick={handleClose}
            style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.38)', color: '#fff', minWidth: 78, height: 30, borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}>{t('tutor.close')}</button>
        </div>
        {patternMode && <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 8, padding: '8px 12px', fontSize: 12 }}>{t('tutor.patternBanner')}</div>}
      </div>

      {!patternMode && question && (
        <div className='ai-tutor-context' style={{ padding: '12px 18px', background: '#F8FAFC', borderBottom: '1px solid #E5E7EB', flexShrink: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#5B6B82', letterSpacing: '0.1em', marginBottom: 3 }}>{t('tutor.currentQuestion')}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#0F172A', lineHeight: 1.4 }}>{question.module}{(question as any).difficulty ? ` — ${(question as any).difficulty}` : ''}</div>
          {(question as any).formula && <div style={{ fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace", fontSize: 12, color: '#1D4ED8', fontWeight: 700, background: '#EFF6FF', padding: '4px 8px', borderRadius: 6, marginTop: 4 }}>{(question as any).formula}</div>}
          {(question as any).isCalc && <div style={{ fontSize: 12, marginTop: 6, color: '#475569' }}>{t('tutor.calcHint')}</div>}
        </div>
      )}
      <div className='ai-tutor-messages' role='log' tabIndex={0} aria-label={t('tutor.conversationLabel')} ref={chatRef}
        style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ marginTop: 'auto' }} />
        {messages.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', animation: 'fadeUp 0.3s ease both' }}>
            {m.role === 'assistant' && (
              <div style={{ width: 30, height: 30, borderRadius: '50%', background: headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0, marginRight: 8, marginTop: 2 }}>
                <TutorGuideMark mode={patternMode ? 'analysis' : 'tutor'} size={14} color='#fff' />
              </div>
            )}
            <div style={{ maxWidth: '82%', padding: '10px 14px', borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: m.role === 'user' ? '#1D4ED8' : (m.uiError ? '#FEF2F2' : '#F1F5F9'), color: m.role === 'user' ? '#fff' : '#1E293B', fontSize: 12, lineHeight: 1.65 }}>
              {m.role === 'assistant' && m.uiError ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={{ color: '#DC2626', fontWeight: 600 }}>⚠️ {m.content}</span>
                  {!adapter && isTutorPurchasePrompt(m.content) ? (
                    <a href='/pricing' style={{ padding: '6px 12px', borderRadius: 8, background: '#1D4ED8', color: '#fff', fontWeight: 700, alignSelf: 'flex-start', fontSize: 12, textDecoration: 'none', fontFamily: 'inherit' }}>{t('tutor.unlockFullAccess')}</a>
                  ) : exhausted || isTutorAllowanceMessage(m.content) ? null : lastUserMsg && i === messages.length - 1 ? (
                    <button type='button' onClick={() => { void sendMessage(lastUserMsg, messages, true); }}
                      style={{ padding: '6px 12px', borderRadius: 8, background: '#1D4ED8', color: '#fff', fontSize: 12, border: 'none', cursor: 'pointer', alignSelf: 'flex-start', fontFamily: 'inherit', fontWeight: 700 }}>{t('tutor.retry')}</button>
                  ) : null}
                </div>
              ) : m.role === 'assistant' ? <TutorAssistantMessage content={m.content} /> : <span style={{ whiteSpace: 'pre-wrap' }}>{m.content}</span>}
            </div>
          </div>
        ))}
        {loading && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 30, height: 30, borderRadius: '50%', background: headerGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}><TutorGuideMark mode={patternMode ? 'analysis' : 'tutor'} size={14} color='#fff' /></div>
          <div style={{ background: '#F1F5F9', padding: '10px 14px', borderRadius: '14px 14px 14px 4px', display: 'flex', gap: 4, alignItems: 'center' }}>
            {[0, 1, 2].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#94A3B8', animation: 'pulse 1.2s ease infinite', animationDelay: `${i * 0.2}s` }} />)}
          </div>
        </div>}
      </div>
      <div className='ai-tutor-prompts' style={{ padding: '10px 16px', borderTop: '1px solid #F1F5F9', flexShrink: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#5B6B82', marginBottom: 6 }}>{t("tutor.quickPromptsHeading")}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{QUICK.map(q => (
          <button key={q} type='button' onClick={() => sendMessage(q)} disabled={unavailable}
            style={{ minHeight: 36, padding: '7px 12px', borderRadius: 20, border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#1F2937', fontSize: 13, fontWeight: 500, cursor: unavailable ? 'not-allowed' : 'pointer', opacity: unavailable ? 0.5 : 1, fontFamily: 'inherit', transition: 'all 0.15s' }}>{q}</button>
        ))}</div>
      </div>
      {draftError && <p role='alert' style={{ margin: 0, padding: '8px 16px', color: '#B91C1C', fontSize: 12 }}>{draftError}</p>}
      <div className='ai-tutor-composer' style={{ padding: '12px 16px', borderTop: '1px solid #E5E7EB', display: 'flex', gap: 8, flexShrink: 0 }}>
        <input autoFocus={covering} value={input} onChange={e => { setInput(e.target.value); setDraftError(null); }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) sendMessage(input); }} aria-label={t('tutor.askLabel')} placeholder={t('tutor.askPlaceholder')} disabled={unavailable}
          style={{ flex: 1, minWidth: 0, padding: '10px 14px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 14, outline: 'none', background: '#F8FAFC', color: '#0F172A', fontFamily: 'inherit' }} />
        <button type='button' onClick={() => sendMessage(input)} disabled={unavailable || !input.trim()}
          style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: input.trim() && !unavailable ? '#1D4ED8' : '#E5E7EB', color: input.trim() && !unavailable ? '#fff' : '#94A3B8', fontSize: 12, fontWeight: 700, cursor: input.trim() && !unavailable ? 'pointer' : 'not-allowed', fontFamily: 'inherit', transition: 'all 0.15s' }}>{t('tutor.send')}</button>
      </div>
    </aside>
  );
  return placement === 'workspace' ? panel : createPortal(panel, document.body);
}
