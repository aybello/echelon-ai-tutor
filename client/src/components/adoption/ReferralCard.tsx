import { Gift } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { REFERRAL_BONUS_DAYS, REFERRAL_DISCOUNT_CENTS } from "@shared/referral";
import { ShareLink } from "./ShareLink";

export function ReferralCard() {
  const t = useT();
  const status = trpc.referral.mine.useQuery(undefined, { retry: false, staleTime: 0, gcTime: 0, refetchOnMount: "always" });
  const create = trpc.referral.create.useMutation({ retry: false, gcTime: 0,
    onSuccess: () => { void status.refetch(); } });
  const reward = status.data;
  if (!reward?.enabled || status.isError || !reward.eligible) return null;
  const amount = REFERRAL_DISCOUNT_CENTS / 100;
  const days = REFERRAL_BONUS_DAYS;
  return <section className="community-panel">
    <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900"><Gift aria-hidden size={20} className="text-blue-700" />
      {t(`Give $${amount} off, earn ${days} days`, `Offrez ${amount} $ de réduction et gagnez ${days} jours`)}
    </h3>
    <p className="mt-2 text-sm leading-6 text-slate-600">{t(
      `New customers get ${amount} CAD or USD off their first eligible individual exam pass, in the currency of the pass. Each qualifying purchase extends your pass for ${reward.course}. Team purchases don’t qualify. Refunds or disputes may reverse rewards.`,
      `Les nouveaux clients économisent ${amount} CAD ou USD sur leur premier accès individuel admissible, dans la devise de l’achat. Chaque achat admissible prolonge votre accès à ${reward.course}. Les achats d’équipe sont exclus. Un remboursement ou un litige peut annuler la récompense.`)}</p>
    <p className="my-3 font-semibold text-sm text-blue-800" role="status">{reward.referrals} {reward.referrals === 1 ? t("qualifying purchase", "achat admissible") : t("qualifying purchases", "achats admissibles")} · {reward.daysEarned} {t("days earned", "jours gagnés")}</p>
    {reward.code && !status.isFetching ? <ShareLink url={window.location.origin + "/#ref=" + reward.code}
      title={t("Echelon study pass", "Accès à Echelon")}
      message={t(`Use my link for $${amount} off your first eligible individual exam pass. I’ll get ${days} extra study days if you buy.`, `Mon lien vous donne ${amount} $ de réduction sur votre premier accès individuel admissible. Je gagne ${days} jours d’étude si vous l’achetez.`)} />
      : <button type="button" disabled={create.isPending || status.isFetching} className="community-primary" onClick={() => create.mutate()}>
        {t("Create my referral link", "Créer mon lien de parrainage")}</button>}
    {create.isError && <p role="alert" className="mt-2 text-sm text-amber-900">{t("Unable to create your link. Please retry.", "Impossible de créer votre lien. Veuillez réessayer.")}</p>}
  </section>;
}
