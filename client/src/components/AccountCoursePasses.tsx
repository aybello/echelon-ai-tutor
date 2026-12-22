import type { ReactNode } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useT } from "@/lib/siteLanguage";

/** Viewing this section never claims a pass or starts its study period. */
export function AccountCoursePasses({ enabled, hasActiveAccess, children }: {
  enabled: boolean;
  hasActiveAccess: boolean;
  children: ReactNode;
}) {
  const tr = useT();
  const licences = trpc.teamFlex.myLicences.useQuery(undefined, {
    enabled,
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
  });

  // The parent keys this component to the verified account. Never show a previous
  // account's shared query-cache rows until the new mount's server read finishes.
  if (!enabled) return <>{children}</>;
  const settled = licences.isFetchedAfterMount && !licences.isFetching;
  if (!settled) return <>
    <p role="status" className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-950">
      {tr("Checking your Course Pass invitations…", "Vérification de vos invitations aux accès aux cours…")}
    </p>
    {hasActiveAccess ? children : null}
  </>;
  if (licences.isError) return <>
    <div role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p>{tr("Your Course Pass invitations could not load. Check again before buying another pass.", "Impossible de charger vos invitations aux accès aux cours. Vérifiez à nouveau avant d’acheter un autre accès.")}</p>
      <button type="button" className="mt-3 min-h-11 rounded-lg border border-amber-300 px-4 font-semibold" onClick={() => void licences.refetch()}>
        {tr("Retry Course Pass check", "Réessayer la vérification des accès")}
      </button>
    </div>
    {hasActiveAccess ? children : null}
  </>;

  const pending = (licences.data ?? []).filter(licence => licence.status === "invited" || licence.status === "assigned");
  return <>
    {pending.length > 0 && <section aria-label={tr("Course Passes waiting to start", "Accès aux cours en attente de démarrage")} className="mb-6 space-y-3">
      <h2 className="text-lg font-bold text-slate-900">{tr("Course Passes waiting to start", "Accès aux cours en attente de démarrage")}</h2>
      <p className="text-sm text-slate-700">{tr("These passes are already included in your team’s paid order. No additional purchase is needed.", "Ces accès sont déjà inclus dans la commande payée de votre équipe. Aucun achat supplémentaire n’est nécessaire.")}</p>
      {pending.map(licence => {
        const overdue = new Date(licence.activationDeadline).getTime() < Date.now();
        return <article key={licence.id} className="rounded-xl border border-blue-200 bg-white p-5 text-sm text-slate-700">
          <h3 className="font-bold text-slate-900">{licence.courseName}</h3>
          <p className="mt-1 font-semibold text-blue-800">{licence.status === "invited"
            ? tr("Invitation waiting to be claimed", "Invitation en attente de confirmation")
            : tr("Claimed, ready to activate", "Accès confirmé, prêt à être activé")}</p>
          <p className="mt-2">{tr(`Your ${licence.termMonths}-month study period has not started. It starts only when you choose Activate Course.`, `Votre période d’étude de ${licence.termMonths} mois n’a pas commencé. Elle commence uniquement lorsque vous choisissez Activer le cours.`)}</p>
          {overdue ? <p className="mt-3 text-amber-900">{tr("The activation deadline has passed. Contact your team manager or Echelon support to review this pass.", "La date limite d’activation est dépassée. Contactez votre gestionnaire d’équipe ou le soutien Echelon pour examiner cet accès.")}</p>
            : licence.status === "invited" ? <div className="mt-3 space-y-2">
              <p>{tr("Open the latest Course Pass invitation email, verify the invited email address, click Claim Course Pass, then Activate Course when you are ready.", "Ouvrez le courriel d’invitation le plus récent, vérifiez l’adresse courriel invitée, cliquez sur Confirmer l’accès au cours, puis sur Activer le cours lorsque vous êtes prêt.")}</p>
              <p>{tr("If the invitation is missing, ask your team manager to use Resend beside this existing licence. Older invitation links stop working after a resend.", "Si l’invitation est introuvable, demandez à votre gestionnaire de cliquer sur Renvoyer à côté de cette licence existante. Les anciens liens cessent de fonctionner après un renvoi.")}</p>
            </div> : <Link href="/course-pass/claim" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white hover:bg-blue-800">
              {tr("Continue to activation", "Continuer vers l’activation")}
            </Link>}
          <a href="mailto:abello@echeloninstitute.ca?subject=Course%20Pass%20Help" className="mt-3 inline-flex min-h-11 items-center text-blue-800 underline">{tr("Contact Echelon support", "Contacter le soutien Echelon")}</a>
        </article>;
      })}
    </section>}
    {hasActiveAccess || pending.length === 0 ? children : null}
  </>;
}
