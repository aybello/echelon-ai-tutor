import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Check, ChevronDown, ClipboardCheck, Clock3, FileCheck2, ShieldCheck } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { tr, useT } from "@/lib/siteLanguage";
import { CEU_COURSES, type CeuCourse } from "@shared/ceuCourses";
import "./ContinuingEducation.css";
import "./ContinuingEducationFoundations.css";

function CourseInterestForm({ course, onClose }: { course: CeuCourse; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const joinWaitlist = trpc.waitlist.join.useMutation({
    onSuccess: (result) => {
      setMessage(result.alreadyRegistered ? tr("This email is already registered for updates.", "Ce courriel est déjà inscrit aux mises à jour.") : tr("You are on the course update list.", "Vous êtes inscrit à la liste de mises à jour du cours."));
    },
    onError: (error) => setError(error.message || tr("We could not save your request. Please try again.", "Nous n'avons pas pu enregistrer votre demande. Veuillez réessayer.")),
  });

  return (
    <div className="ceu-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="ceu-modal" role="dialog" aria-modal="true" aria-labelledby="ceu-interest-title" onMouseDown={(event) => event.stopPropagation()}>
        <button type="button" className="ceu-modal-close" onClick={onClose} aria-label={tr("Close request form", "Fermer le formulaire")}>{tr("Close", "Fermer")}</button>
        <p className="ceu-eyebrow">{tr("Course updates", "Mises à jour du cours")}</p>
        <h2 id="ceu-interest-title">{course.shortTitle}</h2>
        <p>{tr("Receive one email when the course has a confirmed launch and review status. No CEU value or approval is claimed today.", "Recevez un seul courriel lorsque le lancement et le statut d'examen du cours seront confirmés. Aucune valeur en UEC ni aucune approbation n'est revendiquée pour l'instant.")}</p>
        {message ? (
          <div className="ceu-form-message" role="status">{message}</div>
        ) : (
          <form onSubmit={(event) => {
            event.preventDefault();
            setError("");
            joinWaitlist.mutate({ email: email.trim(), courseCode: course.interestCode, courseTitle: course.title });
          }}>
            {error && <p role="alert">{error}</p>}
            <label htmlFor={`ceu-email-${course.key}`}>{tr("Work email", "Courriel professionnel")}</label>
            <input id={`ceu-email-${course.key}`} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={tr("you@example.com", "vous@example.com")} />
            <button type="submit" disabled={joinWaitlist.isPending}>{joinWaitlist.isPending ? tr("Saving request", "Enregistrement") : tr("Request updates", "Recevoir les mises à jour")}</button>
          </form>
        )}
      </section>
    </div>
  );
}

const courseGroups = () => [
  { id: "foundations", title: tr("Foundations", "Notions de base"), note: tr("Core skills for every operator, US and Canada", "Compétences essentielles pour tous les opérateurs, États-Unis et Canada") },
  { id: "applied", title: tr("Applied operator courses", "Cours appliqués"), note: tr("Ontario drinking water and wastewater", "Eau potable et eaux usées en Ontario") },
] as const;

function CourseCard({ course, selected, onSelect, onRequestUpdates }: { course: CeuCourse; selected: boolean; onSelect: () => void; onRequestUpdates: () => void }) {
  return (
    <article className={`ceu-course-card ${course.stream === "wastewater" ? "is-wastewater" : ""}${selected ? " is-expanded" : ""}`}>
      <div className="ceu-course-topline">
        <span>{course.regionLabel}</span>
        <span className="ceu-course-stage"><ShieldCheck size={14} aria-hidden="true" /> {tr("Pilot course", "Cours pilote")}</span>
      </div>
      {course.cover && <img className="ceu-course-cover" src={course.cover.src} alt={course.cover.alt} width={1600} height={1067} loading="lazy" decoding="async" />}
      <div className="ceu-course-heading">
        <div>
          <h2>{course.title}</h2>
          <p className="ceu-course-audience">{course.audience}</p>
        </div>
      </div>
      <div className="ceu-course-meta">
        <span><Clock3 size={15} aria-hidden="true" /> {tr("Self-paced · duration being validated", "À votre rythme · durée en validation")}</span>
        <span>{course.modules.length} modules</span>
      </div>
      <div className="ceu-course-actions">
        <Link href={`/continuing-education/${course.key}`} className="ceu-preview-link" aria-label={tr("Open pilot course", "Ouvrir le cours pilote")}>{tr("Open", "Ouvrir")}</Link>
        <button type="button" className="ceu-outline-button" aria-label={selected ? tr("Hide course outline", "Masquer le plan du cours") : tr("Review course outline", "Voir le plan du cours")} aria-expanded={selected} onClick={onSelect}>
          {selected ? tr("Hide", "Masquer") : tr("Outline", "Plan")}
          <ChevronDown size={17} aria-hidden="true" className={selected ? "is-open" : ""} />
        </button>
      </div>
      {selected && (
        <div className="ceu-outline" aria-label={tr(`${course.title} course outline`, `Plan du cours ${course.title}`)}>
          <div className="ceu-outline-column">
            <p className="ceu-outline-label">{tr("Learning outcomes", "Résultats d'apprentissage")}</p>
            <ul className="ceu-check-list">
              {course.outcomes.map((outcome) => <li key={outcome}><Check size={16} aria-hidden="true" />{outcome}</li>)}
            </ul>
          </div>
          <div className="ceu-outline-column ceu-modules">
            <p className="ceu-outline-label">{tr(`${course.modules.length}-module outline`, `Plan en ${course.modules.length} modules`)}</p>
            <ol>
              {course.modules.map((module) => (
                <li key={module.number}>
                  <div><span>Module {module.number}</span><strong>{module.title}</strong></div>
                  <span>{tr("Self-paced", "À votre rythme")}</span>
                  <p>{module.summary}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="ceu-completion">
            <div><ClipboardCheck size={20} aria-hidden="true" /><p className="ceu-outline-label">{tr("How to complete this pilot", "Comment terminer ce cours pilote")}</p></div>
            <ul>{course.completionRequirements.map((requirement) => <li key={requirement}>{requirement}</li>)}</ul>
          </div>
          <p className="ceu-disclosure">{course.publicDisclosure}</p>
          <button type="button" className="ceu-interest-button" onClick={onRequestUpdates}>{course.ctaLabel}</button>
        </div>
      )}
    </article>
  );
}

export default function ContinuingEducation() {
  const t = useT();
  usePageMeta({
    title: t("Operator Continuing Education Courses | Echelon Institute", "Formation continue pour opérateurs | Echelon Institute"),
    description: t("Explore Echelon Institute's foundation and applied pilot courses for water and wastewater operators.", "Découvrez les cours pilotes de base et appliqués d'Echelon Institute pour les opérateurs en eau potable et en eaux usées."),
  });
  const COURSE_GROUPS = courseGroups();
  const [selectedCourseKey, setSelectedCourseKey] = useState<string>("");
  const [interestCourseKey, setInterestCourseKey] = useState<string | null>(null);
  const selectedCourse = useMemo(() => CEU_COURSES.find((course) => course.key === selectedCourseKey), [selectedCourseKey]);
  const interestCourse = useMemo(() => CEU_COURSES.find((course) => course.key === interestCourseKey), [interestCourseKey]);

  return (
    <div className="ceu-page ops-ceu-catalogue">
      <SiteNav currentPath="/continuing-education" variant="marketing" />
      <div className="ceu-catalogue-content">
        <section className="ceu-hero">
          <div className="ceu-hero-copy">
            <p className="ceu-eyebrow">{t("Echelon Institute professional learning", "Formation professionnelle Echelon Institute")}</p>
            <h1>{t("Operator foundations and applied learning.", "Notions de base et formation appliquée pour opérateurs.")}</h1>
            <p className="ceu-hero-summary">{t("Self-paced pilot lessons, saved progress and final assessments for water and wastewater operators. Foundation courses apply across the US and Canada; applied courses are written for Ontario.", "Leçons pilotes à votre rythme, progression enregistrée et évaluations finales pour les opérateurs en eau potable et en eaux usées. Les cours de base s'appliquent aux États-Unis et au Canada; les cours appliqués sont rédigés pour l'Ontario. Le contenu de ces cours est offert en anglais.")}</p>
          </div>
          <aside className="ceu-hero-panel">
            <p>{t("Public status", "Statut public")}</p>
            <strong>{t("Non-credit pilot", "Projet pilote sans crédits")}</strong>
            <span>{t("Explore every course now. No approved CEUs, accreditation or regulatory recognition are awarded.", "Explorez tous les cours dès maintenant. Aucune UEC approuvée, aucune accréditation ni aucune reconnaissance réglementaire n'est accordée.")}</span>
          </aside>
        </section>

        <section className="ceu-catalogue" aria-labelledby="ceu-catalogue-title">
          <div className="ceu-section-heading">
            <p className="ceu-eyebrow">{t("Course catalogue", "Catalogue des cours")}</p>
            <h2 id="ceu-catalogue-title">{t(`All ${CEU_COURSES.length} operator courses`, `Les ${CEU_COURSES.length} cours pour opérateurs`)}</h2>
            <p>{t("Open any course to preview its lessons. Expand an outline only when you want the detail.", "Ouvrez un cours pour voir ses leçons. Affichez le plan seulement si vous voulez les détails.")}</p>
          </div>
          {COURSE_GROUPS.map((group) => {
            const groupCourses = CEU_COURSES.filter((course) => course.group === group.id);
            if (!groupCourses.length) return null;
            return (
              <div key={group.id} className="ceu-course-group" aria-labelledby={`ceu-group-${group.id}`}>
                <h3 id={`ceu-group-${group.id}`} className="ceu-group-title">{group.title}<span>{group.note}</span></h3>
                <div className="ceu-course-list">
                  {groupCourses.map((course) => (
                    <CourseCard
                      key={course.key}
                      course={course}
                      selected={selectedCourse?.key === course.key}
                      onSelect={() => setSelectedCourseKey((current) => current === course.key ? "" : course.key)}
                      onRequestUpdates={() => setInterestCourseKey(course.key)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        <section className="ceu-delivery-grid" aria-labelledby="ceu-delivery-title">
          <div className="ceu-section-heading">
            <p className="ceu-eyebrow">{t("Learn at your own pace", "Apprenez à votre rythme")}</p>
            <h2 id="ceu-delivery-title">{t("Lessons, final exam, certificate.", "Leçons, examen final, attestation.")}</h2>
          </div>
          <div className="ceu-delivery-cards">
            <article><ClipboardCheck size={22} aria-hidden="true" /><h3>{t("Work through the lessons", "Suivez les leçons")}</h3><p>{t("Complete the modules one slide at a time. Your progress is saved, and quick checks are optional practice.", "Terminez les modules une diapositive à la fois. Votre progression est enregistrée, et les vérifications rapides sont une pratique facultative.")}</p></article>
            <article><FileCheck2 size={22} aria-hidden="true" /><h3>{t("Pass and receive your certificate", "Réussissez et recevez votre attestation")}</h3><p>{t("Complete every module and score at least 80% on the final exam to receive your non-credit pilot certificate automatically. Review your results and retry if needed.", "Terminez tous les modules et obtenez au moins 80 % à l'examen final pour recevoir automatiquement votre attestation pilote sans crédits. Consultez vos résultats et recommencez au besoin.")}</p></article>
            <article><ShieldCheck size={22} aria-hidden="true" /><h3>{t("Approval discipline", "Démarche d'approbation")}</h3><p>{t("Ontario drinking-water courses follow the Director-approval route and wastewater courses follow the OWWCO course-value review route. Foundation courses have not been submitted for approval anywhere.", "Les cours ontariens sur l'eau potable suivent la voie d'approbation du directeur, et les cours sur les eaux usées suivent la voie d'évaluation de l'OWWCO. Les cours de base n'ont été soumis à aucune approbation.")}</p></article>
          </div>
        </section>

        <section className="ceu-regulatory-note">
          <div>
            <p className="ceu-eyebrow">{t("How the Ontario review paths differ", "Les voies d'examen en Ontario")}</p>
            <h2>{t("Approval status is earned through the applicable review process.", "L'approbation s'obtient par le processus d'examen applicable.")}</h2>
          </div>
          <div className="ceu-note-copy">
            <p>{t("Ontario drinking-water continuing-education courses must be reviewed through the Director-approval process before they can be presented as Director approved. Wastewater-only courses can be reviewed by OWWCO for course length or CEU value, but they are not Director approved for drinking-water renewal.", "En Ontario, les cours de formation continue sur l'eau potable doivent passer par le processus d'approbation du directeur avant d'être présentés comme approuvés. Les cours portant seulement sur les eaux usées peuvent être évalués par l'OWWCO pour leur durée ou leur valeur en UEC, mais ils ne sont pas approuvés par le directeur pour le renouvellement en eau potable.")}</p>
            <p><a href="https://www.ontario.ca/page/director-approved-drinking-water-continuing-education-guide-training-providers" target="_blank" rel="noreferrer">{t("Read the Ontario training-provider guide", "Lire le guide de l'Ontario pour les formateurs (en anglais)")}</a><span aria-hidden="true"> · </span><a href="https://owwco.ca/training-providers/" target="_blank" rel="noreferrer">{t("Read OWWCO training-provider requirements", "Lire les exigences de l'OWWCO pour les formateurs (en anglais)")}</a></p>
          </div>
        </section>
      </div>
      {interestCourse && <CourseInterestForm course={interestCourse} onClose={() => setInterestCourseKey(null)} />}
    </div>
  );
}
