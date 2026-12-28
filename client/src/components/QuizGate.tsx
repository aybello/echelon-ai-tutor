import { usPracticeScope } from "@/lib/usPracticeScope";
import { quebecWastewaterBank } from "@shared/quebecWastewater";
import { quebecPracticeNote } from "@shared/quebecBanks";
import { nyStudyReturn } from "@/lib/usGradeLinks";
import { waterPracticeContext } from "@shared/usWaterPractice";
import { currentSiteLanguage } from "@/lib/siteLanguage";
import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useSearch } from "wouter";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { useReferralCheckout } from "@/components/adoption/ReferralCheckout";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { useGeoRegion } from "@/hooks/useGeoRegion";
import { resolveQuizGateOffer } from "@shared/checkoutOffer";
import { resolveCourseKey } from "@shared/courseRegistry";
import { localeForCourse, studyText, type StudyStringKey } from "@shared/studyLocale";
import { useStudyLocale } from "@/lib/studyLocale";
import { buildPreviewDiagnostic } from "@shared/previewDiagnostic";
import { buildAuthoritativeOfferFeatures } from "@/lib/courseOfferFeatures";
import { buildPricingHref } from "@shared/funnelNavigation";
import { sharedWpiCheckoutSelection, readIndividualCheckoutContext } from "@/lib/checkoutJurisdiction";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

interface QuizGateProps {
  questionsAnswered: number;
  onUnlocked: () => void;
  onDismiss?: () => void; // optional: restart another free 15-question session
  /** If provided, the gate shows a Stripe upsell for this product key as the primary CTA */
  productKey?: string;
  /** @deprecated Retained for caller compatibility. Quiz Gate accepts active catalogue products only. */
  productName?: string;
  /** @deprecated Retained for caller compatibility. Quiz Gate accepts active catalogue products only. */
  priceLabel?: string;
  /** What the paid pass unlocks — shown as bullet points */
  paidFeatures?: string[];
  /** The exam type / bank key for feedback tracking, e.g. "class1-water" */
  examType?: string;
  /** The completed preview answers used to build a transparent diagnostic. */
  history?: Array<{ module?: string; correct?: boolean }>;
  /** Disable score-derived diagnostics when correctness is intentionally server-held. */
  diagnosticAvailable?: boolean;
  /** Label used in the completion headline, e.g. "mock-exam questions". */
  previewName?: string;
  /** Destination for closing the gate. Defaults to the homepage. */
  backPath?: string;
}

const TRIAL_UNLOCKED_KEY = "echelon_trial_unlocked";
const SUBSCRIPTION_EXAM_TYPES_KEY = "echelon_subscription_exam_types";

export function isTrialUnlocked(): boolean {
  try {
    return localStorage.getItem(TRIAL_UNLOCKED_KEY) === "true";
  } catch {
    return false;
  }
}

export function setTrialUnlocked(): void {
  try {
    localStorage.setItem(TRIAL_UNLOCKED_KEY, "true");
  } catch {
    // ignore
  }
}

/**
 * Returns true if the user has a subscription in localStorage that covers
 * the given examType. Written by SubscriptionSuccess.tsx after Stripe checkout.
 */
export function isSubscriptionUnlocked(examType: string): boolean {
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_EXAM_TYPES_KEY);
    if (!raw) return false;
    const types: string[] = JSON.parse(raw);
    return Array.isArray(types) && types.includes(examType);
  } catch {
    return false;
  }
}

