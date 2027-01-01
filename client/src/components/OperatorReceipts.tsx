import { useEffect, useRef, useState, type ReactNode } from "react";
import { ManagerDraft } from "./adoption/ManagerDraft";
import { flushSync } from "react-dom";
import { watchIdentityChanges } from "@shared/identityChange";
import { ChevronDown, Download, ExternalLink, Loader2, ReceiptText } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";

// Retire the list, hosted link and any in-flight download together.
function ReceiptSession({ children }: { children: ReactNode }) {
  const tr = useT();
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const retire = () => flushSync(() => setStale(true));
    const unsubscribe = watchIdentityChanges(retire);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) retire(); };
    window.addEventListener("pageshow", restore);
    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  if (stale) return <a href="/account?billing=personal" className="text-sm text-blue-700 underline">
    {tr("Refresh receipts for your current account", "Actualiser les reçus de votre compte actuel")}
  </a>;
  return children;
}

export function ReceiptDownload({ purchaseId }: { purchaseId: number }) {
  return <ReceiptSession><DownloadButton key={purchaseId} purchaseId={purchaseId} /></ReceiptSession>;
}

// Never cache a signed receipt URL or its billing details in browser storage.
function DownloadButton({ purchaseId }: { purchaseId: number }) {
  const tr = useT();
  const receipt = trpc.stripe.operatorReceipt.useMutation({ retry: false, gcTime: 0 });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [original, setOriginal] = useState<string | null>(null);
  const active = useRef<symbol | null>(null);
  useEffect(() => () => { active.current = null; }, [purchaseId]);

  async function download() {
    if (active.current) return;
    const request = Symbol();
    active.current = request;
    setBusy(true);
    setFailed(false);
    setOriginal(null);
    try {
      const data = await receipt.mutateAsync({ purchaseId });
      if (active.current !== request || data.id !== purchaseId) return;
      if (data.stripeReceiptUrl && new URL(data.stripeReceiptUrl).origin === "https://pay.stripe.com") {
        setOriginal(data.stripeReceiptUrl);
      }
      const { buildOperatorReceiptPdf } = await import("@/lib/operatorReceiptPdf");
      const bytes = await buildOperatorReceiptPdf(data, tr("en", "fr") === "fr" ? "fr" : "en");
      if (active.current !== request) return;
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      link.href = url;
      link.download = "Echelon-receipt-" + purchaseId + ".pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      if (active.current === request) setFailed(true);
    } finally {
      if (active.current === request) {
        receipt.reset();
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={download} disabled={busy} aria-busy={busy}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-70 sm:w-auto">
        {busy ? <Loader2 className="animate-spin" size={16} aria-hidden /> : <Download size={16} aria-hidden />}
        {busy ? tr("Preparing…", "Préparation…") : tr("Download PDF", "Télécharger le PDF")}
      </button>
      {failed && <p className="max-w-xs text-sm text-amber-900" role="alert">
        {tr("We couldn’t prepare this receipt. Try again or contact support.", "Impossible de préparer ce reçu. Réessayez ou contactez le soutien.")}
      </p>}
      {original && <a className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 underline underline-offset-2"
        href={original} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        {tr("Stripe receipt", "Reçu Stripe")} <ExternalLink size={13} aria-hidden />
      </a>}
    </div>
  );
}

export function OperatorReceipts({ expanded = false }: { expanded?: boolean }) {
  return <ReceiptSession><ReceiptList expanded={expanded} /></ReceiptSession>;
}

function ReceiptList({ expanded }: { expanded: boolean }) {
  const tr = useT();
  const locale = tr("en-CA", "fr-CA");
  const history = trpc.stripe.operatorReceipts.useQuery(undefined, {
    retry: false, staleTime: 0, gcTime: 0, refetchOnMount: "always",
  });
  if (history.isError) return (
    <div role="alert" className="mb-6 rounded-xl border bg-white p-4 text-sm text-slate-700">
      {tr("Receipts are unavailable. Sign in with your checkout email or", "Reçus indisponibles. Connectez-vous avec le courriel utilisé lors du paiement ou")}{" "}
      <button type="button" className="font-semibold text-blue-700 underline" onClick={() => void history.refetch()}>
        {tr("try again", "réessayez")}
      </button>.
    </div>
  );
  if (history.isFetching || history.isLoading) return (
    <p role="status" className="mb-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
      {tr("Loading your receipts…", "Chargement de vos reçus…")}
    </p>
  );
  if (!history.data?.length) return expanded ? (
    <section className="mb-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="no-receipts">
      <ReceiptText className="mt-1 shrink-0 text-blue-700" size={22} aria-hidden />
      <div>
        <h2 id="no-receipts" className="text-base font-bold text-slate-900">{tr("No individual receipts yet", "Aucun reçu individuel pour le moment")}</h2>
        <p className="mt-1 text-sm text-slate-700">{tr("Individual purchases appear here under the email used at checkout. Team invoices are in the manager dashboard.", "Vos achats individuels figurent ici sous le courriel utilisé lors du paiement. Les factures d’équipe se trouvent dans le tableau de bord de gestion.")}</p>
        <button type="button" className="mt-1 min-h-11 text-sm font-semibold text-blue-700 underline" onClick={() => void history.refetch()}>
          {tr("Check again", "Vérifier de nouveau")}
        </button>
      </div>
    </section>
  ) : null;
  const other = {
    disputed: tr("Disputed", "Contesté"),
    refunded: tr("Refunded", "Remboursé"),
    unavailable: tr("Unavailable", "Indisponible"),
  };
  return (
    <details open={expanded} className="group mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 focus-visible:outline-blue-700 sm:p-5">
        <span className="rounded-xl bg-teal-50 p-2.5 text-teal-700"><ReceiptText size={22} aria-hidden /></span>
        <span className="flex-1">
          <strong className="block text-base text-slate-900">{tr("Purchase receipts", "Reçus d’achat")} ({history.data.length})</strong>
          <span className="block text-sm text-slate-600">{tr("Download an itemized receipt for employer reimbursement.", "Téléchargez un reçu détaillé pour demander un remboursement à votre employeur.")}</span>
        </span>
        <ChevronDown className="text-slate-500 group-open:rotate-180" size={20} aria-hidden />
      </summary>
      {history.data.map(row => (
        <div key={row.id}>
        <article aria-label={row.course}
          className="flex flex-col gap-3 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-900">{row.course}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {new Date(row.createdAt).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" })}
              {row.currency && " · " + new Intl.NumberFormat(locale, {
                currency: row.currency, currencyDisplay: "code", style: "currency",
              }).format(row.amount / 100)}
            </p>
          </div>
          {row.status === "paid" ? <DownloadButton purchaseId={row.id} /> :
            <span className="text-sm font-semibold text-slate-600">{other[row.status]}</span>}
        </article>
        {row.status === "paid" && <div className="px-4 pb-3"><ManagerDraft course={row.course} /></div>}
        </div>
      ))}
    </details>
  );
}
