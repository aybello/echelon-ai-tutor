import { useT } from "@/lib/siteLanguage";
import { revisionConcepts } from "@shared/revisionConcepts";
import { CalendarDays, Target, ArrowRight } from "lucide-react";
import { examPreparation, type RevisionTopic } from "@shared/revisionPlan";
import { lessonLink } from "@shared/equipmentStudy";
import { dashboardStudyHref } from "@/lib/courseNavigation";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { isSharedUSBank, withUSStudyContext } from "@shared/usStudyContext";
import type { CourseEntry } from "@shared/courseRegistry";

type Copy = ReturnType<typeof useT>;
function topicLabel(tr: Copy, row: RevisionTopic) {
  const skill = revisionConcepts.find(concept => row.concept === concept.id);
  return skill ? tr(skill.en, skill.fr) : row.topic;
}
const topicPath = (path: string, row: RevisionTopic) =>
  `${path}?topic=${encodeURIComponent(row.topic)}&skill=${row.concept}${row.due ? "&revision=fresh" : ""}`;

export function revisionAction(tr: Copy, path: string, topics: RevisionTopic[], days?: number) {
  const due = topics.find(row => row.due);
  const errors = topics.reduce((sum, row) => sum + row.mockMisses, 0);
  if (days != null && days <= 1) return {
    title: days === 0 ? tr("Your exam is today", "Votre examen a lieu aujourd’hui") : tr("Your exam is tomorrow", "Votre examen a lieu demain"),
    description: tr("Check your booking, ID and permitted materials. Keep your final review short.", "Vérifiez votre inscription, votre pièce d’identité et le matériel permis. Privilégiez une courte révision."),
    action: tr("Check exam-day essentials", "Vérifier les préparatifs"),
    actionHref: "#exam-essentials",
  };
  if (due) return {
    title: tr(`Try a new question on ${topicLabel(tr, due)}`, `Nouvelle question sur ${topicLabel(tr, due)}`),
    description: tr("At least three days have passed since your last error here. Try a different question before looking at your notes.", "Au moins trois jours se sont écoulés depuis votre dernière erreur sur ce sujet. Essayez une autre question sans consulter vos notes."),
    action: tr("Check what stuck", "Vérifier mes acquis"), actionHref: topicPath(path, due),
  };
  if (errors) return {
    title: tr("Revisit your latest mock", "Reprenez votre dernier examen blanc"),
    description: tr(`Still to review from this mock only · ${errors}. Work through the explanations, then check your understanding with a different question when available.`, `À revoir pour cet examen uniquement · ${errors}. Étudiez les explications, puis vérifiez vos acquis avec une autre question si possible.`),
    action: tr("Review mock errors", "Revoir les erreurs"), actionHref: `${path}?mode=missed&revision=mock`,
  };
}

