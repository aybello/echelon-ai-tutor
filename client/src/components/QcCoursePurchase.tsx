import { useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { getQuebecProductByKey } from "@shared/products";
import { getCourseByKey } from "@shared/courseRegistry";

/**
 * Bouton d'achat en français pour un cours du Québec.
 *
 * Same rules as every other course: nothing starts until a deliberate tap, and
 * only when the server's live list says this exact course is on sale. The
 * server decides currency, amount and access; nothing here sends a price.
 */
export default function QcCoursePurchase({ courseKey, source = "quebec-page" }: { courseKey: string; source?: string }) {
  const product = getQuebecProductByKey(courseKey);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, { enabled: Boolean(product), staleTime: 30_000, retry: 1 });
  // Un apprenant connecté qui a déjà ce cours est dirigé vers celui-ci.
  const owned = trpc.stripe.checkAccess.useQuery({ examType: courseKey }, { enabled: Boolean(product), retry: false, staleTime: 60_000 });
  const checkout = trpc.stripe.createCheckoutSession.useMutation({
    onSuccess: data => {
      if (data.url) window.location.assign(data.url);
      else { inFlight.current = false; setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer."); }
    },
    onError: () => { inFlight.current = false; setError("Le paiement n'a pas pu s'ouvrir. Veuillez réessayer."); },
  });
  if (!product) return null;

  if (owned.data?.hasAccess === true) {
    const course = getCourseByKey(courseKey);
    return <div data-qc-purchase={courseKey} data-purchase-status="owned" className="mt-5">
      <p className="text-slate-700"><strong className="text-slate-900">Vous avez déjà accès à ce cours.</strong> Inutile de l'acheter de nouveau.</p>
      {course && <a href={course.quizPath} className="mt-3 inline-flex rounded-full bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800">Ouvrir le cours</a>}
    </div>;
  }

  const listed = availability.data?.products.some(item => item.key === courseKey) === true;
  const status = availability.isLoading ? "loading" : availability.isError ? "error" : listed ? "available" : "unavailable";
  const pending = checkout.isPending || inFlight.current;
  const price = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(product.priceCAD / 100);

  return <div data-qc-purchase={courseKey} data-purchase-status={status} className="mt-5">
    <p className="text-slate-700"><strong className="text-slate-900">{price}</strong> · Paiement unique · 12 mois d'accès</p>
    <button type="button" disabled={status !== "available" || pending} aria-busy={pending}
      className="mt-3 inline-flex rounded-full bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      onClick={() => {
        if (status !== "available" || inFlight.current) return;
        inFlight.current = true; setError("");
        checkout.mutate({ productKey: courseKey, utmSource: source, locale: "fr" });
      }}>
      {pending ? "Ouverture du paiement…" : `Acheter l'accès complet · ${price}`}
    </button>
    {status === "loading" && <p role="status" className="mt-2 text-sm text-slate-500">Vérification de la disponibilité…</p>}
    {status === "unavailable" && <p role="status" className="mt-2 text-sm text-slate-500">L'achat n'est pas encore ouvert pour ce cours. Les questions gratuites restent accessibles.</p>}
    {status === "error" && <p role="alert" className="mt-2 text-sm text-slate-600">Nous n'avons pas pu vérifier la disponibilité.{" "}
      <button type="button" className="font-semibold text-blue-700 underline" onClick={() => void availability.refetch()}>Réessayer</button></p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
}
