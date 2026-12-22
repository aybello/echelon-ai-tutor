import { createContext, useContext } from "react";
import { useSiteLanguage } from "@/lib/siteLanguage";
import { ALL_PRODUCTS, productCurrency, productUnitAmountCents, usPricedProduct } from "@shared/products";
import { REFERRAL_BONUS_DAYS, REFERRAL_DISCOUNT_CENTS } from "@shared/referral";

export type OfferStatus = "checking" | "available" | "sign_in" | "ineligible" | "unavailable" | "failed" | "pending" | "cookies";

export interface ReferralState {
  code: string;
  status: OfferStatus;
  remove: () => void;
  verify: (french: boolean) => void;
  retry: () => void;
  report: (status: OfferStatus) => void;
}

export const ReferralContext = createContext<ReferralState | null>(null);

export function offerDescription(status: OfferStatus, fr: boolean) {
  switch (status) {
    case "checking": return fr ? "Vérification de votre offre…" : "Checking your offer…";
    case "available": return fr ? "Rabais de parrainage appliqué." : "Coworker discount applied.";
    case "sign_in": return fr ? "Confirmez votre courriel pour profiter du rabais." : "Verify your email to claim your discount.";
    case "ineligible": return fr ? "Ce compte ne peut pas bénéficier de cette offre. Tarif habituel." : "This account doesn’t qualify. Regular prices apply.";
    case "unavailable": return fr ? "Offre indisponible. Tarif habituel." : "This offer is unavailable. Regular prices apply.";
    case "cookies": return fr ? "Autorisez les témoins de ce site pour vérifier le rabais, ou retirez l’offre." : "Allow cookies for this site to verify the discount, or remove the offer.";
    case "failed": return fr ? "Impossible de vérifier l’offre. Réessayez ou retirez-la." : "We couldn’t check your offer. Retry or remove it.";
    case "pending": return fr ? "Un paiement est déjà en cours. Reprenez-le dans Stripe ou attendez son expiration." : "A checkout is already open. Return to Stripe or wait for it to expire.";
  }
}

export function offerDisclosure(fr: boolean) {
  return fr
    ? `La personne qui vous a invité peut recevoir ${REFERRAL_BONUS_DAYS} jours d’accès après votre premier achat admissible.`
    : `Your coworker may earn ${REFERRAL_BONUS_DAYS} days of access after your first qualifying purchase.`;
}

/** Only individual pass checkout controls use this hook. Send a code, never a
 * client-calculated price. Stripe and the server recheck the offer at the tap. */
export function useReferralCheckout(productKey?: string, french?: boolean, us = false) {
  const offer = useContext(ReferralContext);
  const { language } = useSiteLanguage();
  const fr = french ?? language === "fr";
  const entry = offer && productKey
    ? ALL_PRODUCTS.find(item => item.key === productKey)
    : undefined;
  const product = us ? usPricedProduct(entry) : entry;
  const current = product && productUnitAmountCents(product) > REFERRAL_DISCOUNT_CENTS ? offer : null;
  const status = current?.status;
  const available = status === "available";
  const money = (cents: number) => {
    const value = Number((cents / 100).toFixed(2));
    return (product && productCurrency(product) === "usd" ? "US$" : "CA$") + value;
  };
  const retryable = status === "pending" || status === "failed" || status === "cookies";
  const disabled = status === "checking" || retryable;
  return {
    disabled,
    payload: available && current ? { referralCode: current.code } : {},
    price: available && product ? money(productUnitAmountCents(product) - REFERRAL_DISCOUNT_CENTS) : undefined,
    action: status === "sign_in" ? (fr ? "Vérifier mon courriel" : "Verify my email") : undefined,
    ready() {
      if (status === "sign_in") current?.verify(fr);
      return !disabled && status !== "sign_in";
    },
    onError(error: { data?: { code?: string } | null } | undefined) {
      if (!current || !available) return;
      switch (error?.data?.code) {
        case "CONFLICT": current.report("pending"); break;
        case "PRECONDITION_FAILED": current.report("unavailable"); break;
        case "UNAUTHORIZED": current.report("sign_in"); break;
        default: current.report("failed");
      }
    },
    notice: current && (
      <div className="referral-checkout" aria-live="polite">
        <span>{available || status === "sign_in" ? <strong>{fr ? `Rabais de ${money(REFERRAL_DISCOUNT_CENTS)}. ` : `${money(REFERRAL_DISCOUNT_CENTS)} off. `}</strong> : null}
          {offerDescription(current.status, fr)}{" "}
          {(available || status === "sign_in") && offerDisclosure(fr)}
        </span>
        <div>
          {retryable && <button type="button" onClick={current.retry}>{fr ? "Réessayer" : "Try again"}</button>}
          <button type="button" onClick={current.remove}>{fr ? "Retirer l’offre" : "Remove offer"}</button>
        </div>
      </div>
    ),
  };
}
