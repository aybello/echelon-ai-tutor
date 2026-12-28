// Echelon Institute — Purchase Success Page
// Shown after Stripe Checkout completes successfully
// Verifies the Stripe session while the signed Stripe webhook records the purchase.
// Course access remains server-authoritative; browser storage is not an entitlement source.

import { purchaseDeadline } from "@shared/purchaseDeadline";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";
import { ManagerDraft } from "@/components/adoption/ManagerDraft";
import { EmployerProfile } from "@/components/adoption/EmployerProfile";
import { SessionBoundary } from "@/components/adoption/SessionBoundary";
import { PersonalBillingSession, type BillingLifetime } from "@/components/PersonalBillingSession";
import { ReceiptDownload } from "@/components/OperatorReceipts";
import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import LandingNav from "@/components/LandingNav";
import PurchaseExamDatePrompt from "@/components/PurchaseExamDatePrompt";
import { adsMeasurement } from "@/lib/googleAds";
import { sharedWpiCheckoutState } from "@shared/funnelNavigation";
import { waterPracticeForCourse } from "@shared/usWaterPractice";
import { purchasedCourseNavigation } from "./accountAccess";
import { wastewaterEdition, wastewaterPassName, wastewaterStreamForProduct } from "@shared/wastewaterPaths";

export default function PurchaseSuccess() {
  const search = useSearch();
  return <PersonalBillingSession key={search}>
    {session => <PurchaseConfirmation {...session} />}
  </PersonalBillingSession>;
}

