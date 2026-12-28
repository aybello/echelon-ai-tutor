import { useAuth } from "@/_core/hooks/useAuth";
import { useQcAccess } from "@/hooks/useQcAccess";
import { paidCheckoutContext } from "@/lib/marketingAnalytics";
import { useRef, useState } from "react";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { useReferralCheckout } from "@/components/adoption/ReferralCheckout";
import { trpc } from "@/lib/trpc";
import { getActiveIndividualProductByKey, formatProductPrice } from "@shared/products";
import { getCourseByKey } from "@shared/courseRegistry";
import { quebecBank, quebecPracticeNote } from "@shared/quebecBanks";

/**
 * Quebec keeps its own course identity and never supplies an Ontario province.
 *
 * Nothing starts until a deliberate tap, and only when the server's live list
 * says this exact course is on sale. The server decides currency, amount and
 * access; the page sends only the course, where it was shown, and that the
 * visitor reads French (so Stripe's payment page and the receipt are French).
 */
export default function QcCoursePurchase({ courseKey, source = "quebec-catalogue" }: { courseKey: string; source?: string }) {
  const product = quebecBank(courseKey) ? getActiveIndividualProductByKey(courseKey) : undefined;
  const [error, setError] = useState("");
  // One tap starts one request, even if two taps land before React re-renders.
  const inFlight = useRef(false);
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    enabled: Boolean(product), staleTime: 30_000, retry: 1,
  });
  // A signed-in learner who already has the course is sent to it, not asked to pay again.
  const { user, loading } = useAuth();
  const owned = useQcAccess(courseKey, Boolean(product), user?.id, loading);
  const ready = owned.denied && !!owned.studyScope;
  const referral = useReferralCheckout(courseKey, true);
  const checkout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      if (data.url) window.location.assign(data.url);
      else { inFlight.current = false; setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer."); }
    },
    onError: error => { referral.onError(error); inFlight.current = false; setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer."); },
  });
  if (!product) return null;
  const course = getCourseByKey(courseKey);
  const buttonClass = "us-action inline-flex rounded-full bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60";

  if (owned.studyScope?.owner) {
    return <div className="qc-purchase mt-5" data-qc-purchase={courseKey} data-purchase-status="owned">
      <p><strong>Vous avez déjà accès à ce cours.</strong> Inutile de l'acheter de nouveau.</p>
      {course && <a href={course.quizPath} className={`${buttonClass} mt-3`}>Ouvrir le cours</a>}
    </div>;
  }

  const { otherSite } = checkoutMarket(courseKey, "", false);
  if (otherSite) return <a className={buttonClass} href={otherSite}>Continuer sur le site canadien →</a>;

  const status = availability.isLoading ? "loading" : availability.isError ? "error"
    : availability.data?.products.some(item => item.key === product.key) === true ? "available" : "unavailable";
  const pending = checkout.isPending || inFlight.current;
  const price = referral.price ?? formatProductPrice(product);
  const note = quebecPracticeNote(courseKey);
  return <div className="qc-purchase mt-5" data-qc-purchase={courseKey} data-purchase-status={status}>
    {note && <p lang="fr" className="mb-3 text-sm text-slate-700">{note}</p>}
    <p><strong>{price}</strong> · Paiement unique · Accès de 12 mois à ce cours</p>
    {status === "available" && referral.notice}
    <button type="button" className={`${buttonClass} mt-3`} disabled={status !== "available" || !ready || pending || referral.disabled} aria-busy={pending}
      onClick={() => {
        if (status !== "available" || !ready || !owned.studyScope?.isCurrent() || inFlight.current || !referral.ready()) return;
        inFlight.current = true;
        setError("");
        checkout.mutate({ ...paidCheckoutContext(), productKey: product.key, utmSource: source, locale: "fr", accessToken: owned.studyScope.accessToken, ...referral.payload });
      }}>
      {pending ? "Ouverture du paiement…" : referral.action ?? `Acheter le cours · ${price}`}
    </button>
    {status === "loading" && <p role="status" className="mt-2 text-sm">Vérification de la disponibilité…</p>}
    {status === "unavailable" && <p role="status" className="mt-2 text-sm">Le paiement est temporairement indisponible. Veuillez réessayer sous peu.</p>}
    {status === "error" && <p role="alert" className="mt-2 text-sm">Nous n'avons pas pu vérifier la disponibilité.{" "}
      <button type="button" className="font-semibold text-blue-700 underline" onClick={() => void availability.refetch()}>Réessayer</button></p>}
    {owned.isError && <p role="alert">Impossible de vérifier votre accès. <button type="button" onClick={() => void owned.retry()}>Vérifier mon accès</button></p>}
    {!owned.studyScope && !owned.isError && <p role="status">Vérification de votre accès…</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
}
