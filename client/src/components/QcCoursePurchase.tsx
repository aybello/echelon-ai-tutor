import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { getActiveIndividualProductByKey, formatProductPrice } from "@shared/products";
import { quebecBank } from "@shared/quebecBanks";

/** Quebec keeps its own course identity and never supplies an Ontario province. */
export default function QcCoursePurchase({ courseKey }: { courseKey: string }) {
  const product = quebecBank(courseKey) ? getActiveIndividualProductByKey(courseKey) : undefined;
  const [error, setError] = useState("");
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, {
    enabled: Boolean(product), staleTime: 30_000, retry: 1,
  });
  const checkout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      if (data.url) window.location.assign(data.url);
      else setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer.");
    },
    onError: () => setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer."),
  });
  if (!product) return null;
  const available = !availability.isLoading && !availability.isError
    && availability.data?.products.some(item => item.key === product.key) === true;
  return <div className="qc-purchase" data-qc-purchase={courseKey}>
    <p><strong>{formatProductPrice(product)}</strong> · Paiement unique · Accès de 12 mois à ce cours</p>
    <button type="button" className="us-action" disabled={!available || checkout.isPending}
      onClick={() => {
        if (!available || checkout.isPending) return;
        setError("");
        checkout.mutate({ productKey: product.key, utmSource: "quebec-catalogue" });
      }}>
      {checkout.isPending ? "Ouverture du paiement…" : `Acheter le cours · ${formatProductPrice(product)}`}
    </button>
    {!available && <p role="status">{availability.isLoading
      ? "Vérification de la disponibilité…"
      : "Le paiement est temporairement indisponible. Veuillez réessayer sous peu."}</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
