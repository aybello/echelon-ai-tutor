import LandingNav from "@/components/LandingNav";
import QcCoursePurchase from "@/components/QcCoursePurchase";
import SiteFooter from "@/components/SiteFooter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getCourseByKey } from "@shared/courseRegistry";
import { QUEBEC_OFFICIAL_EXAM, QUEBEC_PRACTICE_BANKS, type QuebecCourseKey } from "@shared/quebecBanks";
import "@/components/USPageLayout.css";
import "./QuebecLanding.css";

const MINISTRY = "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/certifications-domaine-eau-potable";

const CERTIFICATE_SCOPE: Record<QuebecCourseKey, string> = {
  "qc-opa": "L'OPA porte sur les interventions de terrain sur l'aqueduc, notamment les précautions à prendre pour protéger l'eau pendant l'entretien ou la réparation d'une conduite.",
  "qc-ord": "L'ORD porte sur l'exploitation du réseau de distribution en service, notamment le suivi de la pression dans le réseau et de la qualité de l'eau distribuée.",
};

export default function QuebecLanding() {
  const courses = QUEBEC_PRACTICE_BANKS.map(bank => ({ bank, course: getCourseByKey(bank.courseKey) }));
  const anyLive = courses.every(({ course }) => course?.isActive === true);

  usePageMeta({
    title: "Préparation aux examens des opérateurs en eau potable du Québec",
    description: "Questions de pratique en français pour les certificats de qualification des opérateurs en eau potable du Québec : préposé à l'aqueduc (OPA) et réseau de distribution (ORD).",
    locale: "fr",
    path: "/quebec",
    noindex: !anyLive,
  });

  return (
    <div className="us-page qc-page" lang="en">
      <LandingNav />
      <main lang="fr">
        <header className="us-hero qc-hero">
          <div className="us-main">
            <span className="us-kicker">Québec · Eau potable</span>
            <h1>Préparez l'examen de qualification des opérateurs en eau potable</h1>
            <p className="us-lead">
              Au Québec, les certificats de qualification sont délivrés par le ministère de l'Emploi et de la Solidarité sociale, et l'examen se passe en français. Nos questions de pratique sont
              rédigées en français, selon la répartition des questions que le Ministère publie pour chaque examen.
            </p>
            <div className="us-actions">
              <a className="us-action" href="#qc-certificats">Choisir mon certificat</a>
            </div>
          </div>
        </header>

        <div className="us-main">
          {!anyLive && (
            <div className="us-notice" role="status">
              <p>
                <strong>En préparation.</strong> La mise en ligne des deux parcours de pratique OPA et ORD n'est pas terminée.
              </p>
            </div>
          )}

          <section className="us-course-section" aria-labelledby="qc-certificats">
            <h2 id="qc-certificats" tabIndex={-1}>Les certificats couverts</h2>
            <div className="us-card-grid qc-cert-grid">
              {courses.map(({ bank, course }) => {
                const exam = QUEBEC_OFFICIAL_EXAM[bank.courseKey];
                const titleId = `${bank.courseKey}-titre`;
                return (
                  <article key={bank.courseKey} className="us-card qc-certificate" aria-labelledby={titleId}>
                    <span className="us-badge">{bank.certificate}</span>
                    <h3 id={titleId}>{bank.label}</h3>
                    <p className="qc-scope">{CERTIFICATE_SCOPE[bank.courseKey]}</p>

                    <div className="qc-exam">
                      <h4>Examen officiel</h4>
                      <dl>
                        <div><dt>Format</dt><dd>{exam.minQuestions} à {exam.maxQuestions} questions</dd></div>
                        <div><dt>Durée</dt><dd>{exam.durationHours} heures</dd></div>
                        <div><dt>Note de passage</dt><dd>{Math.round(exam.passMark * 100)} %</dd></div>
                      </dl>
                    </div>

                    <div className="qc-practice">
                      <h4>Banque de pratique Échelon</h4>
                      <p>{bank.count} questions de pratique, dont {bank.count - bank.conceptualCount} calculs.</p>
                      {course?.isActive ? (
                        <>
                          <p><strong>Aperçu gratuit de 15 questions.</strong></p>
                          <div className="us-actions qc-tool-links">
                            <a className="us-action" href={course.quizPath} aria-label={`Commencer la pratique (${bank.certificate})`}>
                              Commencer la pratique
                            </a>
                            {[{ label: "Examen blanc", path: course.mockExamPath }, { label: "Cartes mémoire", path: course.flashcardPath }].map(({ label, path }) => path ? (
                              <a key={label} className="us-text-link" href={path} aria-label={`${label} (${bank.certificate})`}>
                                {label}
                              </a>
                            ) : null)}
                          </div>
                          <QcCoursePurchase courseKey={bank.courseKey} />
                        </>
                      ) : (
                        <p className="qc-status">Bientôt offert</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="us-card qc-limits" aria-labelledby="qc-portee">
            <h2 id="qc-portee">Portée et limites</h2>
            <ul>
              <li>
                Ce sont des questions de pratique originales. Ce n'est pas l'examen officiel, ni une reproduction
                de la banque du Ministère, ni un document gouvernemental.
              </li>
              <li>
                Échelon n'est ni affilié au ministère de l'Emploi et de la Solidarité sociale,
                ni approuvé par lui. Réussir cette pratique ne donne droit à aucun certificat.
              </li>
              <li>La formation obligatoire reste obligatoire. Cette banque la complète, elle ne la remplace pas.</li>
              <li>
                Pour les conditions d'admissibilité, l'inscription, les droits exigibles et le renouvellement,
                consultez le <a className="us-text-link" href={MINISTRY} rel="noopener noreferrer">site du Ministère</a>.
              </li>
            </ul>
          </section>
        </div>
      </main>
      <SiteFooter note={
        <span lang="fr">
          Les cours de l'Ontario et des États-Unis sont offerts en anglais.{" "}
          <a href="/">Retour au site principal</a>
        </span>
      } />
    </div>
  );
}
