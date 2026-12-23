import { useMemo, useState } from "react";
import { ArrowUpRight, ListChecks } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { pendingQualifications, postingProvince, postingRequirements, qualificationPath, type Answer } from "@/lib/jobQualifications";

/** A local, disposable planning aid. Do not transmit pasted text or selections. */
export default function JobQualificationCheck({description, province}: {description: string | null; province: string | null}) {
  const t = useT();
  const [pasted, setPasted] = useState("");
  const [answers, setAnswers] = useState<Record<number,Answer>>({});
  const [additional, setAdditional] = useState("");
  const place = postingProvince(province);
  const {items,truncated} = useMemo(() => postingRequirements(pasted || description), [description,pasted]);
  const pending = pendingQualifications(items, answers);
  const labels = {
    required: t("Required", "Exigé"),
    preferred: t("Preferred", "Souhaité"),
    confirm: t("Check with the employer", "À confirmer auprès de l’employeur"),
  };
  const next = {
    certificate: t("Confirm the exact certificate and level with the employer.", "Confirmez le certificat et le niveau exacts auprès de l’employeur."),
    experience: t("Ask which duties and hours count. Gather your work history and supervisor references.", "Vérifiez les tâches et les heures reconnues. Rassemblez vos antécédents et les références de vos responsables."),
    education: t("Ask about accepted credentials and prepare your transcripts.", "Vérifiez les titres acceptés et préparez vos relevés de notes."),
  };

  return <details className="job-check">
    <summary><ListChecks size={19} aria-hidden="true"/>{t("Compare my qualifications", "Comparer mes qualifications")}</summary>
    <div className="job-check-inner">
      <p>{t("Check these suggestions against the full posting. The employer decides who qualifies. Your answers stay here and clear when you close the posting.",
        "Comparez ces suggestions à l’offre complète. L’employeur détermine l’admissibilité. Vos réponses sont effacées à la fermeture de l’offre.")}</p>
      {!items.length && <p role="status">{t("We couldn’t identify specific requirements here. Open the full posting and paste its qualifications below.",
        "Nous n’avons pas trouvé d’exigences précises ici. Ouvrez l’offre complète et collez les qualifications ci-dessous.")}</p>}
      {truncated && <p>{t("Only the first matches are shown. Check the rest of the posting.", "Seuls les premiers résultats sont affichés. Vérifiez le reste de l’offre.")}</p>}
      {!!items.length && <>
        <p role="status" className="job-check-summary">
          {t(`Still needed · ${pending.required.length} required · ${pending.preferred.length} preferred · ${pending.confirm.length} to check`,
            `À compléter · ${pending.required.length} obligatoires · ${pending.preferred.length} souhaités · ${pending.confirm.length} à vérifier`)}
        </p>
        <ol>{items.map((item,index) => {
          const answer = answers[index] ?? "check";
          const path = answer === "no" ? qualificationPath(item,province) : null;
          return <li key={index}>
            <label>
              <strong data-priority={item.priority}>{labels[item.priority]}</strong>
              <span>{item.text}</span>
              <select value={answer} onChange={event => setAnswers({...answers,[index]:event.target.value as Answer})}>
                <option value="check">{t("I need to check", "Je dois vérifier")}</option>
                <option value="yes">{t("I have this", "J’ai cette qualification")}</option>
                <option value="no">{t("I don’t have this yet", "Je ne l’ai pas encore")}</option>
              </select>
            </label>
            {answer === "no" && <div className="job-check-next">
              {item.priority === "preferred" && <p>{t("This looks like a preference. Ask whether you can apply now.", "Il semble s’agir d’un atout. Vérifiez si vous pouvez déjà postuler.")}</p>}
              <p>{next[item.kind]}</p>
              {path?.map && <a target="_blank" rel="noopener noreferrer" href={path.map}>
                {t("Review the certification steps", "Consulter les étapes de certification")} <ArrowUpRight aria-hidden="true" size={15}/>
              </a>}
              {path?.course && <>
                <a target="_blank" rel="noopener noreferrer" href={path.course.href}>
                  {t("Practise for", "Se préparer à")} {path.course.title}<ArrowUpRight aria-hidden="true" size={15}/>
                </a>
                <p>{t("Exam practice alone does not grant this credential.", "La préparation à l’examen ne délivre pas ce certificat.")}</p>
              </>}
            </div>}
          </li>;
        })}</ol>
      </>}
      <form onSubmit={event => {
        event.preventDefault();
        if (!additional.trim()) return;
        setPasted(additional.trim());
        setAnswers({});
        event.currentTarget.closest("details")?.querySelector("summary")?.focus();
      }}>
        <label>{t("Use qualifications from the full posting", "Utiliser les qualifications de l’offre complète")}
          <textarea value={additional} maxLength={8000} rows={3} autoComplete="off" spellCheck={false}
            placeholder={t("Paste the job requirements only. Leave out personal details.", "Collez uniquement les exigences de l’emploi, sans renseignements personnels.")}
            onChange={event => setAdditional(event.target.value)}/>
        </label>
        <button type="submit" disabled={!additional.trim()}>{t("Compare this text", "Comparer ce texte")}</button>
        {pasted && <button type="button" onClick={() => {setPasted("");setAnswers({});setAdditional("");}}>
          {t("Use original listing", "Revenir à l’offre initiale")}</button>}
      </form>
      {place ? <a target="_blank" rel="noopener noreferrer" href={place.authority}>
        {t("Check provincial requirements", "Consulter les exigences provinciales")} · {place.code} <ArrowUpRight aria-hidden="true" size={15}/>
      </a> : <p>{t("Confirm the province and licensing authority with the employer before choosing a course.",
        "Confirmez la province et l’autorité de certification auprès de l’employeur avant de choisir un cours.")}</p>}
    </div>
  </details>;
}
