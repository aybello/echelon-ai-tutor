import { useEffect, useState } from "react";
import { useLocationProperty } from "wouter/use-browser-location";
import { ArrowRight, Building2, ArrowLeft, Box, UsersRound, Timer } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import TeamsWaterworks from "@/components/TeamsWaterworks";
import { SessionBoundary } from "@/components/adoption/SessionBoundary";
import { ShareLink } from "@/components/adoption/ShareLink";
import { ReferralCard } from "@/components/adoption/ReferralCard";
import { StudyCrew } from "@/components/adoption/StudyCrew";
import { ManagerDraft } from "@/components/adoption/ManagerDraft";
import { EmployerProfile } from "@/components/adoption/EmployerProfile";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import "@/styles/TeamsRedesign.css";
import "@/styles/Community.css";

const pending = "echelon.community.join";
function invitation(recoverPending = false) {
  const direct = /^#crew=([\w-]{43})$/.exec(window.location.hash)?.[1];
  if (direct || window.location.hash || !recoverPending) return direct;
  try {
    const value = sessionStorage.getItem(pending) ?? "";
    const [at, token] = value.split(".");
    const age = Date.now() - Number(at);
    if (age >= 0 && age < 15*60_000 && /^[\w-]{43}$/.test(token ?? "")) return token;
  } catch { /* The original invitation can be reopened after sign-in. */ }
}

function Community() {
  const t = useT();
  const location = useLocationProperty(() => window.location.href);
  const [invitationState, setInvitationState] = useState(() => ({ location, invite: invitation(true) }));
  // Recover a sign-in handoff only on mount; later navigation uses the current fragment.
  if (invitationState.location !== location) {
    setInvitationState({ location, invite: invitation() });
  }
  const invite = invitationState.invite;
  const [pump, setPump] = useState(false);
  const account = trpc.access.auditMyEntitlements.useQuery(undefined, {
    retry: false, gcTime: 0, staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false,
  });
  const email = !account.isError && account.data?.email;
  const loading = !account.isFetchedAfterMount && account.isFetching;
  useEffect(() => {
    if (loading) return;
    try { sessionStorage.removeItem(pending); } catch { /* disabled */ }
    const id = invite ? "crew" : window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({block: "start"});
  }, [loading, invite]);

  return <div className="community-page">
    <SiteNav currentPath="/community" />
    <div className="mx-auto max-w-[1100px] px-4 pb-14 pt-6 sm:px-7">
      <a className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-800" href={email ? "/dashboard" : "/"}>
        <ArrowLeft size={15} aria-hidden />{email ? t("My dashboard", "Mon tableau de bord") : t("Home", "Accueil")}
      </a>
      <section className="community-hero">
        <div className="relative z-10">
          <div className="community-eyebrow"><UsersRound size={16} aria-hidden />{t("Operator community", "Communauté des opérateurs")}</div>
          <h1 className="mt-4">{t("Study with your crew", "Étudiez en équipe")}</h1>
          <p className="mb-6 mt-3 max-w-[440px] text-base leading-7 text-slate-600">{t("Try ten free questions on plant operations. Invite a coworker to take the same challenge between shifts.", "Répondez à dix questions gratuites sur l’exploitation des installations. Invitez un collègue à relever le même défi entre les quarts.")}</p>
          <a className="community-primary" href="/crew-challenge">{t("Start the weekly challenge", "Commencer le défi de la semaine")}<ArrowRight size={17} aria-hidden /></a>
        </div>
        <div className="min-w-0"><TeamsWaterworks /></div>
      </section>
      <div className="community-grid">
        <div className="grid min-w-0 content-start gap-5">
          <div className="community-panel" id="crew">
            {loading ? <p role="status">{t("Checking your account…", "Vérification du compte…")}</p>
              : email ? <StudyCrew key={email} invite={invite} /> : <>
                <h2>{invite ? t("Join a private study crew", "Rejoindre un groupe privé") : t("Start a study crew", "Créer un groupe d’étude")}</h2>
                <p className="my-3 text-slate-600">{t("Two crew members completing the challenge each week keep your streak going. Everyone’s scores stay private.", "Deux membres doivent terminer le défi chaque semaine pour maintenir la série. Les notes restent privées.")}</p>
                {account.isError && <button className="mb-3 block text-blue-800 underline" onClick={() => void account.refetch()}>{t("Retry account check", "Revérifier le compte")}</button>}
                <a className="community-primary" href="/account?next=%2Fcommunity" onClick={() => {
                  if (invite) try { sessionStorage.setItem(pending, Date.now()+"."+invite); } catch { /* reopen invite */ }
                }}>{t("Sign in to continue", "Se connecter pour continuer")} <ArrowRight size={16} aria-hidden /></a>
                {invite && <p className="mt-2 text-sm text-slate-600">{t("If needed, reopen your invitation after signing in.", "Au besoin, rouvrez votre invitation après la connexion.")}</p>}
              </>}
          </div>
          <section id="share" className="community-panel">
            <h2>{t("Invite a coworker", "Inviter un collègue")}</h2>
            <p className="mb-4 mt-2 text-sm leading-6 text-slate-600">{t("Choose a free activity to share. No account or payment needed.", "Choisissez une activité gratuite à partager. Aucun compte ni paiement requis.")}</p>
            <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {[false, true].map(isPump => <button type="button" key={String(isPump)} aria-pressed={isPump===pump} className="inline-flex min-h-11 flex-auto items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-800 aria-pressed:shadow-sm" onClick={() => setPump(isPump)}>
                {isPump ? <Box size={17} aria-hidden /> : <Timer size={17} aria-hidden />}
                {isPump ? t("3D pump", "Pompe 3D") : t("Weekly challenge", "Défi de la semaine")}
              </button>)}
            </div>
            <ShareLink key={String(pump)} url={window.location.origin+(pump?"/equipment-lab/centrifugal-pump":"/crew-challenge")}
              title={pump?t("Inside a centrifugal pump", "La pompe centrifuge"):t("Operator challenge", "Défi des opérateurs")}
              message={pump?t("Take a look inside a centrifugal pump in 3D.", "Explorez une pompe centrifuge en 3D."):t("Want to try this week’s ten questions with me?", "Veux-tu essayer les dix questions de la semaine avec moi ?")} />
          </section>
        </div>
        <div className="grid min-w-0 content-start gap-5">
          <section id="manager" className="community-panel">
            <div className="community-eyebrow mb-3"><Building2 size={16} aria-hidden />{t("At work", "Au travail")}</div>
            <h2>{t("Bring training to your team", "Proposer la formation à votre équipe")}</h2>
            <p className="my-3 text-sm leading-6 text-slate-600">{t("Give your supervisor a short overview of Echelon Teams. Review the message before you share it.", "Présentez Echelon Teams à votre responsable. Vérifiez le message avant de le partager.")}</p>
            <ManagerDraft teamOnly />
            <a href="/account?billing=personal" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-800">{t("Receipts and reimbursement", "Reçus et remboursement")} <ArrowRight size={15} aria-hidden /></a>
          </section>
          {email && !loading && <ReferralCard key={email} />}
          {email && !loading && <div id="employer"><EmployerProfile key={email} /></div>}
        </div>
      </div>
    </div>
  </div>;
}

export default function OperatorCommunity() {
  const t = useT();
  usePageMeta({title:t("Operator community", "Communauté des opérateurs"), description:t("Study with coworkers on Echelon.", "Étudiez avec vos collègues sur Echelon."), noindex:true});
  return <SessionBoundary><Community /></SessionBoundary>;
}