export function RevisionPlan({ course, search, topics, days, misses, editDate, error, retry }: {
  course: CourseEntry; search: string; topics: RevisionTopic[]; days?: number;
  misses: number; editDate?: () => void; error: boolean; retry: () => void;
}) {
  const tr = useT();
  const link = (path: string) => isSharedUSBank(course.questionBankKey) || statePracticeBank(course.courseKey)
    ? dashboardStudyHref(path, course, search, globalThis.window?.location?.host)
    : withUSStudyContext(path, course.courseKey, search);
  const mockMisses = topics.reduce((sum, row) => sum + row.mockMisses, 0);
  const due = topics.filter(row => row.due).length;
  const strong = topics.filter(row => row.strong).length;
  const plan = days == null ? undefined : examPreparation(days, misses);
  const final = plan?.phase === "final";
  const actionClass = "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-blue-800 underline underline-offset-4";
  if (!editDate && !plan && !topics.length && !error) return null;
  return <section className="mb-5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 sm:px-5" aria-label={tr("Revision plan", "Plan de révision")}>
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <div className="flex min-h-11 items-center gap-2 font-bold text-slate-900">
        <CalendarDays size={17} aria-hidden className="shrink-0 text-blue-700" />
        {days == null ? tr("Plan around your exam", "Planifiez votre examen")
          : days === 0 ? tr("Exam day", "Jour de l’examen")
          : days === 1 ? tr("One day left", "Un jour avant l’examen")
          : tr(`${days} days until your exam`, `Encore ${days} jours avant l’examen`)}
      </div>
      {editDate && <button type="button" className={actionClass} onClick={editDate}>
        {days == null ? tr("Set exam date", "Fixer la date") : tr("Change date", "Modifier la date")}
      </button>}
    </div>
    {plan && <p className="mb-2 leading-6">
      {final ? tr("Review familiar material. Save your energy for the exam.", "Révisez les notions connues et gardez votre énergie pour l’examen.")
        : plan.phase === "revision" ? tr("Final week. Prioritize corrections and short checks.", "Dernière semaine. Privilégiez les corrections et les tests courts.")
        : tr("Alternate focused practice with a timed mock.", "Alternez les exercices ciblés et les examens blancs chronométrés.")}
      {plan.count > 0 && <> {tr(`Suggested corrections today · ${plan.count}.`, `Corrections suggérées aujourd’hui · ${plan.count}.`)}{" "}
        <a className="font-semibold text-blue-800 underline" href={link(course.quizPath + "?mode=missed")}>{tr("Review mistakes", "Revoir les erreurs")}</a></>}
    </p>}
    {plan && <details open={final} id="exam-essentials" className="scroll-mt-24 border-t border-slate-100">
      <summary className="cursor-pointer py-3 font-semibold text-slate-900">{tr("Exam-day checklist", "Liste de contrôle pour l’examen")}</summary>
      <fieldset className="pb-2">
        <legend className="sr-only">{tr("Exam-day checklist", "Liste de contrôle pour l’examen")}</legend>
        {[
          tr("Confirm the time, time zone and venue or remote sign-in link.", "Confirmez l’heure, le fuseau horaire et le lieu ou le lien de connexion."),
          tr("Check the ID requirements against your booking confirmation.", "Vérifiez les pièces d’identité exigées dans votre confirmation."),
          tr("Check the provider’s rules for calculators, reference sheets and breaks.", "Vérifiez les règles du fournisseur concernant les calculatrices, les aide-mémoire et les pauses."),
          tr("Plan your arrival or test your device and connection.", "Planifiez votre arrivée ou testez votre appareil et votre connexion."),
        ].map((item, index) => <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2" key={index}>
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-blue-700" />{item}
        </label>)}
      </fieldset>
    </details>}
    {error && <p role="alert">{tr("Topic history is unavailable.", "Historique des sujets indisponible.")} <button type="button" onClick={retry} className={actionClass}>{tr("Try again", "Réessayer")}</button></p>}
    {topics.length > 0 && <details className="border-t border-slate-100">
      <summary className="cursor-pointer py-3 font-semibold text-slate-900">
        <Target size={16} aria-hidden className="mr-1 inline-block text-blue-700" /> {tr("Topic mastery", "Maîtrise des sujets")} · {tr(`${strong} of ${topics.length} strong`, `${strong} sur ${topics.length} solides`)}
        {due > 0 && <span className="font-medium text-blue-800"> · {tr(`${due} ready to check`, `${due} à vérifier`)}</span>}
      </summary>
      <p className="mb-2 leading-6">{tr("Strong means at least 80% correct on five or more first attempts. After a mistake, it also takes a correct first try on a different question at least three days later. This is a study signal, not a predicted exam result.", "Solide exige au moins 80 % de bonnes réponses sur cinq premières tentatives ou plus. Après une erreur, il faut aussi réussir une nouvelle question du premier coup au moins trois jours plus tard. Cet indicateur ne prédit pas un résultat d’examen.")}</p>
      {mockMisses > 0 && <a className={actionClass} href={link(course.quizPath + "?mode=missed&revision=mock")}>{tr("Latest mock errors", "Erreurs du dernier examen blanc")} · {mockMisses} <ArrowRight aria-hidden size={14}/></a>}
      <ul className="max-h-96 overflow-auto overscroll-contain">
        {topics.map(row => {
          const lesson = lessonLink(course.courseKey, row.topic, revisionConcepts.find(c => c.id === row.concept)?.en, search);
          const label = row.due ? tr("Ready for a new question", "Nouvelle question disponible")
            : row.checkAt != null ? tr("Check again", "Nouvelle vérification") + " · " + new Date(row.checkAt).toLocaleString(tr("en-CA", "fr-CA"), { dateStyle: "medium", timeStyle: "short" })
            : row.strong ? tr("Strong", "Solide") : row.retained ? tr("Delayed check passed", "Vérification différée réussie") : tr("Building", "En progrès");
          return <li key={row.concept + "-" + row.topic} className="flex flex-wrap items-center gap-x-4 border-t border-slate-100 py-2">
            <div className="min-w-0 flex-1 basis-56 break-words">
              <strong className="text-slate-900">{topicLabel(tr, row)}</strong>{row.concept !== "topic" && <span className="text-xs text-slate-600"> · {row.topic}</span>}
              <p className="text-xs leading-5 text-slate-600">{row.right}/{row.first} {tr("first tries correct", "premières tentatives réussies")} · {label}</p>
            </div>
            {lesson && <a className={actionClass} href={lesson.href}>{tr("3D lab", "Labo 3D")}</a>}
            <a className={actionClass} href={link(topicPath(course.quizPath, row))}>
              {row.due ? tr("Try a new question", "Nouvelle question") : tr("Practise", "S’exercer")}
              <span className="sr-only"> {topicLabel(tr, row)}</span><ArrowRight size={14} aria-hidden />
            </a>
          </li>;
        })}
      </ul>
    </details>}
  </section>;
}
