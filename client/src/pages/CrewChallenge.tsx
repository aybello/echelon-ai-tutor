import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { getCrewChallenge } from "@shared/crewChallenge";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";
import { usePageMeta } from "@/hooks/usePageMeta";
import { SessionBoundary } from "@/components/adoption/SessionBoundary";
import { ShareLink } from "@/components/adoption/ShareLink";
import USGuideQuiz from "./USGuideQuiz";

function Finish({ crewId, answers, questionIds }: {crewId?: number; answers:number[]; questionIds:string[]}) {
  const t = useT();
  const utils = trpc.useUtils();
  const attempted = useRef(false);
  const complete = trpc.studyCrew.complete.useMutation({
    retry: false, gcTime:0, onSuccess: () => { void utils.studyCrew.status.invalidate(); },
  });
  const save = () => {
    if (crewId) complete.mutate({ crewId, questionIds, answers });
  };
  useEffect(() => {
    if (!crewId || attempted.current) return;
    attempted.current=true;
    save();
  }, [crewId]);
  return <div className="my-3 rounded-xl border border-blue-100 bg-white p-4 text-slate-800">
    <p role="status" className="mb-3 text-sm">{complete.isPending ? t("Saving participation…", "Enregistrement de la participation…")
      : complete.data?.counted ? t("You’ve done your part for the week. Your score stays private.", "Vous avez participé cette semaine. Votre résultat reste privé.")
      : t("Your score stays private. Invite a coworker to try the same ten questions.", "Votre résultat reste privé. Invitez un collègue à essayer les mêmes dix questions.")}</p>
    {complete.isError && <p role="alert" className="mb-3 text-sm text-amber-900">
      {t("Crew progress could not be saved.", "Impossible d’enregistrer la participation.")}{" "}
      <button className="underline" onClick={save}>{t("Try again", "Réessayer")}</button>
    </p>}
    <ShareLink url={window.location.origin+"/crew-challenge"} title={t("Weekly challenge", "Défi de la semaine")} message={t("Try this week’s free operator challenge with me.", "Essaie le défi gratuit des opérateurs avec moi.")} />
  </div>;
}

function Practice() {
  const { language } = useSiteLanguage();
  const t = useT();
  const [start] = useState(() => new Date());
  const questions = getCrewChallenge(start, language === "fr");
  const title = t("Weekly operator challenge", "Défi de la semaine");
  usePageMeta({title,description:t("Ten free questions on water and wastewater operations.", "Dix questions gratuites sur l’eau potable et les eaux usées.")});
  const account = trpc.access.auditMyEntitlements.useQuery(undefined,{retry:false, gcTime:0, refetchOnWindowFocus:false});
  const crew = trpc.studyCrew.status.useQuery(undefined,{enabled:!!account.data?.email, retry:false, gcTime:0, refetchOnWindowFocus:false});
  return <USGuideQuiz challengeLocale={language} title={title}
    returnHref="/community" returnLabel={t("Operator community", "Communauté des opérateurs")}
    pool={questions.map(item => ({prompt:item.prompt, choices:item.options, correct:item.correctIndex, explanation:item.explanation}))}
    review={history => history.length === 10 && history.every((a,i)=>a.questionId===i+1) ?
      <Finish crewId={crew.data?.crewId} questionIds={questions.map(q=>q.id)} answers={history.map(a=>a.selectedOption)} /> : null} />;
}

export default function CrewChallenge() {
  return <SessionBoundary><Practice /></SessionBoundary>;
}
