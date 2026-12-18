import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight,
  Droplets, GraduationCap, Mail, Users, Wrench,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { formatChangelogTimestamp, latestChangelogTimestamp } from "@shared/changelog";
import type { ChangelogEntry } from "../../../drizzle/schema";
import "@/styles/About.css";

function ClarifierExample() {
  const t = useT();
  const [selected, setSelected] = useState(0);
  const parts = [
    {
      name: t("Centre feedwell", "Puits d’alimentation central"),
      text: t("Water enters at the centre. The feedwell slows the flow and spreads it evenly so particles can settle.",
        "L’eau entre au centre. Le puits ralentit et répartit le débit pour limiter les turbulences qui gênent la décantation."),
      left: "49%", top: "40%",
    },
    {
      name: t("Settling zone", "Zone de décantation"),
      text: t("As water moves slowly outwards, heavier particles sink to the bottom under gravity.",
        "À mesure que l’eau se déplace vers le bord, les particules plus lourdes tombent au fond sous l’effet de la gravité."),
      left: "26%", top: "62%",
    },
    {
      name: t("Sludge scrapers", "Racleurs de boues"),
      text: t("Rotating arms move settled solids towards the centre of the tank floor, where operators can remove the sludge.",
        "Les bras rotatifs ramènent les matières décantées vers le centre du fond du bassin, où les boues sont évacuées."),
      left: "64%", top: "78%",
    },
    {
      name: t("Overflow weir", "Déversoir périphérique"),
      text: t("Clarified water flows over the toothed edge into a channel that carries it to the next treatment stage.",
        "L’eau clarifiée passe par-dessus le rebord dentelé et rejoint une goulotte qui l’achemine vers la prochaine étape du traitement."),
      left: "85%", top: "24%",
    },
  ];
  const part = parts[selected];

  return (
    <figure className="about-example" aria-labelledby="clarifier-label">
      <div className="about-figure-header">
        <h3 id="clarifier-label">{t("Inside a clarifier", "Dans un décanteur")}</h3>
        <span>{t("Select a number", "Choisissez un numéro")}</span>
      </div>
      <div className="about-figure-image" role="group" aria-labelledby="clarifier-label">
        <img src="/images/about-clarifier.webp" width="1672" height="941"
          alt={t("Cutaway of a circular clarifier showing a central inlet, settled solids below the water and an outlet at the rim.",
            "Coupe d’un décanteur circulaire avec une entrée centrale, des boues au fond et une sortie en périphérie.")} />
        {parts.map(({ left, top, name }, index) => (
          <button key={index} style={{ left, top }} type="button" aria-pressed={index === selected}
            aria-label={`${index + 1}. ${name}`} onClick={() => setSelected(index)}>
            <span>{index + 1}</span>
          </button>
        ))}
      </div>
      <figcaption>
        <div aria-live="polite" aria-atomic="true">
          <strong>{selected + 1}. {part.name}</strong>
          <p>{part.text}</p>
        </div>
        <div className="about-arrows">
          <button type="button" aria-label={t("Previous part", "Élément précédent")}
            onClick={() => setSelected((selected + parts.length - 1) % parts.length)}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" aria-label={t("Next part", "Élément suivant")}
            onClick={() => setSelected((selected + 1) % parts.length)}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </figcaption>
    </figure>
  );
}

