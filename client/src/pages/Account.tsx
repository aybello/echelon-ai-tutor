import { useT } from "@/lib/siteLanguage";
import { EndedPassList } from "@/components/EndedPassList";
import { accessEndByCourse, endedPasses, passDate, passDaysLeft, usePassTerms } from "@/lib/passTerms";
import { PersonalBillingSession, type BillingLifetime } from "@/components/PersonalBillingSession";
import { OperatorReceipts } from "@/components/OperatorReceipts";
import { getAllCourses, getCoursesForFamily } from "@shared/courseRegistry";
import { tradeForCourse } from "@shared/trades";
import { wastewaterStreamForProduct } from "@shared/wastewaterPaths";
// Account.tsx — Sign in / My Account
// Design: Light theme — white cards, #F1F5F9 background, slate text (matches site)
import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Link, useSearch } from "wouter";
import GamesPassButton from "@/components/GamesPassButton";
import { trpc } from "@/lib/trpc";
import { normalizeLearnerEmail } from "@/lib/managerLearnerAccess";
import { managerAccountDestination } from "@/lib/managerAccountRoute";
import { getAllUnlockedExamTypes } from "@shared/products";
// Pure catalogue mapping; this module has no Stripe SDK or server dependencies.
import { getAllSubscriptionExamTypes } from "../../../server/stripe/subscriptionProducts";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import ExamDateTracker from "@/components/ExamDateTracker";
import { MyCertificates } from "@/components/MyCertificates";
import { toast } from "sonner";
import { sanitizeAccountNext, sharedWpiStudyLinks } from "./accountAccess";
import { AccountCoursePasses } from "@/components/AccountCoursePasses";

