import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowDown, ArrowRight, ArrowUpRight, BookOpenCheck, Calculator, Flag,
  Droplets, GraduationCap, History, Mail, Users, Wrench,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import ClarifierExample from "@/components/about/ClarifierExample";
import "@/styles/About.css";

function OverflowExample() {
  const t = useT();
  const [flow, setFlow] = useState(6280);
  const number = (n: number, digits: number) => n.toLocaleString(t("en-CA", "fr-CA"), {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  const area = Math.PI * 10 ** 2;
  const unit = t("m³/day", "m³/j");
  const rateUnit = t("m³/(m²·day)", "m³/(m²·j)");
  return (
    <div className="about-worked">
      <p className="about-label">{t("Worked example", "Exemple de calcul")}</p>
      <h3>{t("Surface overflow rate", "Charge hydraulique superficielle")}</h3>
      <div className="about-sketch">
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <circle cx="70" cy="70" r="65" fill="none" stroke="#88bbdc" />
          <circle cx="70" cy="70" r="59" fill="#36beeb26" stroke="#84dcff" strokeWidth="2" />
          <circle cx="70" cy="70" r="54" fill="none" stroke="#62cde5" strokeDasharray="1 3" />
          <path d="M27 32L66 66M33 26L72 60M33 26L35 39L46 37L47 50L58 49L59 60" stroke="#8cd8ea" fill="none" />
          <circle cx="70" cy="70" r="11" fill="#164568" stroke="#93eafa" strokeWidth="2" />
          <path d="M11 70H129M17 66L11 70L17 74M123 66L129 70L123 74" fill="none" stroke="#fff" strokeWidth="1.6" />
          <text x="70" y="98" fill="#fff" fontSize="14" textAnchor="middle">20 m</text>
        </svg>
        <div>
          <p>{t("A tank 20 m across has a radius of 10 m.", "Un décanteur de 20 m de diamètre a un rayon de 10 m.")}</p>
          <strong>π × (10 m)² ≈ 314 m²</strong>
        </div>
      </div>
      <label htmlFor="about-flow">
        {t("Daily flow", "Débit journalier")}
        <strong>{number(flow, 0)} {unit}</strong>
      </label>
      <input type="range" id="about-flow" min="3140" max="12560" step="314"
        value={flow} aria-valuetext={number(flow, 0) + " " + unit}
        onChange={event => setFlow(event.currentTarget.valueAsNumber)} />
      <div className="about-result">
        <p>{t("Flow ÷ surface area", "Débit ÷ superficie")}</p>
        <output htmlFor="about-flow">{number(flow / area, 1)} <span>{rateUnit}</span></output>
      </div>
      <p>{t("Move the slider to see how a higher flow increases the load on the same tank.",
        "Déplacez le curseur pour voir comment une hausse du débit augmente la charge du même bassin.")}</p>
    </div>
  );
}

function AcademicQuality() {
  const t = useT();
  return (
    <section className="about-quality" aria-labelledby="quality-title">
      <div className="about-wrap about-split">
        <div>
          <p className="about-label">{t("Academic quality", "Qualité pédagogique")}</p>
          <h2 id="quality-title">{t("How we check our questions", "Comment nous vérifions nos questions")}</h2>
          <div className="about-standard">
            <BookOpenCheck aria-hidden="true" />
            <div>
              <h3>{t("Start with the exam outline", "Consulter le plan d’examen")}</h3>
              <p>{t("We use published topic lists to write practice questions. For example, ", "Nous rédigeons les exercices à partir des sujets publiés. Par exemple, ")}
                <a href="https://owwco.ca/preparing-for-your-exam/" target="_blank" rel="noopener noreferrer">
                  {t("Ontario’s exam guide", "le guide d’examen de l’Ontario")}
                </a>
                {t(" points operators to the criteria for their certification level.", " oriente les opérateurs vers les critères de leur niveau de certification.")}
              </p>
            </div>
          </div>
          <div className="about-standard">
            <Calculator aria-hidden="true" />
            <div>
              <h3>{t("Work through the numbers", "Refaire les calculs")}</h3>
              <p>{t("We recalculate answers and check the units. In the clarifier example, using the diameter instead of the radius would make the surface area four times too large.",
                "Nous refaisons les calculs et vérifions les unités. Dans l’exemple du décanteur, remplacer le rayon par le diamètre donnerait une superficie quatre fois trop grande.")}</p>
            </div>
          </div>
          <div className="about-standard">
            <Flag aria-hidden="true" />
            <div>
              <h3>{t("Review reported errors", "Examiner les erreurs signalées")}</h3>
              <p>{t("See something that doesn’t add up? After answering, use the flag on the question to tell us. We check the report and correct the question or explanation when needed.",
                "Un résultat vous semble étrange? Après avoir répondu, utilisez le drapeau pour nous le signaler. Nous examinons le signalement et corrigeons la question ou l’explication au besoin.")}</p>
            </div>
          </div>
        </div>
        <OverflowExample />
      </div>
    </section>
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
            <p className="about-label">{t("Our future", "Notre avenir")}</p>
            <h2 id="about-paths-title">{t("From water to the skilled trades", "De l’eau aux métiers spécialisés")}</h2>
          </div>
          <p>{t("Water is where we started. We’re bringing the same practical approach to electricians and machinists in Ontario, with more trades in mind.",
            "Nous avons fait nos débuts dans le secteur de l’eau. Nous appliquons la même approche pratique à l’électricité et à l’usinage en Ontario, et comptons l’étendre à d’autres métiers.")}</p>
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
        <p className="about-independent">{t("Echelon provides independent exam preparation. Confirm licensing requirements with your certifying authority.",
          "Echelon offre une préparation indépendante aux examens. Vérifiez les exigences en vigueur auprès de votre organisme de certification.")}</p>
      </div>
    </section>
  );
}

export default function About() {
  const t = useT();
  usePageMeta({
    title: t("About — Echelon Institute", "À propos — Echelon Institute"),
    description: t("Meet Echelon Institute founder Ay Bello, MEng, and see how we build and review exam preparation for water and wastewater operators and skilled trades.",
      "Faites connaissance avec Ay Bello, fondateur d’Echelon Institute, et découvrez comment nous préparons et révisons nos cours pour les opérateurs et les gens de métier."),
    path: "/about",
  });
  const { isAuthenticated } = useAuth({ lazy: true });

  return (
    <>
      <LandingNav isAuthenticated={isAuthenticated} currentPath="/about" />
      <article className="about-page" aria-labelledby="about-title">
        <header className="about-banner">
          <img src="/images/about-operator.webp" fetchPriority="high" alt="" width="1942" height="809" />
          <div className="about-wrap">
            <p className="about-label">{t("About Echelon Institute", "À propos d’Echelon Institute")}</p>
            <h1 id="about-title">{t("Built for the people", "Pour les gens")}{" "}<br />{t("behind clean water.", "qui veillent sur l’eau.")}</h1>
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
          <div className="about-opening">
            <p className="about-label">{t("A note from our founder", "Un mot du fondateur")}</p>
            <h2 id="about-story-title">{t("What happens below the surface?", "Que se passe-t-il sous la surface?")}</h2>
            <p>{t("Stand on a clarifier walkway and you can see water spilling over the rim. How do you learn what the scrapers are doing several metres below your feet?",
              "Du haut de la passerelle d’un décanteur, on voit l’eau franchir le déversoir. Mais comment comprendre ce que font les racleurs à plusieurs mètres sous nos pieds?")}</p>
          </div>
          <div className="about-illustration">
            <ClarifierExample />
            <Link href="/equipment-lab#clarifier" className="about-link">
              {t("Explore the Equipment Lab", "Explorer le labo en anglais")}<ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <div className="about-letter">
            <p>{t("I started Echelon in 2025 so operators studying for their exams could look inside the equipment they were reading about.",
              "En 2025, j’ai fondé Echelon pour permettre aux opérateurs qui préparent leurs examens de voir l’intérieur des équipements qu’ils utilisent.")}</p>
            <p>{t("We launched in Ontario in 2026 with practice questions for operators-in-training. Today, you can turn this model, follow the water and see where the solids go. If you spot solids in the outflow on your next shift, I want you to know where to look and what to check.",
              "En 2026, nous avons lancé nos premiers exercices pour les opérateurs en formation de l’Ontario. Aujourd’hui, vous pouvez faire pivoter ce modèle, suivre l’eau et voir où vont les matières solides. Si vous voyez des matières solides dans l’effluent lors de votre prochain quart, je veux que vous sachiez où regarder et quoi vérifier.")}</p>
            <div className="about-signature">
              <strong>Ay Bello</strong>
              <span>{t("Founder, Echelon Institute", "Fondateur, Echelon Institute")}</span>
              <p>{t("Environmental engineer-in-training (EIT) with a Master of Engineering in Engineering Management from the University of Ottawa.",
                "Ingénieur stagiaire en environnement (EIT), titulaire d’une maîtrise en génie (gestion de l’ingénierie) de l’Université d’Ottawa.")}</p>
            </div>
          </div>
        </section>

        <AcademicQuality />
        <LearningPaths />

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
          <Link href="/changelog"><History aria-hidden="true" />{t("Platform updates", "Nouveautés de la plateforme")}</Link>
          <a href="mailto:abello@echeloninstitute.ca"><Mail aria-hidden="true" />abello@echeloninstitute.ca</a>
          <a href="https://g.page/r/CWsjBbkUlS8rEBM/review" target="_blank" rel="noopener noreferrer">
            {t("Leave a Google review", "Laisser un avis sur Google")}<ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </article>
      <SiteFooter />
    </>
  );
}
