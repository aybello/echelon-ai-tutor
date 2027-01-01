import type { QuebecWastewaterProfileId } from "@shared/quebecWastewater";
import type { QuebecStudyKey } from "@shared/quebecStudyBanks";
import { bankMockGuidance } from "@/lib/usMockGuidance";
import { californiaPracticeScoring } from "@/lib/usWastewaterScope";
import { usesStateMockAccess } from "@shared/stateMockAccess";
import "./MockExamShell.css";
import { californiaRule, michiganPoints, mockItemPoints, technicianPoints, municipalMock, municipalSelection, type MunicipalGrade } from "@shared/municipalMock";
import MunicipalMockPicker from "./MunicipalMockPicker";
import StepSolution from "./StepSolution";
import { isElectricianCourse } from "@shared/electricianCourses";
import "./MockExamScoring.css";
import "./MockReviewSteps.css";
// MockExamShell — unified mock exam UI shared by all Ontario and WPI exam pages.
// Full feature parity: ScoreHistory, usePageMeta, stats grid, weakest-first module sort,
// timer colour changes, province selector, report modal, flag/review system.

import { answerMasks, toggleTexasAnswer, texasReserved } from "@shared/texasPractice";
import { class1OptionOrder } from "@/lib/class1OptionOrder";
import { lazy, Suspense, useState, useEffect, useCallback, useRef, useMemo, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { navigate } from "wouter/use-browser-location";
import { extendedStateFor, type ExtendedState } from "@shared/extendedMock";
import { toast } from "sonner";
import SiteNav from "@/components/SiteNav";
import PurchaseGate from "@/components/PurchaseGate";
import QuizGate from "@/components/QuizGate";
import NextStepCard from "@/components/NextStepCard";
import { resolveCourseKey } from "@shared/courseRegistry";
import { localeForCourse, studyText, type StudyStringKey } from "@shared/studyLocale";
import ReportErrorModal from "@/components/ReportErrorModal";
import ScoreHistory from "@/components/ScoreHistory";
import { usePageMeta } from "@/hooks/usePageMeta";
import { trpc } from "@/lib/trpc";
import { getStoredAccessToken, useQcAccess } from "@/hooks/useQcAccess";
import { pruneQcMockDrafts, reconcileQcMockCredential } from "@/lib/qcMockDrafts";
import { useAuth } from "@/_core/hooks/useAuth";
import FeedbackModal from "@/components/FeedbackModal";
import { calculateMockResultStats } from "@/lib/mockExamResultStats";
import { shouldShowReviewPrompt } from "@/lib/reviewFunnel";
import { getTutorDraftError, getTutorFailureMessage, isTutorDismissKey, withoutTutorErrors, type TutorDisplayMessage } from "@/lib/tutorInteraction";
import { boundTutorHistory } from "@shared/tutorHistory";
import { TutorAssistantMessage } from "@/components/TutorAssistantMessage";
import { useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { TutorGuideMark } from "@/components/TutorGuideMark";
import { usWastewaterMock } from "@shared/usWastewaterMock";
import { wpiWaterMock } from "@shared/wpiWaterMock";
import { missouriWaterTargets } from "@shared/missouriWaterMock";
import { issuedPracticeThreshold, missouriMockGrade, mockStudyState, regionalMockState, usMockFormat } from "@shared/usMockFormat";
import { readTutorStudyLocale, withUSStudyContext } from "@shared/usStudyContext";
import { usPracticeScope } from "@/lib/usPracticeScope";
import { funnelProvince } from "@shared/funnelNavigation";
import { getCourseWorkspaceTabs } from "@/lib/courseNavigation";
import { useAssessmentActivity } from "@/hooks/useAssessmentActivity";
import type { AssessmentActivityCapability } from "@shared/assessmentActivity";

/** Match the optional CTA to the active stream's registered sheet, never a label. */
function mockFormulaHref(path: string, courseKey: string, search: string): string;
function mockFormulaHref(path: undefined, courseKey: string, search: string): undefined;
function mockFormulaHref(path: string | undefined, courseKey: string, search: string): string | undefined {
  const course = resolveCourseKey(courseKey);
  if (!path || !course?.isActive) return path;
  const workspaceHref = getCourseWorkspaceTabs(course).find(tab => tab.kind === "formulas")?.href;
  if (!workspaceHref) return path;
  let url: URL;
  try { url = new URL(path, "https://echelon.invalid"); } catch { return path; }
  const workspaceUrl = new URL(workspaceHref, "https://echelon.invalid");
  if (url.origin !== workspaceUrl.origin || url.pathname !== workspaceUrl.pathname) return path;
  url.searchParams.set("course", course.courseKey);
  // An explicit destination jurisdiction wins; otherwise carry validated study context.
  const contextSearch = url.searchParams.has("province") || url.searchParams.has("country") ? url.search : search;
  const province = funnelProvince(new URLSearchParams(contextSearch).get("province"));
  if (province && !url.searchParams.has("province")) url.searchParams.set("province", province);
  return withUSStudyContext(`${url.pathname}${url.search}${url.hash}`, course.courseKey, contextSearch);
}

// ─── Inline AI Tutor for review mode ─────────────────────────────────────────

/** Translate function bound to the open course's locale. */
type Translate = (key: StudyStringKey, params?: Record<string, string | number>) => string;

function ReviewAITutor({ q, userAnswerIdx, examType, sessionToken, reviewToken, visible, t }: { q: ExamQuestion; userAnswerIdx: number | null; examType: string; sessionToken: string; reviewToken?: string; visible: boolean; t: Translate }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<TutorDisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const chatMutation = trpc.tutor.chat.useMutation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  useLearningActivitySession({
    courseKey: examType,
    activityType: "ai_tutor",
    enabled: open && visible,
    topic: q.module,
    unitsCompleted: messages.filter((message) => message.role === "user").length,
  });

  const closeTutor = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open || !visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTutorDismissKey(event.key)) closeTutor();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeTutor, open, visible]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const validationError = getTutorDraftError(text);
    setDraftError(validationError);
    if (validationError) return;
    const userMsg = { role: "user" as const, content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    try {
      const result = await chatMutation.mutateAsync({
        messages: boundTutorHistory(withoutTutorErrors(newMessages)),
        examType,
        ...readTutorStudyLocale(examType, typeof window === "undefined" ? "" : window.location.search),
        // ExamQuestion.id is the bank-scoped questionNum returned by quiz.getQuestions.
        questionNum: q.id,
        selectedIndex: userAnswerIdx,
        patternMode: false,
        recentPerformance: [],
        ...(reviewToken ? { mockSessionToken: sessionToken, mockReviewToken: reviewToken } : {}),
        accessToken: (() => {
          try { return localStorage.getItem("echelon_access_token") ?? undefined; }
          catch { return undefined; }
        })(),
      });
      setMessages(prev => [...prev, { role: "assistant" as const, content: String(result.reply) }]);
    } catch (error) {
      const message = getTutorFailureMessage(error);
      setMessages(prev => [...prev, { role: "assistant" as const, content: `⚠️ ${message}`, uiError: true }]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    if (messages.length === 0) {
      // Auto-ask for explanation on first open
      sendMessage(t("mock.tutor.autoExplain"));
    }
  };

  useEffect(() => {
    if (!open || !visible) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, visible]);

  return (
    <div style={{ marginTop: 8 }}>
      {!open ? (
        <button
          onClick={handleOpen}
          style={{
            padding: "6px 14px", borderRadius: 8, border: "1.5px solid #6366F1",
            background: "#EEF2FF", color: "#4338CA", fontSize: 12, fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 6,
          }}
        >
          <TutorGuideMark size={14} /> {t("mock.tutor.ask")}
        </button>
      ) : (
        <div style={{ background: "#F8FAFC", borderRadius: 10, border: "1.5px solid #E0E7FF", padding: "12px 14px", marginTop: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#4338CA", letterSpacing: "0.06em" }}><TutorGuideMark size={13} /> {t("mock.tutor.label")}</span>
            <button
              type="button"
              aria-label={t("mock.tutor.close")}
              title={t("mock.tutor.close")}
              onClick={closeTutor}
              style={{ background: "none", border: "1px solid #C7D2FE", cursor: "pointer", color: "#4338CA", fontSize: 12, fontWeight: 700, padding: "4px 8px", borderRadius: 6 }}
            >{t("mock.tutor.closeButton")}</button>
          </div>
          <div style={{ maxHeight: 200, overflowY: "auto", marginBottom: 8 }}>
            {messages.map((m, i) => (
              <div key={i} style={{
                marginBottom: 8,
                padding: "8px 10px", borderRadius: 8,
                background: m.role === "user" ? "#EEF2FF" : "#fff",
                border: m.role === "assistant" ? "1px solid #E0E7FF" : "none",
                fontSize: 12, color: "#0F172A", lineHeight: 1.6,
              }}>
                {m.role === "user" && <span style={{ fontWeight: 700, color: "#4338CA", marginRight: 4 }}>{t("mock.tutor.you")}</span>}
                {m.role === "assistant" && !m.uiError ? <TutorAssistantMessage content={m.content} /> : <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.content}</span>}
              </div>
            ))}
            {loading && (
              <div style={{ padding: "8px 10px", borderRadius: 8, background: "#fff", border: "1px solid #E0E7FF", fontSize: 12, color: "#5B6B82" }}>
                {t("mock.tutor.thinking")}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          {draftError && <p role="alert" style={{ color: "#B91C1C", fontSize: 12, marginBottom: 8 }}>{draftError}</p>}
          <div style={{ display: "flex", gap: 6 }}>
            <input
              value={input}
              onChange={e => { setInput(e.target.value); setDraftError(null); }}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
              placeholder={t("mock.tutor.placeholder")}
              style={{
                flex: 1, minWidth: 0, padding: "7px 10px", borderRadius: 8, border: "1.5px solid #E0E7FF",
                fontSize: 12, fontFamily: "inherit", outline: "none", background: "#fff",
              }}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={loading || !input.trim()}
              style={{
                padding: "7px 12px", borderRadius: 8, border: "none",
                background: loading || !input.trim() ? "#E0E7FF" : "#4338CA",
                color: loading || !input.trim() ? "#94A3B8" : "#fff",
                fontWeight: 700, fontSize: 12, cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                fontFamily: "inherit",
              }}
            >
              {t("mock.tutor.send")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────

/** Normalised question shape used internally by the shell */
export interface ExamQuestion {
  id: number;
  module: string;
  /** Question stem text */
  question: string;
  options: string[];
  /** 0-based index of the correct option */
  /** Present only after the server scores a finalized signed mock session. */
  correct?: number;
  scored?: boolean;
  explanation?: string;
  /** Worked steps of a calculation. Like the explanation, present only after scoring. */
  steps?: { l: string; c: string }[];
  diagramId?: string | null;
  diagramAlt?: string | null;
}

export interface ModuleColorConfig {
  bg: string;
  color: string;
}

export interface ProvinceOption {
  value: string;
  label: string;
  regulator?: string;
}

/**
 * One selectable stream for multi-stream exams (e.g. Class 1 Water vs Wastewater).
 * When `streamOptions` is provided on MockExamConfig, the shell renders a
 * stream-select screen before the intro and swaps in the chosen stream's config.
 */
export interface StreamOption {
  /** Unique key used as productKey for PurchaseGate */
  productKey: ExamProductKey;
  /** Human-readable label, e.g. "Water Class 1" */
  label: string;
  /** Emoji icon */
  icon: string;
  /** Accent colour for this stream */
  color: string;
  /** Light background tint for this stream */
  bg: string;
  /** Module targets for proportional sampling */
  moduleTargets: Record<string, number>;
  /** Module colour config */
  moduleColors: Record<string, ModuleColorConfig>;
  /** Override the examType saved to DB (preserves legacy score history) */
  scoreExamType?: ExamProductKey;
  /** Stream tag for ScoreHistory ("water" | "wastewater") */
  stream?: "water" | "wastewater";
  /** Optional legacy fallback. Registered product names come from the shared catalogue. */
  productName?: string;
  /** Optional legacy fallback. Registered product prices come from the shared catalogue. */
  price?: number;
}

export type ExamProductKey =
  | "class1" | "wqa" | "oit" | "oit-ww" | "electrician-309a" | "tx-journeyman-electrician"
  | "class1-water" | "class1-ww" | "class2-water" | "class2-ww"
  | "class3-water" | "class3-ww" | "class4-water" | "class4-ww"
  | "wpi-class1-water" | "wpi-class2-water" | "wpi-class3-water" | "wpi-class4-water"
  | "wpi-class1-wastewater" | "wpi-class2-wastewater" | "wpi-class3-wastewater" | "wpi-class4-wastewater"
  | "wpi-class1-water-dist" | "wpi-class2-water-dist" | "wpi-class3-water-dist" | "wpi-class4-water-dist"
  | "wpi-class1-water-coll" | "wpi-class2-water-coll" | "wpi-class3-water-coll" | "wpi-class4-water-coll"
  | "us-class1-water" | "us-class1-water-dist" | "us-texas-class-d-water"
  | "pa-class-e-water-distribution" | "pa-wastewater-collection-e4" | "fl-water-distribution-l3"
  | "ca-wastewater-collection-csm1" | "ca-water-distribution-d1" | "ca-water-treatment-t1" | "ca-water-treatment-t2" | "ca-water-treatment-t3" | "ca-water-treatment-t4" | "ca-water-treatment-t5" | "ca-water-distribution-d2" | "ca-water-distribution-d3" | "ca-water-distribution-d4" | "ca-water-distribution-d5" | "ca-wastewater-treatment-i" | "ca-wastewater-treatment-iv" | "ca-wastewater-treatment-v" | "ca-wastewater-collection-csm2" | "ca-wastewater-collection-csm3" | "ca-wastewater-collection-csm4" | "fl-water-treatment-c" | "fl-water-treatment-d" | "fl-water-treatment-b" | "fl-water-treatment-a" | "fl-water-distribution-l2" | "fl-water-distribution-l1" | "fl-wastewater-treatment-d" | "fl-wastewater-treatment-c" | "fl-wastewater-treatment-b" | "fl-wastewater-treatment-a" | "nm-cs1-wastewater-collection" | "pa-wastewater-treatment-part1-general" | "tx-wastewater-d" | "tx-wastewater-treatment-c" | "tx-wastewater-b" | "tx-wastewater-a" | "tx-water-c" | "tx-water-b" | "tx-water-a" | "ut-water-distribution-d1" | "la-water-distribution" | "de-wastewater-treatment" | "ky-water-treatment-surface" | "ky-water-treatment-groundwater" | "ne-water-operator-grade-iv" | "nd-water-distribution" | "nm-water-distribution-ds1" | "wi-wastewater-general" | "newea-collection-grade-1" | "tx-water-c-distribution" | "tx-water-c-groundwater" | "tx-water-c-surface" | "tx-water-b-distribution" | "tx-water-b-groundwater" | "tx-water-b-surface" | "tx-wastewater-collection-i" | "tx-wastewater-collection-ii" | "tx-wastewater-collection-iii" | "pa-water-treatment" | "ca-wastewater-treatment" | "wi-water-treatment" | "wi-water-distribution" | "ut-water-treatment" | "ky-water-distribution" | "de-water-treatment" | "de-water-distribution" | "ne-water-treatment" | "nm-water-treatment" | "nm-wastewater-treatment" | "fl-wastewater-treatment" | "ne-wastewater-treatment" | "wi-wastewater-ss-basic" | "ky-wastewater-treatment" | "ky-wastewater-collection" | "ut-wastewater-treatment" | "ut-wastewater-collection" | "oh-water-treatment" | "oh-water-distribution" | "oh-wastewater-treatment" | "oh-wastewater-collection" | "nc-water-treatment" | "nc-water-distribution" | "nc-wastewater-treatment" | "nc-wastewater-collection" | "abc-water-treatment" | "abc-water-distribution" | "abc-wastewater-treatment" | "abc-wastewater-collection" | "il-water-supply" | "il-wastewater-treatment" | "il-wastewater-collection" | "mi-water-treatment" | "mi-water-distribution" | "mi-wastewater-treatment" | "ny-water-treatment" | "ny-water-distribution" | "in-water-treatment" | "in-water-distribution" | "in-wastewater-treatment" | "mn-water-supply" | "mn-wastewater-treatment" | "mn-wastewater-collection" | "ok-water-treatment" | "ok-water-distribution" | "ok-wastewater-treatment" | "ok-wastewater-collection" | "la-water-treatment" | "la-wastewater-treatment" | "la-wastewater-collection" | "nd-water-treatment" | "nd-wastewater-treatment" | "nd-wastewater-collection" | "ks-water-supply" | "ks-wastewater-treatment" | "wv-water-treatment" | "wv-water-distribution" | "wv-wastewater-treatment" | "ri-wastewater-treatment" | "ar-wastewater-treatment" | "co-water-treatment" | "co-water-distribution" | "co-wastewater-treatment" | "co-wastewater-collection" | "ia-water-treatment" | "ia-water-distribution" | "ia-wastewater-treatment" | "ia-wastewater-collection" | "ms-water-treatment" | "ms-water-distribution" | "ms-wastewater-treatment" | "ms-wastewater-collection" | "mo-water-treatment" | "mo-water-distribution" | "mo-wastewater-treatment" | "mo-wastewater-collection" | "vt-water-treatment" | "vt-water-distribution" | "vt-wastewater-treatment" | "vt-wastewater-collection"
  | QuebecStudyKey
  | "class1-water-dist" | "limited-surface-water" | "class2-water-dist" | "class3-water-dist" | "class4-water-dist"
  | "class1-wastewater-coll" | "class2-wastewater-coll" | "class3-wastewater-coll" | "class4-wastewater-coll";

export interface MockExamConfig {
  /** Page title shown in intro card, e.g. "Class 2 Water Treatment Mock Exam" */
  title: string;
  /** Short subtitle badge, e.g. "ONTARIO CLASS II · WATER TREATMENT" */
  badge: string;
  /** SEO meta description */
  metaDescription?: string;
  /** SEO keywords */
  metaKeywords?: string;
  /** Keep private demonstration or utility exams out of search indexes. */
  noindex?: boolean;
  /** Number of questions to draw per exam session */
  examQuestions: number;
  /** Duration in seconds */
  examDuration: number;
  /** Pass threshold 0–1, e.g. 0.7 */
  passThreshold: number;
  /** Bank metadata controls the intro only. The server issues the actual form. */
  blueprintVersion?: number;
  /** Module name → target question count for proportional sampling */
  moduleTargets: Record<string, number>;
  /** Module name → colour config for badges and progress bars */
  moduleColors: Record<string, ModuleColorConfig>;
  /** Optional course-specific visual rendered before the question stem. */
  renderQuestionSupplement?: (question: ExamQuestion) => ReactNode;
  /** Stripe / PurchaseGate product key */
  productKey: ExamProductKey;
  /** Optional legacy fallback. Registered product names come from the shared catalogue. */
  productName?: string;
  /** Optional legacy fallback. Registered product prices come from the shared catalogue. */
  price?: number;
  /** Optional feature bullets for paywall */
  features?: string[];
  /** Let a learner answer this many mock-exam questions before the checkout gate. */
  freeQuestionLimit?: number;
  /**
   * @deprecated Mock-exam paywalls always return to practicePath so the close,
   * back, intro, active-exam exit, and results actions share one destination.
   */
  backPath?: string;
  /** Path to the practice quiz page (shown in results) */
  practicePath: string;
  /** Label for the practice button, e.g. "Class 2 Water Practice" */
  practiceLabel: string;
  /** Optional formula sheet link */
  formulaPath?: string;
  /** Optional formula sheet label */
  formulaLabel?: string;
  /** Accent colour for the exam (default: Ontario blue #0369A1) */
  accentColor?: string;
  /** Secondary accent (default: #0E7490) */
  accentColor2?: string;
  /** Whether to show the province selector */
  showProvinceSelector?: boolean;
  /** Province options (if showProvinceSelector is true) */
  provinceOptions?: ProvinceOption[];
  /** Current path for SiteNav */
  currentPath: string;
  /** Extra info line shown in intro, e.g. "502 questions · BC (EOCP Level I)" */
  infoLine?: string;
  /** Explicit Québec wastewater exam pathway, separate from US grade/state. */
  qcProfile?: QuebecWastewaterProfileId;
  /** Number of modules shown in stats grid (defaults to moduleTargets count) */
  moduleCount?: number;
  /** Stream for ScoreHistory ("water" | "wastewater") */
  stream?: "water" | "wastewater";
  /**
   * Override the examType used when saving scores and querying ScoreHistory.
   * Defaults to `productKey` when omitted.
   * Use when the Stripe gate key (productKey) differs from the historical score key
   * — e.g. Class1Water gates on "class1-water" but saves history under "class1".
   */
  scoreExamType?: ExamProductKey;
  /**
   * When provided, the shell renders a stream-select screen before the intro.
   * The selected stream's moduleTargets / moduleColors / scoreExamType
   * override the top-level props for that session.
   * Top-level moduleTargets / moduleColors / productKey / productName / price
   * are used as defaults when no stream is selected yet.
   */
  streamOptions?: StreamOption[];
  /** A short note for the start screen only, such as a link to a sibling exam. */
  introNotice?: ReactNode;
}

interface ExamAnswer {
  previouslySelected?: boolean;
  questionIndex: number;
  selected: number | null;
}

type ExamState = "stream-select" | "intro" | "active" | "results";

// ─── Question selector ────────────────────────────────────────────────────────

/** Whole hours, or one decimal for a form such as 2.5 hours. */
const examHours = (seconds: number) => Math.round(seconds / 360) / 10;

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ─── Province options default ─────────────────────────────────────────────────

const PROVINCE_OPTIONS_DEFAULT: ProvinceOption[] = [
  { value: "Ontario",          label: "🍁 Ontario",          regulator: "OWWCO / MECP" },
  { value: "British Columbia", label: "🏔️ British Columbia", regulator: "EOCP" },
  { value: "Alberta",          label: "🛢️ Alberta",          regulator: "Alberta EPA" },
  { value: "Saskatchewan",     label: "🌾 Saskatchewan" },
  { value: "Manitoba",         label: "🦬 Manitoba" },
  { value: "Quebec",           label: "⚜️ Quebec" },
  { value: "New Brunswick",    label: "🌲 New Brunswick" },
  { value: "Nova Scotia",      label: "⚓ Nova Scotia" },
  { value: "Other",            label: "🇨🇦 Other Province / Territory" },
];

// ─── Component ────────────────────────────────────────────────────────────────

const CaliforniaOralMock = lazy(() => import("./CaliforniaOralMock"));
const MichiganWrittenMock = lazy(() => import("./MichiganWrittenMock"));

export default function MockExamShell(config: MockExamConfig) {
  const search = useSearch();
  const state = mockStudyState(search);
  const now = new Date();
  const practicePath = withUSStudyContext(config.practicePath, config.productKey, search);
  const params = new URLSearchParams(search);
  const municipalGrade = municipalSelection(config.productKey, params);
  // An unsupported US grade link must never issue a different, generic form.
  const extraGrade = params.has("grade") && !municipalGrade &&
    (params.getAll("country").includes("US") || /^\/us[/-]/.test(config.currentPath) ||
      params.getAll("grade").some(value => value.startsWith("OH-")));
  const choiceRequired = municipalMock(config.productKey)?.choiceRequired;
  if (municipalGrade === "invalid" || extraGrade || (municipalGrade && params.getAll("mode").includes("extended"))) {
    return <main className="mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold">Check your {isElectricianCourse(config.productKey) ? "" : config.stream === "wastewater" ? "wastewater " : "water "}exam selection</h1>
      <p className="my-4">This link has a conflicting state or {choiceRequired ? "exam part" : "grade"}. Your saved exams are still available.</p>
      <Link className="underline" href={withUSStudyContext(config.currentPath, config.productKey, extraGrade ? search : "")}>
        {extraGrade ? "Return to the course exam" : choiceRequired ? "Choose a part" : "Choose a grade"}
      </Link>
    </main>;
  }
  if (municipalGrade === "A" || municipalGrade === "B" || municipalGrade === "T5") {
    const picker = <MunicipalMockPicker mode="intro" profile={municipalMock(config.productKey)!}
      grade={municipalGrade} path={config.currentPath} disabled={false} />;
    return <PurchaseGate examType={config.productKey} productKey={config.productKey}
      productName={config.productName} price={config.price} features={config.features}
      backPath={practicePath}>
      <Suspense fallback={<p role="status" className="p-8">Opening the {municipalGrade === "T5" ? "oral" : "written"} exam…</p>}>
        {municipalGrade === "T5" ? <CaliforniaOralMock picker={picker} />
          : <MichiganWrittenMock key={municipalGrade} grade={municipalGrade} picker={picker} />}
      </Suspense>
    </PurchaseGate>;
  }
  const extendedChoice = !params.has("grade") ? extendedStateFor(config.productKey, state) : undefined;
  const extended = !!extendedChoice && params.getAll("mode").length === 1 && params.get("mode") === "extended";
  const format = usMockFormat(config.productKey, state, now, municipalGrade, extended);
  // A shared WPI route can switch between state forms without a page load.
  // Remount before restoring so an in-flight response cannot cross attempts.
  const region = regionalMockState(config.productKey, state, now);
  const localState = (usWastewaterMock(config.productKey, state, now) ?? wpiWaterMock(config.productKey, state, now))?.stateCode;
  const grade = region === "MO" ? missouriMockGrade(config.productKey, search, now) : undefined;
  const practiceMarket = usPracticeScope(config.productKey, search) ? "us:" : "";
  return <MockExamWorkspace key={config.productKey + ":" + (config.qcProfile ?? "") + practiceMarket + (extended ? "extended-" + extendedChoice : region ?? municipalGrade ?? localState ?? "")}
    {...config} municipalGrade={municipalGrade} extendedChoice={extendedChoice} extended={extended}
    title={grade ? `Missouri ${grade} Mock Exam` : region === "HI"
      ? `Hawaii ${config.productKey.endsWith("-dist") ? "DSO" : "WTPO"} Grade 1 Mock Exam` : config.title}
    moduleTargets={grade ? missouriWaterTargets(config.productKey) ?? config.moduleTargets : config.moduleTargets}
    examQuestions={format?.count ?? config.examQuestions}
    scoredQuestions={format?.scoredCount ?? config.examQuestions}
    examDuration={format?.duration ?? config.examDuration}
    passThreshold={format?.passThreshold ?? config.passThreshold}
    practicePath={practicePath}
    region={region} />;
}

function MockExamWorkspace({
  title,
  badge,
  metaDescription,
  metaKeywords,
  noindex = false,
  examQuestions: EXAM_QUESTIONS,
  scoredQuestions,
  region,
  extendedChoice,
  extended,
  municipalGrade,
  qcProfile,
  examDuration: EXAM_DURATION,
  passThreshold,
  blueprintVersion,
  moduleTargets: moduleTargetsProp,
  moduleColors: moduleColorsProp,
  productKey: productKeyProp,
  productName: productNameProp,
  price: priceProp,
  features,
  freeQuestionLimit,
  practicePath,
  practiceLabel,
  formulaPath,
  formulaLabel,
  accentColor = "#0369A1",
  accentColor2 = "#0E7490",
  showProvinceSelector = false,
  provinceOptions = PROVINCE_OPTIONS_DEFAULT,
  currentPath,
  infoLine,
  moduleCount,
  stream: streamProp,
  scoreExamType: scoreExamTypeProp,
  streamOptions,
  introNotice,
  renderQuestionSupplement,
}: MockExamConfig & { scoredQuestions: number; region?: ReturnType<typeof regionalMockState>; municipalGrade?: MunicipalGrade;
  extendedChoice?: ExtendedState; extended: boolean }) {
  const search = useSearch();
  // The study screens follow the course's own language: a Quebec course is in
  // French because its qualification exam is. Never the browser locale, so an
  // Ontario course cannot be flipped into French and a Quebec course cannot
  // quietly appear in English because of a device setting. The registered
  // course comes from the gate key, which a stream selection only narrows
  // within the same exam family.
  const canonicalCourse = resolveCourseKey(productKeyProp);
  const locale = localeForCourse(canonicalCourse);
  const t = useCallback(
    (key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params),
    [locale],
  );
  const { user, loading: authLoading } = useAuth();
  const isQuebec = canonicalCourse?.examFamily === "qc-state";
  const ownerRecovery = !!qcProfile || usesStateMockAccess(productKeyProp)
    || productKeyProp === "fl-wastewater-treatment" || productKeyProp === "in-wastewater-treatment";
  const rpcClient = trpc.useUtils().client;
  const [navigatorOpen, setNavigatorOpen] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 769px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 769px)");
    const sync = () => setNavigatorOpen(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const [storedEmailForAccess] = useState<string | undefined>(() => {
    try {
      return localStorage.getItem("echelon_subscription_email")
        ?? localStorage.getItem("echelon_trial_email")
        ?? undefined;
    } catch { return undefined; }
  });
  const [initialAccessToken] = useState(getStoredAccessToken);
  // A signed pass or OTP cookie can be the only identity available on a
  // device. These attempts must never share the anonymous draft slot.
  const verifiedRecovery = isQuebec || (!user && (!storedEmailForAccess || !!initialAccessToken)
    && usesStateMockAccess(productKeyProp));
  const qc = useQcAccess(productKeyProp, verifiedRecovery, user?.id, authLoading, isQuebec ? reconcileQcMockCredential : undefined);
  const storedAccessTokenForAccess = verifiedRecovery ? qc.accessToken : initialAccessToken;
  const { data: accessData } = trpc.stripe.checkAccess.useQuery(
    {
      examType: productKeyProp,
      email: user?.email ?? storedEmailForAccess,
      accessToken: storedAccessTokenForAccess,
    },
    {
      enabled: !verifiedRecovery && freeQuestionLimit !== undefined,
      staleTime: 5 * 60 * 1000,
      retry: false,
      refetchOnWindowFocus: false,
    },
  );
  const hasPaidAccess = verifiedRecovery ? !!qc.proof : accessData?.hasAccess === true;

  usePageMeta({
    title,
    description: metaDescription ?? t("mock.meta.description", {
      title,
      questions: EXAM_QUESTIONS,
      hours: examHours(EXAM_DURATION),
      percent: Math.round(passThreshold * 100),
    }),
    keywords: metaKeywords,
    path: currentPath,
    noindex,
    locale,
  });

  // ── Stream selection state (only used when streamOptions is provided) ────────
  const [selectedStream, setSelectedStream] = useState<StreamOption | null>(null);

  // Resolve active config: selected stream overrides top-level props
  const productKey     = selectedStream?.productKey     ?? productKeyProp;
  const usPractice = usPracticeScope(productKey, search);
  const productName    = selectedStream?.productName    ?? productNameProp;
  const price          = selectedStream?.price          ?? priceProp;
  const localPractice = useMemo(() => {
    const state = mockStudyState(search);
    return usWastewaterMock(productKey, state) ?? wpiWaterMock(productKey, state);
  }, [productKey, search]);
  const governedClassIV = blueprintVersion === 2025 && localPractice?.classFourOverride &&
    (productKey === "wpi-class4-wastewater" || productKey === "wpi-class4-water-coll");
  const moduleTargets = governedClassIV ? moduleTargetsProp
    : localPractice?.targets ?? selectedStream?.moduleTargets ?? moduleTargetsProp;
  const moduleColors   = selectedStream?.moduleColors   ?? moduleColorsProp;
  const stream         = selectedStream?.stream         ?? streamProp;
  const scoreExamType  = selectedStream?.scoreExamType  ?? scoreExamTypeProp;
  // Accent colour: use stream colour when a stream is selected
  const resolvedAccent  = selectedStream?.color  ?? accentColor;
  const resolvedAccent2 = selectedStream?.color  ?? accentColor2;

  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID());
  const deadlineRef = useRef<number | null>(null);
  const [sessionToken, setSessionToken] = useState("");
  const [sessionExamType, setSessionExamType] = useState("");
  const [reviewToken, setReviewToken] = useState<string | undefined>();
  const [previewSession, setPreviewSession] = useState(false);
  const [legacyDraft, setLegacyDraft] = useState(false);
  const [legacyAnonymousSession, setLegacyAnonymousSession] = useState(false);
  const [anonymousDraftKey, setAnonymousDraftKey] = useState<string>();
  const [selectedAnonymousKey, setSelectedAnonymousKey] = useState<string>();
  // Display only. Server grading reads the marker from the signed session.
  const [delawareThreshold, setDelawareThreshold] = useState<0.75>();
  const [wisconsinThreshold, setWisconsinThreshold] = useState<0.75>();
  const [saveError, setSaveError] = useState("");
  const startMock = trpc.exam.startMock.useMutation();
  const [transferable, setTransferable] = useState(false);
  const [transferDevice, setTransferDevice] = useState<string>();
  const [moving, setMoving] = useState<"save" | "resume">();
  const [transferNotice, setTransferNotice] = useState("");
  const pendingDevice = useRef<string | null>(null);
  const transferClaimKey = "echelon.mock.claim:" + productKey + ":" + (extended ? "long" : "normal") + ":" +
    (region ?? localPractice?.stateCode ?? "") + ":" + (qcProfile ?? municipalGrade ?? "");
  const startingRef = useMemo(() => ({ current: false }), [qc.proof]);
  const finalTimeRef = useRef(EXAM_DURATION);
  const municipal = municipalMock(productKeyProp);
  const california = californiaRule(productKeyProp, municipalGrade);
  const mockGuidance = bankMockGuidance(productKeyProp, mockStudyState(search));
  const practiceScoring = !california && californiaPracticeScoring(productKeyProp);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const twoPoints = technicianPoints(productKeyProp, questions.map(q => q.id));
  const weighted = !!california || twoPoints || michiganPoints(productKeyProp, municipalGrade);
  const pointsLabel = (index: number) => {
    const value = twoPoints ? 2 : mockItemPoints(productKeyProp, municipalGrade, index);
    return value === 1 ? "1 point" : value + " points";
  };
  const gradeChoice = (mode: "intro" | "active" | "results") => municipal &&
    <MunicipalMockPicker mode={mode} profile={municipal} grade={municipalGrade} path={currentPath}
      disabled={startMock.isPending || (mode === "results" && saveStatus === "saving")} />;
  const lengthHref = (long: boolean) => currentPath + "?country=US&state=" + extendedChoice + (long ? "&mode=extended" : "");
  const lengthSwitch = (active: boolean) => extendedChoice && <div className="mes-grade-switch">
    <strong>{EXAM_QUESTIONS} questions · {scoredQuestions} scored</strong>
    {(active || saveStatus !== "saving") && <Link href={lengthHref(!extended)}>Switch to {extended ? 100 : 110} questions</Link>}
    {active && <span>Your timer keeps running if you switch exams.</span>}
  </div>;
  const localState = localPractice?.stateCode;
  const recoveryForm = extended ? "extended-" + extendedChoice : qcProfile ?? region ?? municipalGrade ?? localState;
  const recoveryKey = verifiedRecovery
    ? qc.proof ? `echelon.mock.v1:${productKeyProp}:${recoveryForm ? recoveryForm + ":" : ""}${qc.proof.owner}` : null
    : `echelon.mock.v1:${productKeyProp}:${recoveryForm ? recoveryForm + ":" : ""}${user?.email ?? storedEmailForAccess ?? "guest"}`;
  const recoveryLoaded = useRef<string | null>(null);
  const [previousAttemptHref, setPreviousAttemptHref] = useState<string>();

  const activityActorKey = verifiedRecovery ? qc.proof?.owner ?? ""
    : user ? `user:${user.id}` : `local:${storedEmailForAccess ?? "guest"}`;
  const legacyActorRef = useRef(activityActorKey);
  legacyActorRef.current = activityActorKey;
  const currentActorRef = verifiedRecovery ? qc.actorRef : legacyActorRef;
  const identityRecoveryKey = recoveryKey && `${recoveryKey}:${activityActorKey}${qc.proof ? `:${qc.proof.id}` : ""}`;
  const [activityTracking, setActivityTracking] = useState<AssessmentActivityCapability | null>(null);
  const [trackingActorKey, setTrackingActorKey] = useState("");
  const [trackingBankKey, setTrackingBankKey] = useState("");
  const [activityRestored, setActivityRestored] = useState(false);
  const [activityCompleted, setActivityCompleted] = useState(false);
  const timeoutObservedRef = useRef<string | null>(null);
  const { observe: observeActivity, retry: retryActivity, saveError: activitySaveError } = useAssessmentActivity(
    !authLoading && trackingActorKey === activityActorKey && activityTracking?.tracking ? activityTracking : null,
    activityActorKey,
  );
  const activityItemId = (question: ExamQuestion) => `${trackingBankKey}:${question.id}`;

  const [draftExamState, setExamState] = useState<ExamState>(
    streamOptions && streamOptions.length > 0 ? "stream-select" : "intro"
  );
  const examState = verifiedRecovery && (draftExamState === "active" || draftExamState === "results")
    && (!qc.proof || trackingActorKey !== qc.proof.owner || recoveryLoaded.current !== identityRecoveryKey)
    ? "intro" : draftExamState;

  const attemptThreshold = issuedPracticeThreshold(productKey, questions.length, passThreshold, { delawareThreshold, wisconsinThreshold });
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<ExamAnswer[]>([]);
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION);
  const [flagged, setFlagged] = useState<number[]>([]);
  const [showReview, setShowReview] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<"all" | "missed" | "skipped" | "flagged">("all");
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewToggle = useRef<HTMLButtonElement>(null);
  const reviewReturn = useRef<HTMLElement | null>(null);
  const reviewVisible = showReview && !authLoading && trackingActorKey === activityActorKey;
  useEffect(() => {
    setReviewFilter("all");
    reviewReturn.current = null;
  }, [sessionId, activityActorKey, productKey, reviewToken]);
  useEffect(() => {
    if (!reviewVisible) return;
    const previous = reviewReturn.current;
    const target = previous?.isConnected && !previous.hidden ? previous : reviewHeading.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start" });
  }, [reviewVisible]);

  function closeReview() {
    const heading = reviewHeading.current;
    // Save a reference within this mounted review, never the answer or transcript.
    const items = heading?.parentElement?.querySelectorAll<HTMLElement>("[data-review-item]:not([hidden])");
    // A Back control can be far from the tutor or explanation just used.
    // Prefer that interaction, falling back to the visible reading position.
    if (!reviewReturn.current?.isConnected || reviewReturn.current.hidden) {
      reviewReturn.current = (heading && heading.getBoundingClientRect().bottom < 0 && items)
        ? Array.from(items).find(item => item.getBoundingClientRect().bottom > 110) ?? null : null;
    }
    setShowReview(false);
    reviewToggle.current?.focus({ preventScroll: true });
    reviewToggle.current?.scrollIntoView({ block: "center" });
  }
  const [reportModal, setReportModal] = useState<{ id: number; text: string; module: string } | null>(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<string>(() => {
    try {
      return typeof localStorage !== "undefined" ? (localStorage.getItem("echelon_province") ?? "Ontario") : "Ontario";
    } catch {
      return "Ontario";
    }
  });
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionCardRef = useRef<HTMLDivElement>(null);
  // Start every question at its first line, without moving a card already in view.
  useEffect(() => {
    if (examState !== "active") return;
    const top = questionCardRef.current?.getBoundingClientRect().top;
    if (top !== undefined && (top < 90 || top > window.innerHeight / 2)) questionCardRef.current?.scrollIntoView({ block: "start" });
  }, [examState, currentIdx]);
  const resultSavedRef = useRef(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "guest" | "error">("idle");
  const [scoredResult, setScoredResult] = useState<{
    score: number; total: number; pct: number; passed: boolean; unavailableCount: number;
    moduleBreakdown: Record<string, { correct: number; total: number }>;
    unscoredQuestionNums: number[];
  } | null>(null);
  const submitMock = trpc.exam.submitMock.useMutation({
    onSuccess: (result, submitted) => {
      if (submitted.sessionId !== sessionId || submitted.sessionToken !== sessionToken || trackingActorKey !== currentActorRef.current) return;
      const reviewByQuestion = new Map(result.review.map(item => [item.questionNum, item]));
      setQuestions(previous => previous.map(question => {
        const review = reviewByQuestion.get(question.id);
        return !review || review.correctIndex == null
          ? { ...question, scored: review?.scored, correct: undefined, explanation: undefined, steps: undefined }
          : { ...question, scored: review.scored, correct: review.correctIndex, explanation: review.explanation ?? undefined, steps: review.steps ?? undefined };
      }));
      setScoredResult({
        ...result,
        unscoredQuestionNums: result.review
          .filter(item => item.scored === false)
          .map(item => item.questionNum),
      });
      setReviewToken(result.reviewToken);
      resultSavedRef.current = true;
      setSaveStatus(result.persisted ? "saved" : "guest");
      // Entering results or timer expiry is not completion. Only this final
      // server acknowledgement finishes the supplemental assessment session.
      if (!activityCompleted) {
        observeActivity({ action: "completed" });
        setActivityCompleted(true);
      }
    },
    onError: (error, submitted) => {
      if (submitted.sessionId !== sessionId || submitted.sessionToken !== sessionToken || trackingActorKey !== currentActorRef.current) return;
      resultSavedRef.current = false;
      setSaveError(error.message);
      setSaveStatus("error");
    },
  });
  const answered = answers.filter(a => a.selected !== null).length;
  const showPreviewGate =
    examState === "active" &&
    freeQuestionLimit !== undefined &&
    !hasPaidAccess &&
    answered >= freeQuestionLimit;

  const startExam = useCallback(async (resume = false) => {
    if (startingRef.current || !currentActorRef.current || !activityActorKey) return;
    startingRef.current = true;
    try {
      const form = {
        courseKey: productKey, accessToken: storedAccessTokenForAccess,
        ...(municipalGrade && { municipalGrade }),
        ...(qcProfile && { qcProfile }),
        ...(extended && extendedChoice ? { studyState: extendedChoice, extendedPractice: true as const }
          : region || localPractice ? { studyState: region ?? localPractice?.stateCode } : {}),
      };
      if (resume) {
        setMoving("resume");
        // Keep the same device identifier if a successful claim loses its response.
        const previous = sessionStorage.getItem(transferClaimKey);
        pendingDevice.current = previous || crypto.randomUUID();
        sessionStorage.setItem(transferClaimKey, pendingDevice.current);
      }
      const moved = resume ? await rpcClient.exam.transferMock.mutate({
        ...form, action:"resume", device: pendingDevice.current!,
      }) : null;
      if (moved && moved.action !== "resumed") return;
      const issued = moved ? {...moved, preview:false, transferable:true} : await startMock.mutateAsync({ ...form, ...(usPractice && { usPractice }) });
      if (currentActorRef.current !== activityActorKey) return;
      if (qcProfile && (issued.qcProfile !== qcProfile || issued.examType !== productKey ||
          issued.questions.length !== EXAM_QUESTIONS || issued.duration !== EXAM_DURATION || issued.preview)) {
        throw new Error("La simulation reçue ne correspond pas au parcours choisi.");
      }
      if (extended && (issued.questions.length !== EXAM_QUESTIONS || issued.duration !== EXAM_DURATION || issued.preview))
        throw new Error("The extended practice exam is unavailable. Return to the standard practice exam or try again.");
      if (municipalGrade && (issued.municipalGrade !== municipalGrade || issued.questions.length !== EXAM_QUESTIONS
          || issued.duration !== EXAM_DURATION || issued.preview)) {
        throw new Error("This exam did not match your selected grade. Refresh the page and try again.");
      }
      if (moved && (issued.questions.length !== EXAM_QUESTIONS || issued.deadline <= Date.now()))
        throw new Error("This transferred form does not match the current exam or has ended.");
      if (issued.uses2025Blueprint) {
        toast.info("This Class IV mock uses the 2025 WPI mix. Your state’s linked study guide uses an earlier outline.", { duration: 10000 });
      } else if (issued.generalPractice) {
        toast.info("This mock uses the general course mix. Some topics have too few questions for the study guide mix.", { duration: 10000 });
      } else if (!moved && governedClassIV && !issued.preview) {
        // The bank can be rolled back while a learner has the intro open.
        toast.info("This mock follows the topic mix in your state’s linked study guide.", { duration: 10000 });
      }
      if (showProvinceSelector) {
        try { localStorage.setItem("echelon_province", selectedProvince); } catch {}
      }
      setTransferable(issued.transferable === true);
      setTransferDevice(moved ? pendingDevice.current ?? undefined : undefined);
      pendingDevice.current = null;
      setTransferNotice("");
      setSessionId(issued.sessionId);
      setSessionToken(issued.token);
      setDelawareThreshold(moved ? moved.delawareThreshold : usMockFormat(productKey)?.delawareThreshold);
      setWisconsinThreshold(moved ? moved.wisconsinThreshold : usMockFormat(productKey)?.wisconsinThreshold);
      setSessionExamType(issued.examType);
      setActivityTracking(issued.activityTracking?.tracking ? issued.activityTracking : null);
      setTrackingActorKey(activityActorKey);
      setTrackingBankKey(resolveCourseKey(productKey)?.questionBankKey ?? "");
      setActivityRestored(!!moved && !!issued.activityTracking?.tracking);
      setActivityCompleted(false);
      setReviewToken(undefined);
      setPreviewSession(issued.preview);
      setLegacyDraft(false);
      setLegacyAnonymousSession(false);
      setAnonymousDraftKey(undefined);
      deadlineRef.current = issued.deadline;
      finalTimeRef.current = issued.duration;
      setSaveStatus("idle");
      setSaveError("");
      submitMock.reset();
      setScoredResult(null);
      setQuestions(issued.questions);
      setCurrentIdx(moved?.progress.currentIdx ?? 0);
      setAnswers(issued.questions.map((_, i) => ({ questionIndex: i, selected: moved?.progress.selected[i] ?? null })));
      setTimeLeft(Math.max(0, Math.ceil((issued.deadline - Date.now()) / 1000)));
      setFlagged(moved?.progress.flagged ?? []);
      setShowReview(false);
      resultSavedRef.current = false;
      setExamState("active");
    } catch (error) {
      if (resume) {
        if (currentActorRef.current === activityActorKey) setTransferNotice(locale === "fr"
          ? "Aucun transfert disponible. Vérifiez le compte, le cours et le temps restant."
          : "Could not resume. Use the same account, course and exam version before the original timer ends.");
        return;
      }
      const french = resolveCourseKey(productKey)?.examFamily === "qc-state";
      if (!french || currentActorRef.current === activityActorKey) {
        toast.error(!french && error instanceof Error ? error.message : t("mock.intro.startFailed"));
      }
    } finally { startingRef.current = false; setMoving(undefined); }
  }, [transferClaimKey, rpcClient, locale, productKey, usPractice, region, municipalGrade, qcProfile, extended, extendedChoice, EXAM_QUESTIONS, EXAM_DURATION, localPractice, governedClassIV, storedAccessTokenForAccess, showProvinceSelector, selectedProvince, startMock.mutateAsync, activityActorKey, currentActorRef, startingRef, t]);

  // Earlier WPI wastewater drafts shared a generic storage slot even when
  // issued for a state. Use the receipt only as a transfer routing hint.
  // The server verifies the signature, owner and exact transfer form.
  function previousTransferState() {
    if (recoveryForm || !productKey.startsWith("wpi-") || sessionToken.length > 64000) return;
    try {
      const [payload, signature, ...extra] = sessionToken.split(".");
      if (!signature || extra.length) return;
      const receipt = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
      if (receipt.sessionId !== sessionId || receipt.courseKey !== productKey || typeof receipt.transferForm !== "string") return;
      const state = JSON.parse(receipt.transferForm)[1];
      if (typeof state === "string" && receipt.transferForm === JSON.stringify([productKey, state, "", false]))
        return usWastewaterMock(productKey, state)?.stateCode;
    } catch { /* An opaque or older receipt has no usable routing hint. */ }
  }

  async function saveAndSwitch() {
    if (moving || !transferable || !recoveryKey || !sessionToken || timeLeft <= 30) return;
    if (!window.confirm(locale === "fr" ? "Enregistrer et quitter cet appareil ? Le temps continue de s’écouler."
      : "Save and leave this device? The timer keeps running. Resume the same exam on your other device.")) return;
    setMoving("save");
    try {
      const previousState = previousTransferState();
      await rpcClient.exam.transferMock.mutate({
        action:"save", courseKey:productKey, sessionToken, device:transferDevice, accessToken:storedAccessTokenForAccess,
        municipalGrade, ...(qcProfile && { qcProfile }), ...(extended && extendedChoice ? {studyState:extendedChoice,extendedPractice:true as const}
          : {studyState:region ?? localPractice?.stateCode ?? previousState}),
        progress: {currentIdx, flagged, selected:answers.map(a=>a.selected)},
      });
      if (currentActorRef.current !== activityActorKey) return;
      if (timerRef.current) clearInterval(timerRef.current);
      try { sessionStorage.removeItem(recoveryKey); } catch { /* The server also blocks stale submission. */ }
      setActivityTracking(null);
      setQuestions([]); setAnswers([]); setFlagged([]); setSessionToken("");
      setTransferDevice(undefined); setTransferable(false); setExamState("intro");
      setTransferNotice(locale === "fr"
        ? "Enregistré. Ouvrez ce même examen et choisissez Reprendre avant la fin du temps imparti."
        : previousState
          ? `Saved. Open this exam with ${previousState} selected on your other device and choose Resume before the original deadline.`
          : "Saved. Open this same exam on your other device and choose Resume before the original deadline.");
    } catch {
      if (currentActorRef.current === activityActorKey) toast.error(locale === "fr"
        ? "Transfert non confirmé. Réessayez avant de fermer cet onglet."
        : "Transfer not confirmed. Retry before closing this tab.");
    } finally { setMoving(undefined); }
  }

  const handleSubmit = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    finalTimeRef.current = Math.max(0, Math.ceil(((deadlineRef.current ?? Date.now()) - Date.now()) / 1000));
    setExamState("results");
  }, []);

  // Prune on a verdict, not on loss of proof while a refresh is in flight.
  // This also runs on a fresh denied mount, where no previous key is known.
  useEffect(() => {
    if (isQuebec && qc.studyScope?.isCurrent()) pruneQcMockDrafts(productKeyProp, recoveryKey);
  }, [isQuebec, productKeyProp, qc.studyScope, recoveryKey]);

  // Restore only this tab's exam for the same course and learner. No new
  // questions are selected and the wall-clock deadline survives a refresh.
  useEffect(() => {
    let cancelled = false;
    if (verifiedRecovery && recoveryKey && currentActorRef.current !== activityActorKey) return;
    if ((!verifiedRecovery && authLoading) || recoveryLoaded.current === identityRecoveryKey) return;
    if (recoveryLoaded.current !== null) {
      // Never carry an in-memory exam or pending activity into another actor.
      setTransferDevice(undefined); setTransferable(false); setTransferNotice("");
      pendingDevice.current = null;
      setActivityTracking(null);
      setQuestions([]);
      setAnswers([]);
      setScoredResult(null);
      setSessionToken("");
      setDelawareThreshold(undefined);
      setWisconsinThreshold(undefined);
      setExamState(streamOptions?.length ? "stream-select" : "intro");
      if (verifiedRecovery) {
        startMock.reset();
        submitMock.reset();
        setTrackingActorKey("");
        setTrackingBankKey("");
        setActivityRestored(false);
        setActivityCompleted(false);
        setSessionId(crypto.randomUUID());
        setSessionExamType("");
        setReviewToken(undefined);
        setLegacyDraft(false);
        setPreviewSession(false);
        setCurrentIdx(0);
        setFlagged([]);
        setShowReview(false);
        setReportModal(null);
        setShowFeedbackModal(false);
        setSaveError("");
        setSaveStatus("idle");
        resultSavedRef.current = false;
        deadlineRef.current = null;
        finalTimeRef.current = EXAM_DURATION;
        setTimeLeft(EXAM_DURATION);
      }
    }
    recoveryLoaded.current = identityRecoveryKey;
    if (!recoveryKey) return;
    setPreviousAttemptHref(undefined);
    setAnonymousDraftKey(undefined);
    const restore = async () => { try {
      let raw = sessionStorage.getItem(recoveryKey);
      let serverVerified = false;
      let anonymous = false;
      if (ownerRecovery) {
        // Exact-main used guest/email slots and local:<hint> actors. Search
        // only this form (and a separate generic fallback), never another grade.
        const prefix = `echelon.mock.v1:${productKeyProp}:`;
        const suffix = recoveryForm ? recoveryForm + ":" : "";
        const sameForm = (key: string) => {
          const tail = key.slice(prefix.length);
          return key.startsWith(prefix) && (suffix ? tail.startsWith(suffix) : !tail.includes(":"));
        };
        const keys = [...new Set([selectedAnonymousKey, recoveryKey, ...Object.keys(sessionStorage).filter(sameForm),
          ...(region ? Object.keys(sessionStorage).filter(key => key.startsWith(prefix) && !key.slice(prefix.length).includes(":")) : [])]
          .filter((key): key is string => !!key))];
        raw = null;
        for (const key of keys) {
          const candidateRaw = sessionStorage.getItem(key);
          if (!candidateRaw) continue;
          try {
            const saved = JSON.parse(candidateRaw);
            if (saved.version !== 2 || !Number.isFinite(saved.updatedAt) || Date.now() - saved.updatedAt > 86400000
              || typeof saved.sessionToken !== "string" || !saved.sessionToken) continue;
            const result = await rpcClient.exam.recoverMock.query({ courseKey: productKeyProp,
              sessionToken: saved.sessionToken, accessToken: storedAccessTokenForAccess,
              ...((selectedAnonymousKey === key || saved.legacyAnonymousSession === true) && { legacyAnonymous: true as const }) });
            if (cancelled || currentActorRef.current !== activityActorKey) return;
            if (!("sessionId" in result)) {
              if (sameForm(key)) setAnonymousDraftKey(key);
              else if (region) {
                const href = new URL(window.location.href); href.searchParams.delete("state");
                setPreviousAttemptHref(`${href.pathname}${href.search}${href.hash}`);
              }
              continue;
            }
            // Receipt, not the URL or saved client metadata, defines the form.
            if (qcProfile && (result.qcProfile !== qcProfile || result.preview ||
              result.mode !== "owned" || result.questionNums.length !== EXAM_QUESTIONS || !result.questions)) continue;
            if (result.municipalGrade !== municipalGrade || result.region !== (extended ? extendedChoice : region)
              || result.extended !== extended) {
              if (region && !result.region && !result.municipalGrade) {
                const href = new URL(window.location.href); href.searchParams.delete("state");
                setPreviousAttemptHref(`${href.pathname}${href.search}${href.hash}`);
              }
              continue;
            }
            if (saved.sessionId !== result.sessionId || saved.sessionExamType !== result.examType
              || !Array.isArray(saved.questions) || !Array.isArray(saved.answers)
              || saved.questions.length !== result.questionNums.length
              || saved.questions.some((q: ExamQuestion, i: number) => q.id !== result.questionNums[i])) continue;
            // Discard supplemental capabilities from the former login method.
            // Never replay prior answers as new activity or reuse saved keys.
            saved.questions = result.questions ?? saved.questions.map((q: ExamQuestion) => ({
              id: q.id, module: q.module, question: q.question, options: q.options,
            }));
            saved.deadline = result.deadline;
            saved.wisconsinThreshold = result.wisconsinThreshold;
            saved.previewSession = result.preview;
            saved.activityTracking = null;
            saved.reviewToken = undefined;
            saved.trackingActorKey = activityActorKey;
            anonymous = result.mode === "anonymous";
            serverVerified = true;
            raw = JSON.stringify(saved);
            break;
          } catch { /* Wrong owner, invalid receipt or denied access: leave the slot untouched. */ }
        }
      }
      if (!raw) {
        // Released shared-route drafts did not record a reliable study state.
        // Never copy or reinterpret one as a new regional form. Let its owner
        // deliberately open the original generic route, whose existing restore
        // path retains the issued questions, signed token, answers and deadline.
        if ((region || localState) && !verifiedRecovery) {
          const previousKey = `echelon.mock.v1:${productKeyProp}:${user?.email ?? storedEmailForAccess ?? "guest"}`;
          const previousRaw = sessionStorage.getItem(previousKey);
          if (previousRaw) {
            const previous = JSON.parse(previousRaw);
            if (previous.version === 2 && Number.isFinite(previous.updatedAt)
              && Date.now() - previous.updatedAt <= 86400000
              && typeof previous.sessionToken === "string" && previous.sessionToken
              && typeof previous.sessionExamType === "string" && typeof previous.sessionId === "string"
              && Number.isFinite(previous.deadline) && ["active", "results"].includes(previous.examState)
              && Array.isArray(previous.questions) && previous.questions.length > 0 && previous.questions.length <= 200
              && previous.questions.every((q: ExamQuestion) => Number.isInteger(q.id) && Array.isArray(q.options))
              && Array.isArray(previous.answers) && previous.answers.length === previous.questions.length
              && previous.answers.every((a: ExamAnswer, i: number) => a.questionIndex === i
                && (a.selected === null || (Number.isInteger(a.selected) && a.selected >= 0 && a.selected < 4)))
              && (!previous.trackingActorKey || previous.trackingActorKey === activityActorKey)
              && (!streamOptions?.length || streamOptions.some(option => option.productKey === previous.streamKey))) {
              const href = new URL(window.location.href);
              href.searchParams.delete("state");
              setPreviousAttemptHref(`${href.pathname}${href.search}${href.hash}`);
            }
          }
        }
        return;
      }
      const saved = JSON.parse(raw);
      if (qcProfile && !serverVerified) return;
      if (extended && (saved.version !== 2 || saved.questions?.length !== EXAM_QUESTIONS)) return;
      // A generic issued draft keeps its original length. Only a selected grade
      // must match the current graded form; never adopt another grade's draft.
      if (municipalMock(productKeyProp) && (saved.municipalGrade !== municipalGrade
        || (municipalGrade && saved.questions?.length !== EXAM_QUESTIONS))) return;
      if (![1, 2].includes(saved.version) || Date.now() - saved.updatedAt > 86400000
        || !Array.isArray(saved.questions) || !saved.questions.length || saved.questions.length > 200
        || !Array.isArray(saved.answers) || saved.answers.length !== saved.questions.length
        || !["active", "results"].includes(saved.examState) || typeof saved.deadline !== "number"
        || typeof saved.sessionId !== "string"
        || !saved.questions.every((q: ExamQuestion) => Number.isInteger(q.id) && Array.isArray(q.options))
        || !saved.answers.every((a: ExamAnswer, i: number) => a.questionIndex === i
          && (a.selected === null || (Number.isInteger(a.selected) && a.selected >= 0 && a.selected < saved.questions[i].options.length)))) return;
      const restoredStream = streamOptions?.find(option => option.productKey === saved.streamKey) ?? null;
      if (streamOptions?.length && !restoredStream) return;
      const legacy = saved.version === 1;
      if (verifiedRecovery && (legacy || (!serverVerified && saved.trackingActorKey !== activityActorKey))) return;
      if (!legacy && (typeof saved.sessionToken !== "string" || !saved.sessionToken || typeof saved.sessionExamType !== "string")) return;
      if (saved.trackingActorKey && saved.trackingActorKey !== activityActorKey) return;
      // Old drafts have no observation history. Do not issue a replacement or
      // replay their saved selections as imaginary first answers.
      const tracking = saved.activityTracking;
      const canRestoreTracking = !legacy && saved.trackingActorKey === activityActorKey
        && tracking?.tracking === true && typeof tracking.capability === "string"
        && typeof tracking.sessionId === "string" && Number.isInteger(tracking.nextSequence)
        && typeof saved.trackingBankKey === "string"
        && saved.trackingBankKey === resolveCourseKey(saved.streamKey ?? productKeyProp)?.questionBankKey;
      setActivityTracking(canRestoreTracking ? tracking : null);
      setTrackingActorKey(activityActorKey);
      setTrackingBankKey(canRestoreTracking ? saved.trackingBankKey : "");
      setActivityRestored(canRestoreTracking && saved.activityCompleted !== true);
      setActivityCompleted(saved.activityCompleted === true);
      setLegacyDraft(legacy);
      setLegacyAnonymousSession(anonymous);
      setAnonymousDraftKey(undefined);
      setTransferable(!legacy && !anonymous && saved.transferable === true);
      setTransferDevice(typeof saved.transferDevice === "string" ? saved.transferDevice : undefined);
      setSessionToken(saved.sessionToken ?? "");
      setDelawareThreshold(!legacy && saved.delawareThreshold === 0.75 ? 0.75 : undefined);
      setWisconsinThreshold(!legacy && saved.wisconsinThreshold === 0.75 ? 0.75 : undefined);
      setSessionExamType(saved.sessionExamType ?? "");
      setReviewToken(typeof saved.reviewToken === "string" ? saved.reviewToken : undefined);
      setPreviewSession(saved.previewSession === true);
      finalTimeRef.current = saved.timeLeft;
      setSelectedStream(restoredStream);
      setSessionId(saved.sessionId);
      setQuestions(saved.questions);
      setAnswers(saved.answers);
      setCurrentIdx(Math.max(0, Math.min(saved.currentIdx ?? 0, saved.questions.length - 1)));
      setFlagged(Array.isArray(saved.flagged) ? saved.flagged : []);
      deadlineRef.current = saved.deadline;
      setTimeLeft(saved.examState === "results" ? saved.timeLeft : Math.max(0, Math.ceil((saved.deadline - Date.now()) / 1000)));
      setExamState(legacy ? "results" : saved.examState);
      // Replay retrieves the authoritative result, including later unavailable
      // items, even after the deadline. Do not reconstruct saved scores locally.
      resultSavedRef.current = false;
      setSaveStatus(legacy ? "guest" : "idle");
      toast.info(legacy ? t("mock.recovery.legacy") : t("mock.recovery.restored"));
    } catch { /* Storage may be unavailable or an old draft invalid. */ } };
    void restore();
    return () => { cancelled = true; };
  }, [recoveryKey, identityRecoveryKey, streamOptions, authLoading, activityActorKey, productKeyProp, verifiedRecovery, qc.tokenVersion, qc.denied, currentActorRef, EXAM_DURATION, EXAM_QUESTIONS, municipalGrade, qcProfile, extended, region, localState, user?.email, storedEmailForAccess, selectedAnonymousKey]);

  useEffect(() => {
    if (!recoveryKey || authLoading || recoveryLoaded.current !== identityRecoveryKey
      || (verifiedRecovery && currentActorRef.current !== activityActorKey) || trackingActorKey !== activityActorKey
      || !["active", "results"].includes(examState) || !questions.length) return;
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify({
        version: legacyDraft ? 1 : 2, updatedAt: Date.now(), sessionId, sessionToken, delawareThreshold, wisconsinThreshold, sessionExamType, reviewToken, previewSession, questions, answers, currentIdx, flagged,
        legacyAnonymousSession, transferable, transferDevice,
        activityTracking, trackingActorKey, trackingBankKey, activityCompleted,
        examState, municipalGrade, timeLeft: finalTimeRef.current, deadline: deadlineRef.current, streamKey: selectedStream?.productKey,
        saved: saveStatus === "saved",
      }));
      if (transferDevice && sessionStorage.getItem(transferClaimKey) === transferDevice) sessionStorage.removeItem(transferClaimKey);
    } catch { /* Saving to the server remains available if local storage is full. */ }
  // The deadline is fixed. Timer ticks require no storage writes; answers,
  // navigation, flags and save status are persisted immediately for refresh.
  }, [transferClaimKey, transferable, transferDevice, recoveryKey, identityRecoveryKey, currentActorRef, verifiedRecovery, municipalGrade, sessionId, sessionToken, delawareThreshold, wisconsinThreshold, sessionExamType, reviewToken, previewSession, legacyDraft, legacyAnonymousSession, questions, answers, currentIdx, flagged, examState, selectedStream, saveStatus, authLoading, activityTracking, trackingActorKey, trackingBankKey, activityCompleted, activityActorKey]);

  useEffect(() => {
    if (!activityRestored || !activityTracking || trackingActorKey !== activityActorKey || authLoading) return;
    observeActivity({ action: "resumed" });
    setActivityRestored(false);
  }, [activityRestored, activityTracking, trackingActorKey, activityActorKey, authLoading, observeActivity]);

  useEffect(() => {
    if (examState !== "active" || showPreviewGate || activityCompleted || !questions[currentIdx] || !trackingBankKey) return;
    observeActivity({ action: "item_presented", itemId: `${trackingBankKey}:${questions[currentIdx].id}` });
  }, [examState, currentIdx, sessionId, trackingBankKey, showPreviewGate, activityCompleted, observeActivity]);

  useEffect(() => {
    if (examState !== "active" || showPreviewGate || moving === "save") return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil(((deadlineRef.current ?? Date.now()) - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        if (timeoutObservedRef.current !== sessionId && questions[currentIdx] && trackingBankKey) {
          timeoutObservedRef.current = sessionId;
          observeActivity({ action: "timed_out", itemId: `${trackingBankKey}:${questions[currentIdx].id}` });
        }
        if (timerRef.current) clearInterval(timerRef.current);
        finalTimeRef.current = 0;
        setExamState("results");
      }
    };
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [moving, examState, showPreviewGate, sessionId, currentIdx, trackingBankKey, observeActivity]);

  const results = useMemo(() => {
    if (examState !== "results" || questions.length === 0) return null;
    if (scoredResult) return { correct: scoredResult.score, score: scoredResult.score / scoredResult.total,
      pct: scoredResult.pct, passed: scoredResult.passed, moduleBreakdown: scoredResult.moduleBreakdown,
      sortedModules: Object.entries(scoredResult.moduleBreakdown).filter(([, b]) => b.total > 0)
        .sort(([, a], [, b]) => a.correct / a.total - b.correct / b.total) };
    // New signed sessions receive no answer key until submitMock returns the
    // server-owned score. Only legacy drafts can retain browser-era keys.
    if (!legacyDraft) return null;
    let correct = 0;
    const moduleBreakdown: Record<string, { correct: number; total: number }> = {};
    questions.forEach((q, i) => {
      if (!moduleBreakdown[q.module]) moduleBreakdown[q.module] = { correct: 0, total: 0 };
      moduleBreakdown[q.module].total++;
      if (q.correct !== undefined && answers[i]?.selected === q.correct) {
        correct++;
        moduleBreakdown[q.module].correct++;
      }
    });
    const score = correct / questions.length;
    const pct = Math.round(score * 100);
    const passed = !previewSession && score >= attemptThreshold; // compare raw floats to avoid rounding artifacts (e.g. 69.5% rounding to 70% and passing a 70% threshold)
    // Sort modules weakest first
    const sortedModules = Object.entries(moduleBreakdown)
      .filter(([, bd]) => bd.total > 0)
      .sort(([, a], [, b]) => (a.correct / a.total) - (b.correct / b.total));
    return { correct, score, pct, passed, moduleBreakdown, sortedModules };
  }, [examState, questions, answers, attemptThreshold, previewSession, scoredResult, legacyDraft]);
  const resultStats = useMemo(() => {
    if (!results) return null;
    return calculateMockResultStats({
      questions,
      answers,
      correct: results.correct,
      authoritativeTotal: scoredResult?.total,
      unscoredQuestionNums: scoredResult?.unscoredQuestionNums,
    });
  }, [answers, questions, results, scoredResult]);
  // Keep the recorder mounted while the server evaluates the submitted exam.
  // Closing it as soon as the UI switches to results would flush before
  // `scoredResult` supplies the authoritative Class IV 100-question total.
  const recordMockActivity =
    !legacyDraft &&
    !legacyAnonymousSession &&
    !showPreviewGate &&
    (examState === "active" || (examState === "results" && !scoredResult));
  useLearningActivitySession({
    courseKey: productKey,
    activityType: "mock_exam",
    enabled: recordMockActivity,
    unitsCompleted: answered,
    score: results?.correct,
    total: resultStats?.total,
  });

  const saveResult = () => {
    if (verifiedRecovery && (!trackingActorKey || trackingActorKey !== currentActorRef.current)) return;
    if (submitMock.isPending || !sessionToken || legacyDraft) return;
    setSaveStatus("saving");
    submitMock.mutate({
      sessionId, sessionToken, examType: sessionExamType, bankKey: productKey,
      ...(transferDevice && { transferDevice }),
      accessToken: storedAccessTokenForAccess,
      ...(legacyAnonymousSession && { legacyAnonymous: true as const }),
      // The server uses the original signed deadline to calculate time spent, even on older drafts.
      ...(stream ? { stream } : {}),
      // Every selected question is submitted, including unanswered questions.
      answers: questions.map((q, i) => ({ questionNum: q.id, selectedIndex: answers[i]?.selected ?? null })),
    });
  };
  useEffect(() => {
    if (examState === "results" && !legacyDraft && saveStatus === "idle" && !resultSavedRef.current) saveResult();
  }, [examState, legacyDraft, saveStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ask for feedback once the learner has had time to read their score and weak topics.
  useEffect(() => {
    if (examState !== "results" || !results || showReview) return;
    if (!shouldShowReviewPrompt()) return;
    const timer = setTimeout(() => setShowFeedbackModal(true), 25_000);
    return () => clearTimeout(timer);
  }, [examState, results, showReview]);

  const currentQ = questions[currentIdx];
  const multiple = municipalGrade === "TX-MIX" && currentQ && texasReserved(productKey, currentQ.id);
  const timerColor = timeLeft < 600 ? "#DC2626" : timeLeft < 1800 ? "#B45309" : resolvedAccent;

  const toggleFlag = () => {
    setFlagged(f =>
      f.includes(currentIdx) ? f.filter(i => i !== currentIdx) : [...f, currentIdx]
    );
  };

  // ── STREAM SELECT SCREEN ────────────────────────────────────────────────────
  if (examState === "stream-select" && streamOptions && streamOptions.length > 0) {
    return (
      <>
      <style>{`
        @media (max-width: 480px) {
          .mes-stream-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
      <PurchaseGate
        qcAccess={isQuebec ? qc : undefined}
        examType={productKeyProp}
        productKey={productKeyProp}
        productName={productNameProp}
        price={priceProp}
        features={features}
        freeAccess={freeQuestionLimit !== undefined}
        backPath={practicePath}
      >
        <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
          <SiteNav currentPath={currentPath} />
          <div style={{ maxWidth: 640, margin: "0 auto", padding: "48px 20px 80px" }}>
            {/* Header */}
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <div style={{ width: 72, height: 72, borderRadius: 20, background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, margin: "0 auto 16px" }}>📋</div>
              <h1 style={{ fontSize: 26, fontWeight: 900, color: "#0F172A", margin: "0 0 8px" }}>{title}</h1>
              <p style={{ color: "#5B6B82", fontSize: 14, lineHeight: 1.6, margin: 0 }}>
                {t("mock.intro.summary", {
                  questions: EXAM_QUESTIONS,
                  hours: examHours(EXAM_DURATION),
                  percent: Math.round(passThreshold * 100),
                })}
              </p>
              <p style={{ color: "#5B6B82", fontSize: 13, marginTop: 6 }}>{t("mock.intro.chooseStream")}</p>
            </div>

            {/* Stream cards */}
            <div className="mes-stream-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${streamOptions.length}, 1fr)`, gap: 16, marginBottom: 32 }}>
              {streamOptions.map(opt => (
                <button
                  key={opt.productKey}
                  onClick={() => {
                    setSelectedStream(opt);
                    setExamState("intro");
                  }}
                  style={{
                    padding: "32px 20px",
                    borderRadius: 20,
                    border: `2px solid ${opt.color}`,
                    background: "#fff",
                    cursor: "pointer",
                    textAlign: "center",
                    fontFamily: "inherit",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                    transition: "transform 0.15s ease, background 0.15s ease",
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLButtonElement).style.background = opt.bg;
                    (e.currentTarget as HTMLButtonElement).style.transform = "translateY(-3px)";
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLButtonElement).style.background = "#fff";
                    (e.currentTarget as HTMLButtonElement).style.transform = "none";
                  }}
                >
                  <div style={{ fontSize: 40, marginBottom: 12 }}>{opt.icon}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: opt.color, marginBottom: 8 }}>{opt.label}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center" }}>
                    {Object.keys(opt.moduleTargets).map(mod => (
                      <span key={mod} style={{ padding: "2px 8px", borderRadius: 20, background: opt.bg, color: opt.color, fontSize: 12, fontWeight: 700 }}>{mod}</span>
                    ))}
                  </div>
                </button>
              ))}
            </div>

            {/* Back link */}
            <div style={{ textAlign: "center" }}>
              <Link href={practicePath} style={{ fontSize: 12, color: "#5B6B82", textDecoration: "none" }}>
                {t("mock.intro.backTo", { label: practiceLabel })}
              </Link>
            </div>
          </div>
        </div>
      </PurchaseGate>
      </>
    );
  }

  // ── INTRO SCREEN ────────────────────────────────────────────────────────────
  if (examState === "intro") {
    return (
      <>

      <PurchaseGate
        qcAccess={isQuebec ? qc : undefined}
        examType={productKey}
        productKey={productKey}
        productName={productName}
        price={price}
        features={features}
        freeAccess={freeQuestionLimit !== undefined}
        backPath={practicePath}
      >
        <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
          <SiteNav currentPath={currentPath} />
          <div style={{ maxWidth: 600, margin: "0 auto", padding: "48px 20px 80px" }}>
            <div className="mes-intro-card" style={{ background: "#fff", borderRadius: 20, padding: "40px 36px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)", textAlign: "center" }}>
              {/* Icon + badge */}
              <div style={{ width: 72, height: 72, borderRadius: 20, background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, margin: "0 auto 16px" }}>📝</div>
              <div style={{ display: "inline-block", padding: "4px 14px", borderRadius: 20, background: `${accentColor}18`, color: accentColor, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", marginBottom: 12 }}>
                {badge}
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 900, color: "#0F172A", margin: "0 0 8px" }}>{title}</h1>
              {introNotice && <p className="mb-4 text-sm leading-relaxed text-slate-600">{introNotice}</p>}
              {qcProfile && <p className="mb-4 text-sm"><Link className="font-semibold text-blue-800 underline" href={currentPath}>Changer de parcours</Link></p>}
              {municipal ? gradeChoice("intro") : region === "HI" ? <p className="mb-5 text-sm leading-relaxed text-slate-600">
                Hawaii allows three hours for 110 questions. This practice exam follows the WPI scoring model
                with ten unscored items and a 70% practice target. Check your registration notice for official scoring.
              </p> : region === "OH" ? <p className="mb-5 text-sm leading-relaxed text-slate-600">
                This practice exam follows the Ohio EPA three-hour format for numbered classes. Aim for 70% on the scored questions.
              </p> : region === "MO" ? <p style={{ fontSize: 14, color: "#475569", margin: "0 0 24px", lineHeight: 1.6 }}>
                The topic counts follow the WPI outline for your Missouri grade.
                Use the three-hour timer and 70% target for practice. Check your exam instructions for official requirements.
              </p> : localPractice ? <p style={{ fontSize: 14, color: "#475569", margin: "0 0 24px", lineHeight: 1.6 }}>
                {localPractice.name} · Independent practice. {governedClassIV
                  ? "This mock uses the 2025 WPI outline for 100 scored questions. Your state’s linked study guide uses an earlier outline."
                  : <>The targets below follow the {localPractice.edition} outline for 100 scored questions.
                    {localPractice.combinesEquipment && " Equipment evaluation and operation are grouped together."}
                    {localPractice.classFourOverride && blueprintVersion == null && " Some Class IV mocks use the 2025 WPI mix. We’ll tell you when you start."}
                  </>}
                {localPractice.fourHourExam && (localPractice.stateCode === "MS"
                  ? " Mississippi allows four hours for this treatment exam. This practice timer follows that limit."
                  : " South Carolina allows four hours for the Class A exam. This practice timer follows that limit.")}
                {" "}Calculation and recall counts depend on the available questions. If the course uses a general practice mix, we’ll let you know at the start. Confirm your exam edition with your state.
              </p> : infoLine && <p style={{ fontSize: 13, color: "#5B6B82", margin: "0 0 24px", lineHeight: 1.6 }}>{mockGuidance && mockGuidance + " "}{infoLine}</p>}
              {extendedChoice && <div className="mes-grade-choice">
                <label htmlFor="mes-length">Practice length</label>
                <select id="mes-length" disabled={startMock.isPending} value={extended ? "110" : "100"}
                  onChange={event => navigate(lengthHref(event.currentTarget.value === "110"))}>
                  <option value="100">100 questions · All scored</option>
                  <option value="110">110 questions · 10 unscored</option>
                </select>
                <p>Some exams include up to 10 trial questions. Choose the longer session to practise pacing.
                  Both versions score 100 questions and save your progress separately. Check your exam notice for the format and time limit.</p>
              </div>}
              {EXAM_QUESTIONS > scoredQuestions && <p className="mes-scoring-note">
                <strong>{scoredQuestions} scored questions · {EXAM_QUESTIONS - scoredQuestions} unscored questions</strong>
                {region === "AZ" && "Arizona exams can include up to 110 questions. This mock uses the full length. "}
                Answer all {EXAM_QUESTIONS}. The unscored questions are mixed in and identified only in your review.
              </p>}

              {/* Province selector */}
              {showProvinceSelector && (
                <div style={{ marginBottom: 24, textAlign: "left" }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.08em", display: "block", marginBottom: 8 }}>{t("mock.intro.yourProvince")}</label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {provinceOptions.map(p => (
                      <button
                        key={p.value}
                        onClick={() => setSelectedProvince(p.value)}
                        style={{
                          padding: "7px 12px", borderRadius: 20,
                          border: `2px solid ${selectedProvince === p.value ? accentColor : "#E2E8F0"}`,
                          background: selectedProvince === p.value ? `${accentColor}12` : "#F8FAFC",
                          color: selectedProvince === p.value ? accentColor : "#64748B",
                          fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                        }}
                      >
                        {p.label}
                        {p.regulator && selectedProvince === p.value && (
                          <span style={{ marginLeft: 4, opacity: 0.7, fontWeight: 500 }}>· {p.regulator}</span>
                        )}
                      </button>
                    ))}
                  </div>
                  {selectedProvince !== "Ontario" && (
                    <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 10, background: "#FFF7ED", border: "1px solid #FED7AA", fontSize: 12, color: "#92400E" }}>
                      {t("mock.intro.provinceNotice", { province: selectedProvince })}
                    </div>
                  )}
                </div>
              )}

              {practiceScoring && <p style={{ fontSize: 14, lineHeight: 1.6, color: "#334155", marginBottom: 16 }}>{practiceScoring}</p>}

              {/* Stats grid */}
              <div className="mes-stats-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 28 }}>
                {[
                  { icon: "📝", label: t("mock.intro.statQuestions"), value: california || municipalGrade === "TX-MIX" || productKeyProp === "de-wastewater-treatment" ? `${EXAM_QUESTIONS} items`
                    // A visitor's free run stops at the preview limit, so the tile says so instead of promising the full exam.
                    : freeQuestionLimit !== undefined && accessData?.hasAccess === false && !hasPaidAccess
                      ? t("mock.intro.statQuestionsFree", { free: freeQuestionLimit, count: EXAM_QUESTIONS })
                      : t("mock.intro.statQuestionsValue", { count: EXAM_QUESTIONS }) },
                  { icon: "⏱️", label: t("mock.intro.statTimeLimit"), value: california || municipal?.choiceRequired ? `${Math.floor(EXAM_DURATION / 3600)} h${EXAM_DURATION % 3600 ? " " + EXAM_DURATION % 3600 / 60 + " min" : ""}`
                    : t(EXAM_DURATION >= 7200 ? "mock.intro.statHours" : "mock.intro.statHour", { count: examHours(EXAM_DURATION) }) },
                  { icon: "🎯", label: practiceScoring || mockStudyState(search) || canonicalCourse?.examFamily === "us-state" ? "Practice target" : t("mock.intro.statPassMark"), value: california ? `${california.minimum}/${california.points} + ${california.mathMinimum}/${california.mathCount} math` : weighted ? "70/100 points"
                    : `${Math.round(passThreshold * 100)}% (${Math.ceil(Math.round(passThreshold * 100) * scoredQuestions / 100)}/${scoredQuestions})` },
                  locale === "en" && (municipal || (!moduleCount && !Object.keys(moduleTargets).length))
                    ? { icon: "📊", label: "Scored questions", value: scoredQuestions }
                    : { icon: "📊", label: t("mock.intro.statModules"), value: t("mock.intro.statModulesValue", { count: localPractice ? Object.keys(moduleTargets).length : moduleCount ?? Object.keys(moduleTargets).length }) },
                ].map(({ icon, label, value }) => (
                  <div key={label} style={{ padding: "14px 16px", borderRadius: 12, background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                    <div style={{ fontSize: 20, marginBottom: 4 }}>{icon}</div>
                    <div style={{ fontSize: 12, color: "#5B6B82", fontWeight: 600, marginBottom: 2 }}>{label}</div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0F172A" }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Module distribution */}
              {Object.keys(moduleTargets).length > 0 && <div style={{ background: "#F8FAFC", borderRadius: 12, padding: "14px 16px", marginBottom: 28, textAlign: "left" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.08em", marginBottom: 10 }}>{t("mock.intro.distribution")}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.entries(moduleTargets).map(([mod, n]) => (
                    <span key={mod} style={{ padding: "3px 8px", borderRadius: 20, background: moduleColors[mod]?.bg ?? "#E0F2FE", color: moduleColors[mod]?.color ?? accentColor, fontSize: 12, fontWeight: 600 }}>
                      {mod}: {n}
                    </span>
                  ))}
                </div>
              </div>}

              {previousAttemptHref && <div style={{ marginBottom: 20, padding: 14, border: "1px solid #CBD5E1", borderRadius: 12, textAlign: "left" }}>
                <p style={{ margin: "0 0 8px", fontSize: 13, color: "#475569" }}>
                  A previous attempt is saved in this tab. Its state was not recorded.
                  Recover it with its original questions and timer, or start a separate new state attempt below.
                </p>
                <Link href={previousAttemptHref} style={{ color: resolvedAccent, fontSize: 14, fontWeight: 700 }}>
                  Recover previous attempt
                </Link>
              </div>}
              {anonymousDraftKey && <div style={{ marginBottom: 20, padding: 14, border: "1px solid #CBD5E1", borderRadius: 12 }}>
                <p>This earlier attempt was anonymous. Continue its original questions, answers and timer without adding it to your personal history.</p>
                <button onClick={() => {
                  recoveryLoaded.current = null;
                  setSelectedAnonymousKey(anonymousDraftKey);
                }}>Continue legacy anonymous attempt</button>
              </div>}
              {(user || qc.proof || accessData?.hasAccess || storedEmailForAccess || initialAccessToken || transferNotice) && <div className="mb-4">
                {transferNotice && <p role="status" className="mb-2 text-sm text-slate-700">{transferNotice}</p>}
                <button className="rounded-xl border border-slate-300 w-full px-3 py-3 text-sm font-semibold text-blue-800" disabled={!!moving || startMock.isPending || !activityActorKey}
                  onClick={() => void startExam(true)}>{locale === "fr" ? "Reprendre un examen transféré" : "Resume a transferred exam"}</button>
              </div>}
              <button
                className="mes-start-button"
                disabled={!!moving || startMock.isPending || !activityActorKey}
                onClick={() => startExam()}
                style={{ width: "100%", padding: "14px 24px", borderRadius: 14, background: `linear-gradient(135deg, ${resolvedAccent}, ${resolvedAccent2})`, color: "#fff", fontWeight: 800, fontSize: 16, border: "none", cursor: "pointer", fontFamily: "inherit" }}
              >
                {startMock.isPending ? t("mock.intro.preparing") : t("mock.intro.start")}
              </button>
              <div style={{ marginTop: 16 }}>
                <Link href={practicePath} style={{ fontSize: 12, color: "#5B6B82", textDecoration: "none" }}>
                  {t("mock.intro.backTo", { label: practiceLabel })}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </PurchaseGate>
      </>
    );
  }

  // ── RESULTS SCREEN ──────────────────────────────────────────────────────────
  if (examState === "results" && results) {
    const { correct, pct, passed, sortedModules } = results;
    // Filters describe items available for review only. The signed score and
    // weighted/scored-only result summaries above the review never change.
    const filters = [
      ["all", t("mock.review.all"), () => true],
      ["missed", t("mock.review.missed"), (i: number) => questions[i].correct !== undefined &&
        answers[i]?.selected != null && answers[i].selected !== questions[i].correct],
      ["skipped", t("mock.results.statSkipped"), (i: number) => answers[i]?.selected === null],
      ["flagged", t("mock.results.statFlagged"), (i: number) => flagged.includes(i)],
    ] as const;
    const matches = filters.find(([key]) => key === reviewFilter)![2];
    const mathCorrect = california && questions.filter((q, i) =>
      i >= california.count - california.mathCount && q.correct != null && answers[i]?.selected === q.correct).length;
    const correctItems = weighted
      ? questions.filter((q, i) => q.correct !== undefined && answers[i]?.selected === q.correct).length
      : correct;
    const { total: scoredTotal, skipped, incorrect } = resultStats ?? {
      total: questions.length,
      skipped: answers.filter(answer => answer.selected === null).length,
      incorrect: questions.length - correct - answers.filter(answer => answer.selected === null).length,
    };
    return (
      <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
        <SiteNav currentPath={currentPath} />
        <h1 className="sr-only">{title}</h1>
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "32px 20px 80px" }}>
            {!!scoredResult?.unavailableCount && <p role="status" className="mb-3 rounded bg-amber-50 p-3 text-amber-900">
              {weighted ? `${scoredResult.unavailableCount} points are unavailable. The exam remains out of ${scoredTotal} points.`
                : t("mock.results.unavailable", { count: scoredResult.unavailableCount, total: scoredResult.total })}
            </p>}
          <div role="status" aria-live="polite" style={{ marginBottom: 16 }}>
            {saveStatus === "saving" && t("mock.save.saving")}
            {saveStatus === "saved" && t("mock.save.saved")}
            {saveStatus === "guest" && (legacyDraft ? t("mock.recovery.legacy") : previewSession ? t("mock.save.previewComplete") : t("mock.save.guest"))}
            {saveStatus === "error" && <><span>{locale === "fr" ? t("mock.save.failed") : saveError || t("mock.save.failed")} {t("mock.save.answersKept")} </span>
              <button onClick={saveResult}>{t("mock.save.retry")}</button></>}
          </div>
          {activitySaveError && <p role="status" style={{ color: "#92400E", fontSize: 12 }}>
            {t("mock.activity.resultsError")} <button onClick={() => void retryActivity()}>{t("mock.activity.retry")}</button>
          </p>}
          {/* Score hero */}
          <div style={{
            background: passed
              ? `linear-gradient(135deg, ${accentColor}, ${accentColor2})`
              : "linear-gradient(135deg, #DC2626, #9B1C1C)",
            borderRadius: 20, padding: "36px 32px", textAlign: "center", color: "#fff",
            marginBottom: 24, boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
          }} className="mes-results-hero">
            <div style={{ fontSize: 52, marginBottom: 8 }}>{passed ? "🎉" : "📚"}</div>
            <div style={{ fontSize: 48, fontWeight: 900, marginBottom: 4 }}>{pct}%</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{previewSession ? t("mock.results.previewComplete") : passed ? t("mock.results.passed") : t("mock.results.notYet")}</div>
            <div style={{ fontSize: 14, opacity: 0.85, marginBottom: 24 }}>
              {california ? <>
                {correct} / {scoredTotal} points · {california.minimum} required
                <br />Math · {mathCorrect} / {california.mathCount} correct · {california.mathMinimum} required
                <br />You need both scores to pass.
              </> : weighted ? `${correct} / ${scoredTotal} points · 70 points to pass` : t("mock.results.scoreSummary", {
                correct,
                total: scoredTotal,
                detail: previewSession
                  ? t("mock.results.previewDetail")
                  : t(passed ? "mock.results.passedDetail" : "mock.results.requiredDetail", { percent: Math.round(attemptThreshold * 100) }),
              })}
            </div>
            {practiceScoring && !previewSession && <p>{practiceScoring}</p>}
            {scoredResult && questions.length > scoredResult.total && <p style={{ margin: "0 0 16px" }}>{t("mock.results.unscoredExcluded", { count: questions.length - scoredResult.total })}</p>}
            <div className="mes-results-hero-btns" style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button
                disabled={startMock.isPending || saveStatus === "saving" || (saveStatus === "error" && !saveError.includes("expired"))}
                onClick={() => { resultSavedRef.current = false; startExam(); }}
                style={{ padding: "12px 28px", borderRadius: 10, background: "transparent", color: "#fff", border: "2px solid #fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                {t("mock.results.retake")}
              </button>
              <button
                ref={reviewToggle}
                aria-expanded={reviewVisible}
                onClick={() => {
                  if (showReview) closeReview();
                  else {
                    setShowFeedbackModal(false);
                    setShowReview(true);
                  }
                }}
                // The useful next step, so it is the one solid button on the coloured card.
                style={{ padding: "12px 28px", borderRadius: 10, background: "#fff", color: "#0F172A", border: "2px solid #fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                {showReview ? t("mock.results.hideAnswers") : t("mock.results.reviewAnswers")}
              </button>
              <Link href={practicePath}>
                <button style={{ padding: "12px 28px", borderRadius: 10, background: "transparent", color: "#fff", border: "2px solid #fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  {t("mock.results.practiceMode")}
                </button>
              </Link>
            </div>
          </div>

          {gradeChoice("results")}
          {lengthSwitch(false)}
          {/* What next: shown once the result is saved, so a mock exam just finished is counted */}
          {saveStatus === "saved" && resolveCourseKey(productKey)?.courseKey && (
            <NextStepCard courseKey={resolveCourseKey(productKey)!.courseKey} className="mb-5" />
          )}

          {/* Stats grid */}
          <div className="mes-stats-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
            {[
              { label: t("mock.results.statCorrect"),   value: correctItems, color: "#166534", bg: "#DCFCE7" },
              { label: t("mock.results.statIncorrect"), value: weighted ? questions.length - correctItems - skipped : incorrect, color: "#991B1B", bg: "#FEE2E2" },
              { label: t("mock.results.statSkipped"),   value: skipped,   color: "#854D0E", bg: "#FEF9C3" },
              { label: t("mock.results.statFlagged"),   value: flagged.length, color: "#7C3AED", bg: "#EDE9FE" },
            ].map(({ label, value, color, bg }) => (
              <div key={label} style={{ background: bg, borderRadius: 14, padding: "16px 12px", textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 900, color }}>{value}</div>
                <div style={{ fontSize: 12, color, fontWeight: 600 }}>{label}</div>
              </div>
            ))}
          </div>

          {/* Score history */}
          {!legacyAnonymousSession && <ScoreHistory sessionId={sessionId} examType={scoreExamType ?? productKey} stream={stream} municipalGrade={municipalGrade} />}

          {/* Module breakdown — weakest first */}
          <div style={{ background: "#fff", borderRadius: 16, padding: "24px", marginBottom: 24, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#0F172A", marginBottom: 16 }}>{weighted ? "Points by module" : t("mock.results.moduleBreakdown")}</div>
            {sortedModules.map(([module, bd]) => {
              const modPct = bd.total > 0 ? bd.correct / bd.total : 0;
              const barColor = modPct >= attemptThreshold ? "#22C55E" : modPct >= 0.5 ? "#F59E0B" : "#EF4444";
              const ms = moduleColors[module] ?? { bg: "#F1F5F9", color: "#475569" };
              return (
                <div key={module} style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: `color-mix(in srgb, ${ms.color} 80%, #0F172A)` }}>{module}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: `color-mix(in srgb, ${barColor} 45%, #0F172A)` }}>{bd.correct}/{bd.total} ({Math.round(modPct * 100)}%)</span>
                  </div>
                  <div style={{ height: 8, background: "#F1F5F9", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${modPct * 100}%`, background: barColor, borderRadius: 4, transition: "width 0.6s ease" }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Question review */}
          {/* Hide is presentation-only: preserve this review's in-memory Tutor
              conversations, never a global/storage cache. Scope changes or
              revoked question review still unmount and discard the transcript. */}
          {!authLoading && trackingActorKey === activityActorKey && (
            <div key={JSON.stringify([activityActorKey, productKey, sessionId, sessionToken, reviewToken])}
              hidden={!showReview}
              style={{ display: showReview ? undefined : "none", background: "#fff", borderRadius: 16, padding: "20px clamp(12px, 4vw, 24px)", marginBottom: 24, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
              <h2 ref={reviewHeading} tabIndex={-1} className="mes-review-heading">{t("mock.review.heading")}</h2>
              <div className="mes-review-filters" role="group" aria-label={t("mock.review.filter")}>
                {filters.map(([key, label, includes]) =>
                  <button type="button" key={key} aria-pressed={key === reviewFilter}
                    onClick={() => {
                      if (reviewFilter !== key) reviewReturn.current = null;
                      setReviewFilter(key);
                    }}>
                    {label} ({questions.filter((_, i) => includes(i)).length})
                  </button>
                )}
              </div>
              <button type="button" className="mes-review-back" onClick={closeReview}>{t("mock.review.back")}</button>
              {!questions.some((_, i) => matches(i)) && <p role="status">{t("mock.review.empty")}</p>}
              {questions.map((q, i) => {
                const a = answers[i];
                const reviewAvailable = q.correct !== undefined;
                const isCorrect = reviewAvailable && a?.selected === q.correct;
                const wasSkipped = a?.selected === null;
                return (
                  <div key={q.id} hidden={!matches(i)} data-review-item={i} tabIndex={-1}
                    onFocusCapture={event => { reviewReturn.current = event.currentTarget; }}
                    onPointerDownCapture={event => { reviewReturn.current = event.currentTarget; }}
                    style={{ marginBottom: 16, padding: "14px 16px", borderRadius: 12, background: !reviewAvailable ? "#F8FAFC" : wasSkipped ? "#FFF7ED" : isCorrect ? "#F0FDF4" : "#FFF1F2", border: `1px solid ${!reviewAvailable ? "#E2E8F0" : wasSkipped ? "#FED7AA" : isCorrect ? "#BBF7D0" : "#FECDD3"}` }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 8 }}>
                      <span style={{ fontSize: 16, flexShrink: 0 }}>{!reviewAvailable ? "ℹ️" : wasSkipped ? "⏭️" : isCorrect ? "✅" : "❌"}</span>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#0F172A", lineHeight: 1.5 }}>Q{i + 1}. {q.question}</div>
                    </div>
                    {showReview && renderQuestionSupplement?.(q)}
                    {weighted && <p className="mb-2 text-xs text-slate-600">{pointsLabel(i)}</p>}
                    {q.scored === false && <p className="mb-2 text-xs text-slate-600">{t("mock.review.unscoredItem")}</p>}
                    {!reviewAvailable ? <div style={{ fontSize: 12, color: "#5B6B82" }}>{t("mock.review.unavailable")}</div> : <>
                    {!wasSkipped && !isCorrect && (
                      <div style={{ fontSize: 13, color: "#B91C1C", marginBottom: 4 }}>{t("mock.review.yourAnswer")} {q.options[a.selected!].replace(/^[A-Da-d][.):]\s*/, "")}</div>
                    )}
                    <div style={{ fontSize: 13, color: "#15803D", fontWeight: 600, marginBottom: q.explanation ? 4 : 0 }}>✓ {q.options[q.correct!].replace(/^[A-Da-d][.):]\s*/, "")}</div>
                    {q.explanation && (
                      <details onToggle={event => {
                        if (event.currentTarget.open) observeActivity({ action: "explanation_opened", itemId: activityItemId(q) });
                      }} style={{ fontSize: 12, color: "#5B6B82", lineHeight: 1.5, marginBottom: 4 }}>
                        <summary style={{ cursor: "pointer", fontWeight: 600 }}>{t("mock.review.showExplanation")}</summary>
                        <div style={{ whiteSpace: "pre-line" }}>{q.explanation}</div>
                        {!!q.steps?.length && <div className="mes-review-steps"><StepSolution steps={q.steps} locale={locale} /></div>}
                      </details>
                    )}
                    {(!isCorrect || wasSkipped) && (
                      <ReviewAITutor q={q} userAnswerIdx={wasSkipped ? null : (a.selected ?? null)} examType={productKey} sessionToken={sessionToken} reviewToken={reviewToken} visible={reviewVisible && matches(i)} t={t} />
                    )}
                    </>}
                  </div>
                );
              })}
              {questions.filter((_, i) => matches(i)).length > 2 &&
                <button type="button" className="mes-review-back" onClick={closeReview}>{t("mock.review.back")}</button>}
            </div>
          )}

          {/* Formula link */}
          {formulaPath && formulaLabel && (
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <Link href={mockFormulaHref(formulaPath, productKey, search)} target="_blank" style={{ fontSize: 13, color: accentColor, fontWeight: 600, textDecoration: "none" }}>
                📐 {formulaLabel} →
              </Link>
            </div>
          )}
        </div>
        {reportModal && (
          <ReportErrorModal
            questionId={reportModal.id}
            questionText={reportModal.text}
            module={reportModal.module}
            onClose={() => setReportModal(null)}
          />
        )}
        {showFeedbackModal && !showReview && (
          <FeedbackModal
            examType={scoreExamType ?? productKey}
            feedbackType="mock_exam"
            onClose={() => setShowFeedbackModal(false)}
          />
        )}
      </div>
    );
  }

  if (examState === "results") {
    return (
      <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
        <SiteNav currentPath={currentPath} />
        <div style={{ maxWidth: 600, margin: "0 auto", padding: "72px 20px" }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: "36px", textAlign: "center", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
            <h1 style={{ margin: "0 0 12px", color: "#0F172A", fontSize: 24 }}>{t("mock.finalizing.heading")}</h1>
            {saveStatus === "error" ? <>
              <p style={{ color: "#B91C1C", lineHeight: 1.6 }}>{locale === "fr" ? t("mock.save.failed") : saveError || t("mock.save.failed")} {t("mock.finalizing.answersRemain")}</p>
              <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
                <button onClick={saveResult} disabled={startMock.isPending} style={{ padding: "12px 20px", border: "none", borderRadius: 10, background: resolvedAccent, color: "#fff", fontWeight: 700, cursor: "pointer" }}>{t("mock.save.retry")}</button>
                <button onClick={() => {
                  if (window.confirm(t("mock.finalizing.confirmNewExam"))) void startExam();
                }} disabled={startMock.isPending} style={{ padding: "12px 20px", border: "1px solid #CBD5E1", borderRadius: 10, background: "#fff", color: "#334155", fontWeight: 700, cursor: "pointer" }}>{startMock.isPending ? t("mock.finalizing.starting") : t("mock.finalizing.startNew")}</button>
              </div>
            </> : <p style={{ color: "#475569", lineHeight: 1.6 }}>{t("mock.finalizing.scoring")}</p>}
          </div>
        </div>
      </div>
    );
  }

  // ── ACTIVE EXAM SCREEN ──────────────────────────────────────────────────────
  if (!currentQ) return null;
  if (moving === "save") return <div role="status" className="grid min-h-screen place-items-center bg-slate-50 font-semibold">
    {locale === "fr" ? "Enregistrement…" : "Saving exam…"}
  </div>;
  const isFlagged = flagged.includes(currentIdx);
  const isLastQ = currentIdx === questions.length - 1;

  return (
    <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
      <SiteNav currentPath={currentPath} />
      <h1 className="sr-only">{title}</h1>
      {/* Sticky header */}
      <div className="mes-active-bar" style={{ position: "sticky", top: 0, zIndex: 100, background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "10px 20px" }}>
        <div className="mes-active-header" style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {/* Exit button — lets user abandon the exam and return to the practice page */}
            <button
              onClick={() => {
                if (window.confirm(t("mock.active.confirmLeave"))) {
                  window.location.href = practicePath;
                }
              }}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: "1.5px solid #E2E8F0",
                background: "#F8FAFC",
                color: "#5B6B82",
                fontWeight: 600,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "inherit",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              {t("mock.active.exit")}
            </button>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#0F172A" }}>
              Q{currentIdx + 1} / {questions.length}
              <span className="mes-answered-count" style={{ marginLeft: 12, fontSize: 12, color: "#5B6B82", fontWeight: 500 }}>
                {t("mock.active.answeredFlagged", { answered, flagged: flagged.length })}
              </span>
            </div>
          </div>
          <div className="mes-active-header-right" style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: timerColor, fontVariantNumeric: "tabular-nums" }}>
              ⏱ {formatTime(timeLeft)}
            </div>
            <button
              onClick={() => { if (window.confirm(t("mock.active.confirmSubmit", { answered, total: questions.length }))) handleSubmit(); }}
              style={{ padding: "8px 18px", borderRadius: 10, border: "none", background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
            >
              {t("mock.active.submit")}
            </button>
          </div>
        </div>

        {/* Mobile-only progress bar — hidden on desktop where the navigator sidebar is visible */}
        <div className="mes-mobile-progress" style={{ maxWidth: 1100, margin: "6px auto 0", display: "none" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "#5B6B82" }}>
              {t("mock.active.answeredOfTotal", { answered, total: questions.length })}
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: flagged.length > 0 ? "#92400E" : "#5B6B82" }}>
              {flagged.length > 0 ? t("mock.active.flaggedCount", { count: flagged.length }) : t("mock.active.questionOfTotal", { current: currentIdx + 1, total: questions.length })}
            </span>
          </div>
          {/* Track bar */}
          <div style={{ height: 5, borderRadius: 99, background: "#E2E8F0", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              borderRadius: 99,
              background: `linear-gradient(90deg, ${accentColor}, ${accentColor2})`,
              width: `${(answered / questions.length) * 100}%`,
              transition: "width 0.3s ease",
            }} />
          </div>
        </div>
      </div>

      {gradeChoice("active")}
      {lengthSwitch(true)}
      {activitySaveError && <p role="status" style={{ maxWidth: 1100, margin: "12px auto", padding: "0 20px", color: "#92400E", fontSize: 12 }}>
        {t("mock.activity.activeError")} <button onClick={() => void retryActivity()}>{t("mock.activity.retry")}</button>
      </p>}
      <div className="mes-active-grid" style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px 80px", display: "grid", gridTemplateColumns: "1fr 220px", gap: 20, alignItems: "start" }}>
        {/* Question card */}
        <div ref={questionCardRef} className="mes-question-card" style={{ background: "#fff", borderRadius: 16, padding: "28px 28px 24px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          {/* Module badge */}
          <div style={{ display: "inline-block", padding: "3px 10px", borderRadius: 20, background: moduleColors[currentQ.module]?.bg ?? "#E0F2FE", color: moduleColors[currentQ.module]?.color ?? accentColor, fontSize: 12, fontWeight: 700, marginBottom: 16 }}>
            {currentQ.module}{weighted && " · " + pointsLabel(currentIdx)}
          </div>
          {/* Question text */}
          {renderQuestionSupplement?.(currentQ)}
          <div style={{ fontSize: 16, fontWeight: 700, color: "#0F172A", lineHeight: 1.6, marginBottom: 24 }}>
            {currentQ.question}
          </div>
          {/* Options */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
            {class1OptionOrder(productKey, currentQ.id, multiple ? 4 : currentQ.options.length).map((i, displayIndex) => {
              const rawOpt = currentQ.options[i];
              // Strip any baked-in letter prefix (e.g. "A. ", "B. ") to avoid doubling
              const opt = rawOpt.replace(/^[A-Da-d][.):]\s*/, "");
              const selection = answers[currentIdx]?.selected ?? null;
              const isSelected = multiple ? selection !== null && !!(answerMasks[selection] & (1 << i)) : selection === i;
              return (
                <button
                  key={i}
                  className="mes-option-btn"
                  role={multiple ? "checkbox" : undefined}
                  aria-checked={multiple ? isSelected : undefined}
                  aria-pressed={multiple ? undefined : isSelected}
                  onClick={() => {
                    if ((isSelected && !multiple) || showPreviewGate) return;
                    const next = multiple ? toggleTexasAnswer(selection, i) : i;
                    const changed = selection !== null || answers[currentIdx]?.previouslySelected;
                    if (next === null) observeActivity({ action: "item_skipped", itemId: activityItemId(currentQ) });
                    else observeActivity({ action: changed ? "selection_changed" : "answer_submitted",
                      itemId: activityItemId(currentQ), chosenAnswer: String(next) });
                    setAnswers(prev => prev.map((a, idx) => idx === currentIdx
                      ? { ...a, selected: next, ...(multiple && { previouslySelected: true }) } : a));
                  }}
                  style={{
                    padding: "14px 18px", borderRadius: 12, textAlign: "left",
                    border: `2px solid ${isSelected ? accentColor : "#E2E8F0"}`,
                    background: isSelected ? `${accentColor}10` : "#F8FAFC",
                    color: "#0F172A", fontSize: 14, fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  <span style={{ marginRight: 10, fontWeight: 800, color: isSelected ? accentColor : "#5B6B82" }}>
                    {multiple && <span aria-hidden="true">{isSelected ? "☑ " : "☐ "}</span>}{String.fromCharCode(65 + displayIndex)}.
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
          {/* Navigation */}
          <div className="mes-nav-btns" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              onClick={() => setCurrentIdx(i => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              style={{ flex: 1, minWidth: 100, padding: "12px", borderRadius: 12, border: "1.5px solid #E2E8F0", background: "#fff", color: currentIdx === 0 ? "#CBD5E1" : "#0F172A", fontWeight: 700, fontSize: 14, cursor: currentIdx === 0 ? "not-allowed" : "pointer", fontFamily: "inherit" }}
            >
              {t("mock.active.prev")}
            </button>
            <button
              onClick={toggleFlag}
              aria-pressed={isFlagged}
              style={{ padding: "12px 16px", borderRadius: 12, border: `1.5px solid ${isFlagged ? "#D97706" : "#E2E8F0"}`, background: isFlagged ? "#FEF9C3" : "#fff", color: isFlagged ? "#A16207" : "#64748B", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
            >
              {isFlagged ? t("mock.active.flagged") : t("mock.active.flag")}
            </button>
            <button
              onClick={() => setReportModal({ id: currentQ.id, text: currentQ.question, module: currentQ.module })}
              style={{ padding: "12px 14px", borderRadius: 12, border: "1.5px solid #E2E8F0", background: "#fff", color: "#5B6B82", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
              title={t("mock.active.reportTitle")}
            >
              {t("mock.active.report")}
            </button>
            {isLastQ ? (
              <button
                onClick={() => { if (window.confirm(t("mock.active.confirmSubmit", { answered, total: questions.length }))) handleSubmit(); }}
                style={{ flex: 1, minWidth: 100, padding: "12px", borderRadius: 12, border: "none", background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
              >
                {t("mock.active.submitExam")}
              </button>
            ) : (
              <button
                onClick={() => setCurrentIdx(i => Math.min(questions.length - 1, i + 1))}
                style={{ flex: 1, minWidth: 100, padding: "12px", borderRadius: 12, border: "none", background: accentColor, color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
              >
                {t("mock.active.next")}
              </button>
            )}
          </div>
        </div>

        {/* Question navigator */}
        <details className="mes-navigator" open={navigatorOpen} onToggle={event => setNavigatorOpen(event.currentTarget.open)} style={{ background: "#fff", borderRadius: 16, padding: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", position: "sticky", top: 70 }}>
          <summary>{t("mock.nav.summary", { answered, total: questions.length })}</summary>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4 }}>
            {questions.map((_, i) => {
              const isAnswered = answers[i]?.selected !== null;
              const isFlaggedQ = flagged.includes(i);
              const isCurrent = i === currentIdx;
              return (
                <button
                  key={i}
                  onClick={() => { setCurrentIdx(i); if (!window.matchMedia("(min-width: 769px)").matches) setNavigatorOpen(false); }}
                  aria-label={t(isFlaggedQ
                    ? (isAnswered ? "mock.nav.questionFlaggedAnswered" : "mock.nav.questionFlaggedUnanswered")
                    : (isAnswered ? "mock.nav.questionAnswered" : "mock.nav.questionUnanswered"), { number: i + 1 })}
                  aria-current={isCurrent ? "step" : undefined}
                  style={{
                    padding: "6px 0", borderRadius: 6,
                    border: isCurrent ? `2px solid ${accentColor}` : "1px solid #E2E8F0",
                    background: isCurrent ? `${accentColor}18` : isFlaggedQ ? "#FEF9C3" : isAnswered ? "#DCFCE7" : "#F8FAFC",
                    color: isCurrent ? accentColor : isFlaggedQ ? "#A16207" : isAnswered ? "#15803D" : "#5B6B82",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            {[
              { color: "#DCFCE7", textColor: "#15803D", label: t("mock.nav.legendAnswered") },
              { color: "#FEF9C3", textColor: "#A16207", label: t("mock.nav.legendFlagged") },
              { color: "#F8FAFC", textColor: "#5B6B82", label: t("mock.nav.legendUnanswered") },
            ].map(({ color, textColor, label }) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: color, border: "1px solid #E2E8F0" }} />
                <span style={{ fontSize: 12, color: textColor, fontWeight: 600 }}>{label}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => { if (window.confirm(t("mock.active.confirmSubmit", { answered, total: questions.length }))) handleSubmit(); }}
            style={{ width: "100%", marginTop: 14, padding: "10px", borderRadius: 10, border: "none", background: `linear-gradient(135deg, ${accentColor}, ${accentColor2})`, color: "#fff", fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
          >
            {t("mock.active.submitExam")}
          </button>
        </details>
      </div>

      {/* A tool for the learner who moves to another device mid-exam. It sits under the
          question, in the space the grid leaves at the foot of the page, out of the reading path. */}
      {transferable && !previewSession && !legacyDraft && !legacyAnonymousSession && (
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-2 px-5 pb-10 text-sm text-slate-600" style={{ marginTop: -56 }}>
          <span>{locale === "fr" ? "Le temps continue pendant le transfert." : "Your exam timer keeps running during a transfer."}</span>
          <button type="button" className="rounded-lg border bg-white px-3 py-2 font-semibold text-blue-800 disabled:opacity-60" style={{ minHeight: 44 }}
            disabled={!!moving || timeLeft <= 30} onClick={() => void saveAndSwitch()}>
            {locale === "fr" ? "Enregistrer et changer d’appareil" : "Save and switch device"}
          </button>
        </div>)}

      {showPreviewGate && (
        <QuizGate
          questionsAnswered={answered}
          history={questions.flatMap((question, index) => {
            const selected = answers[index]?.selected;
            return selected === null || selected === undefined
              ? []
              : [{ module: question.module }];
          })}
          productKey={productKey}
          productName={productName}
          paidFeatures={features}
          examType={productKey}
          diagnosticAvailable={false}
          previewName={t("mock.gate.previewName")}
          backPath={practicePath}
          onUnlocked={() => {}}
        />
      )}

      {reportModal && (
        <ReportErrorModal
          questionId={reportModal.id}
          questionText={reportModal.text}
          module={reportModal.module}
          onClose={() => setReportModal(null)}
        />
      )}
    </div>
  );
}
