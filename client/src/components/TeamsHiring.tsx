import { useId, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Check, MessageCircleQuestion } from "lucide-react";
import { Link } from "wouter";
import { useT } from "@/lib/siteLanguage";
import "./TeamsHiring.css";

/** An illustrative report only. This public example never loads applicant data. */
export function TeamsHiring() {
  const t = useT();
  const heading = useId();
  const [active, setActive] = useState(1);
  const topics = [
    {
      name: t("Safety", "Sécurité"), correct: 7, total: 8,
      prompt: t("A pump has stopped unexpectedly. What would you verify before anyone starts maintenance?",
        "Une pompe s’arrête de façon imprévue. Que vérifieriez-vous avant que quelqu’un commence l’entretien ?"),
    },
    {
      name: t("Process control", "Contrôle des procédés"), correct: 4, total: 7,
      prompt: t("An oxygen reading drops suddenly. How would you check the reading before adjusting the air supply?",
        "La mesure d’oxygène chute soudainement. Comment la vérifieriez-vous avant de régler l’apport d’air ?"),
    },
    {
      name: t("Sampling", "Échantillonnage"), correct: 5, total: 5,
      prompt: t("The sample label and the field log disagree. How would you resolve the discrepancy?",
        "L’étiquette de l’échantillon et le registre de terrain ne concordent pas. Comment régleriez-vous cet écart ?"),
    },
  ];
  const correct = topics.reduce((sum, topic) => sum + topic.correct, 0);
  const total = topics.reduce((sum, topic) => sum + topic.total, 0);

  return <section id="hiring" className="teams-hiring" aria-labelledby={heading}>
    <div className="teams-hiring__copy">
      <p className="teams-hiring__kicker"><BriefcaseBusiness size={17} aria-hidden="true" />
        {t("Hiring assessments", "Évaluations à l’embauche")}</p>
      <h2 id={heading}>{t("Know what to ask in the interview.", "Préparez les bonnes questions pour l’entrevue.")}</h2>
      <p>{t("Choose a course, difficulty and topics. Everyone you invite to an assessment gets the same questions. Review answers and topic scores alongside your interview notes.",
        "Choisissez un cours, un niveau de difficulté et des sujets. Toutes les personnes invitées à une évaluation reçoivent les mêmes questions. Comparez leurs réponses et leurs résultats par sujet avec vos notes d’entrevue.")}</p>
      <p>{t("External applicants use a separate Hiring allowance. They don’t need a training seat. Flex alone doesn’t include assessments.",
        "Les candidatures externes utilisent un quota d’évaluations distinct, sans place de formation. Le forfait Flex seul ne comprend pas les évaluations.")}</p>
      <Link href="/team?view=hiring" className="teams-hiring__action">
        {t("Open hiring in the manager dashboard", "Accéder au recrutement dans le tableau de bord")} <ArrowRight size={17} aria-hidden="true" />
      </Link>
      <small>{t("This unproctored knowledge check supports your judgment. It cannot certify an operator or establish hands-on competence. Your team makes the hiring decision.",
        "Cette évaluation des connaissances sans surveillance éclaire votre jugement. Elle ne certifie pas les opérateurs et ne valide pas les compétences pratiques. La décision d’embauche revient à votre équipe.")}</small>
    </div>
    <div className="teams-hiring__example">
      <div className="teams-hiring__summary">
        <div>
          <span>{t("Sample report", "Exemple de rapport")}</span>
          <h3>{t("Wastewater treatment", "Traitement des eaux usées")}</h3>
          <p>{t(`${correct} of ${total} correct`, `${correct} bonnes réponses sur ${total}`)}</p>
        </div>
        <strong>{Math.round(correct / total * 100)}{t("%", " %")}</strong>
      </div>
      <p className="teams-hiring__instruction">{t("Select a topic to try a follow-up question.", "Sélectionnez un sujet pour voir une question de suivi.")}</p>
      <div className="teams-hiring__topics" role="group" aria-label={t("Sample scores by topic", "Exemples de résultats par sujet")}>
        {topics.map((topic, i) => <button key={i} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>
          <span>{topic.name}</span>
          <span className="teams-hiring__track" aria-hidden="true"><span style={{ width: topic.correct / topic.total * 100 + "%" }} /></span>
          <span>{topic.correct}/{topic.total}</span>
          <Check size={16} aria-hidden="true" />
        </button>)}
      </div>
      <div className="teams-hiring__prompt" aria-live="polite" aria-atomic="true">
        <span><MessageCircleQuestion size={17} aria-hidden="true" />{t("Interview example", "Exemple de question d’entrevue")}</span>
        <p>{topics[active].prompt}</p>
      </div>
    </div>
  </section>;
}
