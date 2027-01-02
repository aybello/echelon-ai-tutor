import { rememberLearnerSignIn } from "@/lib/learnerSession";
import { localStudyDay } from "@shared/revisionPlan";
import { RevisionPlan, revisionAction } from "@/components/RevisionPlan";
import { useT, currentSiteLanguage } from "@/lib/siteLanguage";
import { useLogout } from "@/_core/hooks/useLogout";
import { PassedExamShare } from "@/components/adoption/PassedExamShare";
/**
 * Student Performance Dashboard
 * Surfaces study progress, accuracy trends, topic strengths/weaknesses, and streak data
 */
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Redirect, useLocation, useSearch } from "wouter";
import { wastewaterStreamForProduct, wastewaterStudyHref } from "@shared/wastewaterPaths";
import { canadianPracticeHref, courseProvinceHref, dashboardExamResult, funnelProvince, individualCheckoutState, safeCurrentDestination, signInHref } from "@shared/funnelNavigation";
import { notifyIdentityChange } from "@shared/identityChange";
import SiteNav from "@/components/SiteNav";
import { mockStudyState } from "@shared/usMockFormat";
import { isSharedUSBank, withUSStudyContext } from "@shared/usStudyContext";
import { regionalWpiStudySearch } from "@/lib/courseNavigation";
import { useDashboardPosition } from "@/hooks/useDashboardPosition";
import StudyHomeCard from "@/components/StudyHomeCard";
import Quick10Button from "@/components/Quick10Button";
import { isQuick10Eligible, quick10Href } from "@/lib/nextStepHref";
import { ReviewButton } from "@/components/FeedbackModal";
import { SuggestionButton } from "@/components/FeatureSuggestion";
import GamesCard from "@/components/GamesCard";
import { TutorGuideMark } from "@/components/TutorGuideMark";
import "@/components/StudyWorkspace.css";
import { useId, useMemo, useRef, useState, useEffect } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { resolveCourseKey } from "@shared/courseRegistry";
import { TRADES, isWaterCourse, tradeForCourse, type TradeId } from "@shared/trades";
import { TRADE_ICONS } from "@/lib/tradeIcons";
import { hostnameFromAuthority, siteForHostname } from "@shared/sitePolicy";
import { EndedPassList } from "@/components/EndedPassList";
import { accessEndByCourse, endedPasses, passDate, passDaysLeft, usePassTerms } from "@/lib/passTerms";
import {
  BarChart3,
  AlertTriangle,
  RotateCcw,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Flame,
  Gauge,
  GraduationCap,
  ListChecks,
  Target,
} from "lucide-react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

/* ── Exam type labels (shared with Admin) ── */
const EXAM_TYPE_LABELS = (tr: ReturnType<typeof useT>) : Record<string, string> => ({
  "electrician-309a": tr("Red Seal Electrician", "Électricien, Sceau rouge"),
  "tx-journeyman-electrician": tr("Texas Electrician", "Électricien, Texas"),
  oit: tr("OIT Water", "OIT Eau potable"), "oit-ww": tr("OIT Wastewater", "OIT Eaux usées"),
  "class1-water": tr("Class 1 Water", "Classe 1 Eau potable"), "class2-water": tr("Class 2 Water", "Classe 2 Eau potable"),
  "class3-water": tr("Class 3 Water", "Classe 3 Eau potable"), "class4-water": tr("Class 4 Water", "Classe 4 Eau potable"),
  "class1-ww": tr("Class 1 WW", "Classe 1 EU"), "class2-ww": tr("Class 2 WW", "Classe 2 EU"),
  "class3-ww": tr("Class 3 WW", "Classe 3 EU"), "class4-ww": tr("Class 4 WW", "Classe 4 EU"),
  class1: tr("Class 1", "Classe 1"), wqa: "WQA",
  "wpi-class1-water": tr("WPI I Water", "WPI I Eau potable"), "wpi-class2-water": tr("WPI II Water", "WPI II Eau potable"),
  "wpi-class3-water": tr("WPI III Water", "WPI III Eau potable"), "wpi-class4-water": tr("WPI IV Water", "WPI IV Eau potable"),
  "wpi-class1-wastewater": tr("WPI I WW", "WPI I EU"), "wpi-class2-wastewater": tr("WPI II WW", "WPI II EU"),
  "wpi-class3-wastewater": tr("WPI III WW", "WPI III EU"), "wpi-class4-wastewater": tr("WPI IV WW", "WPI IV EU"),
  "wpi-class1-water-dist": "WPI I Dist", "wpi-class2-water-dist": "WPI II Dist",
  "wpi-class3-water-dist": "WPI III Dist", "wpi-class4-water-dist": "WPI IV Dist",
  "wpi-class1-water-coll": "WPI I Coll", "wpi-class2-water-coll": "WPI II Coll",
  "wpi-class3-water-coll": "WPI III Coll", "wpi-class4-water-coll": "WPI IV Coll",
});

/* ── Colors ── */
const BLUE = "#3B82F6";
const TEAL = "#14B8A6";
const AMBER = "#F59E0B";
const RED = "#EF4444";
const GREEN = "#22C55E";
const SLATE_700 = "#E2E8F0";
const SLATE_800 = "#F1F5F9";
const SLATE_900 = "#FFFFFF";

const DASHBOARD_RESPONSIVE_STYLES = `
  .dashboard-metrics-grid { display: grid; grid-template-columns: minmax(0, 1.8fr) repeat(2, minmax(0, 1fr)); gap: 14px; margin-bottom: 20px; }
  .dashboard-readiness { grid-row: span 2; }
  .dashboard-countdown { grid-column: span 2; }
  .dashboard-two-column { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 16px; }
  .dashboard-two-one { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 16px; margin-bottom: 16px; }
  .dashboard-action-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-bottom: 24px; }
  .dashboard-action-card { transition: transform 160ms ease, box-shadow 160ms ease; }
  .dashboard-action-card:hover { transform: translateY(-2px); box-shadow: 0 14px 28px rgba(15, 23, 42, 0.12); }
  .dashboard-section-title { display: flex; align-items: center; gap: 8px; }
  @media (max-width: 820px) {
    .dashboard-metrics-grid, .dashboard-action-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .dashboard-readiness { grid-column: span 2; grid-row: auto; }
    .dashboard-two-column, .dashboard-two-one { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 520px) {
    .dashboard-metrics-grid, .dashboard-action-grid { grid-template-columns: minmax(0, 1fr); }
    .dashboard-readiness, .dashboard-countdown { grid-column: auto; }
    .dashboard-mobile-actions { width: 100%; flex-wrap: wrap; }
    .dashboard-mobile-actions > a { flex: 1; text-align: center; }
  }
`;

export default function StudentDashboard() {
  const tr = useT();
  usePageMeta({
    title: tr("My Dashboard — Echelon Institute", "Mon tableau de bord — Echelon Institute"),
    description: tr("Track your study progress, accuracy trends, and exam readiness.", "Suivez vos progrès, l’évolution de votre taux de bonnes réponses et votre niveau de préparation à l’examen."),
    noindex: true
  });

  const auth = useAuth();
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const emailSession = email.data?.email ?? null;
  const owner = auth.user ? `user:${auth.user.id}` : emailSession ? `email:${emailSession}` : "guest";
  const checking = Boolean(auth.loading || auth.identityPending || email.isLoading || email.isFetching || email.fetchStatus === "paused");
  // The server uses OAuth in preference to the separate email session. An
  // email lookup failure cannot invalidate a successfully verified OAuth user.
  const failed = Boolean(auth.error || (!auth.user && email.isError));
  const search = useSearch();
  const params = new URLSearchParams(search);
  const result = dashboardExamResult(params);
  const resultLink = result ? JSON.stringify([params.get("course"), result]) : "";
  const [resultBinding, setResultBinding] = useState<{ link: string; owner: string; allowed: boolean }>();
  useEffect(() => {
    if (checking || failed || owner === "guest" || !resultLink) return;
    let cancelled = false;
    async function bindResult() {
      try {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
        const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        if (cancelled) return;
        const key = `echelon.dashboard.result-link:${resultLink}`;
        const existing = sessionStorage.getItem(key);
        if (!existing) sessionStorage.setItem(key, fingerprint);
        setResultBinding({ link: resultLink, owner, allowed: !existing || existing === fingerprint });
      } catch {
        if (!cancelled) setResultBinding({ link: resultLink, owner, allowed: false });
      }
    }
    void bindResult();
    return () => { cancelled = true; };
  }, [checking, failed, owner, resultLink]);
  const allowLinkedResult = Boolean(resultLink && resultBinding?.link === resultLink && resultBinding.owner === owner && resultBinding.allowed);
  const bindingPending = Boolean(resultLink && owner !== "guest" && (!resultBinding || resultBinding.link !== resultLink || resultBinding.owner !== owner));

  // Keep the navigation mounted during checks. Reset learner drafts only when
  // the account changes, never on an ordinary return to the same tab.
  return (
    <div className="learner-redesign learner-dashboard study-dashboard" style={{ fontFamily: "Sora, sans-serif", background: "#F8FAFC", minHeight: "100vh" }}>
      <style>{DASHBOARD_RESPONSIVE_STYLES}</style>
      <SiteNav currentPath="/dashboard" />
      <LearnerDashboard key={owner} user={auth.user} emailSession={emailSession}
        checking={checking || (!failed && bindingPending)} failed={failed} allowLinkedResult={allowLinkedResult} retry={() => { void auth.refresh(); void email.refetch(); }} />
    </div>
  );
}

