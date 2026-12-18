import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  ChartNoAxesCombined,
  Check,
  ChevronRight,
  ClipboardCheck,
  Waves,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import MunicipalTown from "@/components/municipal/MunicipalTown";
import MunicipalProjectForm from "@/components/MunicipalProjectForm";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";
import { usePageMeta } from "@/hooks/usePageMeta";
import { MUNICIPAL_SOLUTIONS_META } from "@shared/municipalSolutionsMeta";
import { Inspection, Renewals, Reporting, Training } from "@/components/municipal/ProjectExamples";
import "@/styles/MunicipalSolutions.css";

export default function MunicipalSolutions() {
  const t = useT();
  const { language } = useSiteLanguage();
  usePageMeta(MUNICIPAL_SOLUTIONS_META[language]);
  const examples = [
    {
      id: "inspection",
      Icon: ClipboardCheck,
      Demo: Inspection,
      label: t("Digital inspections", "Inspections numériques"),
      summary: t(
        "Turn a field checklist into a follow-up task.",
        "Transformez une liste de vérification en tâche de suivi."
      ),
    },
    {
      id: "reporting",
      Icon: ChartNoAxesCombined,
      Demo: Reporting,
      label: t("Dashboards & reporting", "Tableaux de bord et rapports"),
      summary: t(
        "Bring several facilities into one monthly report.",
        "Regroupez plusieurs installations dans un rapport mensuel."
      ),
    },
    {
      id: "licences",
      Icon: BadgeCheck,
      Demo: Renewals,
      label: t("Licence renewals", "Renouvellement des certificats"),
      summary: t(
        "Connect your roster to a renewal calendar.",
        "Reliez votre liste d’opérateurs à un calendrier de renouvellement."
      ),
    },
    {
      id: "training",
      Icon: Waves,
      Demo: Training,
      label: t("Training simulations", "Simulations de formation"),
      summary: t(
        "Let operators practise with a model of your equipment.",
        "Exercez-vous avec une maquette de vos équipements."
      ),
    },
  ];
  const options = [
    ...examples.map(({ id, label }) => ({ id, label })),
    { id: "integration", label: t("System integration", "Intégration de systèmes") },
    { id: "automation", label: t("Workflow automation", "Automatisation des processus") },
    { id: "other", label: t("Another project", "Autre projet") },
  ];
  const [selected, select] = useState(0);
  const [project, setProject] = useState("");
  const demo = examples[selected];
  // A direct visit can finish loading the lazy route after the browser's fragment scroll.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (["examples", "project"].includes(hash)) document.getElementById(hash)?.scrollIntoView();
  }, []);
  const steps = [
    [
      t("Show us the task", "Décrivez la tâche"),
      t(
        "Tell us who does the work, what they use and where it slows down. A short description is enough.",
        "Qui effectue le travail, avec quels outils et où se situent les difficultés ? Quelques phrases suffisent."
      ),
    ],
    [
      t("Review a proposal", "Examinez la proposition"),
      t(
        "We agree on the scope, data access, cost and timeline before development starts.",
        "Nous convenons de la portée du projet, de l’accès aux données, du prix et du calendrier avant le développement."
      ),
    ],
    [
      t("Test with your team", "Faites un essai en équipe"),
      t(
        "Your staff try a prototype with sample data and flag changes before rollout.",
        "Votre équipe essaie un prototype avec des données fictives et propose des ajustements avant le déploiement."
      ),
    ],
  ];
  return (
    <div className="ms-page" lang={language}>
      <SiteNav currentPath="/municipal-solutions" variant="marketing" />
      <main>
        <section className="ms-hero" aria-labelledby="ms-heading">
          <div className="ms-wrap ms-intro">
            <div className="ms-copy">
              <div className="ms-eyebrow">
                {t("Echelon for utilities", "Echelon pour les services publics")}
              </div>
              <h1 id="ms-heading">
                {t("Custom solutions", "Solutions sur mesure")}{" "}
                <span>{t("for municipalities", "pour les municipalités")}</span>
              </h1>
              <p>
                {t(
                  "We build software for water and wastewater teams. Replace paper inspections, automate monthly reports and train operators on a model of your plant.",
                  "Nous concevons des logiciels pour les équipes d’eau potable et d’eaux usées. Passez aux inspections numériques, automatisez vos rapports mensuels et formez vos opérateurs sur un modèle de votre usine."
                )}
              </p>
              <div className="ms-actions">
                <a className="ms-primary" href="#project">
                  {t("Discuss your project", "Parler de votre projet")} <ArrowRight size={18} />
                </a>
                <a className="ms-secondary" href="#examples">
                  {t("Explore examples", "Voir les exemples")} <ArrowDown size={17} />
                </a>
              </div>
            </div>
            <div className="ms-town">
              <MunicipalTown />
            </div>
          </div>
        </section>
        <section className="ms-wrap ms-examples" id="examples" aria-labelledby="ms-examples-title">
          <div className="ms-eyebrow">{t("Interactive examples", "Exemples interactifs")}</div>
          <h2 id="ms-examples-title">
            {t("What would help your crew?", "De quoi votre équipe a-t-elle besoin ?")}
          </h2>
          <div className="ms-lab">
            <div
              className="ms-options"
              role="group"
              aria-label={t("Project examples", "Exemples de projets")}
            >
              {examples.map(({ id, Icon, label, summary }, i) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={i === selected}
                  aria-controls="ms-preview"
                  onClick={() => select(i)}
                >
                  <span>
                    <Icon size={23} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{label}</strong>
                    <small>{summary}</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="ms-preview" id="ms-preview">
              <div className="ms-bar">
                <span>
                  <demo.Icon size={18} />
                  {demo.label}
                </span>
                <small>{t("Sample data", "Données fictives")}</small>
              </div>
              <div className="ms-demo">
                <demo.Demo />
              </div>
              <a href="#project" className="ms-discuss" onClick={() => setProject(demo.id)}>
                {t("Discuss a project like this", "Discuter d’un projet similaire")}
                <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <section id="project" className="ms-contact" aria-labelledby="ms-contact-title">
          <div className="ms-wrap ms-contact-grid">
            <div>
              <div className="ms-eyebrow">{t("Project inquiry", "Demande de projet")}</div>
              <h2 id="ms-contact-title">{t("How a project works", "Déroulement d’un projet")}</h2>
              <ol>
                {steps.map(([name, text], i) => (
                  <li key={i}>
                    <span aria-hidden="true">{i + 1}</span>
                    <div>
                      <strong>{name}</strong>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="ms-disclosure">
                <Check size={18} />
                {t(
                  "Custom projects are quoted separately from Teams plans.",
                  "Les projets sur mesure font l’objet d’un devis distinct des forfaits Équipes."
                )}
              </p>
            </div>
            <div className="ms-form-panel">
              <h3>{t("Discuss your project", "Parler de votre projet")}</h3>
              <p>
                {t(
                  "Please leave out personal records, passwords and sensitive facility details.",
                  "N’incluez aucun dossier personnel, mot de passe ou renseignement sensible sur vos installations."
                )}
              </p>
              <MunicipalProjectForm
                options={options}
                projectType={project}
                onProjectTypeChange={setProject}
              />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