function LearningPaths() {
  const t = useT();
  const paths = [
    {
      icon: Droplets,
      title: t("Water and wastewater", "Eau potable et eaux usées"),
      description: t("Choose your province or US state to see which courses cover your exam and certification level.",
        "Choisissez votre province ou votre État américain pour trouver les cours qui correspondent à votre examen et à votre niveau."),
      links: [
        ["/#find-course", t("Canada", "Canada")],
        ["/quebec#qc-certificats", t("Québec in French", "Québec en français")],
        ["/us/states", t("United States", "États-Unis")],
        ["/career", t("Career map", "Parcours de carrière")],
      ],
    },
    {
      icon: Wrench,
      title: t("Ontario skilled trades", "Métiers spécialisés en Ontario"),
      description: t("Try free practice questions and mock exams for Ontario’s construction electrician and machinist qualifications.",
        "Accédez gratuitement aux exercices et aux examens blancs en anglais pour les métiers d’électricien et de machiniste en Ontario."),
      links: [
        ["/electrician-309a", t("Electrician 309A", "Électricien 309A")],
        ["/machinist-429a", t("Machinist 429A", "Machiniste 429A")],
      ],
    },
    {
      icon: GraduationCap,
      title: t("Continuing education", "Formation continue"),
      description: t("Refresh your skills with short courses on treatment, equipment and safety. Check each course for credit and approval details.",
        "Actualisez vos connaissances en traitement, en équipement et en sécurité. Consultez chaque cours pour vérifier les crédits et les agréments."),
      links: [
        ["/continuing-education", t("Browse courses", "Voir les cours")],
        ["/formulas", t("Formula library", "Formules")],
      ],
    },
    {
      icon: Users,
      title: t("Teams and municipalities", "Équipes et municipalités"),
      description: t("Give operators access to the courses they need and follow their progress from a shared training dashboard.",
        "Donnez aux opérateurs accès aux cours dont ils ont besoin et suivez leurs progrès dans un tableau de bord commun."),
      links: [
        ["/teams", t("Team training", "Former son équipe")],
        ["/municipal-solutions", t("Municipal solutions", "Solutions municipales")],
      ],
    },
  ];
  return (
    <section className="about-paths" aria-labelledby="about-paths-title">
      <div className="about-wrap">
        <div className="about-paths-heading">
          <div>
            <p className="about-label">{t("Who we serve", "À qui s’adressent nos cours")}</p>
            <h2 id="about-paths-title">{t("What you can study", "Nos formations")}</h2>
          </div>
          <p>{t("Echelon is an independent study provider. Check with your certifying authority for current exam and licensing requirements.",
            "Echelon offre une préparation indépendante aux examens. Vérifiez les exigences en vigueur auprès de votre organisme de certification.")}</p>
        </div>
        <div className="about-audiences">
          {paths.map(({ icon: Icon, title, description, links }) => (
            <article key={title}>
              <Icon aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="about-links">
                  {links.map(([href, label]) => (
                    <Link key={href} href={href}>{label}<ArrowUpRight aria-hidden="true" /></Link>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ChangelogList({ entries, isLoading, error, onRetry }: {
  entries: ChangelogEntry[] | undefined;
  isLoading: boolean;
  error: { message: string } | null;
  onRetry: () => void;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const initialCount = 3;
  if (isLoading) return <p role="status">{t("Loading updates…", "Chargement des nouveautés…")}</p>;
  if (error && !entries?.length) return (
    <p role="status">
      {t("We couldn’t load the latest updates.", "Impossible de charger les nouveautés.")}{" "}
      <button type="button" className="about-link" onClick={onRetry}>{t("Try again", "Réessayer")}</button>
    </p>
  );
  if (!entries?.length) return <p>{t("No updates have been published yet.", "Aucune nouveauté publiée pour le moment.")}</p>;
  const renderEntry = (item: ChangelogEntry) => (
    <details key={item.id} lang="en">
      <summary>
        <span className="about-date">{item.date}</span>
        <strong>{item.title}</strong>
        {item.badge && <span className="about-badge">{item.badge}</span>}
        <ChevronDown aria-hidden="true" />
      </summary>
      <p>{item.body}</p>
    </details>
  );
  return (
    <>
      {error && <p role="status">{t("Showing saved updates. Refresh failed.", "Échec de l’actualisation. Les nouveautés enregistrées restent visibles.")}</p>}
      <div>{entries.slice(0, initialCount).map(renderEntry)}</div>
      {entries.length > initialCount && (
        <>
          <button type="button" className="about-link about-expand" aria-expanded={expanded}
            aria-controls="about-releases" onClick={() => setExpanded(!expanded)}>
            {expanded ? t("Show fewer updates", "Réduire la liste") : t(`View all ${entries.length} updates`, `Voir les ${entries.length} nouveautés`)}
            <ChevronDown aria-hidden="true" />
          </button>
          <div id="about-releases" hidden={!expanded}>
            {expanded && entries.slice(initialCount).map(renderEntry)}
          </div>
        </>
      )}
    </>
  );
}

function PlatformUpdates() {
  const t = useT();
  const changelogQuery = trpc.changelog.list.useQuery(undefined, {
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const lastUpdate = latestChangelogTimestamp(changelogQuery.data ?? []);
  const changelogUpdatedAt = lastUpdate && t(
    formatChangelogTimestamp(lastUpdate),
    lastUpdate.toLocaleDateString("fr-CA", { dateStyle: "medium" }),
  );
  return (
    <section className="about-wrap about-updates" aria-labelledby="about-updates-title">
      <div className="about-update-heading">
        <h2 id="about-updates-title">{t("Platform updates", "Nouveautés de la plateforme")}</h2>
        {changelogUpdatedAt && <span>{t("Last updated:", "Dernière mise à jour :")} {changelogUpdatedAt}</span>}
      </div>
      <p>
        {t("Older entries may describe retired products or prices.", "Les annonces sont en anglais. Certains produits ou tarifs ont pu changer.")}{" "}
        <Link href="/pricing">{t("See current pricing and terms", "Voir les tarifs et conditions en vigueur")}</Link>
      </p>
      <ChangelogList entries={changelogQuery.data} isLoading={changelogQuery.isLoading}
        error={changelogQuery.error} onRetry={() => void changelogQuery.refetch()} />
    </section>
  );
}

export default function About() {
  const t = useT();
  usePageMeta({
    title: t("About — Echelon Institute", "À propos — Echelon Institute"),
    description: t("Echelon Institute provides AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses, supported US preparation and free Ontario 309A practice and mock exams.",
      "Découvrez Echelon Institute, un fournisseur canadien indépendant de préparation aux examens en eau potable, en eaux usées et dans les métiers spécialisés."),
    path: "/about",
  });
  const { isAuthenticated } = useAuth({ lazy: true });

  return (
    <>
      <LandingNav isAuthenticated={isAuthenticated} currentPath="/about" />
      <main className="about-page">
        <header className="about-banner">
          <img src="/images/about-operator.webp" fetchPriority="high" alt="" width="1942" height="809" />
          <div className="about-wrap">
            <p className="about-label">{t("About Echelon Institute", "À propos d’Echelon Institute")}</p>
            <h1>{t("Built for the people", "Pour les gens")}{" "}<br />{t("behind clean water.", "qui veillent sur l’eau.")}</h1>
            <p>{t("We help water and wastewater operators in Canada and the United States prepare for certification and practise the skills they use on shift.",
              "Nous aidons les opérateurs en eau potable et en eaux usées du Canada et des États-Unis à préparer leurs examens et à exercer les compétences du métier.")}</p>
            <div className="about-actions">
              <Link className="about-primary" href={t("/#find-course", "/quebec#qc-certificats")}>
                {t("Find your course", "Trouver mon cours")}<ArrowRight aria-hidden="true" />
              </Link>
              <a href="#our-story">{t("Our story", "Notre histoire")}<ArrowDown aria-hidden="true" /></a>
            </div>
          </div>
        </header>

        <section id="our-story" className="about-wrap about-story about-split" aria-labelledby="about-story-title">
          <div>
            <p className="about-label">{t("Our story", "Notre histoire")}</p>
            <h2 id="about-story-title">{t("From the study guide to the plant floor", "Du guide d’étude à l’usine")}</h2>
            <p>{t("In 2025, ", "En 2025, ")}<strong>Ay Bello</strong>{t(" identified a clear gap in Canada's water sector. Operators studying for their exams had few ways to see what happens inside the equipment they work with.",
              " a constaté une lacune dans la formation des opérateurs au Canada. En préparant leurs examens, ils avaient peu d’occasions de voir ce qui se passe à l’intérieur des équipements qu’ils utilisent.")}</p>
            <p>{t("Ay founded Echelon Institute to help operators learn by exploring that equipment. An environmental engineer-in-training (EIT), he holds a master’s in Digital Transformation and Innovation from the University of Ottawa.",
              "Ay a fondé Echelon Institute pour permettre aux opérateurs d’explorer ces équipements. Ingénieur stagiaire en environnement (EIT), il est titulaire d’une maîtrise en transformation numérique et innovation de l’Université d’Ottawa.")}</p>
            <p>{t("We launched in Ontario in 2026 with practice questions for operators-in-training. Today, you can trace the flow through a clarifier, try an exam question and ask the AI tutor to walk you through a calculation.",
              "En 2026, nous avons lancé nos premiers exercices pour les opérateurs en formation de l’Ontario. Aujourd’hui, vous pouvez suivre le trajet de l’eau dans un décanteur, répondre à une question d’examen et demander au tuteur IA de détailler un calcul.")}</p>
            <Link href="/equipment-lab#clarifier" className="about-link">
              {t("Explore the Equipment Lab", "Explorer le labo en anglais")}<ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <ClarifierExample />
        </section>

        <LearningPaths />
        <PlatformUpdates />

        <section className="about-invite" aria-labelledby="about-invite-title">
          <div className="about-wrap">
            <div>
              <h2 id="about-invite-title">{t("Try a practice session", "Essayez un exercice")}</h2>
              <p>{t("The free Ontario Water OIT preview includes 15 practice questions and 10 AI Tutor messages. You can start without an account.",
                "L’aperçu gratuit du cours d’eau potable OIT de l’Ontario comprend 15 questions et 10 messages au tuteur IA. Vous pouvez commencer sans compte.")}</p>
            </div>
            <Link className="about-primary" href="/quiz">
              {t("Try Water OIT free", "Essayer le cours OIT en anglais")}<ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </section>
        <div className="about-wrap about-contact">
          <a href="mailto:abello@echeloninstitute.ca"><Mail aria-hidden="true" />abello@echeloninstitute.ca</a>
          <a href="https://g.page/r/CWsjBbkUlS8rEBM/review" target="_blank" rel="noopener noreferrer">
            {t("Leave a Google review", "Laisser un avis sur Google")}<ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