export default function QuizGate({
  questionsAnswered,
  onDismiss,
  productKey,
  paidFeatures,
  examType,
  history = [],
  diagnosticAvailable = true,
  previewName = "questions",
  backPath = "/",
}: QuizGateProps) {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const pricingHref = nyStudyReturn(
    buildPricingHref(productKey, new URLSearchParams(searchString).get("province"), searchString), productKey, searchString,
  );
  const { isUS: geoUS } = useGeoRegion();
  const [checkoutError, setCheckoutError] = useState("");
  const [mounted, setMounted] = useState(false);
  const diagnosticTracked = useRef(false);
  // Second path for learners who are not ready to buy in this moment. Without
  // it, everyone who does not buy right now is unreachable forever.
  const [planEmail, setPlanEmail] = useState("");
  const [planPhone, setPlanPhone] = useState("");
  const [planError, setPlanError] = useState("");
  const [planSent, setPlanSent] = useState(false);

  // Ensure portal target is available (SSR-safe)
  useEffect(() => {
    setMounted(true);
    // Lock body scroll while gate is visible — use overflow only (not position:fixed)
    // to avoid breaking child fixed positioning on mobile Chrome
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const { us, otherSite } = checkoutMarket(productKey, searchString);
  const offer = resolveQuizGateOffer(productKey, us);
  const course = productKey ? resolveCourseKey(productKey) : undefined;
  const { jurisdiction, isUSStudy } = readIndividualCheckoutContext(searchString, course?.examFamily, course?.courseKey);
  // The gate is reached from both the product key and the bank key, so either
  // may be the one that identifies the course. Without a course there is no
  // course language to read, so the surrounding screen's locale decides, and
  // that defaults to English.
  const localeCourse = course ?? (examType ? resolveCourseKey(examType) : undefined);
  const contextLocale = useStudyLocale();
  const locale = localeCourse ? localeForCourse(localeCourse) : contextLocale;
  const t = useCallback(
    (key: StudyStringKey, params?: Record<string, string | number>) => studyText(locale, key, params),
    [locale],
  );
  const bankKey = course?.questionBankKey;
  const usPractice = usPracticeScope(productKey, searchString);
  const bankMeta = trpc.quiz.getBankMeta.useQuery(
    { bankKey: bankKey ?? "unknown-course", ...(usPractice && { usPractice }) },
    { enabled: Boolean(bankKey), staleTime: 60_000, retry: 1 },
  );
  const offerFeatures = localeCourse?.examFamily === "qc-state" ? [
    bankMeta.data?.totalQuestions ? `${bankMeta.data.totalQuestions} questions de pratique avec explications` : "Banque de questions de pratique avec explications",
    ...(quebecWastewaterBank(productKey)
      ? ["Simulation selon le parcours choisi, 3 heures, seuil de 60 %", "Cartes mémoire"]
      : ["Examen de simulation de 50 questions, 3 heures, seuil de 60 %", "Cartes mémoire et accès de 12 mois à ce cours"]),
    "Préparation indépendante, pas une certification officielle",
  ] : buildAuthoritativeOfferFeatures({
    courseLabel: course?.displayName ?? offer.productName,
    totalQuestions: usPractice && (bankMeta.isPlaceholderData || bankMeta.isError)
      ? undefined : bankMeta.data?.totalQuestions,
    suppliedFeatures: paidFeatures,
  });
  const diagnostic = diagnosticAvailable ? buildPreviewDiagnostic(history, questionsAnswered, locale) : null;

  const certificateNote = quebecPracticeNote(productKey ?? "");
  const referral = useReferralCheckout(otherSite ? undefined : productKey, locale === "fr", us);
  const createCheckout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      if (data.url) window.location.href = data.url;
    },
    onError: error => {
      referral.onError(error);
      setCheckoutError(t("access.checkoutFailed"));
    },
  });
  const trackDiagnostic = trpc.feedback.trackDiagnostic.useMutation();
  const sendStudyPlan = trpc.trial.studyPlan.useMutation({
    onSuccess: () => setPlanSent(true),
    onError: () => setPlanError(t("access.planSendFailed")),
  });

  function handleSendPlan(event: React.FormEvent) {
    event.preventDefault();
    setPlanError("");
    const email = planEmail.trim();
    if (!email || !email.includes("@")) {
      setPlanError(t("access.planEmailInvalid"));
      return;
    }
    if (!productKey || !diagnostic || diagnostic.total === 0) return;
    sendStudyPlan.mutate({
      email,
      phone: planPhone.trim() || undefined,
      productKey,
      score: diagnostic.score,
      correct: diagnostic.correct,
      total: diagnostic.total,
      weakTopics: diagnostic.weakTopics,
    });
  }

  useEffect(() => {
    if (
      diagnosticTracked.current ||
      !productKey ||
      !diagnostic || diagnostic.total === 0
    ) return;
    diagnosticTracked.current = true;
    trackDiagnostic.mutate({
      examType: examType ?? productKey,
      productKey,
      score: diagnostic.score,
      questionsAnswered: diagnostic.total,
      weakTopicCount: diagnostic.weakTopics.length,
    });
  }, [diagnostic, examType, productKey, trackDiagnostic]);

  function handleCheckout() {
    if (!productKey || !offer.available || !referral.ready()) return;
    setCheckoutError("");
    const water = waterPracticeContext(searchString, productKey);
    createCheckout.mutate({
      productKey,
      ...referral.payload,
      ...(water ? { studyState: water.state } : sharedWpiCheckoutSelection(productKey, searchString)),
      // Stripe's page and the receipt follow the visitor's language; a Quebec course is always French.
      locale: course?.examFamily === "qc-state" ? "fr" : currentSiteLanguage(),
      province: course?.examFamily === "qc-state" ? undefined : jurisdiction,
      utmSource: "quiz-diagnostic",
      visitorId: getAnonymousAnalyticsId(),
      analyticsContext: {
        ...getMarketingAttribution(window.location.pathname),
        province: (course?.examFamily === "qc-state" || isUSStudy || geoUS) ? "unknown" : jurisdiction === "NS" ? "nova-scotia" : jurisdiction === "ON" ? "ontario" : jurisdiction ? "western" : "unknown",
        surface: "quiz-gate",
      },
    });
  }

  // ── Main gate modal ────────────────────────────────────────────────────────
  const gateContent = (
    <>
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        zIndex: 99999,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "20px 16px",
        overflowY: "auto",
        WebkitOverflowScrolling: "touch",
      }}>
        <div style={{
          background: "#fff",
          borderRadius: 20,
          padding: "28px 24px 24px",
          maxWidth: 520,
          width: "100%",
          boxShadow: "0 32px 80px rgba(0,0,0,0.35)",
          textAlign: "center",
          position: "relative",
          margin: "auto",
          maxHeight: "calc(100vh - 40px)",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        }}>
          {/* X button — top-right corner of the card */}
          <button
            onClick={() => navigate(backPath)}
            aria-label={t("access.closeGate")}
            style={{
              position: "absolute",
              top: 14,
              right: 14,
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: "#F1F5F9",
              border: "1px solid #E2E8F0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontSize: 15,
              color: "#5B6B82",
              lineHeight: 1,
              padding: 0,
              flexShrink: 0,
            }}
          >
            ✕
          </button>

          {/* Full logo */}
          <Link href="/">
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16, cursor: "pointer" }}>
              <img src={LOGO_URL} alt="Echelon Institute" style={{ height: 28, width: "auto", objectFit: "contain" }} />
              <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: 14, color: "#0F172A", letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>Echelon Institute</span>
            </div>
          </Link>

          {/* Icon + headline */}
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "linear-gradient(135deg, #1D4ED8 0%, #0EA5E9 100%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px", fontSize: 26 }}>
            🏆
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0F172A", marginBottom: 6, fontFamily: "Sora, sans-serif", lineHeight: 1.3 }}>
            {t("access.previewComplete", { count: questionsAnswered, previewName })}
          </h2>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#EFF6FF", border: "1px solid #BFDBFE", borderRadius: 100, padding: "4px 12px", fontSize: 12, color: "#1D4ED8", fontWeight: 600, marginBottom: 16 }}>
            {t("access.questionsAnswered", { count: questionsAnswered })}
          </div>

          {diagnostic && diagnostic.total > 0 && (
            <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 14, padding: "14px 16px", marginBottom: 14, textAlign: "left" }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#5B6B82", letterSpacing: "0.08em" }}>{t("access.previewResult")}</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A" }}>{diagnostic.label}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 24, fontWeight: 900, color: "#1D4ED8" }}>{diagnostic.score}%</div>
                  <div style={{ fontSize: 10, color: "#5B6B82" }}>{t("access.correctRatio", { correct: diagnostic.correct, total: diagnostic.total })}</div>
                </div>
              </div>
              {diagnostic.weakTopics.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#475569", marginBottom: 5 }}>{t("access.topicsToStrengthen")}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {diagnostic.weakTopics.map(topic => (
                      <span key={topic} style={{ background: "#FEF3C7", color: "#92400E", borderRadius: 100, padding: "3px 8px", fontSize: 10, fontWeight: 700 }}>{topic}</span>
                    ))}
                  </div>
                </div>
              )}
              <p style={{ margin: 0, color: "#475569", fontSize: 11, lineHeight: 1.5 }}>{diagnostic.recommendation}</p>
              <p style={{ margin: "7px 0 0", color: "#5B6B82", fontSize: 9, lineHeight: 1.4 }}>{t("access.diagnosticDisclaimer")}</p>
            </div>
          )}

          {/* ── PAID PATH (primary) — shown when productKey is provided ── */}
          {offer.available && offer.productName && offer.priceLabel ? (
            <>
              <div style={{ background: "linear-gradient(135deg, #EFF6FF 0%, #F0FDFA 100%)", border: "2px solid #BFDBFE", borderRadius: 16, padding: "18px 18px 16px", marginBottom: 14, textAlign: "left" }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#1D4ED8", letterSpacing: "0.08em", marginBottom: 4 }}>{t("access.unlockFullAccess")}</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "#0F172A", fontFamily: "Sora, sans-serif" }}>{offer.productName}</div>
                </div>
                <ul style={{ margin: "0 0 14px", padding: "0 0 0 0", listStyle: "none" }}>
                  {offerFeatures.map((f) => (
                    <li key={f} style={{ fontSize: 13, color: "#1E3A5F", marginBottom: 5, display: "flex", alignItems: "flex-start", gap: 8 }}>
                      <span style={{ color: "#059669", fontWeight: 700, flexShrink: 0 }}>✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {otherSite ? (
                  <a className="block rounded-xl bg-blue-700 px-4 py-3 text-center font-bold text-white" href={otherSite}>
                    {t("access.continueWithPass", { price: offer.priceLabel })}
                  </a>
                ) : <>
                {certificateNote && <p lang="fr" className="mb-3 text-sm">{certificateNote}</p>}
                {referral.notice}
                <button
                    onClick={handleCheckout}
                    disabled={createCheckout.isPending || referral.disabled}
                    style={{
                      width: "100%",
                      padding: "13px 20px",
                      borderRadius: 12,
                      border: "none",
                      background: "linear-gradient(135deg, #1D4ED8 0%, #0EA5E9 100%)",
                      color: "#fff",
                      fontSize: 15,
                      fontWeight: 800,
                      cursor: "pointer",
                      fontFamily: "Sora, sans-serif",
                      letterSpacing: "0.01em",
                      touchAction: "manipulation",
                      opacity: createCheckout.isPending ? 0.7 : 1,
                    }}
                  >
                    {/* Kept as a literal, and kept above the study-plan capture below:
                        server/previewStudyPlan.test.ts asserts that order against this
                        file's source text. Localising it needs that test updated to look
                        for "access.continueWithPass" instead, which is not this file's
                        to change. The French value is ready in the catalogue. */}
                    {createCheckout.isPending ? t("access.openingCheckout") : referral.action ?? t("access.continueWithPass", { price: referral.price ?? offer.priceLabel })}
                  </button>
                </>}
                {checkoutError && <p role="alert" style={{ color: "#B91C1C", fontSize: 11, marginTop: 8, textAlign: "center" }}>{checkoutError}</p>}
                <p style={{ fontSize: 11, color: "#5B6B82", marginTop: 8, textAlign: "center" }}>
                  {t("access.paymentTerms")}
                </p>
              </div>

              {/* Escape options for paid path */}
              <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 12, marginTop: 4, display: "flex", flexDirection: "column", gap: 8 }}>
                {/* Second path, deliberately placed after the offer so it never
                    competes with the sale. A learner who is not buying today
                    leaves us a way to reach them instead of disappearing. */}
                {diagnostic && diagnostic.total > 0 && (
                  planSent ? (
                    <div role="status" style={{ background: "#F0FDF4", border: "1.5px solid #BBF7D0", borderRadius: 10, padding: "12px 14px", textAlign: "center" }}>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#059669" }}>{t("access.planOnItsWay")}</p>
                      <p style={{ margin: "4px 0 0", fontSize: 11, color: "#475569" }}>{t("access.planCheckInbox")}</p>
                    </div>
                  ) : (
                    <form onSubmit={handleSendPlan} style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 10, padding: "12px 14px", textAlign: "left" }}>
                      <label htmlFor="quiz-gate-plan-email" style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0F172A", marginBottom: 2 }}>
                        {t("access.planPrompt")}
                      </label>
                      <p style={{ margin: "0 0 8px", fontSize: 11, color: "#5B6B82", lineHeight: 1.45 }}>
                        {t("access.planExplainer")}
                      </p>
                      <div style={{ display: "flex", gap: 6 }}>
                        <input
                          id="quiz-gate-plan-email"
                          type="email"
                          value={planEmail}
                          onChange={e => setPlanEmail(e.target.value)}
                          placeholder={t("access.planEmailPlaceholder")}
                          autoComplete="email"
                          style={{ flex: 1, minWidth: 0, padding: "9px 11px", borderRadius: 8, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", color: "#0F172A" }}
                        />
                        <button
                          type="submit"
                          disabled={sendStudyPlan.isPending}
                          style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: "#0F172A", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0, opacity: sendStudyPlan.isPending ? 0.7 : 1, touchAction: "manipulation" }}
                        >
                          {sendStudyPlan.isPending ? t("access.planSending") : t("access.planSend")}
                        </button>
                      </div>
                      {/* Optional on purpose. Requiring it here would cost more
                          leads than the extra channel is worth; phone is
                          required at checkout where intent is already proven. */}
                      <input
                        type="tel"
                        value={planPhone}
                        onChange={e => setPlanPhone(e.target.value)}
                        placeholder={t("access.planPhonePlaceholder")}
                        autoComplete="tel"
                        aria-label={t("access.planPhoneLabel")}
                        style={{ width: "100%", marginTop: 6, padding: "9px 11px", borderRadius: 8, border: "1.5px solid #CBD5E1", fontSize: 13, fontFamily: "inherit", color: "#0F172A", boxSizing: "border-box" }}
                      />
                      {planError && <p role="alert" style={{ color: "#B91C1C", fontSize: 11, margin: "7px 0 0" }}>{planError}</p>}
                    </form>
                  )
                )}
                {onDismiss && (
                  <button
                    onClick={onDismiss}
                    style={{ width: "100%", padding: "10px 20px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#F8FAFC", color: "#374151", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", touchAction: "manipulation" }}
                  >
                    {t("access.tryAnotherFree", { count: questionsAnswered })}
                  </button>
                )}
                <Link href={pricingHref}>
                  <button
                    style={{ width: "100%", padding: "10px 20px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#F8FAFC", color: "#374151", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", touchAction: "manipulation" }}
                  >
                    {t("access.viewAllCourses")}
                  </button>
                </Link>
                <Link href="/">
                  <button
                    style={{ width: "100%", padding: "10px 20px", borderRadius: 10, border: "none", background: "transparent", color: "#5B6B82", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit", touchAction: "manipulation" }}
                  >
                    {t("access.backToHomepage")}
                  </button>
                </Link>
                <button
                  onClick={() => navigate("/account")}
                  style={{ width: "100%", padding: "8px 20px", borderRadius: 10, border: "none", background: "transparent", color: "#1D4ED8", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", touchAction: "manipulation" }}
                >
                  {t("access.restoreAccess")}
                </button>
              </div>
            </>
          ) : (
            <div role="alert" style={{ color: "#475569", fontSize: 14, lineHeight: 1.6 }}>
              {t("access.checkoutUnavailable")}
              <Link href={pricingHref}>
                <button style={{ width: "100%", marginTop: 14, padding: "11px 20px", borderRadius: 10, border: "1.5px solid #CBD5E1", background: "#F8FAFC", color: "#1D4ED8", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                  {t("access.viewExamPasses")}
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );

  // Use portal to render directly into document.body — bypasses any parent
  // CSS transforms, overflow:hidden, or position:fixed on body that would
  // trap fixed positioning on mobile Chrome/Safari.
  if (!mounted) return null;

  return createPortal(
    <>
      {gateContent}
    </>,
    document.body,
  );
}