function LearnerDashboard({ user, emailSession, checking, failed, allowLinkedResult, retry }: {
  user: ReturnType<typeof useAuth>["user"];
  emailSession: string | null;
  checking: boolean;
  failed: boolean;
  allowLinkedResult: boolean;
  retry: () => void;
}) {
  const tr = useT();
  const isAuthenticated = Boolean(user);
  const authResolved = !checking && !failed;
  // Scope the cache to this mount. Keep the tRPC keys intact for normal
  // invalidation, but never accept a late result from a previous learner.
  const scope = useId();
  const scoped = {
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryKeyHashFn: (key: readonly unknown[]) => JSON.stringify([scope, key]),
  } as const;
  const sendOtp = trpc.dashboardAuth.sendOtp.useMutation();
  const verifyOtp = trpc.dashboardAuth.verifyOtp.useMutation();
  const { logout: handleDashboardLogout, isPending: logoutPending } = useLogout();
  const utils = trpc.useUtils();
  const dashboardSearch = useSearch();
  const dashboardParams = new URLSearchParams(dashboardSearch);
  const requestedCourse = dashboardParams.get("course");
  const requestedResult = allowLinkedResult ? dashboardExamResult(dashboardParams) : null;
  const selectedCourseKey = requestedCourse ? resolveCourseKey(requestedCourse)?.courseKey : undefined;

  const dashboardView = requestedResult || (dashboardParams.getAll("view").length === 1 && dashboardParams.get("view") === "progress") ? "progress" : "study";
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpStep, setOtpStep] = useState<"email" | "code">("email");
  const [otpError, setOtpError] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  // FIX 8: Inline exam date picker state
  const [inlineExamDate, setInlineExamDate] = useState("");
  const [editingDate, setEditingDate] = useState(false);
  const [inlineDateSaving, setInlineDateSaving] = useState(false);
  // No result is chosen for the learner. Only a link they tapped ("I passed" in an email) sets one.
  const [outcomeResult, setOutcomeResult] = useState<"passed" | "failed" | "">(requestedResult ?? "");
  const [editedOutcomeDate, setEditedOutcomeDate] = useState<string>();
  const [savedOutcome, setSavedOutcome] = useState<{ courseKey: string; result: "passed" | "failed" }>();
  const [editId, setEditId] = useState<number>();
  const [editingOutcome, setEditingOutcome] = useState(false);
  const [prepRating, setPrepRating] = useState<number | undefined>();
  const [outcomeComment, setOutcomeComment] = useState("");
  const [, navigate] = useLocation();
  const setExamDateMutation = trpc.examDate.set.useMutation({
    onSuccess: () => {
      setInlineDateSaving(false);
      setEditingDate(false);
      utils.dashboard.examCountdown.invalidate();
      utils.examDate.get.invalidate();
    },
    onError: () => setInlineDateSaving(false),
  });

  // Pre-fill email from localStorage if available
  useEffect(() => {
    try {
      const stored = localStorage.getItem("echelon_subscription_email") ?? localStorage.getItem("echelon_trial_email") ?? "";
      if (stored) setOtpEmail(stored);
    } catch { /* ignore */ }
  }, []);

  // Determine if the user is authenticated via either OAuth or email OTP
  const signedIn = isAuthenticated || !!emailSession;
  const verified = authResolved && signedIn;
  // Multi-state passes track activity in their own workspace. Wait for the
  // default course before starting any quiz metrics or diagnostic requests.
  const studyFocus = trpc.dashboard.studyFocus.useQuery(undefined, { ...scoped, enabled: verified && !selectedCourseKey });
  const waitingForFocus = signedIn && !selectedCourseKey &&
    (studyFocus.isLoading || (!studyFocus.data && studyFocus.fetchStatus === "paused"));
  const focusedKey = selectedCourseKey ?? studyFocus.data?.courseKey;
  const available = trpc.quick10.courses.useQuery(undefined, {
    ...scoped, enabled: verified && !waitingForFocus && !wastewaterStreamForProduct(focusedKey),
  });
  const listReady = verified && !available.isError && !available.isLoading && !available.isFetching && available.fetchStatus !== "paused";
  const courses = listReady ? (available.data?.courses ?? []).filter(course => isQuick10Eligible(course.courseKey)) : [];
  const current = courses.find(course => course.courseKey === available.data?.currentCourseKey);
  const dashboardCourseKey = focusedKey ?? current?.courseKey ?? courses[0]?.courseKey;
  const pass = wastewaterStreamForProduct(dashboardCourseKey);
  const dashboardDestination = pass
    ? safeCurrentDestination(`${wastewaterStudyHref(pass)}?${dashboardSearch}`)
    : `/dashboard${dashboardSearch ? `?${dashboardSearch}` : ""}`;
  const hasAccess = verified && !waitingForFocus && !pass; // Standard quiz dashboard only
  const position = useDashboardPosition(
    hasAccess && courses.some(course => course.courseKey === dashboardCourseKey) ? dashboardCourseKey : undefined,
    dashboardSearch,
    user ? `user:${user.id}` : emailSession?.trim().toLowerCase(),
  );
  const displayName = (user ? user.name?.trim().split(/\s+/)[0] : emailSession?.split("@")[0]) || "Operator";

  const handleSendOtp = async () => {
    setOtpError("");
    try {
      await sendOtp.mutateAsync({ email: otpEmail.trim().toLowerCase(), locale: currentSiteLanguage() });
      setOtpStep("code");
      setOtpSent(true);
    } catch (e: any) {
      setOtpError(e.message ?? tr("Failed to send code. Please try again.", "Impossible d’envoyer le code. Veuillez réessayer."));
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError("");
    try {
      rememberLearnerSignIn(await verifyOtp.mutateAsync({ email: otpEmail.trim().toLowerCase(), code: otpCode.trim() }));
      notifyIdentityChange();
      await utils.dashboardAuth.me.invalidate();
      await utils.dashboard.overview.invalidate();
    } catch (e: any) {
      setOtpError(e.message ?? tr("Invalid code. Please try again.", "Code invalide. Veuillez réessayer."));
    }
  };

  const historyOptions = { ...scoped, enabled: hasAccess };
  // Without a chosen course the figures cover every course in the trade on screen, never two trades added together.
  // The course list decides the trade when nothing else does, so wait for it once instead of counting twice.
  const trade = tradeForCourse(dashboardCourseKey);
  const tradeOptions = { ...historyOptions, enabled: hasAccess && (!!focusedKey || !available.isLoading) };
  const inTrade = trade ? { trade } : undefined;
  const studyScope = selectedCourseKey ? { courseKey: selectedCourseKey } : inTrade;
  const overview = trpc.dashboard.overview.useQuery(studyScope, tradeOptions);
  // End dates of the learner's passes. The date sits beside the course, and a
  // pass that has ended is named with a renewal instead of a generic start screen.
  // Asked only once this dashboard is the one on screen, like its other figures.
  const { passes, openCourses, sharedCourses, checking: checkingPasses } = usePassTerms(signedIn && !waitingForFocus && !pass);
  const endedPassList = endedPasses(passes, openCourses);
  const accessEnds = accessEndByCourse(passes, sharedCourses);
  // The date line keeps its place while the account is rechecked on a return to this tab.
  const hadAccessLine = useRef(false);
  const dailyActivity = trpc.dashboard.dailyActivity.useQuery(inTrade, tradeOptions);
  const topicAccuracy = trpc.dashboard.topicAccuracy.useQuery(studyScope, tradeOptions);
  const courseBreakdown = trpc.dashboard.courseBreakdown.useQuery(inTrade, tradeOptions);
  const difficultyBreakdown = trpc.dashboard.difficultyBreakdown.useQuery(inTrade, tradeOptions);
  const recentSessions = trpc.dashboard.recentSessions.useQuery(studyScope, tradeOptions);
  const studyDay = localStudyDay(new Date());
  const examCountdown = trpc.dashboard.examCountdown.useQuery(
    dashboardCourseKey ? { courseKey: dashboardCourseKey, today: studyDay } : undefined,
    { ...scoped, enabled: hasAccess && !!dashboardCourseKey },
  );
  const revision = trpc.dashboard.revisionPlan.useQuery(
    { courseKey: dashboardCourseKey ?? "" },
    { ...scoped, enabled: hasAccess && !!dashboardCourseKey, staleTime: 0 },
  );
  const aiSessions = trpc.dashboard.aiSessionHistory.useQuery(inTrade, tradeOptions);
  const recommendedResources = trpc.dashboard.recommendedResources.useQuery(selectedCourseKey ? { courseKey: selectedCourseKey } : undefined, historyOptions);
  const readinessScore = trpc.dashboard.readinessScore.useQuery(selectedCourseKey ? { examType: selectedCourseKey } : undefined, historyOptions);
  // With no course there is no exam to report. Never file a result under a course the learner didn't choose.
  const outcomeCourseKey = dashboardCourseKey ?? "";
  const outcomeSaved = savedOutcome?.courseKey === outcomeCourseKey;
  const myExamOutcome = trpc.dashboard.myExamOutcome.useQuery(
    { courseKey: outcomeCourseKey },
    { ...historyOptions, enabled: hasAccess && !!outcomeCourseKey },
  );
  const canSharePass = outcomeSaved
    ? savedOutcome?.result === "passed"
    : !editingOutcome && !myExamOutcome.isFetching && !myExamOutcome.isError && myExamOutcome.data?.result === "passed";
  const reportExamOutcome = trpc.dashboard.reportExamOutcome.useMutation({
    onSuccess: (_, { courseKey, result }) => {
      setSavedOutcome({ courseKey, result });
      utils.dashboard.myExamOutcome.invalidate({ courseKey });
      utils.dashboard.pendingExamResult.invalidate();
    },
  });
  const pendingExamResult = trpc.dashboard.pendingExamResult.useQuery(undefined, historyOptions);
  const pendingDate = pendingExamResult.data?.courseKey === outcomeCourseKey ? pendingExamResult.data.examDate : undefined;
  // Older bookings fall outside the dashboard prompt window. Look up only a
  // result link's exact course, using the same verified identity as the server.
  const learnerEmail = (isAuthenticated ? user?.email : emailSession)?.trim().toLowerCase();
  const needsBooking = Boolean(authResolved && hasAccess && learnerEmail && requestedResult && selectedCourseKey
    && !pendingExamResult.isLoading && !pendingDate);
  const booking = trpc.examDate.get.useQuery(
    { email: learnerEmail ?? "", productKey: selectedCourseKey ?? "" },
    { ...scoped, enabled: needsBooking },
  );
  const bookedDate = needsBooking && !booking.isError && booking.data?.productKey === outcomeCourseKey
    ? booking.data.examDate.slice(0, 10)
    : undefined;
  const today = new Date().toISOString().slice(0, 10);
  const savedDate = pendingDate ?? bookedDate;
  // An empty string is an intentional edit. A late response must not replace it.
  const outcomeDate = editedOutcomeDate ?? (savedDate && savedDate < today ? savedDate : "");
  const sittings = myExamOutcome.data?.sittings ?? (myExamOutcome.data ? [myExamOutcome.data] : []);
  const dateInUse = Boolean(outcomeDate && sittings.some(row => row.examDate &&
    new Date(row.examDate).toISOString().slice(0, 10) === outcomeDate && row.id !== editId));
  const canSaveResult = Boolean(outcomeResult && outcomeDate && outcomeDate <= today && !dateInUse && !reportExamOutcome.isPending);
  function beginOutcomeEdit(row?: (typeof sittings)[number]) {
    setEditingOutcome(true);
    setEditId(row?.id);
    setOutcomeResult(row ? (row.result === "failed" ? "failed" : "passed") : "");
    setEditedOutcomeDate(row?.examDate ? new Date(row.examDate).toISOString().slice(0, 10) : "");
    setPrepRating(undefined);
    setOutcomeComment("");
    setSavedOutcome(undefined);
  }
  const accuracy = readinessScore.data?.accuracyByAttempt;
  const checkFirstAttempts = accuracy && readinessScore.data?.level === "exam_ready"
    && (accuracy.first.total < 10 || (accuracy.first.percent ?? 0) < 80);
  useEffect(() => {
    // A second course's prompt can open on the same dashboard without a remount.
    setEditingDate(false);
    setInlineExamDate("");
    setEditedOutcomeDate(undefined);
    setPrepRating(undefined);
    setOutcomeComment("");
    setSavedOutcome(undefined);
    setEditId(undefined);
    setEditingOutcome(Boolean(requestedResult));
    setOutcomeResult(requestedResult ?? "");
  }, [learnerEmail, outcomeCourseKey, requestedResult]);
  useEffect(() => {
    // The email opens an editable form. Only the Save Result button submits it.
    if (!requestedResult || !authResolved || !hasAccess) return;
    const timer = window.setTimeout(() => document.getElementById("exam-result")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => window.clearTimeout(timer);
  }, [requestedResult, selectedCourseKey, authResolved, hasAccess]);
  const openExamResult = (courseKey: string, result: "passed" | "failed") =>
    navigate(`/dashboard?course=${encodeURIComponent(courseKey)}&examResult=${result}`);
  const studyPlan = trpc.dashboard.studyPlan.useQuery(dashboardCourseKey ? { examType: dashboardCourseKey } : undefined, historyOptions);
  // Unscoped activation chooses the first registered entitlement. A mixed
  // account can have a signed pass there even while studying a normal quiz.
  const activation = trpc.activation.status.useQuery(
    dashboardCourseKey ? { courseKey: dashboardCourseKey } : undefined,
    { ...scoped, enabled: hasAccess && !!dashboardCourseKey },
  );

  /* ── Activity chart data (last 30 days) ── */
  const activityChartData = useMemo(() => {
    const raw = dailyActivity.data ?? [];
    // Fill in missing days for the last 30 days
    const days: { day: string; total: number; correct: number }[] = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const found = raw.find((r) => r.day === key);
      days.push({ day: key, total: found?.total ?? 0, correct: found?.correct ?? 0 });
    }
    return {
      labels: days.map((d) => {
        const date = new Date(d.day + "T12:00:00");
        return date.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
      }),
      datasets: [
        {
          label: tr("Quiz Questions Answered", "Questions de quiz auxquelles vous avez répondu"),
          data: days.map((d) => d.total),
          backgroundColor: BLUE + "99",
          borderColor: BLUE,
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: tr("Correct Quiz Answers", "Bonnes réponses aux quiz"),
          data: days.map((d) => d.correct),
          backgroundColor: GREEN + "99",
          borderColor: GREEN,
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    };
  }, [dailyActivity.data]);

  /* ── Topic accuracy chart ── */
  const topicChartData = useMemo(() => {
    const topics = topicAccuracy.data?.topics ?? [];
    const top12 = topics.slice(0, 12);
    return {
      labels: top12.map((t) => t.name.length > 20 ? t.name.slice(0, 18) + "…" : t.name),
      datasets: [
        {
          label: tr("Accuracy %", "Bonnes réponses %"),
          data: top12.map((t) => t.accuracy),
          backgroundColor: top12.map((t) =>
            t.status === "weak" ? RED + "CC" : t.status === "strong" ? GREEN + "CC" : BLUE + "99"
          ),
          borderColor: top12.map((t) =>
            t.status === "weak" ? RED : t.status === "strong" ? GREEN : BLUE
          ),
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    };
  }, [topicAccuracy.data]);

  /* ── Difficulty donut ── */
  const difficultyChartData = useMemo(() => {
    const data = difficultyBreakdown.data ?? [];
    const easy = data.find((d) => d.difficulty === "easy");
    const medium = data.find((d) => d.difficulty === "medium");
    const hard = data.find((d) => d.difficulty === "hard");
    return {
      labels: ["Easy", "Medium", "Hard"],
      datasets: [
        {
          data: [easy?.total ?? 0, medium?.total ?? 0, hard?.total ?? 0],
          backgroundColor: [GREEN + "CC", AMBER + "CC", RED + "CC"],
          borderColor: [GREEN, AMBER, RED],
          borderWidth: 2,
        },
      ],
    };
  }, [difficultyBreakdown.data]);

  /* ── Auth gate — MUST be before any early return to respect Rules of Hooks ── */
  useEffect(() => {
    if (authResolved && !signedIn) {
      window.location.replace(signInHref(dashboardDestination));
    }
  }, [authResolved, signedIn, dashboardDestination]);

  if (checking || failed || waitingForFocus) {
    return (
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "80px 24px", textAlign: "center", color: "#475569" }}>
        {failed && !checking ? <div role="alert">
          <p>{tr("We could not verify your sign-in.", "Nous n’avons pas pu vérifier votre connexion.")}</p>
          <button type="button" className="min-h-11 underline" onClick={retry}>{tr("Try again", "Réessayer")}</button>
        </div> : <div role="status">{tr("Loading your dashboard…", "Chargement de votre tableau de bord…")}</div>}
      </div>
    );
  }

  if (signedIn && pass) return <Redirect replace to={dashboardDestination} />;

  if (!authResolved || !signedIn) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
          <div style={{ textAlign: "center", color: "#475569", fontSize: 14 }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
            {tr("Redirecting to sign in…", "Redirection vers la page de connexion…")}
          </div>
      </div>
    );
  }

  const focusCourse = (dashboardCourseKey ? resolveCourseKey(dashboardCourseKey) : undefined)
    ?? (activation.data?.course.courseKey ? resolveCourseKey(activation.data.course.courseKey) : undefined);
  // A learner with no course yet still sees the operator dashboard.
  const tradeCourse = !!focusCourse && !isWaterCourse(focusCourse);
  // Someone with two trades switches between them, and sees one trade's courses at a time.
  const myTrades = TRADES.filter(item => courses.some(course => tradeForCourse(course.courseKey) === item.id));
  const switchTrades = myTrades.length > 1;
  const tradeCourses = switchTrades && trade ? courses.filter(course => tradeForCourse(course.courseKey) === trade) : courses;
  const tradeName = TRADES.find(item => item.id === trade)?.name;
  const courseInTrade = (id: TradeId) => available.data?.currentByTrade?.[id]
    ?? courses.find(course => tradeForCourse(course.courseKey) === id)?.courseKey;
  const regionalSearch = regionalWpiStudySearch(focusCourse, dashboardSearch);
  const hostRegion = siteForHostname(hostnameFromAuthority(globalThis.window?.location?.host))?.region;
  // Shared WPI banks can use the US question pool even without a state-specific mock.
  const sharedUSStudy = Boolean(focusCourse?.isActive && isSharedUSBank(focusCourse.questionBankKey) &&
    (individualCheckoutState(focusCourse.productKey, mockStudyState(dashboardSearch)) ||
     (!dashboardParams.has("province") && !dashboardParams.has("state") &&
      dashboardParams.getAll("country").length === 1 && dashboardParams.get("country") === "US")));
  // A switch is a new study context. Never copy another course’s result,
  // selected topic, token or arbitrary search parameters into it.
  const province = funnelProvince(dashboardParams.get("province"));
  function dashboardHref(view: "study" | "progress", key?: string) {
    const params = new URLSearchParams();
    if (key) params.set("course", key);
    if (view === "progress") params.set("view", "progress");
    const path = "/dashboard" + (params.size ? "?" + params : "");
    if (!key) return path;
    const course = resolveCourseKey(key);
    const changing = key !== focusCourse?.courseKey;
    const search = changing && course?.examFamily === "ontario" ? "" : dashboardSearch;
    if (changing && (course?.examFamily === "us-state" || course?.examFamily === "us-wpi")) {
      return courseProvinceHref(path, key, undefined, new URLSearchParams({country:"US", state: dashboardParams.get("state") ?? ""}).toString());
    }
    if (!changing && !province && !dashboardParams.has("country")) return path;
    const canadian = canadianPracticeHref(path, key, search);
    if (canadian) return canadian;
    return courseProvinceHref(path, key, changing && course?.examFamily === "ontario" ? "ON" : province, search);
  }
  function setDashboardView(view: "study" | "progress") {
    if (dashboardView !== view) navigate(dashboardHref(view, dashboardCourseKey));
  }
  function studyHref(path: string) {
    if (!focusCourse) return path;
    const [target] = path.split(/[?#]/, 1);
    if (target !== focusCourse.quizPath && target !== focusCourse.mockExamPath &&
        target !== `/activate/${encodeURIComponent(focusCourse.courseKey)}` && target !== "/account") return path;
    if (regionalSearch) return withUSStudyContext(path, focusCourse.courseKey, regionalSearch);
    if (target === focusCourse.quizPath || target === focusCourse.mockExamPath) {
      const canadian = canadianPracticeHref(path, focusCourse.courseKey, dashboardSearch);
      if (canadian) return canadian;
      if (sharedUSStudy && (target === focusCourse.quizPath || hostRegion === "CA")) {
        return withUSStudyContext(path, focusCourse.courseKey, dashboardSearch);
      }
    }
    if (province || focusCourse.examFamily === "us-state" || focusCourse.examFamily === "us-wpi") {
      return courseProvinceHref(path, focusCourse.courseKey, province, dashboardSearch);
    }
    return path;
  }
  // Topic totals are scoped only by selectedCourseKey, not the primary study
  // focus. Never attach an all-course topic aggregate to one course's quiz.
  const topicPracticeCourse = selectedCourseKey ? resolveCourseKey(selectedCourseKey) : undefined;
  const reviewTopic = new URLSearchParams(dashboardSearch).get("reviewTopic");
  const reviewed = selectedCourseKey && topicAccuracy.data?.topics.find(row => row.name === reviewTopic);
  const lesson = studyPlan.data?.recommendations.find(item => item.lesson)?.lesson;
  // A course is shown by its name. Newer courses have no entry in the short label list, and their internal key is not a name.
  const examLabel = (examType: string) => EXAM_TYPE_LABELS(tr)[examType] ?? resolveCourseKey(examType)?.shortName ?? examType;
  const focusAccessEnd = focusCourse ? accessEnds.get(focusCourse.courseKey) : undefined;
  if (!checkingPasses) hadAccessLine.current = Boolean(focusAccessEnd);
  // The offline pack is written for Canadian exams in metric units, so it is
  // not offered on the US site or beside a US course.
  const usStudy = hostRegion === "US" || sharedUSStudy
    || focusCourse?.provinceOrRegion === "united-states" || Boolean(regionalSearch);
  const upcoming = focusCourse && examCountdown.data?.examName === focusCourse.courseKey ? examCountdown.data : null;
  const focusedReview = focusCourse && revisionAction(tr, focusCourse.quizPath, revision.data ?? [], upcoming?.daysUntil);
  const nextRecommendation = focusedReview ?? studyPlan.data?.recommendations?.[0];
  const focusedWeakRecommendation = studyPlan.data?.recommendations.find(recommendation => recommendation.type === "weak_topic");
  const setupNeeded = Boolean(!focusedReview && focusCourse && activation.data && activation.data.status !== "completed");
  const resume = focusCourse && (upcoming?.daysUntil ?? 2) > 1 ? position : null;
  const primaryHref = resume && focusCourse
    ? studyHref(focusCourse.quizPath)
    : setupNeeded && focusCourse
      ? studyHref(`/activate/${encodeURIComponent(focusCourse.courseKey)}`)
      : studyHref(nextRecommendation?.actionHref ?? focusCourse?.quizPath ?? "/account");
  const stats = overview.data;
  const isLoading = overview.isLoading;
  return (
    <div className="study-dashboard-content" style={{ maxWidth: 1040, margin: "0 auto", padding: "28px 20px 100px" }}>

        <header className="dashboard-course-header">
          <div className="dashboard-greeting">
            <h1>{tr("Welcome back", "Bon retour")}{displayName ? `, ${displayName.split(" ")[0]}` : ""}</h1>
            <details className="dashboard-links"
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
              }}
              onKeyDown={event => {
                if (event.key === "Escape") {
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}>
              <summary>{tr("Shortcuts", "Raccourcis")}</summary>
              <div>
                <a href={studyHref("/account")}>{tr("My Courses", "Mes cours")}</a>
                {/* Operator training and training hours are for water operators. */}
                {!tradeCourse && <>
                  <a className="study-training-link" href="/continuing-education?view=learning">{tr("Operator Academy", "Académie des opérateurs")}</a>
                  <a className="study-training-link" href="/training-hours">{tr("My Training Hours", "Mes heures de formation")}</a>
                </>}
                <button type="button" onClick={handleDashboardLogout} disabled={logoutPending}>
                  {logoutPending ? tr("Signing out…", "Déconnexion en cours…") : tr("Log Out", "Se déconnecter")}
                </button>
              </div>
            </details>
          </div>
          {switchTrades && <div className="dashboard-trades" role="group" aria-label={tr("My trades", "Mes métiers")}>
            {myTrades.map(item => {
              const Icon = TRADE_ICONS[item.id];
              return <button key={item.id} type="button" aria-pressed={item.id === trade}
                onClick={() => { if (item.id !== trade) navigate(dashboardHref(dashboardView, courseInTrade(item.id))); }}>
                <Icon size={18} aria-hidden />{tr(item.name.en, item.name.fr)}
              </button>;
            })}
          </div>}
          <div className="dashboard-course-switch">
            <div>
              <label htmlFor="active-study-course">{tr("My course", "Mon cours")}</label>
              <select id="active-study-course" value={focusCourse?.courseKey ?? ""}
                disabled={!tradeCourses.some(c => c.courseKey !== focusCourse?.courseKey)}
                onChange={event => navigate(dashboardHref(dashboardView, event.currentTarget.value))}>
                {!tradeCourses.some(c => c.courseKey === focusCourse?.courseKey) &&
                  <option value={focusCourse?.courseKey ?? ""}>{focusCourse?.displayName ?? tr("My courses", "Mes cours")}</option>}
                {tradeCourses.map(c => <option key={c.courseKey} value={c.courseKey}>{c.displayName || c.shortName}</option>)}
              </select>
            </div>
            <nav className="workspace-view-tabs" aria-label={tr("Dashboard views", "Vues du tableau de bord")}>
              <button type="button" aria-pressed={dashboardView === "study"} onClick={() => setDashboardView("study")}>
                <BookOpen size={17} aria-hidden />{tr("Study", "Étudier")}
              </button>
              <button type="button" aria-label={tr("Quiz progress and tutor history", "Progression dans les quiz et historique du tuteur")}
                aria-pressed={dashboardView === "progress"} onClick={() => setDashboardView("progress")}>
                <BarChart3 size={17} aria-hidden />{tr("Progress", "Progression")}
              </button>
            </nav>
          </div>
          {focusCourse && focusAccessEnd && (
            <p style={{ color: passDaysLeft(focusAccessEnd) <= 30 ? "#B45309" : "#475569", fontSize: 13, fontWeight: 600, margin: "6px 0 0" }}>
              {focusCourse.shortName}: {tr(`access until ${passDate(focusAccessEnd)}`, `accès jusqu’au ${passDate(focusAccessEnd, true)}`)}
              {passDaysLeft(focusAccessEnd) <= 30 && tr(` · ${passDaysLeft(focusAccessEnd)} day${passDaysLeft(focusAccessEnd) === 1 ? "" : "s"} left`, ` · ${passDaysLeft(focusAccessEnd)} jour${passDaysLeft(focusAccessEnd) === 1 ? "" : "s"} restant${passDaysLeft(focusAccessEnd) === 1 ? "" : "s"}`)}
            </p>
          )}
          {checkingPasses && hadAccessLine.current && <p aria-hidden="true" style={{ fontSize: 13, margin: "6px 0 0" }}>&nbsp;</p>}
          {available.isError && <p role="alert">{tr("Your course list couldn’t load.", "Impossible de charger vos cours.")}{" "}
            <button type="button" className="workspace-text-link" onClick={() => void available.refetch()}>{tr("Retry", "Réessayer")}</button>
          </p>}
        </header>

        <EndedPassList passes={endedPassList} checking={checkingPasses} />
        {/* The offline set is water questions, so the electrician course leaves it out. */}
        {!usStudy && !tradeCourse && (!focusCourse?.isActive || dashboardView === "progress") &&
          <a className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-blue-800 underline underline-offset-4" href="/offline-practice/index.html">{tr("Save 32 free questions for offline study", "Enregistrer 32 questions gratuites pour étudier hors ligne")}</a>}
        {dashboardView === "study" && <>
        {activation.isLoading || studyPlan.isLoading ? <div role="status" style={{ padding: 28, marginBottom: 24 }}>{tr("Finding your next study step…", "Recherche de votre prochaine étape d’étude…")}</div> : <StudyHomeCard
          progress={resume}
          course={focusCourse?.displayName ?? tr("Your courses", "Vos cours")}
          title={setupNeeded ? tr("Build your study plan", "Créez votre plan d’étude") : nextRecommendation?.title ?? (focusCourse ? tr("Pick up your next study session", "Passez à votre prochaine séance d’étude") : tr("Choose your course", "Choisissez votre cours"))}
          description={setupNeeded ? tr("A short diagnostic can help focus your practice. If you want to get started straight away, try a Quick 10.", "Un court test diagnostique peut vous aider à cibler votre pratique. Si vous voulez commencer tout de suite, essayez une série de 10 questions rapides.") : nextRecommendation?.description ?? tr("Practise, review the explanation and keep building your understanding.", "Exercez-vous, revoyez l’explication et continuez d’approfondir vos connaissances.")}
          href={primaryHref}
          actionLabel={setupNeeded ? (activation.data?.status === "not_started" ? tr("Set up my plan", "Configurer mon plan") : tr("Continue setup", "Poursuivre la configuration")) : nextRecommendation?.action ?? (focusCourse ? tr("Continue studying", "Continuer à étudier") : tr("Choose a course", "Choisir un cours"))}
          weeklyGoal={activation.data?.profile?.weeklyQuestionGoal}
        />}
        {focusCourse?.isActive && <section className="study-launches" aria-labelledby="start-session-title">
          <h2 id="start-session-title">{tr("Start a session", "Commencer une séance")}</h2>
          <div>
            {isQuick10Eligible(focusCourse.courseKey) ?
              <Quick10Button scope={scope} enabled={hasAccess} activeCourse={focusCourse} search={dashboardSearch} /> :
              <a href={studyHref(`${focusCourse.quizPath}?mode=quick10`)}>{tr("Quick 10", "10 questions rapides")}</a>}
            {primaryHref !== studyHref(focusCourse.mockExamPath) && <a href={studyHref(focusCourse.mockExamPath)}><ClipboardCheck size={19} aria-hidden />{tr("Mock Exam", "Examen blanc")}</a>}
          </div>
          <details>
            <summary>{tr("More study tools", "Autres outils d’étude")}</summary>
            <div>
              <a href={studyHref(focusedWeakRecommendation?.actionHref ?? `${focusCourse.quizPath}?mode=standard`)}>{focusedWeakRecommendation ? tr("Review Weak Topics", "Revoir les sujets moins bien maîtrisés") : tr("Focused Practice", "Pratique ciblée")}</a>
              <a href={studyHref(`${focusCourse.quizPath}?mode=missed`)}>{tr("Review Missed", "Revoir les erreurs")}</a>
              {!usStudy && <a href="/offline-practice/index.html">{tr("Save 32 free questions for offline study", "Enregistrer 32 questions gratuites pour étudier hors ligne")}</a>}
            </div>
          </details>
        </section>}
        {hasAccess && focusCourse && <RevisionPlan
          key={focusCourse.courseKey + (upcoming?.examDate ?? "")}
          course={focusCourse} search={regionalSearch || dashboardSearch} topics={revision.data ?? []}
          days={upcoming?.daysUntil} misses={studyPlan.data?.totalMissed ?? 0}
          error={revision.isError} retry={() => { void revision.refetch(); }}
          editDate={learnerEmail && !examCountdown.isLoading && !examCountdown.isError ? () => {
            setInlineExamDate(upcoming?.examDate.slice(0, 10) ?? "");
            setEditingDate(true);
            setDashboardView("progress");
            requestAnimationFrame(() => document.getElementById("course-exam-date")?.focus());
          } : undefined}
        />}
        {hasAccess && reviewed && (
          <p className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950" role="status">
            <strong>{reviewed.name}</strong> · {reviewed.correct} of {reviewed.total} saved answers correct ({reviewed.accuracy}%) in {focusCourse?.shortName}.
          </p>
        )}
        {hasAccess && !setupNeeded && lesson && (
          <section aria-label="Recommended equipment lesson" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="min-w-0 flex-1 basis-64">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Equipment Lab · 5 min</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">{lesson.title} · {lesson.part}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">You answered {lesson.correct} of {lesson.total} correctly in {lesson.topic}. Inspect the highlighted part, try a quick check and practise this topic.</p>
            </div>
            <a className="inline-flex min-h-11 items-center rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900" href={withUSStudyContext(lesson.href, studyPlan.data?.examType, dashboardSearch)}>Open 3D lesson →</a>
          </section>
        )}
        {!tradeCourse && <a href="/community" className="mb-5 flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50 px-5 py-3 text-blue-900">
          <strong>{tr("Weekly crew challenge", "Défi de la semaine en équipe")}</strong>
          <span className="text-sm">{tr("Invite coworkers or recommend Teams", "Inviter des collègues ou recommander Teams")} →</span>
        </a>}
        {hasAccess && <GamesCard courseKey={focusCourse?.courseKey} courseName={focusCourse?.shortName} />}
        {(studyPlan.isError || activation.isError) && <p role="alert" style={{ color: "#9a3412", fontSize: 14 }}>{tr("Your personalized plan could not load. Your course is still available.", "Impossible de charger votre plan personnalisé. Votre cours est toujours accessible.")} <button type="button" className="workspace-text-link" onClick={() => { void studyPlan.refetch(); void activation.refetch(); }}>{tr("Retry plan", "Réessayer de charger le plan")}</button></p>}
        </>}

        {dashboardView === "progress" && <section aria-label={tr("Your progress", "Votre progression")}>
        {!selectedCourseKey && <div className="mb-3 text-sm text-slate-700">
          {switchTrades && tradeName
            ? tr(`Quiz totals and topics include all your ${tradeName.en.toLowerCase()} courses.`, `Les totaux et les sujets de quiz incluent tous vos cours du métier « ${tradeName.fr} ».`)
            : tr("Quiz totals and topics include all courses.", "Les totaux et les sujets de quiz incluent tous les cours.")}{" "}
          {focusCourse && <>
            {tr(`Readiness and exam date are for ${focusCourse.shortName}.`, `La préparation et la date d’examen concernent ${focusCourse.shortName}.`)}{" "}
            <a className="workspace-text-link" href={dashboardHref("progress", focusCourse.courseKey)}>
              {tr("Show only this course", "Afficher ce cours seulement")}
            </a>
          </>}
        </div>}
        <div className="dashboard-metrics-grid">

          {/* Readiness Score */}
          <div className="dashboard-readiness" style={{ background: "#fff", borderRadius: 16, padding: "20px 18px", border: "1px solid #E2E8F0" }}>
            <div style={{ color: "#5B6B82", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>{tr("Quiz-based Readiness Estimate", "Estimation du niveau de préparation selon les quiz")}</div>
            {readinessScore.isLoading ? (
              <Skeleton height={80} />
            ) : !readinessScore.data ? (
              <div style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.5 }}>{tr("Answer questions to unlock your readiness score.", "Répondez à des questions pour débloquer votre score de préparation.")}</div>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  {/* Ring */}
                  <svg className="shrink-0" width="64" height="64" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="26" fill="none" stroke="#E2E8F0" strokeWidth="7" />
                    <circle
                      cx="32" cy="32" r="26" fill="none"
                      stroke={readinessScore.data.score >= 80 ? "#16764F" : readinessScore.data.score >= 60 ? "#08786F" : "#BE303D"}
                      strokeWidth="7"
                      strokeDasharray={`${(readinessScore.data.score / 100) * 163.4} 163.4`}
                      strokeLinecap="round"
                      transform="rotate(-90 32 32)"
                    />
                    <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="900" fontFamily="Sora,sans-serif"
                      fill={readinessScore.data.score >= 80 ? "#16764F" : readinessScore.data.score >= 60 ? "#08786F" : "#BE303D"}>
                      {readinessScore.data.score}%
                    </text>
                  </svg>
                  <div>
                    <div style={{ color: "#0F172A", fontSize: 13, fontWeight: 800, lineHeight: 1.2 }}>
                      {checkFirstAttempts ? tr("Check first attempts", "Vérifiez les premiers essais") : readinessScore.data.label}
                    </div>
                    <div style={{ color: "#5B6B82", fontSize: 12, marginTop: 4, lineHeight: 1.4 }}>{checkFirstAttempts ? tr("Check your understanding on unfamiliar questions before relying on repeat scores.", "Vérifiez votre compréhension sur de nouvelles questions avant de vous fier aux reprises.") : readinessScore.data.nextAction}</div>
                    <div title={tr("A study benchmark, not an official exam score or a guarantee of passing.", "Un repère d’étude, et non un score officiel à l’examen ni une garantie de réussite.")} style={{ color: "#5B6B82", fontSize: 12, marginTop: 4, lineHeight: 1.4, cursor: "help" }}>{tr("Study benchmark · not an official score or guarantee.", "Repère d’étude · ni un score officiel ni une garantie.")}</div>
                  </div>
                </div>
                {accuracy && <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-700">
                  <p className="mb-2 font-semibold">{tr("Accuracy · Last 30 days", "Précision · 30 derniers jours")}</p>
                  <dl className="space-y-1.5">
                    {([["first", tr("First attempts", "Premiers essais")], ["repeat", tr("Repeat attempts", "Reprises")]] as const).map(([key, title]) => (
                      <div key={key} className="flex flex-wrap justify-between gap-x-2">
                        <dt>{title}</dt>
                        <dd className="font-semibold tabular-nums">{accuracy[key].percent === null ? tr("No answers", "Aucune réponse") : `${accuracy[key].percent}% · ${accuracy[key].correct}/${accuracy[key].total}`}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-2 leading-relaxed">{tr("Your first saved answer to each question counts as a first attempt, even if you review it later.", "La première réponse enregistrée pour chaque question compte comme premier essai, même si vous la révisez ensuite.")}</p>
                  {readinessScore.data.courseKey && isQuick10Eligible(readinessScore.data.courseKey) &&
                    <a className="mt-1 inline-flex min-h-11 items-center font-semibold text-blue-800 underline underline-offset-2" href={quick10Href(readinessScore.data.courseKey, dashboardSearch, "new")}>{tr("Try up to 10 unanswered questions", "Essayer jusqu’à 10 questions sans réponse")} →</a>}
                </div>}
              </>
            )}
          </div>

          {/* Questions Answered */}
          <div style={{ background: "#fff", borderRadius: 16, padding: "20px 18px", border: "1px solid #E2E8F0" }}>
            <div style={{ color: "#5B6B82", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>{tr("Quiz Questions Answered", "Questions de quiz auxquelles vous avez répondu")}</div>
            {isLoading ? <Skeleton height={50} /> : (
              <>
                <div style={{ color: "#1757B8", fontSize: 34, fontWeight: 900, fontFamily: "Sora,sans-serif", lineHeight: 1 }}>{stats?.totalAttempts ?? 0}</div>
                <div style={{ color: "#5B6B82", fontSize: 12, marginTop: 6, display: "flex", alignItems: "center", gap: 5 }}>
                  {tr(`Study streak · ${stats?.currentStreak ?? 0} ${stats?.currentStreak === 1 ? "day" : "days"}`, `Série d’étude · ${stats?.currentStreak ?? 0} ${stats?.currentStreak === 1 ? "jour" : "jours"}`)} <Flame size={13} color="#995306" aria-hidden="true" />
                </div>
              </>
            )}
          </div>

          {/* Overall Accuracy */}
          <div style={{ background: "#fff", borderRadius: 16, padding: "20px 18px", border: "1px solid #E2E8F0" }}>
            <div style={{ color: "#5B6B82", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>{tr("Quiz Accuracy", "Taux de bonnes réponses aux quiz")}</div>
            {isLoading ? <Skeleton height={50} /> : (
              <>
                <div style={{
                  fontSize: 34, fontWeight: 900, fontFamily: "Sora,sans-serif", lineHeight: 1,
                  color: (stats?.overallAccuracy ?? 0) >= 70 ? "#16764F" : (stats?.overallAccuracy ?? 0) >= 50 ? "#995306" : "#BE303D",
                }}>
                  {stats?.overallAccuracy ?? 0}%
                </div>
                <div style={{ color: "#5B6B82", fontSize: 12, marginTop: 6 }}>
                  {stats?.totalSessions ?? 0} {selectedCourseKey ? tr("quiz answer sessions", "séances de quiz") : tr("recorded profile sessions", "séances du profil")}
                </div>
              </>
            )}
          </div>

          {/* Exam Countdown */}
          <div className="dashboard-countdown" style={{ background: "#fff", borderRadius: 16, padding: "20px 18px", border: "1px solid #E2E8F0" }}>
            <div style={{ color: "#5B6B82", fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>{tr("Exam Countdown", "Compte à rebours avant l’examen")}</div>
            {examCountdown.isLoading ? (
              <Skeleton height={80} />
            ) : examCountdown.isError ? (
              <button type="button" className="workspace-text-link" onClick={() => void examCountdown.refetch()}>{tr("Retry exam date", "Réessayer de charger la date")}</button>
            ) : !focusCourse || !learnerEmail ? (
              <a href={studyHref("/account")} className="workspace-text-link">{tr("Check your course and account email", "Vérifiez votre cours et le courriel du compte")}</a>
            ) : !examCountdown.data || editingDate ? (
              <div>
                <label htmlFor="course-exam-date" className="mb-2 block text-sm font-semibold text-slate-800">{tr("Exam date", "Date d’examen")} · {focusCourse.shortName}</label>
                <input
                  id="course-exam-date" className="scroll-mt-28"
                  type="date"
                  value={inlineExamDate}
                  min={studyDay}
                  onChange={e => setInlineExamDate(e.target.value)}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1.5px solid #E2E8F0", fontSize: 13, color: "#0F172A", fontFamily: "inherit", marginBottom: 8, boxSizing: "border-box" }}
                />
                <button
                  onClick={() => {
                    if (!inlineExamDate || inlineExamDate < studyDay) return;
                    setInlineDateSaving(true);
                    setExamDateMutation.mutate({ email: learnerEmail, productKey: focusCourse.courseKey, examDate: inlineExamDate });
                  }}
                  disabled={!inlineExamDate || inlineExamDate < studyDay || inlineDateSaving}
                  style={{ width: "100%", padding: "8px", borderRadius: 8, border: "none", background: inlineExamDate ? "#1757B8" : "#E2E8F0", color: inlineExamDate ? "#fff" : "#94A3B8", fontSize: 12, fontWeight: 700, cursor: inlineExamDate ? "pointer" : "not-allowed", fontFamily: "inherit" }}
                >
                  {inlineDateSaving ? tr("Saving…", "Enregistrement…") : tr("Set Exam Date", "Fixer la date d’examen")}
                </button>
                {setExamDateMutation.isError && <p role="alert" className="mt-2 text-sm text-red-800">{tr("Could not save the exam date. Try again.", "Impossible d’enregistrer la date. Réessayez.")}</p>}
                {upcoming && <button type="button" disabled={inlineDateSaving} className="mt-2 min-h-11 text-blue-800 underline" onClick={() => setEditingDate(false)}>{tr("Cancel", "Annuler")}</button>}
              </div>
            ) : (
              <>
                <div style={{ color: "#0F172A", fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
                  {EXAM_TYPE_LABELS(tr)[examCountdown.data.examName] ?? examCountdown.data.examName}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
                  <span style={{
                    fontSize: 32, fontWeight: 900, fontFamily: "Sora,sans-serif", lineHeight: 1,
                    color: examCountdown.data.daysUntil <= 7 ? "#BE303D" : examCountdown.data.daysUntil <= 14 ? "#995306" : "#08786F",
                  }}>
                    {examCountdown.data.daysUntil}
                  </span>
                  <span style={{ color: "#5B6B82", fontSize: 12, fontWeight: 600 }}>{tr("days left", "jours restants")}</span>
                </div>
                {examCountdown.data.daysUntil > 1 && <div style={{
                  display: "inline-block", padding: "3px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700,
                  background: examCountdown.data.paceStatus === "on_track" ? "#16764F20" : examCountdown.data.paceStatus === "needs_more" ? "#99530620" : "#BE303D20",
                  color: examCountdown.data.paceStatus === "on_track" ? "#16764F" : examCountdown.data.paceStatus === "needs_more" ? "#995306" : "#BE303D",
                }}>
                  {examCountdown.data.paceStatus === "on_track" ? tr("On Track", "En bonne voie") : examCountdown.data.paceStatus === "needs_more" ? tr("Needs More", "Pratique supplémentaire requise") : tr("Falling Behind", "En retard")}
                </div>}
              </>
            )}
          </div>
        </div>

        </section>}
        {dashboardView === "progress" && <details style={{ color: "#475569", fontSize: 13, lineHeight: 1.6, margin: "12px 0 20px" }}>
          <summary style={{ cursor: "pointer", padding: "12px 0", fontWeight: 600 }}>{tr("These numbers come from your quiz answers. How they are counted", "Ces chiffres proviennent de vos réponses aux quiz. Comment ils sont calculés")}</summary>
          {tr("Question totals, accuracy, daily activity and recent answer sessions cover quiz answers only. Saved tutor sessions are listed separately. The study streak and profile session count may include other recorded study tools. Game observations are tracked separately and are not added to quiz accuracy or readiness.", "Le nombre total de questions, le taux de bonnes réponses, l’activité quotidienne et les séances de réponses récentes portent uniquement sur les réponses aux quiz. Les séances enregistrées avec le tuteur sont présentées séparément. La série de jours d’étude consécutifs et le nombre de séances du profil peuvent inclure l’utilisation enregistrée d’autres outils d’étude. Les observations de jeu sont suivies séparément et ne sont pas prises en compte dans le taux de bonnes réponses aux quiz ni dans le niveau de préparation.")}
        </details>}
        {pendingExamResult.data && !outcomeSaved && <section aria-labelledby="exam-followup-title" style={{ background: "#F0FDFA", border: "1px solid #99F6E4", borderRadius: 14, padding: "16px 18px", marginBottom: 20 }}>
          <h2 id="exam-followup-title" style={{ color: "#0F172A", fontSize: 16, fontWeight: 850, margin: 0 }}>{tr(`How did your ${pendingExamResult.data.courseName} exam go?`, `Comment s’est passé votre examen ${pendingExamResult.data.courseName}?`)}</h2>
          <p style={{ color: "#475569", fontSize: 13, lineHeight: 1.55, margin: "6px 0 12px" }}>{tr("Your result helps us improve the preparation for the next operators, pass or not.", "Votre résultat nous aide à améliorer la préparation pour les prochains opérateurs, que vous ayez réussi ou non.")}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => openExamResult(pendingExamResult.data!.courseKey, "passed")} style={{ padding: "9px 14px", border: 0, borderRadius: 8, background: "#0F766E", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>{tr("I passed", "J’ai réussi")}</button>
            <button type="button" onClick={() => openExamResult(pendingExamResult.data!.courseKey, "failed")} style={{ padding: "9px 14px", border: "1.5px solid #0F172A", borderRadius: 8, background: "#fff", color: "#0F172A", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>{tr("I didn't pass this time", "Je n’ai pas réussi cette fois")}</button>
          </div>
        </section>}
        {dashboardView === "study" && <details className="study-loop-details"><summary>{tr("How your study plan works", "Fonctionnement de votre plan d’étude")}</summary>
        {studyPlan.data && (() => {
          const hasDiagnostic = Boolean(activation.data?.diagnostic);
          const hasBaseline = hasDiagnostic || studyPlan.data.hasData;
          const hasMock = Boolean(studyPlan.data.latestMock);
          const courseKey = studyPlan.data.examType ?? selectedCourseKey;
          const activationHref = courseKey ? `/activate/${courseKey}` : focusCourse?.quizPath ?? "/account";
          const quizHref = focusCourse?.quizPath ?? "/account";
          const mockHref = focusCourse?.mockExamPath ?? "/account";
          const steps = [
            { number: "01", title: tr("Set a baseline", "Établir un niveau de départ"), detail: hasDiagnostic ? tr("Diagnostic complete. Your plan now uses your real topic results.", "Test diagnostique terminé. Votre plan tient maintenant compte de vos résultats réels par sujet.") : hasBaseline ? tr("You already have study data. A diagnostic can sharpen your starting point.", "Vous avez déjà des données d’étude. Un test diagnostique peut préciser votre niveau de départ.") : tr("Take the short diagnostic before choosing what to study.", "Passez le court test diagnostique avant de choisir quoi étudier."), href: hasBaseline ? quizHref : activationHref, action: hasDiagnostic ? tr("View plan", "Voir le plan") : hasBaseline ? tr("Continue practice", "Poursuivre la pratique") : tr("Take diagnostic", "Passer le test diagnostique"), state: hasBaseline ? "complete" : "current" },
            { number: "02", title: tr("Run a focused block", "Faire une séance ciblée"), detail: studyPlan.data.totalMissed > 0 ? `${studyPlan.data.totalMissed} missed question${studyPlan.data.totalMissed === 1 ? " is" : "s are"} ready to retry in this course.` : tr("Practice the next priority topic, then review what you miss.", "Exercez-vous sur le prochain sujet prioritaire, puis revoyez vos erreurs."), href: `${quizHref}?mode=${studyPlan.data.totalMissed > 0 ? "missed" : "standard"}`, action: tr("Practice now", "S’exercer maintenant"), state: hasBaseline && !hasMock ? "current" : hasBaseline ? "complete" : "upcoming" },
            { number: "03", title: tr("Validate with a mock", "Valider avec un examen blanc"), detail: hasMock ? `Latest mock: ${Math.round((studyPlan.data.latestMock!.score / studyPlan.data.latestMock!.total) * 100)}%. Use it to decide what to revisit.` : tr("When you have enough practice data, use a timed mock to pressure-test the plan.", "Quand vous aurez assez de données de pratique, faites un examen blanc chronométré pour mettre le plan à l’épreuve sous pression."), href: mockHref, action: hasMock ? tr("Retake mock", "Refaire l’examen blanc") : tr("Start mock", "Commencer l’examen blanc"), state: hasMock ? "complete" : hasBaseline ? "current" : "upcoming" },
            { number: "04", title: tr("Check what stuck", "Vérifiez vos acquis"),
              detail: focusedReview?.description ?? tr("After an error, try a different question on the same topic three days later when one is available.", "Après une erreur, essayez une autre question sur le même sujet trois jours plus tard si possible."),
              href: focusedReview?.actionHref ?? quizHref,
              action: focusedReview?.action ?? tr("Continue practice", "Poursuivre la pratique"),
              state: focusedReview ? "current" : hasMock ? "complete" : "upcoming" },
          ] as const;
          return (
            <section aria-label={tr("Your repeatable study loop", "Votre cycle d’étude à répéter")} style={{ background: "#F8FAFC", border: "1px solid #DCE7F5", borderRadius: 14, padding: "18px", marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start", flexWrap: "wrap", marginBottom: 14 }}>
                <div>
                  <div style={{ color: "#0F172A", fontSize: 15, fontWeight: 850 }}>{tr("Your repeatable study loop", "Votre cycle d’étude à répéter")}</div>
                  <p style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.5, margin: "4px 0 0" }}>{tr("Baseline → targeted practice → mock → review. Each pass gives you a clearer next block.", "Évaluation initiale → pratique ciblée → examen blanc → révision. Chaque cycle vous aide à mieux définir votre prochain bloc d’étude.")}</p>
                </div>
                <span style={{ color: "#0F766E", background: "#CCFBF1", borderRadius: 999, padding: "5px 9px", fontSize: 12, fontWeight: 800 }}>{tr("Course-focused", "Axé sur le cours")}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                {steps.map((step) => {
                  const palette = step.state === "complete"
                    ? { bg: "#F0FDFA", line: "#99F6E4", accent: "#0F766E", label: "Complete" }
                    : step.state === "current"
                      ? { bg: "#EFF6FF", line: "#BFDBFE", accent: "#1D4ED8", label: tr("Current step", "Étape actuelle") }
                      : { bg: "#FFFFFF", line: "#E2E8F0", accent: "#64748B", label: tr("Up next", "À venir") };
                  return (
                    <div key={step.number} style={{ background: palette.bg, border: `1px solid ${palette.line}`, borderRadius: 11, padding: "13px", minHeight: 150, display: "flex", flexDirection: "column" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 9 }}>
                        <span style={{ color: palette.accent, fontSize: 12, fontWeight: 900, letterSpacing: "0.08em" }}>{step.number}</span>
                        <span style={{ color: palette.accent, fontSize: 12, fontWeight: 750 }}>{palette.label}</span>
                      </div>
                      <div style={{ color: "#0F172A", fontSize: 13, fontWeight: 850, marginBottom: 5 }}>{step.title}</div>
                      <p style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.45, margin: "0 0 12px" }}>{step.detail}</p>
                      <a href={studyHref(step.href)} style={{ marginTop: "auto", color: palette.accent, fontSize: 12, fontWeight: 800, textDecoration: "none" }}>{step.action} →</a>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

        </details>}
        {dashboardView === "progress" && !!outcomeCourseKey && <>
        <div style={{
          background: "#fff", border: "1px solid #E2E8F0", borderRadius: 14,
          padding: "16px 18px", marginBottom: 20,
        }}>
          <div id="exam-result" style={{ color: "#0F172A", fontSize: 14, fontWeight: 850, scrollMarginTop: 80 }}>{tr("Did you write your official exam?", "Avez-vous passé votre examen officiel?")}</div>
          <p style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.55, margin: "5px 0 12px" }}>
            {tr(`Share a pass or fail result for ${resolveCourseKey(outcomeCourseKey)?.shortName ?? outcomeCourseKey}. This helps us test whether the readiness score reflects real outcomes. You can update the result later.`, `Indiquez si vous avez réussi ou non l’examen ${resolveCourseKey(outcomeCourseKey)?.shortName ?? outcomeCourseKey}. Cela nous aide à vérifier si le score de préparation reflète les vrais résultats. Vous pourrez modifier le résultat plus tard.`)}
          </p>
          {myExamOutcome.data && !outcomeSaved && !editingOutcome ? (
            <div className="space-y-2 text-sm">
              {sittings.map(row => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-semibold text-slate-800">
                    {row.result === "passed" ? tr("Passed", "Réussite") : tr("Did not pass", "Échec")} · {row.examDate ? new Date(row.examDate).toISOString().slice(0, 10) : tr("Date not recorded", "Date inconnue")}
                  </span>
                  <button type="button" onClick={() => beginOutcomeEdit(row)} className="min-h-11 px-2 font-semibold text-blue-800 underline underline-offset-2">{tr("Update", "Mettre à jour")}</button>
                </div>
              ))}
              <button type="button" onClick={() => beginOutcomeEdit()} className="min-h-11 rounded-lg border border-blue-200 bg-blue-50 px-3 font-semibold text-blue-900">{tr("Record another sitting", "Enregistrer un autre examen")}</button>
            </div>
          ) : outcomeSaved ? (
            <div style={{ color: "#15803D", fontSize: 12, fontWeight: 750 }}>{tr("Thank you—your official result was saved.", "Merci—votre résultat officiel a été enregistré.")}
              <button type="button" className="ml-2 min-h-11 text-blue-800 underline underline-offset-2" onClick={() => { setSavedOutcome(undefined); setEditingOutcome(false); }}>{tr("View saved results", "Voir les résultats enregistrés")}</button></div>
          ) : (
            <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
              <label style={{ color: "#475569", fontSize: 12, fontWeight: 700 }}>
                {tr("Result", "Résultat")}
                <select value={outcomeResult} onChange={event => setOutcomeResult(event.target.value as "passed" | "failed" | "")} style={{ display: "block", marginTop: 4, padding: "8px 10px", border: "1px solid #CBD5E1", borderRadius: 8, background: "#fff" }}>
                  {outcomeResult === "" && <option value="">{tr("Choose a result", "Choisir un résultat")}</option>}
                  <option value="passed">{tr("Passed", "Réussite")}</option>
                  <option value="failed">{tr("Did not pass", "Échec")}</option>
                </select>
              </label>
              <label style={{ color: "#475569", fontSize: 12, fontWeight: 700 }}>
                {tr("Official exam date", "Date de l’examen officiel")}
                <input type="date" max={today} value={outcomeDate} onChange={event => setEditedOutcomeDate(event.target.value)} style={{ display: "block", marginTop: 4, padding: "8px 10px", border: "1px solid #CBD5E1", borderRadius: 8 }} />
              </label>
              <label style={{ color: "#475569", fontSize: 12, fontWeight: 700 }}>
                {tr("How well did Echelon prepare you? (optional)", "Echelon vous a-t-il bien préparé? (facultatif)")}
                <select value={prepRating ?? ""} onChange={event => setPrepRating(event.target.value ? Number(event.target.value) : undefined)} style={{ display: "block", marginTop: 4, padding: "8px 10px", border: "1px solid #CBD5E1", borderRadius: 8 }}>
                  <option value="">{tr("Choose a rating", "Choisir une note")}</option>
                  <option value="5">{tr("5 - Very well", "5 - Très bien")}</option>
                  <option value="4">{tr("4 - Well", "4 - Bien")}</option>
                  <option value="3">{tr("3 - Somewhat", "3 - Moyennement")}</option>
                  <option value="2">{tr("2 - Not much", "2 - Peu")}</option>
                  <option value="1">{tr("1 - Not at all", "1 - Pas du tout")}</option>
                </select>
              </label>
              {prepRating !== undefined && <label style={{ color: "#475569", fontSize: 12, fontWeight: 700, flexBasis: "100%" }}>
                {tr("Anything we should add or change? Topics that were on the exam, what helped most (optional)", "Que devrions-nous ajouter ou changer? Sujets vus à l’examen, ce qui vous a le plus aidé (facultatif)")}
                <textarea value={outcomeComment} maxLength={1000} rows={3} onChange={event => setOutcomeComment(event.target.value)} style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #CBD5E1", borderRadius: 8, fontFamily: "inherit", fontSize: 13, boxSizing: "border-box" }} />
              </label>}
              <button
                type="button"
                disabled={!canSaveResult}
                onClick={() => {
                  if (!outcomeResult) return;
                  reportExamOutcome.mutate({
                    courseKey: outcomeCourseKey,
                    result: outcomeResult,
                    examDate: outcomeDate,
                    editId,
                    prepRating,
                    comment: prepRating !== undefined && outcomeComment.trim() ? outcomeComment.trim() : undefined,
                  });
                }}
                style={{ padding: "9px 14px", border: 0, borderRadius: 8, background: canSaveResult ? "#0F766E" : "#CBD5E1", color: "#fff", fontSize: 12, fontWeight: 800, cursor: canSaveResult ? "pointer" : "not-allowed" }}
              >
                {reportExamOutcome.isPending ? tr("Saving…", "Enregistrement…") : tr("Save Result", "Enregistrer le résultat")}
              </button>
              {sittings.length > 0 && <button type="button" className="min-h-11 px-2 text-sm font-semibold text-blue-800 underline" disabled={reportExamOutcome.isPending} onClick={() => setEditingOutcome(false)}>{tr("Back to results", "Retour aux résultats")}</button>}
              {dateInUse && <span role="alert" className="text-xs text-amber-800">{tr("That date already has a result. Go back to results and choose Update.", "Un résultat existe déjà pour cette date. Retournez aux résultats et sélectionnez Mettre à jour.")}</span>}
              {reportExamOutcome.error && <span style={{ color: "#B91C1C", fontSize: 12 }}>{reportExamOutcome.error.message}</span>}
            </div>
          )}
          {canSharePass && <PassedExamShare />}
        </div>

        </>}
        {dashboardView === "progress" && <section aria-label={tr("Study activity and history", "Activité et historique d’étude")}>
        {/* ═══════════════════════════════════════════════════
            BOTTOM SECTION: Performance · Topics · AI Tutor · Flashcards
        ═══════════════════════════════════════════════════ */}

        <p className="mb-3 text-sm text-slate-600">{switchTrades && tradeName
          ? tr(`Daily activity, difficulty and tutor history include all your ${tradeName.en.toLowerCase()} courses.`, `L’activité quotidienne, les niveaux de difficulté et l’historique du tuteur incluent tous vos cours du métier « ${tradeName.fr} ».`)
          : tr("Daily activity, difficulty and tutor history include all courses.", "L’activité quotidienne, les niveaux de difficulté et l’historique du tuteur incluent tous les cours.")}</p>
        <div className="dashboard-two-column">

          {/* Daily Activity */}
          <Section title={<><CalendarDays size={17} color="#2563EB" />{tr("Quiz Question Activity (Last 30 Days)", "Activité liée aux questions de quiz (30 derniers jours)")}</>} style={{ margin: 0 }}>
            {dailyActivity.isLoading ? (
              <Skeleton height={200} />
            ) : (dailyActivity.data?.length ?? 0) === 0 ? (
              <EmptyState text={tr("No quiz answers recorded in this view. Games and other study tools are tracked separately.", "Aucune réponse aux questionnaires enregistrée dans cette vue. Les jeux et les autres outils d’étude font l’objet d’un suivi distinct.")} />
            ) : (
              <div style={{ height: 200 }}>
                <Bar
                  data={activityChartData}
                  options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: true, position: "top", labels: { color: "#5B6B82", font: { size: 10, family: "Sora" } } } },
                    scales: {
                      x: { ticks: { color: "#5B6B82", font: { size: 9 }, maxRotation: 45 }, grid: { display: false } },
                      y: { ticks: { color: "#5B6B82", font: { size: 10 }, stepSize: 5 }, grid: { color: "#F1F5F9" }, beginAtZero: true },
                    },
                  }}
                />
              </div>
            )}
          </Section>

          {/* Topic Accuracy */}
          <Section title={<><BarChart3 size={17} color="#0F766E" />{tr("Quiz Topic Accuracy", "Taux de bonnes réponses aux quiz par sujet")}</>} style={{ margin: 0 }}>
            {topicAccuracy.isLoading ? (
              <Skeleton height={200} />
            ) : (topicAccuracy.data?.topics.length ?? 0) === 0 ? (
              <EmptyState text={tr("No topic data yet. Answer some quiz questions to see your strengths and weaknesses.", "Aucune donnée par sujet pour le moment. Répondez à quelques questions de questionnaire pour connaître vos forces et vos faiblesses.")} />
            ) : (
              <div style={{ height: 200 }}>
                <Bar
                  data={topicChartData}
                  options={{
                    indexAxis: "y" as const,
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { min: 0, max: 100, ticks: { color: "#5B6B82", font: { size: 10 } }, grid: { color: "#F1F5F9" } },
                      y: { ticks: { color: "#5B6B82", font: { size: 10 } }, grid: { display: false } },
                    },
                  }}
                />
              </div>
            )}
          </Section>
        </div>

        {/* Row 2: Weak Focus Areas + Difficulty Split */}
        <div className="dashboard-two-one">

          {/* Weak Focus Areas */}
          <Section title={<><AlertTriangle size={17} color="#DC2626" />{tr("Focus Areas", "Sujets à prioriser")}</>} style={{ margin: 0 }}>
            {topicAccuracy.isLoading ? (
              <Skeleton height={120} />
            ) : (() => {
              const weak = (topicAccuracy.data?.topics ?? []).filter((t: any) => t.status === "weak").slice(0, 4);
              return weak.length === 0 ? (
                <EmptyState text={tr("No focus topics identified yet. More practice will help build a clearer picture.", "Aucun sujet à cibler pour le moment. Davantage de pratique permettra de mieux cerner vos besoins.")} />
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                  {weak.map((t: any, i: number) => {
                    const acc = t.accuracy;
                    return (
                      <div key={i} style={{ background: "#FFF7F7", borderRadius: 10, padding: "12px 14px", border: `1px solid ${acc < 40 ? "#EF444433" : "#F59E0B33"}` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <span style={{ color: "#0F172A", fontSize: 12, fontWeight: 700 }}>{t.name}</span>
                          <span style={{ padding: "2px 7px", borderRadius: 5, fontSize: 12, fontWeight: 700, background: acc < 40 ? "#EF444420" : "#F59E0B20", color: acc < 40 ? "#EF4444" : "#F59E0B" }}>{acc}%</span>
                        </div>
                        <div style={{ height: 5, borderRadius: 3, background: "#E2E8F0", overflow: "hidden", marginBottom: 8 }}>
                          <div style={{ height: "100%", width: `${acc}%`, borderRadius: 3, background: acc < 40 ? "#EF4444" : "#F59E0B" }} />
                        </div>
                        {topicPracticeCourse ? <a href={studyHref(`${topicPracticeCourse.quizPath}?topic=${encodeURIComponent(t.name)}`)} style={{ display: "inline-block", padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700, background: acc < 40 ? "#EF444415" : "#F59E0B15", color: acc < 40 ? "#EF4444" : "#F59E0B", textDecoration: "none", border: `1px solid ${acc < 40 ? "#EF444433" : "#F59E0B33"}` }}>
                          {tr("Practice →", "Pratiquer →")}
                        </a> : <span style={{ color: "#5B6B82", fontSize: 12 }}>{tr("Open a course dashboard from My Courses for topic practice.", "Ouvrez le tableau de bord d’un cours à partir de Mes cours pour vous exercer par sujet.")} <a href={studyHref("/account")} style={{ color: "#1D4ED8", fontWeight: 700 }}>{tr("Open My Courses", "Ouvrir Mes cours")}</a></span>}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </Section>

          {/* Difficulty Split */}
          <Section title={<><Gauge size={17} color="#7C3AED" />{tr("Quiz Difficulty Split", "Répartition des quiz par niveau de difficulté")}</>} style={{ margin: 0 }}>
            {difficultyBreakdown.isLoading ? (
              <Skeleton height={120} />
            ) : (difficultyBreakdown.data?.length ?? 0) === 0 ? (
              <EmptyState text={tr("No data yet.", "Aucune donnée pour le moment.")} />
            ) : (
              <div style={{ height: 160 }}>
                <Doughnut
                  data={difficultyChartData}
                  options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: "bottom", labels: { color: "#5B6B82", font: { size: 11 }, padding: 12 } } },
                    cutout: "65%",
                  }}
                />
              </div>
            )}
          </Section>
        </div>

        {/* Row 3: Course Breakdown */}
        <Section title={<><GraduationCap size={17} color="#2563EB" />{tr("Quiz Course Breakdown", "Répartition des quiz par cours")}</>}>
          {courseBreakdown.isLoading ? (
            <Skeleton height={80} />
          ) : (courseBreakdown.data?.length ?? 0) === 0 ? (
            <EmptyState text={tr("No course data yet. Start a quiz to see your course breakdown.", "Aucune donnée par cours pour le moment. Commencez un questionnaire pour voir vos résultats par cours.")} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {courseBreakdown.data?.map((c, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ minWidth: 140, color: "#0F172A", fontSize: 13, fontWeight: 600 }}>
                    {examLabel(c.examType)}
                  </div>
                  <div style={{ flex: 1, height: 10, borderRadius: 5, background: "#E2E8F0", overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${c.accuracy}%`, borderRadius: 5, background: c.accuracy >= 70 ? "#22C55E" : c.accuracy >= 50 ? "#14B8A6" : "#F59E0B" }} />
                  </div>
                  <div style={{ minWidth: 80, textAlign: "right" }}>
                    <span style={{ color: c.accuracy >= 70 ? "#22C55E" : c.accuracy >= 50 ? "#14B8A6" : "#F59E0B", fontSize: 13, fontWeight: 800 }}>{c.accuracy}%</span>
                    <span style={{ color: "#5B6B82", fontSize: 12, marginLeft: 6 }}>{c.total} Qs</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* Row 4: AI Tutor Sessions + Study Plan */}
        <div className="dashboard-two-column">

          {/* AI Tutor Sessions */}
          <Section title={<><TutorGuideMark size={17} color="#0F766E" />{tr("AI Tutor Sessions", "Séances avec le Tuteur IA")}</>} style={{ margin: 0 }}>
            <p style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.5 }}>Latest saved sessions for this sign-in. Account and verified-email histories stay separate; unsaved conversations are not included.</p>
            {aiSessions.isLoading ? (
              <Skeleton height={120} />
            ) : aiSessions.isError ? (
              <div role="alert" style={{ color: "#9a3412", fontSize: 12 }}>{tr("Saved tutor history could not load.", "Impossible de charger l’historique enregistré du tuteur.")} <button type="button" className="workspace-text-link" onClick={() => { void aiSessions.refetch(); }}>{tr("Retry tutor history", "Réessayer de charger l’historique du tuteur")}</button></div>
            ) : (aiSessions.data?.length ?? 0) === 0 ? (
              <EmptyState text={tr("No saved AI tutor sessions found for this sign-in. Account and verified-email histories are separate.", "Aucune séance enregistrée avec le Tuteur IA pour cette connexion. Les historiques du compte et du courriel vérifié sont distincts.")} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {aiSessions.data?.slice(0, 4).map((s, i) => (
                  <div key={i} style={{ padding: "10px 12px", background: "#F8FAFC", borderRadius: 10, border: "1px solid #E2E8F0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ color: "#0F172A", fontSize: 12, fontWeight: 700 }}>{examLabel(s.examType)}</span>
                      <span style={{ color: "#5B6B82", fontSize: 12 }}>{s.sessionStart ? new Date(s.sessionStart).toLocaleDateString("en-CA", { month: "short", day: "numeric" }) : tr("Date not recorded", "Date non enregistrée")}</span>
                    </div>
                    <div style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.4 }}>
                      {s.summary ? (s.summary.length > 80 ? s.summary.slice(0, 77) + "…" : s.summary) : `${s.messageCount} messages`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Full Study Plan */}
          <Section title={<><ClipboardCheck size={17} color="#2563EB" />{tr("Your Study Plan", "Votre plan d’étude")}</>} style={{ margin: 0 }}>
            {studyPlan.isLoading ? (
              <Skeleton height={120} />
            ) : !studyPlan.data || studyPlan.data.recommendations.length === 0 ? (
              <EmptyState text={tr("Complete some questions to get a personalized study plan.", "Répondez à quelques questions pour obtenir un plan d’étude personnalisé.")} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {studyPlan.data.recommendations.slice(0, 4).map((rec, i) => {
                  const colorMap: Record<string, string> = { weak_topic: "#EF4444", missed_review: "#F59E0B", low_confidence: "#F59E0B", bookmarked: "#3B82F6", mock_exam: "#14B8A6", start_practicing: "#22C55E" };
                  const color = colorMap[rec.type] ?? "#3B82F6";
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", background: color + "10", borderRadius: 10, border: `1px solid ${color}22` }}>
                      <RecommendationIcon type={rec.type} size={15} color={color} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ color: "#0F172A", fontSize: 12, fontWeight: 700, marginBottom: 2 }}>{rec.title}</div>
                        <div style={{ color: "#5B6B82", fontSize: 12, lineHeight: 1.4 }}>{rec.description}</div>
                        {rec.lesson && <a className="mt-1 inline-block text-xs font-semibold text-teal-800 underline" href={withUSStudyContext(rec.lesson.href, studyPlan.data?.examType, dashboardSearch)}>Explore {rec.lesson.part} in the lab</a>}
                      </div>
                      {rec.actionHref && (
                        <a href={studyHref(rec.actionHref)} style={{ padding: "4px 10px", borderRadius: 6, background: color, color: "#fff", fontSize: 12, fontWeight: 700, textDecoration: "none", flexShrink: 0 }}>{tr("Go", "Aller")}</a>
                      )}
                    </div>
                  );
                })}
                {/* Review mode quick-links */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                  {(studyPlan.data.totalMissed ?? 0) > 0 && (
                    <a href={studyHref(`${focusCourse?.quizPath ?? "/account"}?mode=missed`)} style={{ padding: "4px 10px", borderRadius: 6, background: "#F59E0B20", color: "#F59E0B", fontSize: 12, fontWeight: 700, textDecoration: "none", border: "1px solid #F59E0B33" }}>Missed ({studyPlan.data.totalMissed})</a>
                  )}
                  {(studyPlan.data.totalBookmarked ?? 0) > 0 && (
                    <a href={studyHref(`${focusCourse?.quizPath ?? "/account"}?mode=bookmarked`)} style={{ padding: "4px 10px", borderRadius: 6, background: "#3B82F620", color: "#3B82F6", fontSize: 12, fontWeight: 700, textDecoration: "none", border: "1px solid #3B82F633" }}>Bookmarks ({studyPlan.data.totalBookmarked})</a>
                  )}
                  {(studyPlan.data.totalLowConf ?? 0) > 0 && (
                    <a href={studyHref(`${focusCourse?.quizPath ?? "/account"}?mode=low-confidence`)} style={{ padding: "4px 10px", borderRadius: 6, background: "#EF444420", color: "#EF4444", fontSize: 12, fontWeight: 700, textDecoration: "none", border: "1px solid #EF444433" }}>Low Confidence ({studyPlan.data.totalLowConf})</a>
                  )}
                </div>
              </div>
            )}
          </Section>
        </div>

        {/* Row 5: Recent Sessions */}
        <Section title={<><Clock3 size={17} color="#475569" />{tr("Recent Quiz Answer Sessions", "Séances récentes de réponses aux quiz")}</>}>
          {recentSessions.isLoading ? (
            <Skeleton height={120} />
          ) : (recentSessions.data?.length ?? 0) === 0 ? (
            <EmptyState text={tr("No quiz answer sessions recorded in this view. Games and other study tools are tracked separately.", "Aucune séance de réponses aux questionnaires enregistrée dans cette vue. Les jeux et les autres outils d’étude font l’objet d’un suivi distinct.")} />
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #E2E8F0" }}>
                    <th style={{ textAlign: "left", padding: "8px 12px", color: "#5B6B82", fontWeight: 600, fontSize: 12 }}>Date</th>
                    <th style={{ textAlign: "left", padding: "8px 12px", color: "#5B6B82", fontWeight: 600, fontSize: 12 }}>{tr("Course", "Cours")}</th>
                    <th style={{ textAlign: "left", padding: "8px 12px", color: "#5B6B82", fontWeight: 600, fontSize: 12 }}>Mode</th>
                    <th style={{ textAlign: "right", padding: "8px 12px", color: "#5B6B82", fontWeight: 600, fontSize: 12 }}>Score</th>
                    <th style={{ textAlign: "right", padding: "8px 12px", color: "#5B6B82", fontWeight: 600, fontSize: 12 }}>{tr("Accuracy", "Taux de bonnes réponses")}</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSessions.data?.map((s, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid #F1F5F9" }}>
                      <td style={{ padding: "10px 12px", color: "#5B6B82" }}>
                        {new Date(s.startedAt).toLocaleDateString("en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td style={{ padding: "10px 12px", color: "#0F172A", fontWeight: 600 }}>
                        {examLabel(s.examType)}
                      </td>
                      <td style={{ padding: "10px 12px", color: "#5B6B82", textTransform: "capitalize" }}>
                        {s.quizMode ?? "standard"}
                      </td>
                      <td style={{ padding: "10px 12px", color: "#0F172A", textAlign: "right", fontFamily: "Sora,sans-serif", fontWeight: 700 }}>
                        {s.correct}/{s.total}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "right" }}>
                        <span style={{ padding: "3px 10px", borderRadius: 6, fontSize: 12, fontWeight: 700, background: s.accuracy >= 70 ? "#22C55E20" : s.accuracy >= 50 ? "#F59E0B20" : "#EF444420", color: s.accuracy >= 70 ? "#15803D" : s.accuracy >= 50 ? "#92400E" : "#B91C1C" }}>
                          {s.accuracy}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        </section>}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 28 }}>
          <ReviewButton examType={selectedCourseKey ?? focusCourse?.courseKey ?? "general"} />
          <SuggestionButton courseKey={selectedCourseKey ?? focusCourse?.courseKey ?? "general"} />
        </div>
    </div>
  );
}

/* ── Reusable sub-components ── */

function StatCard({ label, value, icon, color }: { label: string; value: string; icon: string; color: string }) {
  return (
    <div
      style={{
        background: SLATE_800,
        border: "1px solid #E2E8F0",
        borderRadius: 14,
        padding: "18px 16px",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 22, marginBottom: 6 }}>{icon}</div>
      <div style={{ color, fontSize: 24, fontWeight: 900, fontFamily: "'Sora', sans-serif", lineHeight: 1.1 }}>{value}</div>
      <div style={{ color: "#5B6B82", fontSize: 12, fontWeight: 600, marginTop: 4 }}>{label}</div>
    </div>
  );
}

function Section({ title, children, style: extraStyle }: { title: React.ReactNode; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        background: SLATE_800,
        border: "1px solid #E2E8F0",
        borderRadius: 16,
        padding: "20px 20px 16px",
        marginBottom: 16,
        ...extraStyle,
      }}
    >
      <h2 className="dashboard-section-title" style={{ color: "#1E293B", fontSize: 16, fontWeight: 800, margin: "0 0 14px", letterSpacing: "-0.01em" }}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function Skeleton({ height }: { height: number }) {
  return (
    <div
      style={{
        height,
        borderRadius: 10,
        background: `linear-gradient(90deg, ${SLATE_700} 25%, ${SLATE_800} 50%, ${SLATE_700} 75%)`,
        backgroundSize: "200% 100%",
        animation: "shimmer 1.5s infinite",
      }}
    />
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div style={{ padding: "28px 16px", textAlign: "center" }}>
      <BookOpen size={28} color="#94A3B8" style={{ margin: "0 auto 9px" }} aria-hidden="true" />
      <div style={{ color: "#5B6B82", fontSize: 13, lineHeight: 1.5 }}>{text}</div>
    </div>
  );
}

function RecommendationIcon({ type, size, color = "#2563EB" }: { type: string; size: number; color?: string }) {
  const Icon = type === "weak_topic"
    ? AlertTriangle
    : type === "mock_exam"
      ? ClipboardCheck
      : type === "start_practicing"
        ? ListChecks
        : type === "missed_review"
          ? RotateCcw
          : Target;
  return <Icon size={size} color={color} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />;
}
