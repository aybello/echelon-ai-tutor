import { useEffect, useState } from "react";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { watchIdentityChanges } from "@shared/identityChange";
import { flushSync } from "react-dom";

export function flexCheckoutReturn(search: string) {
  const params = new URLSearchParams(search);
  const rawId = params.get("flex_order_id") ?? "";
  const sessionId = params.get("session_id") ?? "";
  const orderId = /^\d+$/.test(rawId) ? Number(rawId) : 0;
  if (
    !Number.isSafeInteger(orderId) ||
    orderId <= 0 ||
    !/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId)
  )
    return null;
  return { orderId, sessionId };
}

/** URL references select an order, but only the verified server response proves its state. */
export function FlexCheckoutReturn({
  order,
  onReady,
}: {
  order: { orderId: number; sessionId: string };
  onReady: (orgId: number) => void;
}) {
  const t = useT();
  const [attempts, setAttempts] = useState(0);
  const [identityBlocked, setIdentityBlocked] = useState(false);
  const identity = trpc.teamFlex.checkoutIdentity.useQuery(undefined, {
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });
  useEffect(
    () =>
      watchIdentityChanges(() => {
        flushSync(() => setIdentityBlocked(true));
        // Failed reads stay unverified, but should offer a retry, not a spinner.
        void identity.refetch().then(() => setIdentityBlocked(false));
      }),
    [identity.refetch]
  );
  const verifiedManager = !identityBlocked && identity.isSuccess &&
    !identity.isFetching && Boolean(identity.data.managerEmail);
  const status = trpc.teamFlex.checkoutStatus.useQuery(order, {
    enabled: verifiedManager,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    queryKeyHashFn: key => JSON.stringify([identity.data?.managerEmail, key]),
  });
  // A failed refetch may retain the previous data. Never use stale status
  // to confirm a payment, especially while switching manager accounts.
  const result = verifiedManager && status.isSuccess && !status.isFetching &&
    status.data.orderId === order.orderId ? status.data : undefined;
  useEffect(() => {
    if (result?.state === "ready") onReady(result.orgId);
  }, [result, onReady]);
  useEffect(() => {
    if (result?.state !== "processing" || attempts >= 20) return;
    const timer = setTimeout(() => {
      setAttempts(n => n + 1);
      void status.refetch();
    }, 3000);
    return () => clearTimeout(timer);
  }, [result, attempts, status.refetch]);
  const returnPath = `/team?flex_order_id=${order.orderId}&session_id=${encodeURIComponent(order.sessionId)}`;
  // /account sends signed-in managers straight back. On rejection let the
  // purchasing manager verify their registered email and return to this order.
  const orderRejected = verifiedManager && status.isError;
  const signIn = `${orderRejected ? "/login/otp" : "/account"}?next=${encodeURIComponent(returnPath)}`;
  const reference = `${t("Course Pass order", "Commande de laissez-passer")} TF-${order.orderId}`;
  const state = identityBlocked || identity.isFetching || (verifiedManager && status.isFetching)
    ? "checking" : result?.state;
  const messages = {
    checking: t(
      "Checking your order. This page does not confirm a payment until the server verifies it.",
      "Vérification de votre commande en cours. Le paiement sera confirmé ici après vérification par le serveur."
    ),
    ready: t(
      "Payment verified. Your Course Pass licences are ready to assign.",
      "Paiement confirmé. Vous pouvez maintenant attribuer vos laissez-passer."
    ),
    processing: t(
      "Payment verified. Your licences are still being prepared. Do not pay again. If this continues, contact team support with the order reference.",
      "Paiement confirmé. Vos licences sont en préparation. Ne payez pas de nouveau. Si le délai se prolonge, contactez le soutien en indiquant votre numéro de commande."
    ),
    payment_pending: t(
      "Payment has not been confirmed for this order. Do not create another order if your bank shows a charge. Contact team support.",
      "Le paiement de cette commande n’est pas encore confirmé. Si votre banque indique un débit, ne passez pas une autre commande. Contactez le soutien."
    ),
    expired: t(
      "This checkout has expired. Contact team support before trying again if your bank shows a charge.",
      "Cette session de paiement a expiré. Si votre banque indique un débit, contactez le soutien avant de réessayer."
    ),
    needs_review: t(
      "This order needs team support review. Do not pay again. Keep your order reference.",
      "Le soutien doit examiner cette commande. Ne payez pas de nouveau. Conservez votre numéro de commande."
    ),
  };
  return (
    <section
      className="mx-auto my-6 w-full max-w-3xl rounded-xl border border-blue-200 bg-blue-50 p-5 text-slate-900"
      aria-live="polite"
    >
      <h1 className="text-lg font-semibold">
        {reference}
      </h1>
      <p className="mt-2 text-sm">
        {state
          ? messages[state]
          : identity.isError || orderRejected
            ? t(
                "Order status could not be verified. Check again or sign in with the manager email registered for this order.",
                "Impossible de vérifier cette commande. Réessayez ou connectez-vous avec l’adresse courriel du gestionnaire inscrite sur la commande."
              )
            : t(
                "Sign in with the purchasing manager email to verify this order. No payment details are shown to an unverified account.",
                "Pour vérifier cette commande, connectez-vous avec l’adresse courriel du gestionnaire qui a fait l’achat. Les détails du paiement restent masqués tant que le compte n’est pas vérifié."
              )}
      </p>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        {!state && (
          <a className="font-semibold text-blue-700 underline" href={signIn}>
            {t("Sign in as manager", "Se connecter comme gestionnaire")}
          </a>
        )}
        <button
          className="text-blue-700 underline"
          onClick={() => {
            setAttempts(0);
            // Re-enable the order read only after a fresh manager identity.
            setIdentityBlocked(true);
            void identity.refetch().then(() => setIdentityBlocked(false));
          }}
        >
          {t("Check again", "Vérifier à nouveau")}
        </button>
        <a
          className="text-blue-700 underline"
          href={`mailto:abello@echeloninstitute.ca?subject=${encodeURIComponent(reference)}`}
        >
          {t("Contact team support", "Contacter le soutien")}
        </a>
      </div>
    </section>
  );
}
