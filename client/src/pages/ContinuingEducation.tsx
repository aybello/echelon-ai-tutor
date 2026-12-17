import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  List,
  Radio,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { tr, useT } from "@/lib/siteLanguage";
import { CEU_COURSES, type CeuCourse } from "@shared/ceuCourses";
import {
  academyPaths,
  findCourses,
  coursePath,
  type AcademyPath,
  type AcademyProgress,
} from "@shared/ceuAcademy";
import AcademyHero from "@/components/academy/AcademyHero";
import {
  LearningRow,
  MyLearning,
  courseHref,
  progressLabel,
  useMyLearning,
} from "@/components/academy/MyLearning";
import { scenarios, scenarioUrl } from "@/components/academy/scenarios";
import "./ContinuingEducation.css";
import "./ContinuingEducationFoundations.css";
import "./OperatorAcademy.css";

function CourseInterestForm({
  course,
  onClose,
}: {
  course: CeuCourse;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const joinWaitlist = trpc.waitlist.join.useMutation({
    onSuccess: result => {
      setMessage(
        result.alreadyRegistered
          ? tr(
              "This email is already registered for updates.",
              "Ce courriel est déjà inscrit aux mises à jour."
            )
          : tr(
              "You are on the course update list.",
              "Vous êtes inscrit à la liste de mises à jour du cours."
            )
      );
    },
    onError: error =>
      setError(
        error.message ||
          tr(
            "We could not save your request. Please try again.",
            "Nous n'avons pas pu enregistrer votre demande. Veuillez réessayer."
          )
      ),
  });

  return (
    <section className="ceu-modal">
      <button
        type="button"
        className="ceu-modal-close"
        onClick={onClose}
        aria-label={tr("Close request form", "Fermer le formulaire")}
      >
        {tr("Close", "Fermer")}
      </button>
      <p className="ceu-eyebrow">
        {tr("Course updates", "Mises à jour du cours")}
      </p>
      <h2 id="ceu-interest-title">{course.shortTitle}</h2>
      <p>
        {tr(
          "Receive one email when the course has a confirmed launch and review status. No CEU value or approval is claimed today.",
          "Recevez un seul courriel lorsque le lancement et le statut d'examen du cours seront confirmés. Aucune valeur en UEC ni aucune approbation n'est revendiquée pour l'instant."
        )}
      </p>
      {message ? (
        <div className="ceu-form-message" role="status">
          {message}
        </div>
      ) : (
        <form
          onSubmit={event => {
            event.preventDefault();
            setError("");
            joinWaitlist.mutate({
              email: email.trim(),
              courseCode: course.interestCode,
              courseTitle: course.title,
            });
          }}
        >
          {error && <p role="alert">{error}</p>}
          <label htmlFor={`ceu-email-${course.key}`}>
            {tr("Work email", "Courriel professionnel")}
          </label>
          <input
            id={`ceu-email-${course.key}`}
            type="email"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder={tr("you@example.com", "vous@example.com")}
          />
          <button type="submit" disabled={joinWaitlist.isPending}>
            {joinWaitlist.isPending
              ? tr("Saving request", "Enregistrement")
              : tr("Request updates", "Recevoir les mises à jour")}
          </button>
        </form>
      )}
    </section>
  );
}

function CourseOutline({
  course,
  close,
}: {
  course: CeuCourse;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [updates, setUpdates] = useState(false);
  const t = useT();
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className="academy-outline"
      ref={dialog}
      onCancel={close}
      aria-labelledby={updates ? "ceu-interest-title" : "academy-outline-title"}
    >
      {updates ? (
        <CourseInterestForm course={course} onClose={close} />
      ) : (
        <>
          <div className="academy-outline-head">
            <h2 id="academy-outline-title">{course.title}</h2>
            <button
              type="button"
              aria-label={t("Close outline", "Fermer le plan")}
              onClick={close}
            >
              <X />
            </button>
          </div>
          <p>{course.audience}</p>
          <p>
            {t(
              "Self-paced · duration being validated",
              "À votre rythme · durée en validation"
            )}
          </p>
          <Link className="academy-link" href={courseHref(course.key)}>
            {t("Open course", "Ouvrir le cours")}
            <ArrowRight size={17} />
          </Link>
          <div
            className="ceu-outline"
            aria-label={tr(
              `${course.title} course outline`,
              `Plan du cours ${course.title}`
            )}
          >
            <div className="ceu-outline-column">
              <p className="ceu-outline-label">
                {tr("Learning outcomes", "Résultats d'apprentissage")}
              </p>
              <ul className="ceu-check-list">
                {course.outcomes.map(outcome => (
                  <li key={outcome}>
                    <Check size={16} aria-hidden="true" />
                    {outcome}
                  </li>
                ))}
              </ul>
            </div>
            <div className="ceu-outline-column ceu-modules">
              <p className="ceu-outline-label">
                {tr(
                  `${course.modules.length}-module outline`,
                  `Plan en ${course.modules.length} modules`
                )}
              </p>
              <ol>
                {course.modules.map(module => (
                  <li key={module.number}>
                    <div>
                      <span>Module {module.number}</span>
                      <strong>{module.title}</strong>
                    </div>
                    <span>{tr("Self-paced", "À votre rythme")}</span>
                    <p>{module.summary}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="ceu-completion">
              <div>
                <ClipboardCheck size={20} aria-hidden="true" />
                <p className="ceu-outline-label">
                  {tr(
                    "How to complete this pilot",
                    "Comment terminer ce cours pilote"
                  )}
                </p>
              </div>
              <ul>
                {course.completionRequirements.map(requirement => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
            </div>
            <p className="ceu-disclosure">{course.publicDisclosure}</p>
            <button
              type="button"
              className="ceu-interest-button"
              onClick={() => setUpdates(true)}
            >
              {course.ctaLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

function pathLabels() {
  return {
    all: tr("All courses", "Tous les cours"),
    foundations: tr("Foundations", "Notions de base"),
    drinking_water: tr("Drinking water", "Eau potable"),
    wastewater: tr("Wastewater", "Eaux usées"),
  };
}

function CourseCard({
  course,
  entry,
  outline,
  index,
}: {
  course: CeuCourse;
  entry?: AcademyProgress;
  outline: () => void;
  index?: number;
}) {
  const t = useT();
  const label = pathLabels()[coursePath(course)];
  const action = entry
    ? progressLabel(entry.state)
    : t("Open course", "Ouvrir le cours");
  return (
    <article className="academy-card">
      {course.cover && (
        <img
          className="ceu-course-cover"
          src={course.cover.src}
          alt={course.cover.alt}
          width={1600}
          height={1067}
          loading="lazy"
          decoding="async"
        />
      )}
      <div>
        <p className="academy-tag" data-path={coursePath(course)}>
          {index && <span>{String(index).padStart(2, "0")} · </span>}
          {label}
          <span>{course.modules.length} modules</span>
        </p>
        <h3>{course.title}</h3>
        <div className="academy-actions">
          <Link
            href={courseHref(course.key, entry)}
            aria-label={action + " · " + course.title}
          >
            {action}
            <ArrowRight size={16} />
          </Link>
          <button
            className="academy-details"
            aria-label={t("Outline", "Plan") + " · " + course.title}
            aria-haspopup="dialog"
            onClick={outline}
          >
            <List size={16} />
            {t("Outline", "Plan")}
          </button>
        </div>
      </div>
    </article>
  );
}

function Scenarios() {
  const t = useT();
  return (
    <section>
      <h2>{t("Plant scenarios", "Mises en situation")}</h2>
      <p className="academy-hint">
        {t(
          "Read a shift report, inspect the equipment and choose a handover. Practice is ungraded and never changes your record.",
          "Lisez un rapport de quart, inspectez l’équipement et choisissez une note de relève. Cet exercice en anglais n’est ni noté ni enregistré."
        )}
      </p>
      <div className="academy-grid">
        {scenarios.map(s => {
          const course = CEU_COURSES.find(
            course => course.key === s.courseKey
          )!;
          return (
            <article className="academy-card" key={s.id}>
              <img
                src={
                  s.id === "pumping"
                    ? CEU_COURSES.find(
                        c => c.key === "ceu-collection-wet-weather"
                      )?.cover?.src
                    : course.cover?.src
                }
                alt=""
              />
              <div>
                <p className="academy-tag">{s.location}</p>
                <h3>{s.title}</h3>
                <p>{s.observation}</p>
                <div className="academy-actions">
                  <Link
                    href={scenarioUrl(s)}
                    aria-label={
                      t("Try the scenario", "Essayer le scénario") +
                      " · " +
                      s.location
                    }
                  >
                    {t("Try the scenario", "Essayer le scénario")}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function ContinuingEducation() {
  const t = useT();
  usePageMeta({
    title: t(
      "Operator Academy | Continuing Education | Echelon Institute",
      "Académie des opérateurs | Formation continue | Echelon Institute"
    ),
    description: t(
      "Explore Echelon Institute's foundation and applied pilot courses for water and wastewater operators.",
      "Découvrez les cours pilotes de base et appliqués d'Echelon Institute pour les opérateurs en eau potable et en eaux usées."
    ),
  });
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  const tabs = [
    { id: "courses", name: t("Courses", "Cours"), icon: BookOpen },
    { id: "scenarios", name: t("Plant scenarios", "Scénarios"), icon: Radio },
    { id: "learning", name: t("My learning", "Mon dossier"), icon: Bookmark },
  ];
  const view = tabs.find(tab => tab.id === params.get("view"))?.id ?? "courses";
  const path = academyPaths.find(p => p === params.get("path")) ?? "all";
  const search = params.get("q") ?? "";
  const pageSize = 6;
  const limit = params.get("show") === "all" ? CEU_COURSES.length : pageSize;
  const [outline, setOutline] = useState<CeuCourse>();
  const section = useRef<HTMLDivElement>(null);
  const learning = useMyLearning();
  const recent = learning.entries.find(entry => entry.state !== "certificate");
  const labels = pathLabels();
  const courses = findCourses(path, search);
  const descriptions: Record<AcademyPath, string> = {
    all: t(
      "Foundations cover the US and Canada. Applied courses focus on Ontario.",
      "Cours de base pour le Canada et les États-Unis et cours appliqués pour l’Ontario. Cours en anglais."
    ),
    foundations: t(
      "Start with safety and core calculations, then explore treatment and distribution. US and Canada.",
      "Commencez par la sécurité et les calculs, puis explorez le traitement et la distribution. Canada et États-Unis."
    ),
    drinking_water: t(
      "Ontario · Follow the suggested order from compliance and sampling to treatment and distribution.",
      "Ontario · Parcours suggéré de la conformité et de l’échantillonnage au traitement et à la distribution."
    ),
    wastewater: t(
      "Ontario · Follow the suggested order from collection and pumping to treatment and solids handling.",
      "Ontario · Parcours suggéré de la collecte et du pompage au traitement et à la gestion des solides."
    ),
  };
  function change(values: Record<string, string>) {
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    if (!params.has("view")) params.set("view", "courses");
    navigate("/continuing-education?" + params, { replace: true });
  }
  function browse() {
    change({ view: "" });
    requestAnimationFrame(() => {
      section.current?.focus({ preventScroll: true });
      section.current?.scrollIntoView({ block: "start" });
    });
  }
  return (
    <div className="ceu-page academy" data-view={view}>
      <SiteNav currentPath="/continuing-education" variant="marketing" />
      <AcademyHero browse={browse} />
      <div className="academy-switch" ref={section} tabIndex={-1}>
        <nav
          className="academy-bound"
          aria-label={t("Operator Academy", "Académie des opérateurs")}
        >
          {tabs.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => change({ view: id })}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
        </nav>
      </div>
      <div className="academy-inner academy-bound">
        {view === "learning" ? (
          <MyLearning learning={learning} browse={browse} />
        ) : view === "scenarios" ? (
          <Scenarios />
        ) : (
          <>
            {recent && <LearningRow entry={recent} />}
            <section aria-labelledby="ceu-catalogue-title">
              <div className="academy-find">
                <h2 id="ceu-catalogue-title">
                  {t("Course catalogue", "Catalogue des cours")}
                </h2>
                <label>
                  <Search size={19} />
                  <input
                    type="search"
                    value={search}
                    maxLength={100}
                    placeholder={t(
                      "Search courses and topics",
                      "Chercher un cours ou un sujet"
                    )}
                    aria-label={t(
                      "Search courses and topics",
                      "Chercher un cours ou un sujet"
                    )}
                    onChange={event =>
                      change({ q: event.target.value, show: "" })
                    }
                  />
                </label>
              </div>
              <div
                className="academy-paths"
                role="group"
                aria-label={t("Learning path", "Parcours")}
              >
                {academyPaths.map(id => (
                  <button
                    key={id}
                    aria-pressed={path === id}
                    onClick={() => change({ path: id, show: "" })}
                  >
                    {labels[id]} <span>{findCourses(id, search).length}</span>
                  </button>
                ))}
              </div>
              <p className="academy-hint" role="status">
                {search.trim()
                  ? t(
                      `${courses.length} results in ${labels[path]}`,
                      `${courses.length} résultats dans ${labels[path]}`
                    )
                  : descriptions[path]}
              </p>
              {courses.length ? (
                <>
                  <div className="academy-grid">
                    {courses.slice(0, limit).map((course, i) => (
                      <CourseCard
                        key={course.key}
                        course={course}
                        index={
                          path !== "all" && !search.trim() ? i + 1 : undefined
                        }
                        entry={learning.entries.find(
                          e => e.courseKey === course.key
                        )}
                        outline={() => setOutline(course)}
                      />
                    ))}
                  </div>
                  {courses.length > limit && (
                    <button
                      className="academy-more"
                      onClick={() => change({ show: "all" })}
                    >
                      {t(
                        `Show all ${courses.length} courses`,
                        `Afficher les ${courses.length} cours`
                      )}
                      <ChevronDown size={17} />
                    </button>
                  )}
                </>
              ) : (
                <div className="academy-empty">
                  <h3>{t("No matching courses", "Aucun cours trouvé")}</h3>
                  <button onClick={() => change({ path: "", q: "", show: "" })}>
                    {t("Clear filters", "Effacer les filtres")}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </div>
      <section
        className="ceu-delivery-grid"
        aria-labelledby="ceu-delivery-title"
      >
        <div className="ceu-section-heading">
          <p className="ceu-eyebrow">
            {t("Learn at your own pace", "Apprenez à votre rythme")}
          </p>
          <h2 id="ceu-delivery-title">
            {t(
              "Lessons, final exam, certificate.",
              "Leçons, examen final, attestation."
            )}
          </h2>
        </div>
        <div className="ceu-delivery-cards">
          <article>
            <ClipboardCheck size={22} aria-hidden="true" />
            <h3>{t("Work through the lessons", "Suivez les leçons")}</h3>
            <p>
              {t(
                "Complete the modules one slide at a time. Sign in to save progress. Quick checks are optional.",
                "Terminez les modules une diapositive à la fois. Connectez-vous pour enregistrer votre progression. Les vérifications sont facultatives."
              )}
            </p>
          </article>
          <article>
            <FileCheck2 size={22} aria-hidden="true" />
            <h3>
              {t(
                "Pass and receive your certificate",
                "Réussissez et recevez votre attestation"
              )}
            </h3>
            <p>
              {t(
                "Complete every module and score at least 80% on the final exam to receive your non-credit pilot certificate automatically. Review your results and retry if needed.",
                "Terminez tous les modules et obtenez au moins 80 % à l'examen final pour recevoir automatiquement votre attestation pilote sans crédits. Consultez vos résultats et recommencez au besoin."
              )}
            </p>
          </article>
          <article>
            <ShieldCheck size={22} aria-hidden="true" />
            <h3>{t("Pilot status", "Démarche d'approbation")}</h3>
            <p>
              {t(
                "Ontario drinking-water courses follow the Director-approval route and wastewater courses follow the OWWCO course-value review route. Foundation courses have not been submitted for approval anywhere.",
                "Les cours ontariens sur l'eau potable suivent la voie d'approbation du directeur, et les cours sur les eaux usées suivent la voie d'évaluation de l'OWWCO. Les cours de base n'ont été soumis à aucune approbation."
              )}
            </p>
          </article>
        </div>
      </section>

      <section className="ceu-regulatory-note">
        <div>
          <p className="ceu-eyebrow">
            {t(
              "How the Ontario review paths differ",
              "Les voies d'examen en Ontario"
            )}
          </p>
          <h2>
            {t(
              "Ontario course review",
              "L'approbation s'obtient par le processus d'examen applicable."
            )}
          </h2>
        </div>
        <div className="ceu-note-copy">
          <p>
            {t(
              "Ontario drinking-water continuing-education courses must be reviewed through the Director-approval process before they can be presented as Director approved. Wastewater-only courses can be reviewed by OWWCO for course length or CEU value, but they are not Director approved for drinking-water renewal.",
              "En Ontario, les cours de formation continue sur l'eau potable doivent passer par le processus d'approbation du directeur avant d'être présentés comme approuvés. Les cours portant seulement sur les eaux usées peuvent être évalués par l'OWWCO pour leur durée ou leur valeur en UEC, mais ils ne sont pas approuvés par le directeur pour le renouvellement en eau potable."
            )}
          </p>
          <p>
            <a
              href="https://www.ontario.ca/page/director-approved-drinking-water-continuing-education-guide-training-providers"
              target="_blank"
              rel="noreferrer"
            >
              {t(
                "Read the Ontario training-provider guide",
                "Lire le guide de l'Ontario pour les formateurs (en anglais)"
              )}
            </a>
            <span aria-hidden="true"> · </span>
            <a
              href="https://owwco.ca/training-providers/"
              target="_blank"
              rel="noreferrer"
            >
              {t(
                "Read OWWCO training-provider requirements",
                "Lire les exigences de l'OWWCO pour les formateurs (en anglais)"
              )}
            </a>
          </p>
        </div>
      </section>
      {outline && (
        <CourseOutline course={outline} close={() => setOutline(undefined)} />
      )}
    </div>
  );
}