export function PurchaseConfirmation({ isCurrent }: BillingLifetime) {
  const tr = useT();
  const { language } = useSiteLanguage();
  usePageMeta({
    title: tr("Purchase Successful", "Achat réussi"),
    description: tr("Your purchase was successful. Thank you for choosing Echelon Institute.", "Votre achat a été effectué avec succès. Merci d’avoir choisi Echelon Institute."),
    noindex: true
  });

  const params = new URLSearchParams(window.location.search);
  const sessions = params.getAll("session_id");
  const sessionId = sessions.length === 1 ? sessions[0] : "";

  const [email, setEmail] = useState<string>("");
  const [requiresSignIn, setRequiresSignIn] = useState(true);
  const [verified, setVerified] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [referralSource, setReferralSource] = useState("");
  const [referralSubmitted, setReferralSubmitted] = useState(false);
  const [stripeSessionId, setStripeSessionId] = useState("");
  const [purchasedProductKey, setPurchasedProductKey] = useState("");
  const [checkoutState, setCheckoutState] = useState<string>();
  const [accessExpiresAt, setAccessExpiresAt] = useState<Date | null>(null);
  const [fulfillmentPending, setFulfillmentPending] = useState(false);
  const [receiptId, setReceiptId] = useState<number>();
  const [freeOrder, setFreeOrder] = useState(false);
  const [purchaseCurrent, setPurchaseCurrent] = useState<boolean | null>(null);
  const [fulfillmentAttempts, setFulfillmentAttempts] = useState(0);
  const [verificationFailed, setVerificationFailed] = useState(false);

  const saveReferral = trpc.stripe.saveReferralSource.useMutation();


  // Verify the session while Stripe's signed webhook records the purchase.
  const verifySession = trpc.stripe.verifySession.useMutation({
    onSuccess: (data) => {
      if (!isCurrent()) return;
      // A transient server/Stripe failure must not erase a payment already
      // confirmed on this page or imply that the customer should pay again.
      if (!data.paid) {
        setVerificationFailed(true);
        setVerifying(false);
        return;
      }
      setVerificationFailed(false);
      setEmail(data.requiresSignIn ? "" : data.email);
      if (!data.requiresSignIn && data.email) {
        try {
          localStorage.setItem("echelon_trial_email", data.email);
        } catch {
          // ignore
        }
      }
      setPurchasedProductKey(data.paid ? data.productKey : "");
      const stream = wastewaterStreamForProduct(data.productKey);
      const hints = params.getAll("studyState");
      const hint = data.requiresSignIn && hints.length === 1 ? hints[0] : undefined;
      const guestState = stream ? wastewaterEdition(stream, hint)?.code : waterPracticeForCourse(hint, data.productKey)?.state
        ?? sharedWpiCheckoutState(data.productKey, hint, window.location.host);
      setCheckoutState(data.checkoutState ?? guestState);
      setVerified(data.paid);
      setRequiresSignIn(data.requiresSignIn);
      setVerifying(false);
      setStripeSessionId(sessionId);
      setAccessExpiresAt(data.accessExpiresAt ?? null);
      setFulfillmentPending(data.fulfillmentPending);
      setReceiptId("receiptPurchaseId" in data ? data.receiptPurchaseId : undefined);
      setFreeOrder("freeOrder" in data && !!data.freeOrder);
      setPurchaseCurrent(data.purchaseCurrent ?? null);
      if (!data.fulfillmentPending) adsMeasurement()?.recordPurchase(data.adsConversion);
    },
    onError: () => {
      if (!isCurrent()) return;
      setVerificationFailed(true);
      setVerifying(false);
    },
  });

  useEffect(() => {
    if (sessionId) {
      verifySession.mutate({ sessionId });
    } else {
      setVerifying(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (!fulfillmentPending || !sessionId || fulfillmentAttempts >= 5 || verificationFailed || verifySession.isPending) return;
    const timer = window.setTimeout(() => {
      setFulfillmentAttempts(attempt => attempt + 1);
      verifySession.mutate({ sessionId });
    }, 2_000);
    return () => window.clearTimeout(timer);
  }, [fulfillmentPending, fulfillmentAttempts, sessionId, verificationFailed, verifySession.isPending]);

  const retryVerification = () => {
    if (!sessionId || verifySession.isPending) return;
    setFulfillmentAttempts(0);
    setVerificationFailed(false);
    verifySession.mutate({ sessionId });
  };
  const waitingForRetry = verificationFailed || fulfillmentAttempts >= 5;
  const retryButton = (
    <button type="button" onClick={retryVerification} disabled={!sessionId || verifySession.isPending}
      style={{ padding: "10px 20px", borderRadius: 8, border: "none", background: "#1D4ED8", color: "#fff", fontSize: 14, fontWeight: 700, cursor: verifySession.isPending ? "wait" : "pointer", fontFamily: "inherit" }}>
      {verifySession.isPending ? tr("Checking access…", "Vérification de vos accès…") : tr("Check access again", "Vérifier de nouveau vos accès")}
    </button>
  );
  const showCurrent = !requiresSignIn && purchaseCurrent === true;
  const purchasedCourse = verified && (requiresSignIn || showCurrent)
    ? purchasedCourseNavigation(purchasedProductKey, window.location.host, checkoutState) : null;
  const wastewater = wastewaterStreamForProduct(purchasedCourse?.courseKey);
  const deadline = showCurrent && !fulfillmentPending
    ? purchaseDeadline(accessExpiresAt, language)
    : null;
  const passLabel = wastewater
    ? tr(`${wastewaterPassName(wastewater)} Study Pass`, wastewater === "treatment"
      ? "accès à la préparation aux examens de traitement des eaux usées aux États-Unis"
      : "accès à la préparation aux examens de collecte des eaux usées aux États-Unis")
    : accessExpiresAt
      ? tr("Individual Exam Pass", "accès à un seul examen")
      : tr("grandfathered Practice Pass", "accès permanent aux exercices");
  const courseLinks = purchasedCourse?.links ?? [{ label: tr("View current access in My Account", "Voir vos accès actuels dans Mon compte"), path: "/account" }];

  return (
    <div
      className="learner-redesign learner-purchase-page"
      style={{
        fontFamily: "'Sora', sans-serif",
        background: "#F8FAFC",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <LandingNav currentPath="/purchase-success" />
      <div className="learner-purchase-main" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px", width: "100%" }}>
      <div
        className="learner-purchase-card"
        style={{
          background: "#fff",
          borderRadius: 20,
          border: "1px solid #E2E8F0",
          padding: "48px 40px",
          maxWidth: 520,
          width: "100%",
          textAlign: "center",
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        }}
      >
        {verifying ? (
          <>
            <div className="learner-status-glyph" aria-hidden="true">CHECK</div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
              {tr("Confirming your purchase…", "Confirmation de votre achat…")}
            </h1>
            <p style={{ color: "#5B6B82", fontSize: 14 }}>
              {tr("Please wait while we verify your payment.", "Veuillez patienter pendant que nous vérifions votre paiement.")}
            </p>
          </>
        ) : !verified ? (
          <>
            <div style={{ fontSize: 40, marginBottom: 16 }}>!</div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
              {tr("We couldn't confirm this purchase", "Nous n’avons pas pu confirmer cet achat")}
            </h1>
            <p style={{ color: "#5B6B82", fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
              {tr("We could not verify your payment right now. If Stripe charged your card, do not purchase again. Check again or contact us for help.", "Nous n’avons pas pu vérifier votre paiement pour le moment. Si Stripe a débité votre carte, ne refaites pas l’achat. Relancez la vérification ou contactez-nous pour obtenir de l’aide.")}
            </p>
            {sessionId && retryButton}
            <p><a href="mailto:abello@echeloninstitute.ca">{tr("Contact support", "Contacter le soutien")}</a></p>
          </>
        ) : (
          <>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "#DCFCE7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 20px",
                fontSize: 32,
              }}
            >
              ✓
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 900, color: "#0F172A", margin: "0 0 8px" }}>
              {tr("Payment Successful!", "Paiement réussi!")}
            </h1>
            <p role="status" aria-live="polite" style={{ color: "#5B6B82", fontSize: 14, lineHeight: 1.6, margin: "0 0 8px" }}>
              {fulfillmentPending ? (
                <>{tr("Your payment is confirmed. You do not need to purchase again.", "Votre paiement est confirmé. Vous n’avez pas à payer de nouveau.")} {verifySession.isPending
                  ? tr("Checking whether your course access is ready…", "Vérification de la disponibilité de votre accès au cours…")
                  : waitingForRetry
                    ? tr("Your course access is not confirmed yet. Automatic checks have paused. Check again below, or contact support if access is still unavailable.", "Votre accès au cours n’est pas encore confirmé. Les vérifications automatiques sont en pause. Relancez la vérification ci-dessous ou contactez le soutien si l’accès est toujours indisponible.")
                    : tr("We are checking for your course access automatically.", "Nous vérifions automatiquement votre accès au cours.")}</>
              ) : showCurrent ? (
                <>
                  {tr(`Your ${passLabel} has been recorded for`, `Votre ${passLabel} est lié à l’adresse`)} <strong>{email}</strong>.{" "}
                  {deadline
                    ? tr(`You have unlimited practice through ${deadline}.`, `Vous avez accès à des exercices illimités jusqu’au ${deadline}.`)
                    : accessExpiresAt
                      ? tr("Check My Account for your access period.", "Consultez la durée de votre accès dans Mon compte.")
                      : tr("Your original permanent-access terms remain unchanged.", "Les conditions de votre accès permanent restent inchangées.")}
                </>
              ) : (
                <>
                  {tr("Your payment has been recorded.", "Votre paiement a été enregistré.")}
                  {!requiresSignIn && purchaseCurrent === false && tr(" This purchase does not provide current access.", " Cet achat ne donne pas accès au cours actuellement.")}
                </>
              )}
            </p>
            {fulfillmentPending && waitingForRetry && <div style={{ margin: "16px 0" }}>{retryButton}</div>}

            {requiresSignIn && !fulfillmentPending && <p style={{ color: "#334155", fontSize: 14 }}>
              {tr("Sign in with the email used at checkout and verify the six-digit inbox code to check current access. No payment is needed to check access.", "Connectez-vous avec l’adresse courriel utilisée lors du paiement et validez le code à six chiffres reçu par courriel pour vérifier vos accès actuels. Aucun paiement n’est requis pour vérifier vos accès.")}
            </p>}
            {/* Access email reminder */}
            {!requiresSignIn && email && (
              <div style={{ background: "#FFF7ED", border: "1.5px solid #FED7AA", borderRadius: 10, padding: "12px 16px", marginBottom: 16, textAlign: "left" }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#C2410C" }}>{tr("Use this checkout email when signing in", "Utilisez cette adresse courriel de paiement pour vous connecter")}</p>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "#78350F" }}>{tr("Checkout email:", "Adresse courriel utilisée lors du paiement :")} <strong>{email}</strong></p>
              </div>
            )}

            {/* Your Courses - show only after the webhook has recorded access */}
            {!fulfillmentPending && <div
              style={{
                background: "#F0FDF4",
                border: "1px solid #BBF7D0",
                borderRadius: 12,
                padding: "16px",
                marginBottom: 24,
                textAlign: "left",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#16A34A", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                {requiresSignIn ? tr("Check current access", "Vérifier vos accès actuels") : showCurrent && purchasedCourse ? tr("Your Courses", "Vos cours") : tr("My Account", "Mon compte")}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {courseLinks.map(link => (
                    <Link key={link.path} href={requiresSignIn ? `/login/otp?next=${encodeURIComponent(link.path)}` : link.path}>
                      <div
                        style={{
                          padding: "10px 14px",
                          background: "#DCFCE7",
                          borderRadius: 8,
                          border: "1.5px solid #86EFAC",
                          fontSize: 13,
                          fontWeight: 600,
                          color: "#0F172A",
                          cursor: "pointer",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        {requiresSignIn ? `Sign in — ${link.label}` : link.label}
                        {showCurrent && purchasedCourse && <span style={{ fontSize: 10, background: "#16A34A", color: "#fff", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>NEW</span>}
                        <span style={{ color: "#16A34A" }}>→</span>
                      </div>
                    </Link>
                ))}
                {!purchasedCourse && purchaseCurrent !== false && <p style={{ color: "#475569", fontSize: 13, margin: "8px 0 0" }}>{tr("Open your account to view current access, or contact support if your purchased course is missing.", "Ouvrez votre compte pour consulter vos accès actuels ou contactez le soutien si le cours que vous avez acheté ne s’affiche pas.")}</p>}
              </div>
            </div>}

            {!fulfillmentPending && !freeOrder && (receiptId || requiresSignIn) && (
              <section className="mt-5 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <h3 className="mb-2 font-semibold text-slate-900">{tr("Need a receipt for work?", "Besoin d’un reçu pour votre employeur ?")}</h3>
                {!requiresSignIn && receiptId && <ReceiptDownload purchaseId={receiptId} />}
                <Link className="mt-2 inline-block font-medium text-blue-700 underline underline-offset-2" href="/account?billing=personal">
                  {requiresSignIn
                    ? tr("Sign in with your checkout email to get your receipt", "Connectez-vous avec le courriel utilisé lors du paiement pour obtenir votre reçu")
                    : tr("View receipts in My Account", "Voir les reçus dans Mon compte")}
                </Link>
                {!requiresSignIn && receiptId && <SessionBoundary><ManagerDraft /></SessionBoundary>}
              </section>
            )}

            {/* Exam date: lets the reminder engine reach this learner. Only
                shown once the purchase is recorded, because the date is
                attached to that record. */}
            {!wastewater && !fulfillmentPending && showCurrent && stripeSessionId && <PurchaseExamDatePrompt sessionId={stripeSessionId} />}

            {showCurrent && email && !fulfillmentPending && <div className="my-4 text-left"><EmployerProfile key={email} compact /></div>}

            {/* How did you hear about us */}
            {showCurrent && !fulfillmentPending && stripeSessionId && (!referralSubmitted ? (
              <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: "16px", marginBottom: 16, textAlign: "left" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {tr("Quick question", "Petite question")}
                </div>
                <p style={{ fontSize: 13, color: "#0F172A", fontWeight: 600, margin: "0 0 10px" }}>
                  {tr("How did you hear about Echelon Institute?", "Comment avez-vous entendu parler d’Echelon Institute?")}
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {["Instagram", "Facebook", "Google Search", "My employer", "Word of mouth / colleague", "LinkedIn", "Other"].map(option => (
                    <button
                      key={option}
                      disabled={saveReferral.isPending}
                      onClick={() => {
                        setReferralSource(option);
                        saveReferral.mutate({ sessionId: stripeSessionId, referralSource: option }, {
                          onSuccess: data => setReferralSubmitted(data.success),
                        });
                      }}
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: `1.5px solid ${referralSource === option ? "#1D4ED8" : "#E2E8F0"}`,
                        background: referralSource === option ? "#EFF6FF" : "#fff",
                        color: "#0F172A",
                        fontSize: 13,
                        fontWeight: 500,
                        cursor: "pointer",
                        textAlign: "left",
                        fontFamily: "inherit",
                      }}
                    >
                      {/* The saved answer stays in English; only its label is translated. */}
                      {({ "Google Search": tr("Google Search", "Recherche Google"), "My employer": tr("My employer", "Mon employeur"), "Word of mouth / colleague": tr("Word of mouth / colleague", "Bouche-à-oreille / collègue"), "Other": tr("Other", "Autre") } as Record<string, string>)[option] ?? option}
                    </button>
                  ))}
                  {(saveReferral.isError || saveReferral.data?.success === false) && <p role="alert">
                    {tr("We couldn’t save your answer. Please try again.", "Nous n’avons pas pu enregistrer votre réponse. Veuillez réessayer.")}
                  </p>}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: "#16A34A", fontWeight: 600, marginBottom: 16 }}>
                {tr("✓ Thanks for letting us know!", "✓ Merci de nous l’avoir indiqué!")}
              </div>
            ))}

            <div style={{ fontSize: 12, color: "#475569", lineHeight: 1.6 }}>
              {tr("Questions? Email", "Des questions ? Écrivez à")}{" "}
              <a href="mailto:abello@echeloninstitute.ca" style={{ color: "#1D4ED8" }}>
                abello@echeloninstitute.ca
              </a>
            </div>

            <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center" }}>
              {!fulfillmentPending && purchasedCourse && !wastewater && (
                <Link href={purchasedCourse.activationPath}>
                  <button
                    style={{
                      padding: "9px 20px", borderRadius: 8, border: "none",
                      background: "linear-gradient(135deg, #1D4ED8, #0E7490)", color: "#fff",
                      fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
                    }}
                  >
                    {tr("Continue to Study Setup", "Passer à la configuration de vos études")}
                  </button>
                </Link>
              )}
              <Link href="/">
                <button
                  style={{
                    padding: "9px 20px",
                    borderRadius: 8,
                    border: "1.5px solid #E2E8F0",
                    background: "#fff",
                    color: "#475569",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {tr("Back to Home", "Retour à l’accueil")}
                </button>
              </Link>
              <Link href="/pricing">
                <button
                  style={{
                    padding: "9px 20px",
                    borderRadius: 8,
                    border: "none",
                    background: "linear-gradient(135deg, #1D4ED8, #0E7490)",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {tr("View All Courses", "Voir tous les cours")}
                </button>
              </Link>
            </div>
          </>
        )}
      </div>
      </div>
    </div>
  );
}
