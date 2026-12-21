import { useState } from "react";
import { ArrowRight, Check, Flame, Link2, LockKeyhole, UsersRound } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { ShareLink } from "./ShareLink";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50";
const primary = button + " bg-[#1757b8] text-white hover:bg-blue-800";
const secondary = button + " border border-slate-200 bg-white text-[#1757b8] hover:bg-blue-50";
const quiet = button + " text-slate-600 underline underline-offset-4 hover:text-blue-800";

function CrewPanel({ invite }: { invite?: string }) {
  const t = useT();
  const [dismissed, setDismissed] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const [issued, setIssued] = useState<{ token: string; expiresAt: number }>();
  const status = trpc.studyCrew.status.useQuery(undefined, {
    retry: false, gcTime: 0, staleTime: 0, refetchOnMount: "always", refetchInterval: 60_000,
  });
  const crew = status.data;
  const incoming = invite && invite !== dismissed ? invite : undefined;

  function dismiss() {
    setDismissed(invite);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (invite && hash.get("crew") === invite) {
      hash.delete("crew");
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + (hash.size ? "#" + hash : ""));
    }
  }

  const edit = trpc.studyCrew.change.useMutation({
    retry: false, gcTime: 0,
    async onSuccess(result, input) {
      if (input.action === "join") dismiss();
      setLeaving(false);
      setIssued(undefined);
      const updated = await status.refetch();
      if (result.token && result.expiresAt && updated.data?.owner && result.expiresAt === updated.data.inviteExpiresAt) {
        setIssued({ token: result.token, expiresAt: result.expiresAt });
      }
    },
  });
  const busy = edit.isPending || status.isFetching;
  if (status.isError) return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
      {t("Your study crew couldn’t load.", "Impossible de charger votre groupe d’étude.")}
      <button type="button" className={secondary} onClick={() => void status.refetch()}>
        {t("Try again", "Réessayer")}
      </button>
    </div>
  );
  if (status.isPending) return <p role="status" className="text-sm text-slate-600">{t("Loading crew…", "Chargement du groupe…")}</p>;
  const token = issued && crew?.owner && issued.expiresAt === crew.inviteExpiresAt ? issued.token : null;
  const code = edit.error?.data?.code;
  const message = code === "NOT_FOUND" || code === "BAD_REQUEST"
    ? t("This invitation is invalid, expired or revoked. Ask for a new link.", "Ce lien est invalide, expiré ou révoqué. Demandez une nouvelle invitation.")
    : code === "PRECONDITION_FAILED"
      ? t("This crew has reached its 12-member limit.", "Ce groupe a atteint sa limite de 12 membres.")
      : t("We couldn’t save that change. Refresh the page and try again.", "Impossible d’enregistrer la modification. Actualisez la page et réessayez.");

  return <div className="space-y-4">
    {!crew ? <>
      <p className="text-sm leading-relaxed text-slate-600">
        {incoming ? t("A coworker invited you to a private study crew.", "Un collègue vous invite à rejoindre un groupe privé.")
          : t("Invite up to 11 coworkers. Each week, two different members complete the ten-question challenge to keep your streak going.",
            "Invitez jusqu’à 11 collègues. Chaque semaine, deux membres différents relèvent le défi de dix questions pour prolonger votre série.")}
      </p>
      <p className="flex gap-2 text-sm text-slate-600">
        <LockKeyhole aria-hidden size={16} className="mt-0.5 shrink-0 text-blue-700" />
        {t("Members see crew size and weekly progress only. Your name, answers and scores stay private.",
          "Seuls le nombre de membres et le progrès collectif sont visibles. Votre nom, vos réponses et vos résultats restent privés.")}
      </p>
      <div className="flex flex-wrap gap-2">
        {incoming ? <>
          <button type="button" className={primary} disabled={busy} onClick={() => edit.mutate({ action: "join", token: incoming })}>
            {t("Join this crew", "Rejoindre ce groupe")}
          </button>
          <button type="button" className={secondary} disabled={busy} onClick={() => { dismiss(); edit.reset(); }}>
            {t("Decline", "Refuser")}
          </button>
        </> : <button type="button" className={primary} disabled={busy} onClick={() => edit.mutate({ action: "create" })}>
          {t("Start a private crew", "Créer un groupe privé")}
        </button>}
      </div>
    </> : <>
      {incoming && <div className="rounded-xl bg-blue-50 p-3 text-sm text-slate-700">
        {t("You already belong to a crew. You can be in one crew at a time.", "Vous faites déjà partie d’un groupe. Chaque membre peut rejoindre un seul groupe à la fois.")}
        <button type="button" className={quiet} onClick={dismiss}>{t("Dismiss invitation", "Fermer l’invitation")}</button>
      </div>}
      <div className="space-y-3 rounded-xl border border-blue-100 bg-[#f3f7fc] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          <span className="inline-flex items-center gap-2 text-slate-700">
            <UsersRound size={17} aria-hidden />{crew.members} {crew.members === 1 ? t("member", "membre") : t("members", "membres")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-slate-800">
            <Flame aria-hidden size={17} className={crew.streak ? "text-orange-600" : "text-slate-500"} />
            {crew.streak === 1 ? t("1 week in a row", "1 semaine de suite") : t(crew.streak + " weeks in a row", crew.streak + " semaines de suite")}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900" aria-live="polite">
          <span>{crew.earned ? t("Weekly goal reached", "Objectif hebdomadaire atteint") : t("This week’s goal", "Objectif de la semaine")}</span>
          <span className="shrink-0 font-mono">{crew.progress} / 2</span>
        </div>
        <div className="flex gap-1.5" role="progressbar" aria-label={t("Members who completed the challenge", "Membres ayant terminé le défi")} aria-valuenow={crew.progress} aria-valuemin={0} aria-valuemax={2}>
          {[1, 2].map(n => <span key={n} className={"h-2 flex-1 rounded-full " + (n <= crew.progress ? "bg-[#1757b8]" : "bg-slate-200")} />)}
        </div>
        <p className="text-sm text-slate-600">
          {t("Two members complete ten questions each. A new week starts Monday at 00:00 UTC.",
            "Deux membres répondent chacun à dix questions. La semaine commence le lundi à 0 h UTC.")}
        </p>
        {crew.done && <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
          <Check aria-hidden size={17} />{t("Your challenge counted this week.", "Votre participation a été comptée cette semaine.")}
        </p>}
        <a href="/crew-challenge" className={crew.done ? secondary : primary}>
          {crew.done ? t("Practise again", "Recommencer") : t("Take the challenge", "Relever le défi")} <ArrowRight size={16} aria-hidden />
        </a>
      </div>
      {crew.owner && <div className="space-y-3">
        <p className="text-sm text-slate-600">{crew.members >= 12 ? t("Your crew is full.", "Votre groupe est complet.") :
          t("Anyone with the link can sign in and join for seven days. Share it privately.",
            "Toute personne ayant le lien peut se connecter et rejoindre le groupe pendant sept jours. Partagez-le en privé.")}</p>
        {token && crew.members < 12 && <ShareLink url={window.location.origin + "/community#crew=" + token}
          title={t("Join my Echelon study crew", "Rejoignez mon groupe d’étude Echelon")}
          message={t("Let’s take the weekly ten-question challenge together.", "Relevons ensemble le défi de dix questions chaque semaine.")} />}
        <div className="flex flex-wrap gap-2">
          {crew.members < 12 && !token && <button type="button" className={secondary} disabled={busy} onClick={() => edit.mutate({ action: "issue", crewId: crew.crewId })}>
            <Link2 aria-hidden size={17} />
            {crew.inviteExpiresAt ? t("Replace active link", "Remplacer le lien actif") : t("Create invite link", "Créer un lien d’invitation")}
          </button>}
          {crew.inviteExpiresAt && <button type="button" className={quiet} disabled={busy} onClick={() => edit.mutate({ action: "revoke", crewId: crew.crewId })}>
            {t("Revoke link", "Révoquer le lien")}
          </button>}
        </div>
        {crew.inviteExpiresAt && <p className="text-xs text-slate-600">
          {t("Link expires ", "Expiration du lien le ")}
          {new Date(crew.inviteExpiresAt).toLocaleString(t("en-CA", "fr-CA"), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}.
          {!token && t(" Replacing it invalidates the old link.", " Le remplacement invalide l’ancien lien.")}
        </p>}
      </div>}
      {leaving ? <div className="space-y-2 rounded-xl border p-3 text-sm text-slate-700">
        <p>{crew.members === 1 ? t("Leaving will delete this crew and its streak.", "Votre départ supprimera le groupe et sa série.")
          : crew.owner ? t("The longest-standing member will manage invitations. Your current link will stop working.",
            "Le membre le plus ancien gérera les invitations. Votre lien actuel sera désactivé.")
            : t("You’ll need an invite to rejoin.", "Vous aurez besoin d’une invitation pour revenir.")}</p>
        <div className="flex flex-wrap gap-2">
          <button className={secondary} type="button" disabled={busy} onClick={() => setLeaving(false)}>{t("Stay", "Rester")}</button>
          <button className={button + " bg-red-700 text-white"} type="button" disabled={busy} onClick={() => edit.mutate({ action: "leave", crewId: crew.crewId })}>
            {t("Confirm leaving", "Confirmer le départ")}
          </button>
        </div>
      </div> : <button type="button" className={quiet} disabled={busy} onClick={() => setLeaving(true)}>
        {t("Leave crew", "Quitter le groupe")}
      </button>}
    </>}
    {edit.isPending && <p role="status" className="text-sm text-slate-600">{t("Saving…", "Enregistrement…")}</p>}
    {edit.isError && <p role="alert" className="text-sm text-red-800">{message}</p>}
  </div>;
}

export function StudyCrew({ invite }: { invite?: string }) {
  const t = useT();
  // OperatorCommunity owns the account-change boundary and panel shell.
  return <section id="study-crew" aria-labelledby="crew-heading" className="min-w-0 space-y-4">
    <h2 id="crew-heading" className="flex items-center gap-3 text-xl font-bold text-slate-900">
      <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><UsersRound aria-hidden size={21} /></span>
      {t("Study crew", "Groupe d’étude")}
    </h2>
    <CrewPanel invite={invite} />
  </section>;
}
