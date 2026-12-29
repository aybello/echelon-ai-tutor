import { quebecWastewaterBank } from "@shared/quebecWastewater";
import { quebecPracticeNote } from "@shared/quebecBanks";
import { currentSiteLanguage } from "@/lib/siteLanguage";
// PurchaseGate — checks if the user has purchased a specific exam type
// If not purchased, shows a paywall overlay with a Stripe checkout CTA
// Usage: wrap the quiz content in <PurchaseGate examType="oit" productKey="oit" productName="OIT Practice Pass" price={49} />

import { Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { ReferralContext, useReferralCheckout } from "@/components/adoption/ReferralCheckout";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { useAuth } from "@/_core/hooks/useAuth";
import { buildPricingHref, courseCatalogueHref, signInHref } from "@shared/funnelNavigation";
import { isPreviewModeActive } from "@/lib/previewMode";
import { useGeoRegion } from "@/hooks/useGeoRegion";
import { resolvePurchaseGateOffer } from "@shared/checkoutOffer";
import { resolveCourseKey } from "@shared/courseRegistry";
import { usesStateMockAccess } from "@shared/stateMockAccess";
import { buildAuthoritativeOfferFeatures } from "@/lib/courseOfferFeatures";
import { sharedWpiCheckoutSelection, readIndividualCheckoutContext } from "@/lib/checkoutJurisdiction";
import { getStoredAccessToken, useQcAccess, type QcStudyScope } from "@/hooks/useQcAccess";
import { passDate, usePassTerms } from "@/lib/passTerms";

/** Read the email stored after a completed purchase or sign-in for access lookup. */
function getStoredEmail(): string {
  try {
    return localStorage.getItem("echelon_trial_email") ?? "";
  } catch {
    return "";
  }
}

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

interface PurchaseGateProps {
  examType: string;       // e.g. "oit", "class1-water", "wqa"
  productKey: string;     // e.g. "oit", "class1-water", "wqa"
  /** Optional fallback for legacy non-catalogue offers. Catalogue names take precedence. */
  productName?: string;
  /** Optional fallback for legacy non-catalogue offers. Catalogue prices take precedence. */
  price?: number;
  children?: React.ReactNode;
  /** The mock and its gate must settle on the same course and owner. */
  qcAccess?: ReturnType<typeof useQcAccess>;
  /** For readers that need the very credential this gate verified. */
  renderVerifiedQc?: (scope: QcStudyScope) => React.ReactNode;
  /** Optional feature bullets shown in the paywall */
  features?: string[];
  /** Path to navigate to when the user dismisses the paywall (defaults to "/") */
  backPath?: string;
  /** Deliberately free course surface; bypasses purchase access checks. */
  freeAccess?: boolean;
}

/** Check if a product key is in the locally stored purchased products list */
function isLocallyPurchased(examType: string): boolean {
  try {
    const keys = JSON.parse(localStorage.getItem("echelon_purchased_products") ?? "[]") as string[];
    return keys.includes(examType);
  } catch {
    return false;
  }
}

/** Check if a subscription stored in localStorage covers this examType */
function isSubscriptionCovered(examType: string): boolean {
  try {
    const raw = localStorage.getItem("echelon_subscription_exam_types");
    if (!raw) return false;
    const types: string[] = JSON.parse(raw);
    return Array.isArray(types) && types.includes(examType);
  } catch {
    return false;
  }
}

const DEFAULT_FEATURES: Record<string, string[]> = {
  "wqa": [
    "Timed WQA mock exam (100 questions, 3 hours)",
    "WQA formula sheet (30+ formulas)",
    "AI Tutor explanations on every question",
  ],
  "class4-water": [
    "Timed Class 4 Water mock exam",
    "Class 4 Water formula sheet (37 formulas)",
    "AI Tutor explanations on every question",
  ],
  "class3-water": [
    "Timed Class 3 Water mock exam",
    "Class 3 Water formula sheet",
    "AI Tutor explanations on every question",
  ],
  "class3-ww": [
    "Timed Class 3 Wastewater mock exam",
    "Class 3 Wastewater formula sheet",
    "AI Tutor explanations on every question",
  ],
  "class4-ww": [
    "Timed Class 4 Wastewater mock exam (100 questions, 3 hours)",
    "Class 4 Wastewater formula sheet (30+ formulas)",
    "AI Tutor explanations on every question",
  ],
  "class2-water": [
    "Timed Class 2 Water mock exam",
    "Class 2 Water formula sheet",
    "AI Tutor explanations on every question",
  ],
  "class2-ww": [
    "Timed Class 2 Wastewater mock exam",
    "Class 2 Wastewater formula sheet",
    "AI Tutor explanations on every question",
  ],
  "class1-water": [
    "Timed Class 1 Water mock exam",
    "Class 1 Water formula sheet",
    "AI Tutor explanations on every question",
  ],
  "class1-ww": [
    "Timed Class 1 Wastewater mock exam",
    "Class 1 Wastewater formula sheet",
    "AI Tutor explanations on every question",
  ],
};

const FALLBACK_FEATURES = [
  "Full question bank — unlimited attempts",
  "Timed mock exam",
  "AI Tutor explanations on every question",
  "Score history & module breakdown",
];

export default function PurchaseGate({
  examType,
  productKey,
  productName,
  price,
  children,
  qcAccess,
  renderVerifiedQc,
  features,
  backPath,
  freeAccess = false,
}: PurchaseGateProps) {
  // All hooks must be declared before any early returns
  const [email] = useState(getStoredEmail);
  const [accessToken] = useState(getStoredAccessToken);
  const [localAccess] = useState(() => isLocallyPurchased(examType) || isSubscriptionCovered(examType));
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const { isUS: geoUS } = useGeoRegion();
  const { us, otherSite } = checkoutMarket(productKey, searchString);
  const offer = resolvePurchaseGateOffer({ productKey, productName, price, us });
  const course = resolveCourseKey(productKey);
  const { jurisdiction, isUSStudy } = readIndividualCheckoutContext(searchString, course?.examFamily, course?.courseKey);
  const isQuebec = course?.examFamily === "qc-state";
  const bypass = !isQuebec && (isPreviewModeActive() || freeAccess);
  const shared = isQuebec && qcAccess?.examType === examType && examType === productKey ? qcAccess : undefined;
  const local = useQcAccess(examType, isQuebec && !shared, user?.id, authLoading);
  const qc = shared ?? local;
  const bankKey = course?.questionBankKey;
  const bankMeta = trpc.quiz.getBankMeta.useQuery(
    { bankKey: bankKey ?? "unknown-course" },
    { enabled: Boolean(bankKey), staleTime: 60_000, retry: 1 },
  );
  const certificateNote = quebecPracticeNote(productKey ?? "");
  const wastewater = quebecWastewaterBank(productKey);
  const referralOffer = useContext(ReferralContext);
  const referral = useReferralCheckout(otherSite ? undefined : productKey, isQuebec || undefined, us);
  // A later checkout error must not report against a different committed offer,
  // including an offer that was removed/rechecked and then became available again.
  const offerGeneration = useMemo(() => ({}), [referralOffer?.code, referralOffer?.status, referralOffer?.report, productKey, us, otherSite, isQuebec]);
  const committedOffer = useRef<typeof offerGeneration | undefined>(undefined);
  useLayoutEffect(() => {
    committedOffer.current = offerGeneration;
    return () => { committedOffer.current = undefined; };
  }, [offerGeneration]);
  // SiteNav asks the same question, so this shares its cached answer.
  const emailSession = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, staleTime: 5 * 60 * 1000 });
  const signedInEmail = user?.email ?? emailSession.data?.email ?? null;
  // A learner whose 12 months are over is told so, and offered a renewal,
  // instead of being asked to "restore" a purchase they are signed in with.
  const passTerms = usePassTerms(Boolean(signedInEmail) && !isQuebec && !bypass);
  const endedPass = passTerms.find(term => term.productKey === productKey && term.state === "ended" && term.endsAt !== null);
  const inFlight = useRef(false);
  const redirecting = useRef(false);
  // The gate is announced as a dialog: it takes focus when it opens and Escape
  // leaves it, like its close button. It is not modal, the site menu stays usable.
  const gateCard = useRef<HTMLDivElement | null>(null);
  const leaveGate = useRef<() => void>(() => {});
  const focusGate = (node: HTMLDivElement | null) => {
    if (node && gateCard.current !== node) node.focus({ preventScroll: true });
    gateCard.current = node;
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !gateCard.current || inFlight.current) return;
      event.preventDefault();
      leaveGate.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const checkoutScope = useRef<QcStudyScope | undefined>(undefined);
  const checkoutOffer = useRef<typeof offerGeneration | undefined>(undefined);
  const [checkoutError, setCheckoutError] = useState<{ offer: typeof offerGeneration; message: string }>();
  const [staleCheckoutWarning, setStaleCheckoutWarning] = useState(false);
  useLayoutEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      // Only a completed checkout navigation owns this latch. A request that
      // was still pending when the page was cached must remain protected.
      if (event.persisted && redirecting.current) {
        redirecting.current = false;
        inFlight.current = false;
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  const createCheckout = trpc.stripe.createCheckoutSession.useMutation({
    onError: error => {
      if (!committedOffer.current) return;
      const current = !checkoutScope.current || checkoutScope.current.isCurrent();
      const sameOffer = checkoutOffer.current === committedOffer.current;
      inFlight.current = false;
      checkoutScope.current = undefined;
      checkoutOffer.current = undefined;
      if (!sameOffer) return;
      if (current) referral.onError(error);
      setCheckoutError({ offer: committedOffer.current, message: isQuebec ? "Le paiement n'a pas pu s'ouvrir. Veuillez réessayer." : "Checkout could not be opened. Please try again." });
    },
    onSuccess: data => {
      if (!committedOffer.current) return;
      const current = !checkoutScope.current || checkoutScope.current.isCurrent();
      checkoutScope.current = undefined;
      const attemptedOffer = checkoutOffer.current;
      checkoutOffer.current = undefined;
      if (data.url && attemptedOffer !== committedOffer.current) {
        inFlight.current = false;
        // The server may have created a live session for the previous offer.
        // Do not redirect to it or automatically submit another checkout.
        setStaleCheckoutWarning(true);
        return;
      }
      if (!current || !data.url) {
        inFlight.current = false;
        if (attemptedOffer === committedOffer.current) {
          setCheckoutError({ offer: committedOffer.current, message: isQuebec ? "Votre accès a changé ou doit être revérifié. Veuillez réessayer." : "Checkout could not be opened. Please try again." });
        }
        return;
      }
      redirecting.current = true;
      window.location.href = data.url;
    },
  });

  function handleCheckout() {
    if (inFlight.current) return;
    if (isQuebec && (!qc.denied || !qc.studyScope?.isCurrent())) return;
    if (!offer.available || !referral.ready()) return;
    inFlight.current = true;
    checkoutScope.current = isQuebec ? qc.studyScope : undefined;
    checkoutOffer.current = committedOffer.current;
    setCheckoutError(undefined);
    createCheckout.mutate({
      productKey,
      ...(isQuebec ? { accessToken: qc.studyScope?.accessToken } : {}),
      ...referral.payload,
      ...sharedWpiCheckoutSelection(productKey, searchString),
      // Stripe's page and the receipt follow the visitor's language; a Quebec course is always French.
      locale: course?.examFamily === "qc-state" ? "fr" : currentSiteLanguage(),
      province: course?.examFamily === "qc-state" ? undefined : jurisdiction,
      utmSource: "purchase-gate",
      visitorId: getAnonymousAnalyticsId(),
      analyticsContext: {
        ...getMarketingAttribution(window.location.pathname),
        province: (course?.examFamily === "qc-state" || isUSStudy || geoUS) ? "unknown" : jurisdiction === "NS" ? "nova-scotia" : jurisdiction === "ON" ? "ontario" : jurisdiction ? "western" : "unknown",
        surface: "purchase-gate",
      },
    });
  }

  // Determine back navigation: use explicit backPath, or browser history if available, else "/"
  const handleBack = () => {
    if (backPath) {
      navigate(backPath);
    } else if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate("/");
    }
  };
  leaveGate.current = handleBack;

  // Quebec requires current verified owner proof, including token-only buyers.
  // Everyone else is checked too. A signed-in customer is known by an HttpOnly
  // cookie this page cannot see, so a missing saved email proves nothing.
  const statePass = usesStateMockAccess(examType);
  const { data: accessData, isLoading, isFetching, isError, refetch } = trpc.stripe.checkAccess.useQuery(
    { examType, email: email || undefined, accessToken },
    {
      enabled: !isQuebec && !bypass,
      staleTime: statePass ? 0 : 5 * 60 * 1000,
      retry: false,
    }
  );

  // Access is granted ONLY if the server confirms it — localStorage cannot bypass this.
  if (bypass) return <>{children}</>;
  const settling = !isQuebec && (statePass ? isLoading || isFetching : isLoading);
  if (settling && !(localAccess && (email || isAuthenticated) && !statePass)) {
    return <div className="p-8 text-center" role="status">Checking your course access…</div>;
  }
  if (!isQuebec && isError) {
    return <div className="p-8 text-center" role="alert">We couldn’t verify your course access.{" "}
      <button className="underline" onClick={() => void refetch()}>Try again</button>
    </div>;
  }
  if (isQuebec && qc.proof && qc.studyScope) {
    return <Fragment key={qc.studyScope.key}>{renderVerifiedQc ? renderVerifiedQc(qc.studyScope) : children}</Fragment>;
  }
  if (isQuebec && !qc.denied) {
    return qc.isError
      ? <div className="p-8 text-center" lang="fr" role="alert">Impossible de vérifier votre accès.{" "}
          <button className="underline" onClick={() => void qc.retry()}>Vérifier mon accès</button>
        </div>
      : <div className="p-8 text-center" lang="fr" role="status">Vérification de votre accès…</div>;
  }
  const hasAccess = !isQuebec && accessData?.hasAccess === true;

  // While the server check is in-flight, show children optimistically for users who
  // appear to have access locally (avoids flash of paywall for legitimate users).
  if (!isQuebec && isLoading && (email || isAuthenticated) && localAccess) {
    return <>{children}</>;
  }

  // Access granted — render children
  if (hasAccess) {
    return <>{children}</>;
  }

  const featureList = isQuebec ? [
    bankMeta.data?.totalQuestions ? `${bankMeta.data.totalQuestions} questions de pratique avec explications` : "Banque de questions de pratique avec explications",
    ...(wastewater
      ? ["Simulation selon le parcours choisi, 3 heures, seuil de 60 %", "Cartes mémoire"]
      : ["Examen de simulation de 50 questions, 3 heures, seuil de 60 %", "Cartes mémoire et accès de 12 mois à ce cours"]),
    "Préparation indépendante, pas une certification officielle",
  ] : buildAuthoritativeOfferFeatures({
    courseLabel: course?.displayName ?? offer.productName,
    totalQuestions: bankMeta.data?.totalQuestions,
    suppliedFeatures: features ?? DEFAULT_FEATURES[productKey] ?? FALLBACK_FEATURES,
  });

  // No access — show paywall with blurred preview of actual content behind it
  return (
    <>
    <style>{`
      @media (max-width: 480px) {
        .pg-outer { padding: 16px 12px !important; justify-content: flex-start !important; padding-top: 40px !important; }
        .pg-card { padding: 28px 18px 24px !important; border-radius: 16px !important; }
      }
    `}</style>
    {/* Blurred preview of the actual quiz content behind the paywall */}
    <div
      aria-hidden="true"
      inert
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        overflow: "hidden",
        pointerEvents: "none",
        filter: "blur(6px)",
        opacity: 0.45,
      }}
    >
      {!isQuebec && children}
    </div>
    <div
      className="pg-outer"
      style={{
        fontFamily: isQuebec ? "'Source Sans 3', sans-serif" : "'Sora', sans-serif",
        minHeight: "100vh",
        background: "rgba(248,250,252,0.85)",
        backdropFilter: "blur(2px)",
        WebkitBackdropFilter: "blur(2px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 24px",
        position: "relative",
        zIndex: 1,
      }}
    >
      <div
        className="pg-card"
        ref={focusGate}
        role="dialog"
        aria-labelledby="purchase-gate-title"
        tabIndex={-1}
        style={{
          outline: "none",
          background: "#fff",
          borderRadius: 20,
          border: "1.5px solid #E2E8F0",
          padding: "40px 36px 36px",
          maxWidth: 500,
          width: "100%",
          textAlign: "center",
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          position: "relative",
        }}
      >
        {/* X button — top-right corner of the card */}
        <button
          onClick={handleBack}
          aria-label={isQuebec ? "Retour" : "Go back"}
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
          }}
        >
          ✕
        </button>
        {/* Full logo: droplets icon + "Echelon Institute" text */}
        <Link href="/">
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 24,
              cursor: "pointer",
              textDecoration: "none",
            }}
          >
            <img
              src={LOGO_URL}
              alt="Echelon Institute"
              style={{ height: 36, width: "auto", objectFit: "contain" }}
            />
            <span
              style={{
                fontFamily: isQuebec ? "'Source Sans 3', sans-serif" : "'Sora', sans-serif",
                fontWeight: 800,
                fontSize: 17,
                color: "#0F172A",
                letterSpacing: "-0.02em",
                whiteSpace: "nowrap",
              }}
            >
              Echelon Institute
            </span>
          </div>
        </Link>

        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: "#EFF6FF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
            fontSize: 26,
          }}
        >
          🔒
        </div>

        <h2
          id="purchase-gate-title"
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: "#0F172A",
            margin: "0 0 6px",
            letterSpacing: "-0.5px",
          }}
        >
          {isQuebec ? `Débloquer ${wastewater && !offer.available ? wastewater.label : offer.productName}`
            : endedPass ? "Your pass has ended" : `Unlock ${offer.productName}`}
        </h2>
        <p style={{ color: "#5B6B82", fontSize: 14, lineHeight: 1.6, margin: "0 0 20px" }}>
          {endedPass && !isQuebec
            ? `Your access to ${course?.displayName ?? offer.productName} ended on ${passDate(endedPass.endsAt!)}.${offer.available ? ` Renew for ${referral.price ?? offer.priceLabel} to open the full course for 12 more months.` : " Checkout is temporarily unavailable for this course."}`
            : offer.available
            ? (isQuebec ? `Accès à ce cours pendant 12 mois après paiement, pour ${referral.price ?? offer.priceLabel}` : `Get 12 months of course access from successful payment for ${referral.price ?? offer.priceLabel}`)
            : (isQuebec ? "Le paiement est temporairement indisponible pour ce cours." : "Checkout is temporarily unavailable for this course.")}
        </p>

        {/* Feature bullets */}
        <div
          style={{
            background: "linear-gradient(135deg, #EFF6FF 0%, #F0FDFA 100%)",
            border: "1.5px solid #BFDBFE",
            borderRadius: 14,
            padding: "16px 20px",
            marginBottom: 20,
            textAlign: "left",
          }}
        >
          <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {featureList.map((f) => (
              <li key={f} style={{ fontSize: 13, color: "#1E3A5F", marginBottom: 7, display: "flex", alignItems: "flex-start", gap: 8 }}>
                <span style={{ color: "#059669", fontWeight: 700, flexShrink: 0, marginTop: 1 }}>✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* CTAs */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {staleCheckoutWarning && <p role="alert">{isQuebec
            ? "L’offre a changé pendant l’ouverture du paiement. Une session pour l’offre précédente a peut-être été créée, mais nous ne l’avons pas ouverte. Attendez son expiration avant de réessayer; si le paiement reste bloqué, contactez le soutien."
            : "The offer changed while checkout was opening. A session for the previous offer may have been created, but we did not open it. Wait for it to expire before trying again; if checkout remains blocked, contact support."}</p>}
          {offer.available && otherSite ? (
            <a className="rounded-xl bg-blue-700 px-4 py-3 text-center font-bold text-white" href={otherSite}>
              {isQuebec ? "Continuer sur le site canadien" : us ? "Continue on the US site" : "Continue on the Canadian site"} →
            </a>
          ) : offer.available ? (
            <>
            {certificateNote && <p lang="fr" className="mb-3 text-sm">{certificateNote}</p>}
            {referral.notice}
            <button
              onClick={handleCheckout}
              disabled={createCheckout.isPending || referral.disabled}
              style={{
                width: "100%",
                padding: "13px 0",
                borderRadius: 10,
                background: "linear-gradient(135deg, #1D4ED8, #0E7490)",
                color: "#fff",
                border: "none",
                fontSize: 15,
                fontWeight: 800,
                cursor: "pointer",
                fontFamily: "inherit",
                letterSpacing: "0.01em",
              }}
            >
              {createCheckout.isPending ? (isQuebec ? "Ouverture du paiement…" : "Opening checkout…") : referral.action ?? (isQuebec ? `Acheter le cours - ${referral.price ?? offer.priceLabel} →` : endedPass ? `Renew 12-Month Exam Pass - ${referral.price ?? offer.priceLabel} →` : `Buy 12-Month Exam Pass - ${referral.price ?? offer.priceLabel} →`)}
            </button>
          <p style={{ fontSize: 11, color: "#5B6B82", margin: "0 0 4px", textAlign: "center" }}>
            {isQuebec ? "Paiement unique · Accès de 12 mois après paiement · Sans abonnement" : "One-time payment · 12 months of access from successful payment · No subscription"}
          </p>
          {checkoutError?.offer === offerGeneration && <p role="alert">{checkoutError.message}</p>}
            </>
          ) : (
            <Link href={buildPricingHref(productKey, new URLSearchParams(searchString).get("province"), searchString)}>
              <button
                style={{
                  width: "100%",
                  padding: "13px 0",
                  borderRadius: 10,
                  background: "#F8FAFC",
                  color: "#1D4ED8",
                  border: "1.5px solid #CBD5E1",
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {isQuebec ? "Voir les cours disponibles →" : "View available Exam Passes →"}
              </button>
            </Link>
          )}

          <Link href={isQuebec ? "/quebec#qc-certificats" : courseCatalogueHref(isUSStudy || geoUS)}>
            <button
              style={{
                width: "100%",
                padding: "10px 0",
                borderRadius: 10,
                background: "transparent",
                color: "#5B6B82",
                border: "none",
                fontSize: 12,
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              {isQuebec ? "Voir les autres cours" : "Browse other courses"}
            </button>
          </Link>
        </div>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #E2E8F0" }}>
          {signedInEmail && !isQuebec ? (
            <p style={{ margin: 0, color: "#5B6B82", fontSize: 13, lineHeight: 1.6, overflowWrap: "anywhere" }}>
              Signed in as <strong style={{ color: "#334155" }}>{signedInEmail}</strong>.{" "}
              <a href="/account" style={{ color: "#1D4ED8", fontWeight: 700 }}>Bought with a different email?</a>
            </p>
          ) : (
            <>
          <a
            href={signInHref(`${window.location.pathname}${window.location.search}`)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "11px 16px",
              borderRadius: 10,
              background: "#EFF6FF",
              border: "1px solid #BFDBFE",
              color: "#1D4ED8",
              fontWeight: 700,
              fontSize: 13,
              textDecoration: "none",
              marginBottom: 8,
            }}
          >
            {isQuebec ? "Déjà acheté? Rétablir mon accès →" : "🎫 Already purchased? Restore access →"}
          </a>
          <a
            href={signInHref(`${window.location.pathname}${window.location.search}`)}
            style={{ display: "block", textAlign: "center", color: "#5B6B82", fontWeight: 500, fontSize: 11 }}
          >
            {isQuebec ? "Me connecter à mon compte →" : "Log in to your account →"}
          </a>
            </>
          )}
      </div>
    </div>

      {/* Back link at bottom */}
      <button
        onClick={handleBack}
        style={{
          marginTop: 20,
          background: "transparent",
          border: "none",
          color: "#5B6B82",
          fontSize: 13,
          cursor: "pointer",
          fontFamily: "inherit",
          fontWeight: 500,
        }}
      >
        {isQuebec ? "← Retour" : "← Back"}
      </button>
    </div>
    </>
  );
}