// Resolve labels from the current language on every render, never at module load.
function accountExamMeta(tr: ReturnType<typeof useT>) {
  // Map each exam type to its display info and links
  const EXAM_META: Record<
    string,
    { label: string; quizPath: string; mockPath?: string; formulaPath?: string; flashcardPath?: string; color: string; bg: string; icon: string; track: string }
  > = {
    oit: { label: tr("OIT Practice Pass", "Accès à la pratique OIT"), quizPath: "/quiz", mockPath: "/oit-mock", formulaPath: "/formulas", flashcardPath: "/oit-water-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "💧", track: "Ontario" },
    "oit-ww": { label: tr("OIT Wastewater Practice Pass", "Accès à la pratique OIT en eaux usées"), quizPath: "/oit-ww", mockPath: "/oit-ww-mock", formulaPath: "/formulas-ww1", flashcardPath: "/oit-ww-flashcards", color: "#065F46", bg: "#ECFDF5", icon: "🌿", track: "Ontario" },
    "class1-water": { label: tr("Class 1 Water Treatment Pass", "Accès au traitement de l’eau de classe 1"), quizPath: "/class1-water", mockPath: "/class1-water-mock", formulaPath: "/formulas-water1", flashcardPath: "/class1-water-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "🚰", track: "Ontario" },
    "class1-ww": { label: tr("Class 1 Wastewater Treatment Pass", "Accès au traitement des eaux usées de classe 1"), quizPath: "/class1-ww", mockPath: "/class1-ww-mock", formulaPath: "/formulas-ww1", flashcardPath: "/class1-ww-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🌊", track: "Ontario" },
    wqa: { label: tr("Water Quality Analyst Pass", "Accès à la préparation pour analyste de la qualité de l’eau"), quizPath: "/wqa", mockPath: "/wqa-mock", formulaPath: "/formulas-wqa", flashcardPath: "/wqa-flashcards", color: "#7C3AED", bg: "#F5F3FF", icon: "🔬", track: "Ontario" },
    "class2-water": { label: tr("Class 2 Water Treatment Pass", "Accès au traitement de l’eau de classe 2"), quizPath: "/class2-water", mockPath: "/class2-water-mock", formulaPath: "/formulas-water2", flashcardPath: "/class2-water-flashcards", color: "#0E7490", bg: "#ECFEFF", icon: "🚰", track: "Ontario" },
    "class3-water": { label: tr("Class 3 Water Treatment Pass", "Accès au traitement de l’eau de classe 3"), quizPath: "/class3-water", mockPath: "/class3-water-mock", formulaPath: "/formulas-water3", flashcardPath: "/class3-water-flashcards", color: "#1E40AF", bg: "#EFF6FF", icon: "🚰", track: "Ontario" },
    "class4-water": { label: tr("Class 4 Water Treatment Pass", "Accès au traitement de l’eau de classe 4"), quizPath: "/class4-water", mockPath: "/class4-water-mock", formulaPath: "/formulas-water4", flashcardPath: "/class4-water-flashcards", color: "#4C1D95", bg: "#F5F3FF", icon: "🚰", track: "Ontario" },
    "class2-ww": { label: tr("Class 2 Wastewater Treatment Pass", "Accès au traitement des eaux usées de classe 2"), quizPath: "/class2-ww", mockPath: "/class2-ww-mock", formulaPath: "/formulas-ww2", flashcardPath: "/class2-ww-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🌊", track: "Ontario" },
    "class3-ww": { label: tr("Class 3 Wastewater Treatment Pass", "Accès au traitement des eaux usées de classe 3"), quizPath: "/class3-ww", mockPath: "/class3-ww-mock", formulaPath: "/formulas-ww3", flashcardPath: "/class3-ww-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🌊", track: "Ontario" },
    "class4-ww": { label: tr("Class 4 Wastewater Treatment Pass", "Accès au traitement des eaux usées de classe 4"), quizPath: "/class4-ww", flashcardPath: "/class4-ww-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🌊", track: "Ontario" },
    "class1-water-dist": { label: tr("Class 1 Water Distribution and Supply Pass", "Accès à la distribution et à l’approvisionnement en eau de classe 1"), quizPath: "/class1-water-dist", mockPath: "/class1-water-dist-mock", flashcardPath: "/class1-water-dist-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "🔧", track: "Ontario" },
    "limited-surface-water": { label: tr("Limited System Surface Water Pass", "Accès au réseau limité d’eau de surface"), quizPath: "/limited-surface-water", mockPath: "/limited-surface-water-mock", flashcardPath: "/limited-surface-water-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "🏕️", track: "Ontario" },
    "electrician-309a": { label: tr("Red Seal Construction Electrician Pass", "Accès au cours d’électricien en construction, Sceau rouge"), quizPath: "/electrician-309a", mockPath: "/electrician-309a-mock", formulaPath: "/electrician-309a-formulas", flashcardPath: "/electrician-309a-flashcards", color: "#B45309", bg: "#FFFBEB", icon: "⚡", track: "Ontario" },
    "class2-water-dist": { label: tr("Class 2 Water Distribution and Supply Pass", "Accès à la distribution et à l’approvisionnement en eau de classe 2"), quizPath: "/class2-water-dist", mockPath: "/class2-water-dist-mock", flashcardPath: "/class2-water-dist-flashcards", color: "#0E7490", bg: "#ECFEFF", icon: "🔧", track: "Ontario" },
    "class3-water-dist": { label: tr("Class 3 Water Distribution and Supply Pass", "Accès à la distribution et à l’approvisionnement en eau de classe 3"), quizPath: "/class3-water-dist", mockPath: "/class3-water-dist-mock", flashcardPath: "/class3-water-dist-flashcards", color: "#1E40AF", bg: "#EFF6FF", icon: "🔧", track: "Ontario" },
    "class4-water-dist": { label: tr("Class 4 Water Distribution and Supply Pass", "Accès à la distribution et à l’approvisionnement en eau de classe 4"), quizPath: "/class4-water-dist", mockPath: "/class4-water-dist-mock", flashcardPath: "/class4-water-dist-flashcards", color: "#4C1D95", bg: "#F5F3FF", icon: "🔧", track: "Ontario" },
    "class1-wastewater-coll": { label: tr("Class 1 Wastewater Collection Pass", "Accès à la collecte des eaux usées de classe 1"), quizPath: "/class1-wastewater-coll", mockPath: "/class1-wastewater-coll-mock", flashcardPath: "/class1-wastewater-coll-flashcards", color: "#065F46", bg: "#ECFDF5", icon: "🏗️", track: "Ontario" },
    "class2-wastewater-coll": { label: tr("Class 2 Wastewater Collection Pass", "Accès à la collecte des eaux usées de classe 2"), quizPath: "/class2-wastewater-coll", mockPath: "/class2-wastewater-coll-mock", flashcardPath: "/class2-wastewater-coll-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🏗️", track: "Ontario" },
    "class3-wastewater-coll": { label: tr("Class 3 Wastewater Collection Pass", "Accès à la collecte des eaux usées de classe 3"), quizPath: "/class3-wastewater-coll", mockPath: "/class3-wastewater-coll-mock", flashcardPath: "/class3-wastewater-coll-flashcards", color: "#1D4ED8", bg: "#EFF6FF", icon: "🏗️", track: "Ontario" },
    "class4-wastewater-coll": { label: tr("Class 4 Wastewater Collection Pass", "Accès à la collecte des eaux usées de classe 4"), quizPath: "/class4-wastewater-coll", mockPath: "/class4-wastewater-coll-mock", flashcardPath: "/class4-wastewater-coll-flashcards", color: "#6D28D9", bg: "#F5F3FF", icon: "🏗️", track: "Ontario" },
    "wpi-class1-water": { label: tr("WPI Class I Water Treatment Pass", "Accès WPI au traitement de l’eau de classe I"), quizPath: "/wpi-class1-water", mockPath: "/wpi-class1-water-mock", formulaPath: "/formulas-wpi-class1", flashcardPath: "/wpi-class1-water-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "🏔️", track: "WPI" },
    "wpi-class2-water": { label: tr("WPI Class II Water Treatment Pass", "Accès WPI au traitement de l’eau de classe II"), quizPath: "/wpi-class2-water", mockPath: "/wpi-class2-water-mock", formulaPath: "/formulas-wpi-class2", flashcardPath: "/wpi-class2-water-flashcards", color: "#0E7490", bg: "#ECFEFF", icon: "🏔️", track: "WPI" },
    "wpi-class3-water": { label: tr("WPI Class III Water Treatment Pass", "Accès WPI au traitement de l’eau de classe III"), quizPath: "/wpi-class3-water", mockPath: "/wpi-class3-water-mock", formulaPath: "/formulas-wpi-class3", flashcardPath: "/wpi-class3-water-flashcards", color: "#1E40AF", bg: "#EFF6FF", icon: "🏔️", track: "WPI" },
    "wpi-class4-water": { label: tr("WPI Class IV Water Treatment Pass", "Accès WPI au traitement de l’eau de classe IV"), quizPath: "/wpi-class4-water", mockPath: "/wpi-class4-water-mock", formulaPath: "/formulas-wpi-class4", flashcardPath: "/wpi-class4-water-flashcards", color: "#4C1D95", bg: "#F5F3FF", icon: "🏔️", track: "WPI" },
    "wpi-class1-wastewater": { label: tr("WPI Class I Wastewater Treatment Pass", "Accès WPI au traitement des eaux usées de classe I"), quizPath: "/wpi-class1-wastewater", mockPath: "/wpi-class1-wastewater-mock", formulaPath: "/formulas-wpi-class1-ww", flashcardPath: "/wpi-class1-wastewater-flashcards", color: "#B45309", bg: "#FFFBEB", icon: "🌿", track: "WPI" },
    "wpi-class2-wastewater": { label: tr("WPI Class II Wastewater Treatment Pass", "Accès WPI au traitement des eaux usées de classe II"), quizPath: "/wpi-class2-wastewater", mockPath: "/wpi-class2-wastewater-mock", formulaPath: "/formulas-wpi-class2-ww", flashcardPath: "/wpi-class2-wastewater-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🌿", track: "WPI" },
    "wpi-class3-wastewater": { label: tr("WPI Class III Wastewater Treatment Pass", "Accès WPI au traitement des eaux usées de classe III"), quizPath: "/wpi-class3-wastewater", mockPath: "/wpi-class3-wastewater-mock", formulaPath: "/formulas-wpi-class3-ww", flashcardPath: "/wpi-class3-wastewater-flashcards", color: "#1D4ED8", bg: "#EFF6FF", icon: "🌿", track: "WPI" },
    "wpi-class4-wastewater": { label: tr("WPI Class IV Wastewater Treatment Pass", "Accès WPI au traitement des eaux usées de classe IV"), quizPath: "/wpi-class4-wastewater", mockPath: "/wpi-class4-wastewater-mock", formulaPath: "/formulas-wpi-class4-ww", flashcardPath: "/wpi-class4-wastewater-flashcards", color: "#6D28D9", bg: "#F5F3FF", icon: "🌿", track: "WPI" },
    "wpi-class1-water-dist": { label: tr("WPI Class I Water Distribution Pass", "Accès WPI à la distribution d’eau de classe I"), quizPath: "/wpi-class1-water-dist", mockPath: "/wpi-class1-water-dist-mock", formulaPath: "/formulas-wpi-class1", flashcardPath: "/wpi-class1-water-dist-flashcards", color: "#0369A1", bg: "#F0F9FF", icon: "🔧", track: "WPI" },
    "wpi-class2-water-dist": { label: tr("WPI Class II Water Distribution Pass", "Accès WPI à la distribution d’eau de classe II"), quizPath: "/wpi-class2-water-dist", mockPath: "/wpi-class2-water-dist-mock", formulaPath: "/formulas-wpi-class2", flashcardPath: "/wpi-class2-water-dist-flashcards", color: "#0E7490", bg: "#ECFEFF", icon: "🔧", track: "WPI" },
    "wpi-class3-water-dist": { label: tr("WPI Class III Water Distribution Pass", "Accès WPI à la distribution d’eau de classe III"), quizPath: "/wpi-class3-water-dist", mockPath: "/wpi-class3-water-dist-mock", formulaPath: "/formulas-wpi-class3", flashcardPath: "/wpi-class3-water-dist-flashcards", color: "#1E40AF", bg: "#EFF6FF", icon: "🔧", track: "WPI" },
    "wpi-class4-water-dist": { label: tr("WPI Class IV Water Distribution Pass", "Accès WPI à la distribution d’eau de classe IV"), quizPath: "/wpi-class4-water-dist", mockPath: "/wpi-class4-water-dist-mock", formulaPath: "/formulas-wpi-class4", flashcardPath: "/wpi-class4-water-dist-flashcards", color: "#4C1D95", bg: "#F5F3FF", icon: "🔧", track: "WPI" },
    "wpi-class1-water-coll": { label: tr("WPI Class I Wastewater Collection Pass", "Accès WPI à la collecte des eaux usées de classe I"), quizPath: "/wpi-class1-water-coll", mockPath: "/wpi-class1-water-coll-mock", formulaPath: "/formulas-wpi-class1-ww", flashcardPath: "/wpi-class1-water-coll-flashcards", color: "#065F46", bg: "#ECFDF5", icon: "🏗️", track: "WPI" },
    "wpi-class2-water-coll": { label: tr("WPI Class II Wastewater Collection Pass", "Accès WPI à la collecte des eaux usées de classe II"), quizPath: "/wpi-class2-water-coll", mockPath: "/wpi-class2-water-coll-mock", formulaPath: "/formulas-wpi-class2-ww", flashcardPath: "/wpi-class2-water-coll-flashcards", color: "#0F766E", bg: "#F0FDFA", icon: "🏗️", track: "WPI" },
    "wpi-class3-water-coll": { label: tr("WPI Class III Wastewater Collection Pass", "Accès WPI à la collecte des eaux usées de classe III"), quizPath: "/wpi-class3-water-coll", mockPath: "/wpi-class3-water-coll-mock", formulaPath: "/formulas-wpi-class3-ww", flashcardPath: "/wpi-class3-water-coll-flashcards", color: "#1D4ED8", bg: "#EFF6FF", icon: "🏗️", track: "WPI" },
    "wpi-class4-water-coll": { label: tr("WPI Class IV Wastewater Collection Pass", "Accès WPI à la collecte des eaux usées de classe IV"), quizPath: "/wpi-class4-water-coll", mockPath: "/wpi-class4-water-coll-mock", formulaPath: "/formulas-wpi-class4-ww", flashcardPath: "/wpi-class4-water-coll-flashcards", color: "#6D28D9", bg: "#F5F3FF", icon: "🏗️", track: "WPI" },
    "us-class1-water": { label: tr("US Class I Water Treatment Practice Pass", "Accès aux exercices de traitement de l’eau de classe I aux États-Unis"), quizPath: "/us-class1-water", mockPath: "/us-class1-water-mock", formulaPath: "/formulas-us-class1", flashcardPath: "/us-class1-water-flashcards", color: "#0E7490", bg: "#ECFEFF", icon: "🇺🇸", track: "US" },
    "us-class1-water-dist": { label: tr("US Class I Water Distribution Practice Pass", "Accès aux exercices de distribution d’eau de classe I aux États-Unis"), quizPath: "/us-class1-water-dist", mockPath: "/us-class1-water-dist-mock", formulaPath: "/formulas-us-class1", flashcardPath: "/us-class1-water-dist-flashcards", color: "#1D4ED8", bg: "#EFF6FF", icon: "🇺🇸", track: "US" },
    "us-texas-class-d-water": { label: tr("Texas Class D Water Practice Pass", "Accès aux exercices sur l’eau de classe D au Texas"), quizPath: "/us-texas-class-d-water", mockPath: "/us-texas-class-d-water-mock", formulaPath: "/formulas-us-texas-class-d-water", flashcardPath: "/us-texas-class-d-water-flashcards", color: "#7C3AED", bg: "#F5F3FF", icon: "⭐", track: "US" },
  };

  // State-bank product identities use canonical registry paths after restoration.
  for (const course of getAllCourses().filter(course => course.examFamily === "us-state" && course.isActive)) {
    EXAM_META[course.courseKey] ??= { label: course.displayName, quizPath: course.quizPath,
      mockPath: course.mockExamPath, flashcardPath: course.flashcardPath ?? undefined,
      formulaPath: course.formulaPath ?? undefined, color: "#0369A1", bg: "#F0F9FF", icon: "US", track: "US" };
  }
  return EXAM_META;
}

/** Small inline mastery progress badge for flashcard stats */
function MasteryBadge({ knownCount, totalCards }: { knownCount: number; totalCards: number }) {
  if (!totalCards) return null;
  const pct = Math.round((knownCount / totalCards) * 100);
  const color = pct >= 80 ? "#16a34a" : pct >= 50 ? "#d97706" : "#94a3b8";
  // The bar keeps its light colours. The words use darker ones that stay readable on white.
  const textColor = pct >= 80 ? "#15803D" : pct >= 50 ? "#B45309" : "#5B6B82";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: textColor, fontWeight: 700 }}>
      <span style={{ display: "inline-block", width: 56, height: 4, borderRadius: 4, background: "#E2E8F0", overflow: "hidden" }}>
        <span style={{ display: "block", width: pct + "%", height: "100%", background: color, borderRadius: 4, transition: "width 0.4s ease" }} />
      </span>
      {knownCount}/{totalCards} cards mastered ({pct}%)
    </span>
  );
}

/** Write product keys + email to localStorage so PurchaseGate can verify access */
function restoreLocalStorage(email: string, productKeys: string[]) {
  try {
    localStorage.setItem("echelon_trial_email", email);
    localStorage.setItem("echelon_purchased_products", JSON.stringify(productKeys));
    localStorage.setItem("echelon_trial_unlocked", "true");
  } catch { /* ignore */ }
}

/** Access on another device section — only shown to OAuth users who may need OTP on mobile */
function OtpAccessSection({ email }: { email: string }) {
  const tr = useT();
  return (
    <div style={{
      background: "#F8FAFC", border: "1px solid #E2E8F0",
      borderRadius: 12, padding: "14px 20px", marginBottom: 24,
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 18 }}>📱</span>
        <div>
          <p style={{ color: "#1E293B", fontWeight: 700, fontSize: 12, margin: "0 0 2px" }}>{tr("Access on another device", "Accès sur un autre appareil")}</p>
          <p style={{ color: "#5B6B82", fontSize: 12, margin: 0 }}>{tr("Use a 6-digit code sent to", "Utilisez un code à 6 chiffres envoyé à")} <strong>{email}</strong> {tr("to access your courses on mobile or another browser.", "pour accéder à vos cours sur un appareil mobile ou dans un autre navigateur.")}</p>
        </div>
      </div>
      <a
        href="/login/otp"
        style={{
          padding: "8px 16px", borderRadius: 8, border: "none",
          background: "linear-gradient(135deg, #1D4ED8, #0E7490)",
          color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer",
          fontFamily: "inherit", whiteSpace: "nowrap", textDecoration: "none", display: "inline-block",
        }}
      >
        {tr("Get Code →", "Obtenir un code →")}
      </a>
    </div>
  );
}

export default function Account() {
  return <PersonalBillingSession>{session => <AccountContent {...session} />}</PersonalBillingSession>;
}

export function AccountContent({ isCurrent, returning }: BillingLifetime) {
  const tr = useT();
  const EXAM_META = accountExamMeta(tr);
  usePageMeta({
    title: tr("My Account — Echelon Institute", "Mon compte — Echelon Institute"),
    description: tr("Sign in with the email you bought with, or the one your team invited, to see your Echelon Institute courses on any device.", "Connectez-vous avec l’adresse courriel utilisée pour votre achat, ou celle où votre équipe vous a invité, pour retrouver vos cours Echelon Institute sur tout appareil."),
    keywords: "restore access, my passes, Echelon Institute account",
    noindex: true
  });

  const [email, setEmail] = useState(() => {
    if (returning) return "";
    try {
      return localStorage.getItem("echelon_subscription_email") ?? localStorage.getItem("echelon_trial_email") ?? "";
    } catch { return ""; }
  });
  const [emailError, setEmailError] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  const search = useSearch();
  const managerDestination = managerAccountDestination(search);
  const isPersonalBilling = managerDestination === null;
  // The default manager redirect is also /team. Only name a manager task
  // when one explicit, validated destination actually requested it.
  const nextValues = new URLSearchParams(search).getAll("next");
  const teamSignIn = !isPersonalBilling && nextValues.length === 1 &&
    managerDestination === sanitizeAccountNext(nextValues[0]);

  const { user, isAuthenticated, logout, loading, error: authError } = useAuth();

  // FIX 3: Detect verified email session (OTP/magic-link users who are not OAuth-authenticated)
  const emailSessionQuery = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const emailSession: string | null = emailSessionQuery.data?.email ?? null;
  const submittedEmail = isAuthenticated ? user?.email ?? null : emailSession;
  // Combined auth: either OAuth or email session
  const checkingIdentity = loading || emailSessionQuery.isLoading;
  const differentAccounts = !!(emailSession && isAuthenticated && user?.email &&
    normalizeLearnerEmail(user.email) !== normalizeLearnerEmail(emailSession));
  const identityUnavailable = (!isAuthenticated && !emailSession && !!authError) || emailSessionQuery.isError || differentAccounts;
  const isAnyAuthenticated = !checkingIdentity && !identityUnavailable && (isAuthenticated || !!emailSession);

  // FIX 4: Use live entitlements as primary data source for course display
  const entitlementsQuery = trpc.access.auditMyEntitlements.useQuery(
    undefined,
    { enabled: isAnyAuthenticated, retry: false, staleTime: 60_000 }
  );
  const ownerMismatch = entitlementsQuery.data?.email !== undefined && isAnyAuthenticated &&
    normalizeLearnerEmail(entitlementsQuery.data.email) !== normalizeLearnerEmail(submittedEmail);
  const isManager = isAnyAuthenticated && !ownerMismatch && !entitlementsQuery.isError &&
    (entitlementsQuery.data?.isManager ?? false);

  // Municipal managers own a team licence pool, not an individual practice
  // pass. Sending them through the individual empty state incorrectly says
  // their purchase is missing. Route active managers to their team workspace.
  useEffect(() => {
    if (!isManager || managerDestination === null) return;
    window.location.replace(managerDestination);
  }, [isManager, managerDestination]);

  // Shared-device reset must end httpOnly sessions as well as cached access.
  const handleClearDeviceState = logout;

  // Logout clears both session types, storage, and query caches, then hard-navigates
  // to /account's signed-out code sign-in form. Do not just reset the local email.
  const handleSwitchEmail = logout;

  const getPurchases = trpc.stripe.getMyPurchases.useQuery(
    undefined,
    { enabled: !!isAuthenticated, retry: false } // OAuth only — entitlementsQuery covers email sessions
  );

  const getSubscriptions = trpc.stripe.getMySubscriptions.useQuery(
    undefined,
    { enabled: !!isAuthenticated, retry: false } // OAuth only — entitlementsQuery covers email sessions
  );
  const getEmailSubscriptions = trpc.stripe.getMySubscriptionsForEmailSession.useQuery(
    undefined,
    { enabled: !isAuthenticated && !!emailSession, retry: false }
  );
  const personalSubscriptions = (isAuthenticated
    ? getSubscriptions.data?.subscriptions
    : getEmailSubscriptions.data?.subscriptions
  )?.filter(sub => sub.orgId == null) ?? [];

  const createBillingPortal = trpc.stripe.createBillingPortalSession.useMutation({
    onSuccess: (data) => {
      if (isCurrent() && data?.url) window.open(data.url, "_blank", "noopener,noreferrer");
    },
    onError: (err) => {
      if (!isCurrent()) return;
      toast.error(tr("Could not open billing portal", "Impossible d’ouvrir le portail de facturation"), { description: err.message });
    },
  });

  const handleManageSubscription = () => {
    setPortalLoading(true);
    createBillingPortal.mutate(
      { scope: "personal" },
      { onSettled: () => setPortalLoading(false) }
    );
  };

  // OTP login redirect state — email form now redirects to /login/otp with email pre-filled
  const [otpRedirecting, setOtpRedirecting] = useState(false);

  // FIX 4: Prefer live entitlements as primary source; fall back to legacy purchase queries for OAuth users
  const entitlementCourses = entitlementsQuery.data?.accessibleCourses ?? [];
  const personalExamTypes = [
    ...getAllUnlockedExamTypes(entitlementsQuery.data?.purchasedProductKeys ?? []),
    ...getAllSubscriptionExamTypes(personalSubscriptions),
  ].filter((v, i, a) => a.indexOf(v) === i);
  const unlockedExamTypes = isPersonalBilling ? personalExamTypes : entitlementCourses.length > 0
    ? entitlementCourses.map((c: { courseKey: string }) => c.courseKey)
    : [
        ...(getPurchases.data?.unlockedExamTypes ?? []),
        ...(getSubscriptions.data?.unlockedExamTypes ?? []),
      ].filter((v, i, a) => a.indexOf(v) === i);
  const hasActiveAccess = unlockedExamTypes.length > 0;
  // When each one-time pass ends, and the passes that already have. A learner
  // can plan around the date, and an ended pass is named with a way to renew.
  // Personal Billing lists only what the learner bought, but a course their team
  // keeps open needs no renewal, so that check uses every course they can open.
  const { passes, openCourses, sharedCourses, checking: checkingPasses } = usePassTerms(isAnyAuthenticated && !ownerMismatch);
  const accessEnds = accessEndByCourse(passes, isPersonalBilling ? [] : sharedCourses);
  const endedPassList = endedPasses(passes, openCourses);
  const accessLine = (examType: string) => {
    const end = accessEnds.get(examType);
    if (!end) return null; // a team seat, a subscription, or a pass with no end date
    const days = passDaysLeft(end);
    const date = passDate(end, tr("en", "fr") === "fr");
    return (
      <p style={{ color: days <= 30 ? "#B45309" : "#475569", fontSize: 12, fontWeight: 600, margin: "3px 0 0" }}>
        {tr(`Access until ${date}`, `Accès jusqu’au ${date}`)}
        {days <= 30 && tr(` · ${days} day${days === 1 ? "" : "s"} left`, ` · ${days} jour${days === 1 ? "" : "s"} restant${days === 1 ? "" : "s"}`)}
      </p>
    );
  };

  const getFlashcardProgress = trpc.flashcard.getAllProgress.useQuery(
    undefined,
    {
      enabled: !!submittedEmail && isAnyAuthenticated && unlockedExamTypes.some((key: string) => !wastewaterStreamForProduct(key)),
      retry: false, staleTime: 30_000,
    }
  );
  const flashcardMastery = getFlashcardProgress.data?.progress ?? {};

  // Old receipts remain available after access ends. Only current entitlements
  // may populate the legacy course shortcuts on this device.
  useEffect(() => {
    const keys = entitlementsQuery.data?.purchasedProductKeys;
    if (isAnyAuthenticated && !ownerMismatch && submittedEmail && keys?.length && !entitlementsQuery.isFetching && !entitlementsQuery.isError) {
      restoreLocalStorage(submittedEmail, keys);
    }
  }, [submittedEmail, isAnyAuthenticated, ownerMismatch, entitlementsQuery.data, entitlementsQuery.isFetching, entitlementsQuery.isError]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError(tr("Please enter a valid email address.", "Veuillez saisir une adresse courriel valide."));
      return;
    }
    // Redirect to OTP login with email pre-filled
    // Forward the ?next= param if it is a safe same-application relative path
    const rawNext = isPersonalBilling ? "/account?billing=personal" : new URLSearchParams(search).get("next") ?? "";
    const safeNext = sanitizeAccountNext(rawNext);
    setOtpRedirecting(true);
    window.location.href = `/login/otp?email=${encodeURIComponent(trimmed)}${safeNext ? `&next=${encodeURIComponent(safeNext)}` : ""}`;
  };

  const checkingAccess = isAnyAuthenticated && (entitlementsQuery.isLoading ||
    getPurchases.isLoading || getSubscriptions.isLoading || getEmailSubscriptions.isLoading);
  const accessUnavailable = isAnyAuthenticated && (ownerMismatch || entitlementsQuery.isError ||
    getPurchases.isError || getSubscriptions.isError || getEmailSubscriptions.isError);
  if (checkingIdentity || checkingAccess) {
    return <main className="mx-auto max-w-xl p-8" role="status">
      {tr("Checking your account and course access…", "Vérification de votre compte et de vos accès…")}
    </main>;
  }
  if (identityUnavailable || accessUnavailable) {
    return <main className="mx-auto max-w-xl space-y-5 p-8 text-slate-900">
      <h1 className="text-2xl font-bold">{tr("Check your account again", "Vérifiez votre compte de nouveau")}</h1>
      <p role="alert">{differentAccounts || ownerMismatch
        ? tr("Your sign-in changed. Sign out and use the email from your receipt.", "Votre connexion a changé. Déconnectez-vous et utilisez l’adresse courriel de votre reçu.")
        : tr("We couldn’t confirm your passes. Try again before making another purchase.", "Nous n’avons pas pu confirmer vos accès. Réessayez avant d’effectuer un autre achat.")}</p>
      <button type="button" onClick={() => window.location.reload()} className="min-h-11 rounded-lg bg-blue-700 px-5 text-white">
        {tr("Check again", "Réessayer")}
      </button>
      <button type="button" className="block min-h-11 text-blue-700 underline" onClick={handleSwitchEmail}>
        {tr("Sign out and use a different email", "Se déconnecter et utiliser une autre adresse courriel")}
      </button>
    </main>;
  }

  if (isManager && !isPersonalBilling) {
    return (
      <div className="learner-redesign learner-account-page" style={{ fontFamily: "'Sora', sans-serif", background: "#F1F5F9", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <p style={{ color: "#475569", fontWeight: 700 }}>{tr("Opening your team dashboard…", "Ouverture du tableau de bord de votre équipe…")}</p>
      </div>
    );
  }

  // The community is for water operators. Someone whose passes are all in another trade does not need it.
  const otherTradeOnly = unlockedExamTypes.length > 0 && !unlockedExamTypes.some((t: string) => (tradeForCourse(t) ?? "water") === "water");
  const ontarioPasses = unlockedExamTypes.filter((t: string) => EXAM_META[t]?.track === "Ontario");
  const wpiPasses = unlockedExamTypes.filter((t: string) => EXAM_META[t]?.track === "WPI");
  const usPasses = unlockedExamTypes.filter((t: string) => EXAM_META[t]?.track === "US");
  // Use the active Québec registry only for courses already unlocked on this account.
  const quebecPasses = getCoursesForFamily("qc-state").filter(course => unlockedExamTypes.includes(course.courseKey));
  const otherPasses = unlockedExamTypes.filter((t: string) => !EXAM_META[t] && !quebecPasses.some(course => course.courseKey === t));

  return (
    <div className="learner-redesign learner-account-page" style={{ fontFamily: "'Sora', sans-serif", background: "#F1F5F9", minHeight: "100vh" }}>
      <SiteNav currentPath="/account" />

      <style>{`
        .account-page { max-width: 680px; margin: 0 auto; padding: 48px 24px 120px; }
        .account-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
        .pass-row { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px; border-bottom: 1px solid #F1F5F9; }
        .pass-row-main { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; }
        .pass-row-main.multi-state-pass { flex-direction: column; align-items: flex-start; }
        .multi-state-pass .pass-actions { flex-wrap: wrap; width: 100%; }
        .pass-row:last-child { border-bottom: none; }
        .pass-actions { display: flex; gap: 8px; flex-shrink: 0; }
        .pass-btn { padding: 6px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; border: none; cursor: pointer; font-family: inherit; text-decoration: none; display: inline-block; white-space: nowrap; }
        .step-badge { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; flex-shrink: 0; }
        @media (max-width: 600px) {
          .account-page { padding: 32px 16px 120px; }
          .pass-row { flex-direction: column; align-items: flex-start; gap: 10px; }
          .pass-row-main { flex-direction: column; align-items: stretch; }
          .pass-actions { flex-wrap: wrap; }
          .pass-actions .pass-btn { padding: 11px 14px; font-size: 13px; }
          .restore-form-row { flex-direction: column !important; }
          .restore-form-row input { width: 100% !important; }
          .restore-form-row button { width: 100% !important; min-height: 48px !important; }
        }
      `}</style>

      <div className="account-page" data-account-label={
        teamSignIn ? tr("Team access / Account", "Accès équipe / Compte")
        : isPersonalBilling ? tr("My purchases / Receipts", "Mes achats / Reçus")
        : tr("Learner access / Account", "Accès apprenant / Compte")
      }>

        {/* Header */}
        <div style={{ textAlign: "left", marginBottom: 26 }}>
          <h1 style={{ fontSize: 30, fontWeight: 900, color: "#0F172A", margin: "0 0 10px", letterSpacing: "-0.02em" }}>
            {isAnyAuthenticated ? (isPersonalBilling ? tr("Individual Billing & Passes", "Facturation & accès individuels") : tr("My Account", "Mon compte"))
              : teamSignIn ? tr("Sign in to manage your team", "Connectez-vous pour gérer votre équipe")
              : isPersonalBilling ? tr("Sign in for your receipts", "Connectez-vous pour obtenir vos reçus")
              : tr("Sign in", "Connexion")}
          </h1>
          <p style={{ fontSize: 15, color: "#475569", maxWidth: 600, margin: 0, lineHeight: 1.6 }}>
            {isPersonalBilling && isAnyAuthenticated
              ? isManager
                ? tr("Personal and team purchases stay separate. When you view this page, nothing is transferred to your team.", "Les achats personnels et ceux de l’équipe restent séparés. Consulter cette page ne transfère rien à votre équipe.")
                : tr("Download receipts for your individual exam passes, even after they expire.", "Téléchargez les reçus de vos accès individuels aux examens, même après leur expiration.")
              : isAuthenticated
              ? tr("View your receipts, passes, subscriptions and team seats.", "Consultez vos reçus, vos accès, vos abonnements et vos places d’équipe.")
              : emailSession
              ? tr(`Signed in as ${emailSession}. Your receipts and active passes are shown below.`, `Connexion avec ${emailSession}. Vos reçus et vos accès actifs figurent ci-dessous.`)
              : teamSignIn
              ? tr("Use your team administrator email. We’ll send a six-digit code to open your team dashboard.", "Utilisez le courriel associé à la gestion de votre équipe. Un code à six chiffres vous permettra d’ouvrir votre tableau de bord.")
              : isPersonalBilling
              ? tr("Sign in with the email you used at checkout to view your receipts.", "Connectez-vous avec l’adresse courriel utilisée lors du paiement pour consulter vos reçus.")
              : tr("Enter the email you bought with, or the one your team invited. If it matches an account, we will email you a six-digit code to sign in. There is no password.", "Entrez l’adresse courriel utilisée pour votre achat, ou celle où votre équipe vous a invité. Si elle correspond à un compte, nous vous enverrons un code à six chiffres pour vous connecter. Aucun mot de passe n’est requis.")}
          </p>
          {isPersonalBilling && isManager && (
            <Link href="/team" style={{ display: "inline-block", marginTop: 12, color: "#1D4ED8", fontSize: 13, fontWeight: 700 }}>
              {tr("Return to team dashboard →", "Retour au tableau de bord de l’équipe →")}
            </Link>
          )}
        </div>

        {isAnyAuthenticated && <OperatorReceipts key={submittedEmail} expanded={isPersonalBilling || !hasActiveAccess} />}
        {isAnyAuthenticated && !otherTradeOnly && <a href="/community" className="mb-5 flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50 px-5 py-3 text-sm text-blue-900">
          <strong>{tr("Operator community", "Communauté des opérateurs")}</strong>
          <span>{tr("Study with coworkers and share Echelon", "Étudier et partager Echelon avec vos collègues")} →</span>
        </a>}


        {/* Operator's own tracked certificates (renders only when some are on file) */}
        {isAnyAuthenticated && <MyCertificates />}

        {/* How it works */}
        {!isAnyAuthenticated && (
          <div style={{ display: "flex", gap: 16, marginBottom: 32, justifyContent: "center", flexWrap: "wrap" }}>
            {[
              { step: "1", label: teamSignIn ? tr("Enter your team email", "Saisissez le courriel de gestion") : tr("Enter your purchase email", "Saisissez l’adresse courriel utilisée pour l’achat"), icon: "✉️" },
              { step: "2", label: tr("Verify the code in your inbox", "Vérifiez le code reçu par courriel"), icon: "🔍" },
              { step: "3", label: teamSignIn ? tr("Open your team dashboard", "Ouvrez le tableau de bord d’équipe")
                : isPersonalBilling ? tr("View your receipts", "Consultez vos reçus") : tr("View your current passes", "Consultez vos accès actuels"), icon: "✅" },
            ].map(s => (
              <div key={s.step} style={{ display: "flex", alignItems: "center", gap: 10, background: "#FFFFFF", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 16px", flex: "1 1 160px", minWidth: 160, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                <div className="step-badge" style={{ background: "#1D4ED8", color: "#fff" }}>{s.step}</div>
                <div>
                  <div style={{ fontSize: 12, color: "#5B6B82", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{s.icon}</div>
                  <div style={{ fontSize: 12, color: "#334155", fontWeight: 600, marginTop: 2 }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Email form — only shown when not signed in */}
        {!isAnyAuthenticated && (
        <div className="account-card" style={{ padding: 28, marginBottom: 24 }}>
          <form onSubmit={handleSubmit}>
            <label htmlFor="restore-email" style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#334155", marginBottom: 8, letterSpacing: "0.02em" }}>
              {teamSignIn ? tr("Team administrator email", "Courriel de gestion de l’équipe")
                : isPersonalBilling ? tr("Checkout email", "Courriel utilisé lors du paiement")
                : tr("Email address", "Adresse courriel")}
            </label>
            <div className="restore-form-row" style={{ display: "flex", gap: 10 }}>
              <input
                id="restore-email"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "restore-error" : undefined}
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit(e as unknown as React.FormEvent)}
                placeholder="jane@example.com"
                autoComplete="email"
                style={{
                  flex: 1, background: "#F8FAFC", border: `1.5px solid ${emailError ? "#EF4444" : "#CBD5E1"}`,
                  borderRadius: 10, padding: "11px 16px", fontSize: 14, color: "#0F172A",
                  fontFamily: "inherit", outline: "none", transition: "border-color 0.15s",
                }}
                onFocus={e => (e.target.style.borderColor = "#3B82F6")}
                onBlur={e => (e.target.style.borderColor = emailError ? "#EF4444" : "#CBD5E1")}
              />
              <button
                type="submit"
                disabled={otpRedirecting}
                style={{
                  padding: "11px 22px", borderRadius: 10, border: "none",
                  background: otpRedirecting ? "#CBD5E1" : "linear-gradient(135deg, #1D4ED8, #0E7490)",
                  color: "#fff", fontSize: 13, fontWeight: 800, cursor: otpRedirecting ? "not-allowed" : "pointer",
                  fontFamily: "inherit", whiteSpace: "nowrap", flexShrink: 0,
                }}
              >
                {otpRedirecting ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ display: "inline-block", width: 12, height: 12, border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                    {tr("Redirecting…", "Redirection…")}
                  </span>
                ) : tr("Sign In with Code →", "Se connecter avec un code →")}
              </button>
            </div>
            {emailError && (
              <p id="restore-error" role="alert" style={{ marginTop: 8, fontSize: 12, color: "#B91C1C", fontWeight: 600 }}>{emailError}</p>
            )}
          </form>

          {/* Trust signals */}
          <div style={{ display: "flex", gap: 20, marginTop: 18, flexWrap: "wrap" }}>
            {[
              { icon: "🔒", text: tr("Only someone who can open your email can see your courses", "Seule une personne ayant accès à vos courriels peut voir vos cours") },
              { icon: "📱", text: tr("Works on any phone or computer", "Fonctionne sur tout téléphone ou ordinateur") },
            ].map(t => (
              <div key={t.text} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13 }} aria-hidden="true">{t.icon}</span>
                <span style={{ fontSize: 13, color: "#475569", fontWeight: 500 }}>{t.text}</span>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* Results — only shown for authenticated users (who have proven inbox ownership) */}
        {isAnyAuthenticated && !(getPurchases.isFetching || entitlementsQuery.isFetching || getSubscriptions.isFetching || getEmailSubscriptions.isFetching) && (
          <AccountCoursePasses key={submittedEmail} enabled={!isPersonalBilling} hasActiveAccess={hasActiveAccess}>
            {hasActiveAccess ? (
              <>
                <EndedPassList passes={endedPassList} checking={checkingPasses} />
                <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-teal-950">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-semibold [overflow-wrap:anywhere]">{submittedEmail}</p>
                    <p className="text-sm text-teal-900">{tr("Use this email to sign in on any device.", "Utilisez cette adresse pour vous connecter sur tout appareil.")}</p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(submittedEmail ?? "");
                      setCopiedEmail(true);
                      setTimeout(() => setCopiedEmail(false), 2000);
                    }}
                    title={tr("Copy email", "Copier l’adresse courriel")}
                    style={{ background: "#DCFCE7", border: "1px solid #BBF7D0", borderRadius: 8, padding: "4px 10px", fontSize: 12, color: "#15803D", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}
                  >
                    {copiedEmail ? tr("Copied!", "Copié !") : tr("Copy email", "Copier le courriel")}
                  </button>
                </div>

                {/* Sign-in link option for other devices */}
                <OtpAccessSection email={submittedEmail ?? ""} />

                {/* Active Subscriptions */}
                {personalSubscriptions.length > 0 && (
                  <div style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>
                      {tr("🔄 Active Individual Subscriptions", "🔄 Abonnements individuels actifs")}
                    </div>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {personalSubscriptions.map((sub) => {
                        const renewalDate = new Date(sub.currentPeriodEnd).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
                        const tierLabel = {
                          "class1": tr("Class 1 All-Access", "Accès complet de classe 1"),
                          "class2": tr("Class 2 All-Access", "Accès complet de classe 2"),
                          "class3": tr("Class 3 All-Access", "Accès complet de classe 3"),
                          "class4": tr("Class 4 All-Access", "Accès complet de classe 4"),
                          "all-access": tr("All-Access Pass", "Accès complet"),
                        }[sub.tier] ?? sub.tier;
                        const provinceLabel = sub.province === "western" ? tr("Western Canada (WPI)", "Ouest canadien (WPI)") : "Ontario";
                        const daysLeft = Math.max(0, Math.ceil((new Date(sub.currentPeriodEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                        return (
                          <div key={sub.id} style={{ padding: "20px 24px", borderBottom: "1px solid #F1F5F9" }}>
                            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                <div style={{ width: 46, height: 46, borderRadius: 12, background: "linear-gradient(135deg, #7C3AED, #4F46E5)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }}>🔑</div>
                                <div>
                                  <p style={{ color: "#0F172A", fontWeight: 800, fontSize: 14, margin: "0 0 3px" }}>{tierLabel}</p>
                                  <p style={{ color: "#5B6B82", fontSize: 12, margin: "0 0 4px" }}>{provinceLabel}</p>
                                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                    <span style={{ fontSize: 12, color: "#15803D", fontWeight: 700, background: "#DCFCE7", border: "1px solid #BBF7D0", borderRadius: 6, padding: "2px 8px" }}>{tr("Active", "Actif")}</span>
                                    <span style={{ fontSize: 12, color: "#5B6B82" }}>Renews {renewalDate}</span>
                                    <span style={{ fontSize: 12, color: daysLeft < 30 ? "#B45309" : "#5B6B82" }}>{daysLeft} days remaining</span>
                                  </div>
                                </div>
                              </div>
                              <button
                                onClick={handleManageSubscription}
                                disabled={portalLoading}
                                style={{
                                  padding: "9px 18px", borderRadius: 10, border: "1.5px solid #7C3AED",
                                  background: portalLoading ? "#F1F5F9" : "#F5F3FF",
                                  color: portalLoading ? "#94A3B8" : "#7C3AED",
                                  fontSize: 12, fontWeight: 700, cursor: portalLoading ? "not-allowed" : "pointer",
                                  fontFamily: "inherit", whiteSpace: "nowrap", flexShrink: 0,
                                }}
                              >
                                {portalLoading ? "Opening..." : tr("Manage Subscription →", "Gérer l’abonnement →")}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div style={{ padding: "12px 24px", background: "#FAFAFA", borderTop: "1px solid #F1F5F9" }}>
                        <p style={{ fontSize: 12, color: "#5B6B82", margin: 0 }}>
                          {tr("Your subscription unlocks all included exam types below. To cancel, update payment, or view invoices, click \"Manage Subscription\" above.", "Votre abonnement vous donne accès à tous les types d’examens inclus ci-dessous. Pour annuler votre abonnement, mettre à jour votre mode de paiement ou consulter vos factures, cliquez sur \"Gérer l’abonnement\" ci-dessus.")}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Ontario passes */}
                {ontarioPasses.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>
                      {tr("🍁 Ontario Certification Passes", "🍁 Accès aux préparations à la certification en Ontario")}
                    </div>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {ontarioPasses.map((examType: string) => {
                        const meta = EXAM_META[examType];
                        if (!meta) return null;
                        return (
                          <div key={examType} className="pass-row">
                            <div className="pass-row-main">
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{ width: 42, height: 42, borderRadius: 10, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                                  {meta.icon}
                                </div>
                                <div>
                                  <p style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, margin: "0 0 3px" }}>{meta.label}</p>
                                  <p style={{ color: "#5B6B82", fontSize: 12, margin: 0 }}>{tr("Unlimited practice · AI Tutor · Mock Exam · Flashcards", "Pratique illimitée · Tuteur IA · Examen blanc · Cartes mémoire")}</p>
                                  {accessLine(examType)}
                                </div>
                              </div>
                              <div className="pass-actions">
                                <Link href={meta.quizPath}>
                                  <span className="pass-btn" style={{ background: meta.color, color: "#fff" }}>{tr("Practice →", "Pratiquer →")}</span>
                                </Link>
                                {meta.mockPath && (
                                  <Link href={meta.mockPath}>
                                    <span className="pass-btn" style={{ background: "#F1F5F9", color: "#475569", border: "1px solid #E2E8F0" }}>{tr("Mock Exam", "Examen blanc")}</span>
                                  </Link>
                                )}
                                {meta.flashcardPath && (
                                  <Link href={meta.flashcardPath}>
                                    <span className="pass-btn" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>{tr("🃏 Flashcards", "🃏 Cartes mémoire")}</span>
                                  </Link>
                                )}
                                {meta.formulaPath && (
                                  <Link href={meta.formulaPath}>
                                    <span className="pass-btn" style={{ background: "#F0FDF4", color: "#15803D" }}>{tr("📐 Formulas", "📐 Formules")}</span>
                                  </Link>
                                )}
                                <GamesPassButton courseKey={examType} />
                              </div>
                            </div>
                            {meta.flashcardPath && flashcardMastery[examType] && (
                              <div style={{ paddingLeft: 54 }}>
                                <MasteryBadge knownCount={flashcardMastery[examType].knownCount} totalCards={flashcardMastery[examType].totalCards} />
                              </div>
                            )}
                            {submittedEmail && (
                              <ExamDateTracker
                                email={submittedEmail}
                                productKey={examType}
                                productLabel={meta.label}
                                color={meta.color}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quebecPasses.length > 0 && (
                  <section lang="fr" aria-labelledby="quebec-passes" style={{ marginBottom: 20 }}>
                    <h2 id="quebec-passes" style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>
                      Cours du Québec
                    </h2>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {quebecPasses.map(course => (
                        <article key={course.courseKey} className="pass-row" aria-label={course.displayName}>
                          <div className="pass-row-main">
                            <h3 style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, margin: 0, minWidth: 0, maxWidth: "100%", overflowWrap: "anywhere" }}>
                              {course.displayName}
                            </h3>
                            <div className="pass-actions">
                              <Link href={course.quizPath} className="pass-btn" style={{ background: "#1757B8", color: "#fff" }}>Pratiquer →</Link>
                              <Link href={course.mockExamPath} className="pass-btn" style={{ background: "#F1F5F9", color: "#475569" }}>Examen de simulation</Link>
                              {course.flashcardPath && (
                                <Link href={course.flashcardPath} className="pass-btn" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>Cartes mémoire</Link>
                              )}
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* WPI passes */}
                {wpiPasses.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>
                      {tr("🌊 WPI Certification Passes", "🌊 Accès aux préparations à la certification WPI")}
                    </div>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {wpiPasses.map((examType: string) => {
                        const card = EXAM_META[examType];
                        if (!card) return null;
                        const meta = { ...card, ...sharedWpiStudyLinks(examType, globalThis.window?.location?.host, search) };
                        return (
                          <div key={examType} className="pass-row">
                            <div className="pass-row-main">
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{ width: 42, height: 42, borderRadius: 10, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                                  {meta.icon}
                                </div>
                                <div>
                                  <p style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, margin: "0 0 3px" }}>{meta.label}</p>
                                  <p style={{ color: "#5B6B82", fontSize: 12, margin: 0 }}>{tr("Unlimited practice · AI Tutor · Mock Exam · Flashcards", "Pratique illimitée · Tuteur IA · Examen blanc · Cartes mémoire")}</p>
                                  {accessLine(examType)}
                                </div>
                              </div>
                              <div className="pass-actions">
                                <Link href={meta.quizPath}>
                                  <span className="pass-btn" style={{ background: meta.color, color: "#fff" }}>{tr("Practice →", "Pratiquer →")}</span>
                                </Link>
                                {meta.mockPath && (
                                  <Link href={meta.mockPath}>
                                    <span className="pass-btn" style={{ background: "#F1F5F9", color: "#475569", border: "1px solid #E2E8F0" }}>{tr("Mock Exam", "Examen blanc")}</span>
                                  </Link>
                                )}
                                {meta.flashcardPath && (
                                  <Link href={meta.flashcardPath}>
                                    <span className="pass-btn" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>{tr("🃏 Flashcards", "🃏 Cartes mémoire")}</span>
                                  </Link>
                                )}
                                {meta.formulaPath && (
                                  <Link href={meta.formulaPath}>
                                    <span className="pass-btn" style={{ background: "#F0FDF4", color: "#15803D" }}>{tr("📐 Formulas", "📐 Formules")}</span>
                                  </Link>
                                )}
                                <GamesPassButton courseKey={examType} />
                              </div>
                            </div>
                            {meta.flashcardPath && flashcardMastery[examType] && (
                              <div style={{ paddingLeft: 54 }}>
                                <MasteryBadge knownCount={flashcardMastery[examType].knownCount} totalCards={flashcardMastery[examType].totalCards} />
                              </div>
                            )}
                            {submittedEmail && (
                              <ExamDateTracker
                                email={submittedEmail}
                                productKey={examType}
                                productLabel={meta.label}
                                color={meta.color}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* U.S. individual passes */}
                {usPasses.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>
                      {tr("🇺🇸 US Exam Passes", "🇺🇸 Accès aux préparations d’examen aux États-Unis")}
                    </div>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {usPasses.map((examType: string) => {
                        const card = EXAM_META[examType];
                        if (!card) return null;
                        const meta = { ...card, ...sharedWpiStudyLinks(examType, globalThis.window?.location?.host, search) };
                        const pass = wastewaterStreamForProduct(examType);
                        return (
                          <div key={examType} className="pass-row">
                            <div className={pass ? "pass-row-main multi-state-pass" : "pass-row-main"}>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{ width: 42, height: 42, borderRadius: 10, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                                  {meta.icon}
                                </div>
                                <div>
                                  <p style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, margin: "0 0 3px" }}>{meta.label}</p>
                                  <p style={{ color: "#5B6B82", fontSize: 12, margin: 0 }}>{pass ? tr("State editions · Practice · AI Tutor", "Éditions par État · Pratique · Tuteur IA") : tr("Unlimited practice · AI Tutor · Mock Exam · Flashcards", "Pratique illimitée · Tuteur IA · Examen blanc · Cartes mémoire")}</p>
                                  {accessLine(examType)}
                                </div>
                              </div>
                              <div className="pass-actions">
                                <Link href={meta.quizPath}>
                                  <span className="pass-btn" style={{ background: meta.color, color: "#fff" }}>{pass ? tr("Choose state →", "Choisir un État →") : tr("Practice →", "Pratiquer →")}</span>
                                </Link>
                                {meta.mockPath && (
                                  <Link href={meta.mockPath}>
                                    <span className="pass-btn" style={{ background: "#F1F5F9", color: "#475569", border: "1px solid #E2E8F0" }}>{tr("Mock Exam", "Examen blanc")}</span>
                                  </Link>
                                )}
                                {meta.flashcardPath && (
                                  <Link href={meta.flashcardPath}>
                                    <span className="pass-btn" style={{ background: "#EFF6FF", color: "#1D4ED8" }}>{tr("🃏 Flashcards", "🃏 Cartes mémoire")}</span>
                                  </Link>
                                )}
                                {meta.formulaPath && (
                                  <Link href={meta.formulaPath}>
                                    <span className="pass-btn" style={{ background: "#F0FDF4", color: "#15803D" }}>{tr("📐 Formulas", "📐 Formules")}</span>
                                  </Link>
                                )}
                                {pass ? <>
                                  <Link href={`${meta.quizPath}?tab=notes`}><span className="pass-btn" style={{ background: "#F0FDF4", color: "#15803D" }}>{tr("Notes", "Notes")}</span></Link>
                                  <Link href={`${meta.quizPath}?tab=games`}><span className="pass-btn" style={{ background: "#FFF7ED", color: "#C2410C" }}>{tr("Play games", "Jouer")}</span></Link>
                                </> : <GamesPassButton courseKey={examType} />}
                              </div>
                            </div>
                            {!pass && meta.flashcardPath && flashcardMastery[examType] && (
                              <div style={{ paddingLeft: 54 }}>
                                <MasteryBadge knownCount={flashcardMastery[examType].knownCount} totalCards={flashcardMastery[examType].totalCards} />
                              </div>
                            )}
                            {!pass && submittedEmail && (
                              <ExamDateTracker email={submittedEmail} productKey={examType} productLabel={meta.label} color={meta.color} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Unknown passes */}
                {otherPasses.length > 0 && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, paddingLeft: 4 }}>{tr("Other Passes", "Autres accès")}</div>
                    <div className="account-card" style={{ overflow: "hidden" }}>
                      {otherPasses.map((examType: string) => (
                        <div key={examType} className="pass-row">
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 42, height: 42, borderRadius: 10, background: "#F1F5F9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>📋</div>
                            <div>
                              <p style={{ color: "#0F172A", fontWeight: 700, fontSize: 13, margin: "0 0 3px" }}>{examType}</p>
                              <p style={{ color: "#5B6B82", fontSize: 12, margin: 0 }}>{tr("Active pass", "Accès actif")}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Device note */}
                <div style={{ textAlign: "center", padding: "16px 20px", background: "#FFFFFF", borderRadius: 12, border: "1px solid #E2E8F0" }}>
                  <p style={{ fontSize: 12, color: "#5B6B82", margin: "0 0 6px" }}>
                    {tr("To use another device, sign in with your checkout or team-invitation email and verify a new email code.", "Pour utiliser un autre appareil, connectez-vous avec l’adresse courriel utilisée pour le paiement ou l’invitation à rejoindre une équipe et validez un nouveau code reçu par courriel.")}
                  </p>
                  <button
                    onClick={handleSwitchEmail}
                    style={{ fontSize: 12, color: "#1D4ED8", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
                  >
                    {tr("Sign out and use a different email", "Se déconnecter et utiliser une autre adresse courriel")}
                  </button>
                </div>
              </>
            ) : endedPassList.length > 0 ? (
              /* The learner's passes have ended: say so and offer the renewal. */
              <>
                <EndedPassList passes={endedPassList} checking={checkingPasses} />
                <div className="account-card" style={{ padding: "20px 24px", textAlign: "center" }}>
                  <p style={{ color: "#475569", fontSize: 14, margin: "0 0 12px", lineHeight: 1.6 }}>
                    {tr("Signed in as", "Connecté avec")} <span style={{ color: "#334155", fontWeight: 700, overflowWrap: "anywhere" }}>{submittedEmail}</span>. {tr("Bought another course with a different email?", "Vous avez acheté un autre cours avec une autre adresse courriel?")}
                  </p>
                  <button
                    onClick={handleSwitchEmail}
                    style={{ minHeight: 44, padding: "10px 18px", borderRadius: 8, border: "1.5px solid #1757B8", background: "#fff", color: "#10458F", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    {tr("Sign out and use a different email", "Se déconnecter et utiliser une autre adresse courriel")}
                  </button>
                  <p style={{ margin: "14px 0 0" }}>
                    <a href="mailto:abello@echeloninstitute.ca?subject=Restore%20Access%20Help&body=Hi%2C%20I%20need%20help%20restoring%20access.%20My%20purchase%20email%20was%3A%20" style={{ fontSize: 13, color: "#475569", fontWeight: 500 }}>
                      {tr("Still stuck? Email abello@echeloninstitute.ca", "Toujours bloqué? Écrivez à abello@echeloninstitute.ca")}
                    </a>
                  </p>
                </div>
              </>
            ) : checkingPasses ? (
              /* Do not say there is nothing here before the answer about ended passes is in. */
              <p role="status" className="account-card" style={{ padding: 24, textAlign: "center", color: "#475569", fontSize: 14 }}>{tr("Checking your passes…", "Vérification de vos accès…")}</p>
            ) : (
              /* No active access — purchase history may still exist. */
              <div className="account-card" style={{ padding: 36, textAlign: "center" }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#F1F5F9", border: "2px solid #E2E8F0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 20px" }}>🔍</div>
                <h2 style={{ color: "#0F172A", fontWeight: 800, fontSize: 18, margin: "0 0 10px" }}>{isPersonalBilling ? tr("No active individual passes or subscriptions", "Aucun accès ni abonnement individuel actif") : tr("No active passes or subscriptions", "Aucun accès ni abonnement actif")}</h2>
                <p style={{ color: "#5B6B82", fontSize: 13, margin: "0 0 8px", lineHeight: 1.6 }}>
                  {isPersonalBilling ? "No current individual course access is available for this account: " : "No current course access is available for this account: "}
                  <span style={{ color: "#334155", fontWeight: 700 }}>{submittedEmail}</span>.
                </p>
                <p style={{ color: "#5B6B82", fontSize: 12, margin: "0 0 28px", lineHeight: 1.6 }}>
                  {isPersonalBilling && isManager
                    ? tr("Team licences and billing are separate and remain in your team dashboard. Check the email on your individual receipt if you expected a personal purchase.", "Les licences et la facturation de l’équipe sont distinctes et restent dans votre tableau de bord d’équipe. Si vous vous attendiez à voir un achat personnel, vérifiez l’adresse courriel sur votre reçu individuel.")
                    : tr("Access may have expired or become inactive. Check your Stripe receipt or team invitation to confirm the email address used.", "Votre accès a peut-être expiré ou est devenu inactif. Vérifiez votre reçu Stripe ou votre invitation à rejoindre une équipe pour confirmer l’adresse courriel utilisée.")}
                </p>

                <div style={{ background: "#F8FAFC", borderRadius: 12, padding: "16px 20px", marginBottom: 24, textAlign: "left", border: "1px solid #E2E8F0" }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", margin: "0 0 10px" }}>{tr("Common reasons:", "Raisons courantes :")}</p>
                  {[
                    tr("Your pass or subscription may have expired or become inactive", "Votre accès ou votre abonnement a peut-être expiré ou est devenu inactif"),
                    tr("You may have used a different email (e.g., work vs. personal)", "Vous avez peut-être utilisé une autre adresse courriel (p. ex., professionnelle plutôt que personnelle)"),
                    tr("The purchase was made under a different account", "L’achat a été effectué avec un autre compte"),
                    tr("Check your Stripe receipt email for the exact address used", "Vérifiez le courriel contenant votre reçu Stripe pour connaître l’adresse exacte utilisée"),
                  ].map((r, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                      <span style={{ color: "#F59E0B", fontSize: 12, flexShrink: 0 }}>•</span>
                      <span style={{ fontSize: 12, color: "#5B6B82" }}>{r}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
                  <button
                    onClick={handleSwitchEmail}
                    style={{ padding: "11px 28px", borderRadius: 10, border: "none", background: "linear-gradient(135deg, #1D4ED8, #0E7490)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    {tr("Sign out and use a different email", "Se déconnecter et utiliser une autre adresse courriel")}
                  </button>
                  <Link href="/pricing">
                    <span style={{ fontSize: 13, color: "#1D4ED8", fontWeight: 600, cursor: "pointer" }}>{tr("Browse Practice Passes →", "Voir les accès à la pratique →")}</span>
                  </Link>
                  <a href="mailto:abello@echeloninstitute.ca?subject=Restore%20Access%20Help&body=Hi%2C%20I%20need%20help%20restoring%20access.%20My%20purchase%20email%20was%3A%20" style={{ fontSize: 12, color: "#5B6B82", fontWeight: 500 }}>
                    Still stuck? Email abello@echeloninstitute.ca
                  </a>
                </div>
              </div>
            )}
          </AccountCoursePasses>
        )}

        {/* First-time visitor prompt */}
        {!isAnyAuthenticated && !teamSignIn && !isPersonalBilling && (
          <div style={{ textAlign: "center", marginTop: 8 }}>
            <p style={{ color: "#5B6B82", fontSize: 13 }}>
              {tr("Don't have a pass yet?", "Vous n’avez pas encore d’accès ?")}{" "}
              <Link href="/pricing">
                <span style={{ color: "#1D4ED8", fontWeight: 700, cursor: "pointer" }}>{tr("Browse Practice Passes →", "Voir les accès à la pratique →")}</span>
              </Link>
            </p>
          </div>
        )}

        {/* Ask active customers for a review after access is restored, not before sign-in. */}
        {hasActiveAccess && <div style={{ marginTop: 32, textAlign: "center" }}>
          <a
            href="https://g.page/r/CWsjBbkUlS8rEBM/review"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 24px",
              borderRadius: 12,
              background: "#FFFBEB",
              border: "1.5px solid #FDE68A",
              color: "#92400E",
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              fontFamily: "inherit",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.02)"; e.currentTarget.style.boxShadow = "0 4px 12px rgba(251,191,36,0.3)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.boxShadow = "none"; }}
          >
            <span style={{ fontSize: 18 }}>⭐</span>
            {tr("Rate Echelon on Google", "Évaluer Echelon sur Google")}
          </a>
          <p style={{ fontSize: 12, color: "#5B6B82", marginTop: 6 }}>
            {otherTradeOnly ? tr("Your review helps other learners find quality training.", "Votre avis aide d’autres apprenants à trouver une formation de qualité.") : tr("Your review helps other operators find quality training.", "Votre avis aide d’autres opérateurs à trouver une formation de qualité.")}
          </p>
        </div>}

        {/* Clear device state / sign out */}
        <div style={{ marginTop: 40, borderTop: "1px solid #E2E8F0", paddingTop: 24, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <p style={{ fontSize: 12, color: "#5B6B82", margin: 0, textAlign: "center" }}>
            {tr("On a shared or public computer? Forget this device to sign out and remove your saved access from this browser.", "Sur un ordinateur partagé ou public? Oubliez cet appareil pour vous déconnecter et retirer vos accès enregistrés de ce navigateur.")}
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              onClick={handleClearDeviceState}
              style={{
                padding: "9px 18px", borderRadius: 9, border: "1.5px solid #E2E8F0",
                background: "#fff", color: "#5B6B82", fontSize: 12, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              {tr("Forget this device", "Oublier cet appareil")}
            </button>
            {isAnyAuthenticated && (
              <button
                onClick={() => logout()}
                style={{
                  padding: "9px 18px", borderRadius: 9, border: "1.5px solid #E2E8F0",
                  background: "#fff", color: "#B91C1C", fontSize: 12, fontWeight: 700,
                  cursor: "pointer", fontFamily: "inherit",
                }}
              >
                {tr("Sign Out", "Se déconnecter")}
              </button>
            )}
          </div>
          <a
            href="mailto:abello@echeloninstitute.ca?subject=Account%20Help"
            style={{ fontSize: 12, color: "#5B6B82", fontWeight: 500 }}
          >
            Need help? Contact abello@echeloninstitute.ca
          </a>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
