import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Building2 } from "lucide-react";
import { watchIdentityChanges } from "@shared/identityChange";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";

export function EmployerInsights() {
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
  if (stale) return null;
  return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 text-left text-sm text-slate-700 shadow-sm">
    <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Building2 aria-hidden size={21} className="shrink-0 text-blue-700" />{tr("Employer adoption", "Adoption par les employeurs")}</h2>
    <p className="mt-1 leading-relaxed">{tr("Operators volunteer their workplace and interest in Teams. These totals help plan training. They do not authorize outreach.", "Les opérateurs indiquent volontairement leur employeur et leur intérêt pour Teams. Ces totaux servent à planifier la formation et ne permettent pas la prospection.")}</p>
    <Totals />
  </section>;
}

function Totals() {
  const tr = useT();
  const [opportunities, setOpportunities] = useState(false);
  const report = trpc.employerAdoption.insights.useQuery(undefined, {
    retry: false, gcTime: 0, staleTime: 0, refetchOnMount: "always",
  });
  if (report.isError) return <p role="alert" className="mt-4">
    {tr("Employer totals unavailable.", "Totaux indisponibles.")}{" "}
    <button type="button" className="font-semibold text-blue-700 underline" onClick={() => void report.refetch()}>{tr("Try again", "Réessayer")}</button>
  </p>;
  if (report.isFetching || !report.data) return <p className="mt-4" role="status">{tr("Loading totals…", "Chargement des totaux…")}</p>;
  const { minimumGroup, rows, truncated } = report.data;
  const visible = opportunities
    ? rows.filter(row => !row.teamNameMatch && row.paid !== null && row.interested !== null)
    : rows;
  const captions = [
    tr("Employer", "Employeur"), tr("Responses", "Réponses"),
    tr("Individual buyers", "Acheteurs individuels"), tr("Interested in Teams", "Intérêt pour Teams"),
    tr("Ambassadors", "Ambassadeurs"), tr("Teams name match", "Correspondance avec Teams"),
  ];
  return <>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 font-semibold">
        <input type="checkbox" checked={opportunities} onChange={e => setOpportunities(e.target.checked)} className="size-4 shrink-0 accent-blue-700" />
        {tr(`Show employers with ${minimumGroup}+ buyers, ${minimumGroup}+ interested operators and no Teams match`, `Afficher les employeurs avec au moins ${minimumGroup} acheteurs et ${minimumGroup} personnes intéressées sans correspondance Teams`)}
      </label>
      <button type="button" className="min-h-10 font-semibold text-blue-700 hover:underline" onClick={() => void report.refetch()}>{tr("Refresh", "Actualiser")}</button>
    </div>
    {truncated && <p className="mt-3">{tr("Showing the 100 largest groups before filtering.", "Les 100 plus grands groupes sont affichés avant filtrage.")}</p>}
    {visible.length ? <div tabIndex={0} role="region" aria-label={tr("Employer totals", "Totaux par employeur")} className="mt-4 overflow-auto rounded-xl border border-slate-200 focus-visible:outline-blue-700">
      <table className="w-full min-w-[680px] text-left tabular-nums">
        <thead className="bg-slate-50 text-xs text-slate-600"><tr>{captions.map(label => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
        <tbody>{visible.map(row => <tr key={row.region + "-" + row.employer} className="border-t border-slate-100">
          <th scope="row" className="max-w-[260px] p-3 text-slate-900 [overflow-wrap:anywhere]">{row.employer}<span className="block text-xs font-normal text-slate-600">{row.region}</span></th>
          {[row.operators, row.paid, row.interested, row.ambassadors].map((value, index) => <td key={captions[index + 1]} className="p-3">{value ?? "—"}</td>)}
          <td className="p-3">{row.teamNameMatch ? tr("Possible", "Possible") : tr("None found", "Aucune")}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="my-5 font-medium" role="status">{tr("No workplaces meet these criteria yet.", "Aucun employeur ne répond encore à ces critères.")}</p>}
    <p className="mt-3 text-xs leading-relaxed text-slate-600">{tr(
      `Groups and counts below ${minimumGroup} are hidden. A dash means fewer than ${minimumGroup}, including zero. Buyers hold a current paid individual pass. A similar active Teams subscription name in the same training region is only a possible match.`,
      `Les groupes et les totaux inférieurs à ${minimumGroup} sont masqués. Un tiret signifie moins de ${minimumGroup}, y compris zéro. Les acheteurs ont un accès individuel payé en cours. Un nom similaire d’abonnement Teams actif dans la même région de formation indique seulement une correspondance possible.`
    )}</p>
  </>;
}
