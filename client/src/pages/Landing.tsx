import { operatorCountAnswer } from "@shared/operatorInventory";
import { FinderInventory, useOperatorInventory } from "@/hooks/useOperatorInventory";
import { Link, useSearch } from "wouter";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  MessageSquareText,
  Play,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import SiteHomeLink from "@/components/SiteHomeLink";
import CoursePathHero from "@/components/CoursePathHero";
import HomepageProductDemo from "@/components/HomepageProductDemo";
import HomepageShowcase from "@/components/HomepageShowcase";
import HomepageCourseDiscovery from "@/components/HomepageCourseDiscovery";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import LearnerReviews from "@/components/LearnerReviews";
import HomepageTeams from "@/components/HomepageTeams";
import TrainingShowcase from "@/components/TrainingShowcase";
import NationalWaitlistModal from "@/components/NationalWaitlistModal";
import { usePageMeta } from "@/hooks/usePageMeta";
import { currentSiteLanguage, useT } from "@/lib/siteLanguage";
import { useStructuredData } from "@/hooks/useStructuredData";
import { landingPageSchemas } from "@/lib/structuredData";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { useProvince, type ProvinceId } from "@/hooks/useProvince";
import { useAuth } from "@/_core/hooks/useAuth";
import { INDIVIDUAL_REFUND_SUMMARY, REFUND_CONTACT_EMAIL } from "@shared/refundPolicy";
import type { ExamFamily } from "@shared/courseRegistry";
import { CEU_COURSES } from "@shared/ceuCourses";
import "./Landing.css";

function PreviewChoice({ onClose }: { onClose: () => void }) {
  const t = useT();
  return (
    <div id="oit-preview-choice" className="homepage-preview-choice" aria-label={t("Choose an OIT practice preview", "Choisir un aperçu de pratique OIT")}>
      <div className="homepage-preview-choice-heading">
        <div>
          <span className="homepage-kicker">{t("Choose a preview", "Choisir un aperçu")}</span>
          <strong>{t("Which operator path would you like to explore?", "Quel parcours d'opérateur voulez-vous explorer? (en anglais)")}</strong>
        </div>
        <button type="button" onClick={onClose} aria-label={t("Close practice preview options", "Fermer les options d'aperçu")}>{t("Close", "Fermer")}</button>
      </div>
      <div className="homepage-preview-choice-grid">
        <Link href="/quiz" className="homepage-preview-path">
          <BookOpen size={18} aria-hidden="true" />
          <span><strong>{t("Water OIT", "OIT eau potable")}</strong><small>{t("Start with 15 free questions", "Commencez avec 15 questions gratuites")}</small></span>
          <ChevronRight size={17} aria-hidden="true" />
        </Link>
        <Link href="/oit-ww" className="homepage-preview-path">
          <GraduationCap size={18} aria-hidden="true" />
          <span><strong>{t("Wastewater OIT", "OIT eaux usées")}</strong><small>{t("Start with 15 free questions", "Commencez avec 15 questions gratuites")}</small></span>
          <ChevronRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="homepage-faq-item">
      <h3><button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span>{question}</span><span aria-hidden="true" className={open ? "is-open" : ""}>+</span>
      </button></h3>
      {open && <p>{answer}</p>}
    </article>
  );
}

function BlogPreviewSection() {
  const t = useT();
  const { data: allPosts } = trpc.blog.listPosts.useQuery();
  const posts = (allPosts ?? []).slice(0, 3);
  if (posts.length === 0) return null;

  return (
    <section className="homepage-section homepage-blog-section" aria-labelledby="homepage-blog-title">
      <div className="homepage-section-heading">
        <h2 id="homepage-blog-title">{t("Latest study guides", "Guides d’étude récents")}</h2>
        <p>{t("Clear, practical study guides for water and wastewater operators.", "Guides pratiques pour les opérateurs en eau potable et en eaux usées. Articles en anglais.")}</p>
      </div>
      <div className="homepage-blog-grid">
        {posts.map((post: { slug: string; title: string; readingTimeMinutes: number }) => (
          <Link key={post.slug} href={`/blog/${post.slug}`} className="homepage-blog-card">
            <h3>{post.title}</h3>
            <small>{t(`${post.readingTimeMinutes} min read`, `Lecture de ${post.readingTimeMinutes} min (en anglais)`)} <ArrowRight size={14} aria-hidden="true" /></small>
          </Link>
        ))}
      </div>
      <Link href="/blog" className="homepage-text-link">{t("Explore all study guides", "Voir tous les guides d'étude")} <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

function ContactSection() {
  const t = useT();
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [fieldErrors, setFieldErrors] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const sendContact = trpc.contact.send.useMutation({
    onSuccess: () => setSubmitted(true),
    onError: (err) => setError(t(err.message || "We could not send that message. Please try again.", "Nous n'avons pas pu envoyer ce message. Veuillez réessayer.")),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const nextErrors = {
      name: form.name.trim() ? "" : t("Enter your name.", "Entrez votre nom."),
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? "" : t("Enter a valid email address.", "Entrez une adresse courriel valide."),
      subject: form.subject ? "" : t("Choose a topic.", "Choisissez un sujet."),
      message: form.message.trim().length >= 10 ? "" : t("Enter at least 10 characters so we can help.", "Entrez au moins 10 caractères pour que nous puissions vous aider."),
    };
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }
    sendContact.mutate({ ...form, locale: currentSiteLanguage() });
  };

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  };

  return (
    <section id="contact" className="homepage-section homepage-contact-section" aria-labelledby="homepage-contact-title">
      <div className="homepage-contact-copy">
        <span className="homepage-kicker">{t("Talk to Echelon", "Parlez à Echelon")}</span>
        <h2 id="homepage-contact-title">{t("Questions about your course or team?", "Des questions sur votre cours ou votre équipe?")}</h2>
        <p>{t("Get help with a certification path, course access, or team training. We reply within one business day.", "Obtenez de l'aide pour un parcours de certification, l'accès à un cours ou la formation d'une équipe. Nous répondons en un jour ouvrable.")}</p>
        <a href="mailto:abello@echeloninstitute.ca" className="homepage-text-link">abello@echeloninstitute.ca <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
      <details className="homepage-disclosure">
        <summary>{t("Send a message", "Envoyer un message")} <ChevronDown size={18} aria-hidden="true" /></summary>
        <div className="homepage-contact-card">
          {submitted ? (
            <div className="homepage-contact-success"><Check size={25} aria-hidden="true" /><h3>{t("Message received", "Message reçu")}</h3><p>{t("Thank you. We will reply within one business day.", "Merci. Nous vous répondrons en un jour ouvrable.")}</p><button type="button" onClick={() => { setSubmitted(false); setForm({ name: "", email: "", subject: "", message: "" }); }}>{t("Send another message", "Envoyer un autre message")}</button></div>
          ) : (
            <form onSubmit={submit} noValidate>
              <div className="homepage-contact-row">
                <label>{t("Name", "Nom")}<input value={form.name} onChange={(event) => updateField("name", event.target.value)} autoComplete="name" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "contact-name-error" : undefined} />{fieldErrors.name && <span id="contact-name-error" className="homepage-field-error">{fieldErrors.name}</span>}</label>
                <label>{t("Email", "Courriel")}<input value={form.email} onChange={(event) => updateField("email", event.target.value)} type="email" autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "contact-email-error" : undefined} />{fieldErrors.email && <span id="contact-email-error" className="homepage-field-error">{fieldErrors.email}</span>}</label>
              </div>
              <label>{t("How can we help?", "Comment pouvons-nous vous aider?")}<select value={form.subject} onChange={(event) => updateField("subject", event.target.value)} aria-invalid={Boolean(fieldErrors.subject)} aria-describedby={fieldErrors.subject ? "contact-subject-error" : undefined}><option value="">{t("Select a topic", "Choisissez un sujet")}</option><option value="Course Question">{t("Course question", "Question sur un cours")}</option><option value="Certification Help">{t("Certification help", "Aide sur la certification")}</option><option value="Technical Support">{t("Technical support", "Soutien technique")}</option><option value="Billing & Payments">{t("Billing and payments", "Facturation et paiements")}</option><option value="Partnership Inquiry">{t("Partnership inquiry", "Demande de partenariat")}</option><option value="Other">{t("Other", "Autre")}</option></select>{fieldErrors.subject && <span id="contact-subject-error" className="homepage-field-error">{fieldErrors.subject}</span>}</label>
              <label>Message <small>{t("At least 10 characters", "Au moins 10 caractères")}</small><textarea value={form.message} onChange={(event) => updateField("message", event.target.value)} rows={4} aria-invalid={Boolean(fieldErrors.message)} aria-describedby={fieldErrors.message ? "contact-message-error" : undefined} />{fieldErrors.message && <span id="contact-message-error" className="homepage-field-error">{fieldErrors.message}</span>}</label>
              {error && <p role="alert" className="homepage-contact-error">{error}</p>}
              <button type="submit" className="homepage-primary-button" disabled={sendContact.isPending}>{sendContact.isPending ? t("Sending…", "Envoi…") : t("Send message", "Envoyer le message")}<ArrowRight size={17} aria-hidden="true" /></button>
            </form>
          )}
        </div>
      </details>
    </section>
  );
}

/**
 * The homepage, in English or French. `quebec` is the /quebec entry: the same
 * page in French with the course finder opened on Québec.
 */
export default function Landing({ quebec = false }: { quebec?: boolean; params?: unknown } = {}) {
  const inventory = useOperatorInventory();
  const t = useT();
  usePageMeta(quebec ? {
    title: "Préparation aux examens des opérateurs en eau potable du Québec",
    description: "Préparez votre qualification en eau potable au Québec. Questions de pratique en français sur le captage, le traitement et la distribution. Essayez 15 questions par cours.",
    path: "/quebec",
    locale: "fr",
  } : {
    title: t("AI-Powered Exam Prep for Skilled Trades", "Préparation aux examens des métiers propulsée par l'IA"),
    description: t("AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses and supported US preparation, plus Red Seal Construction Electrician preparation (309A in Ontario).", "Préparation aux examens propulsée par l'IA pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées, avec des cours en français pour le Québec."),
    keywords: "skilled trades exam prep, AI-powered exam prep, Red Seal electrician, 309A electrician, water operator exam prep, OIT exam, wastewater certification, operator practice questions, WPI exam prep, water quality analyst, ABC certification",
    path: "/",
  });
  useStructuredData(landingPageSchemas);

  const { province: storedProvince, setProvince } = useProvince();
  const search = useSearch();
  const routeProvince = new URLSearchParams(search).get("province")?.toLowerCase();
  const province: ProvinceId | null = routeProvince === "on" || routeProvince === "bc" || routeProvince === "ab" || routeProvince === "sk" || routeProvince === "mb" || routeProvince === "ns" ? routeProvince : storedProvince;
  // Québec opens the finder on its own French certificates.
  const finderProvince: string | null = quebec || routeProvince === "qc" ? "qc" : province;
  const { isAuthenticated } = useAuth();
  const dashboardMe = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, staleTime: 5 * 60 * 1000 });
  const updateProvinceMutation = trpc.auth.updateProvince.useMutation();
  const trackCourseSelection = trpc.funnelAnalytics.track.useMutation();
  const isSignedIn = isAuthenticated || !!dashboardMe.data?.email;
  const [showOitPreviewChoice, setShowOitPreviewChoice] = useState(false);
  const [nationalWaitlistOpen, setNationalWaitlistOpen] = useState(false);
  const previewTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function revealFragment() {
      let fragment: string;
      try {
        fragment = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      const target = document.getElementById(fragment);
      if (!target) return;
      // Links from support emails and the footer must still reach the form or video.
      const disclosure = target.closest("details");
      if (disclosure) disclosure.open = true;
      if (fragment === "contact") {
        const form = target.querySelector("details");
        if (form) form.open = true;
      }
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    }
    revealFragment();
    window.addEventListener("hashchange", revealFragment);
    return () => window.removeEventListener("hashchange", revealFragment);
  }, []);

  const handleProvinceSelect = (value: string) => {
    if (value !== "on" && value !== "bc" && value !== "ab" && value !== "sk" && value !== "mb" && value !== "ns") return;
    setProvince(value);
    if (isAuthenticated) updateProvinceMutation.mutate({ province: value });
  };

  const closePreviewChoice = () => {
    setShowOitPreviewChoice(false);
    requestAnimationFrame(() => previewTriggerRef.current?.focus());
  };

  const recordCourseBrowse = ({ courseKey, examFamily }: { courseKey: string; examFamily: ExamFamily }) => {
    // Selecting a course on the homepage is research, not purchase intent.
    // The pricing buy button remains the only product_selected emission.
    trackCourseSelection.mutate({
      event: "course_browsed",
      courseKey,
      surface: "course_card",
      visitorId: getAnonymousAnalyticsId(),
      ...getMarketingAttribution("/"),
      province: examFamily === "ontario" ? "ontario" : "western",
    });
  };

  return (
    <div className="echelon-homepage">
      {nationalWaitlistOpen && <NationalWaitlistModal defaultProvince="" onClose={() => setNationalWaitlistOpen(false)} />}
      <LandingNav
        isAuthenticated={isSignedIn}
        currentPath={quebec ? "/quebec" : "/"}
      />
      <main>
        <section className="homepage-hero" aria-labelledby="homepage-hero-title">
          <div className="homepage-hero-copy">
            <CoursePathHero>
              <div className="homepage-hero-actions">
                <a className="homepage-primary-button" href="#find-course">{t("Find your course", "Trouver mon cours")} <ArrowRight size={18} aria-hidden="true" /></a>
                <Link href="/teams" className="homepage-secondary-button">{t("Train your team", "Former votre équipe")} <ArrowRight size={17} aria-hidden="true" /></Link>
              </div>
              <p className="homepage-hero-note"><Check size={16} aria-hidden="true" /> {t("Try a free preview. No account needed.", "Aperçu gratuit sans compte.")}</p>
            </CoursePathHero>
          </div>
          <div className="homepage-hero-visual">
            <HomepageShowcase><HomepageProductDemo /></HomepageShowcase>
          </div>
        </section>

        <TrustedOrganizations />

        <section id="courses" className="homepage-finder-section" aria-label={t("Find your certification course", "Trouvez votre cours de certification")}>
          <span id="find-course" className="homepage-anchor-target" aria-hidden="true" />
          {/* Quebec "Pricing" and course links land here too. */}
          <span id="qc-certificats" className="homepage-anchor-target" aria-hidden="true" />
          <FinderInventory.Provider value={inventory}>
            <HomepageCourseDiscovery initialProvince={finderProvince} onProvinceSelected={handleProvinceSelect} onCourseSelected={recordCourseBrowse} />
          </FinderInventory.Provider>
          <div className="homepage-preview-entry">
            <button ref={previewTriggerRef} type="button" className="homepage-preview-button" aria-expanded={showOitPreviewChoice} aria-controls="oit-preview-choice" onClick={() => setShowOitPreviewChoice((value) => !value)}>
              <Play size={14} fill="currentColor" aria-hidden="true" /> {t("New to the field? Try a free OIT preview", "Nouveau dans le domaine? Essayez un aperçu OIT gratuit (en anglais)")}
            </button>
            {showOitPreviewChoice && <>
              <PreviewChoice onClose={closePreviewChoice} />
              <p className="homepage-preview-inclusions">{t("For new learners, every course's free preview includes 15 practice questions and 10 AI Tutor messages; the OIT preview adds 50 flashcards and 30 mock questions. No account required to start.", "Pour les nouveaux apprenants, l'aperçu gratuit de chaque cours comprend 15 questions de pratique et 10 messages au Tuteur IA; l'aperçu OIT ajoute 50 cartes mémoire et 30 questions d'examen blanc. Aucun compte requis pour commencer.")}</p>
            </>}
          </div>
          <button type="button" className="homepage-waitlist-link" onClick={() => setNationalWaitlistOpen(true)}>{t("Need a course path that is not listed? Join the update list", "Votre parcours n'est pas offert? Inscrivez-vous à la liste de mises à jour")} <ArrowRight size={15} aria-hidden="true" /></button>
        </section>

        <section id="tools" className="homepage-section homepage-tools-section" aria-labelledby="homepage-tools-title">
          <div className="homepage-section-heading homepage-section-heading-left">
            <span className="homepage-kicker">{t("More than a question bank", "Plus qu'une banque de questions")}</span>
            <h2 id="homepage-tools-title">{t("From the plant to the exam room", "De l’usine à la salle d’examen")}</h2>
          </div>
          <div className="homepage-learning-stages">
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><MessageSquareText size={22} aria-hidden="true" /><h3>{t("01 / Understand", "01 / Comprendre")}</h3></div>
              <p>{t("Trace the flow through a pump, select a part and ask the AI tutor follow-up questions.", "Suivez le trajet de l’eau dans une pompe, sélectionnez une pièce et posez vos questions au Tuteur IA.")}</p>
              <Link href="/equipment-lab" className="homepage-text-link">{t("Explore the Equipment Lab", "Explorer le labo (en anglais)")} <ArrowRight size={16} aria-hidden="true" /></Link>
            </article>
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><Gamepad2 size={22} aria-hidden="true" /><h3>{t("02 / Practise by doing", "02 / Mettre en pratique")}</h3></div>
              <p>{t("Interactive learning games let you match processes, spot faults and check your calculations.", "Les jeux interactifs vous permettent de relier les procédés, de repérer des erreurs et de vérifier vos calculs.")}</p>
              <Link href="/courses/oit/interactive" className="homepage-text-link">{t("Explore Water OIT games", "Découvrir les jeux OIT (en anglais)")} <ArrowRight size={16} aria-hidden="true" /></Link>
            </article>
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><ClipboardCheck size={22} aria-hidden="true" /><h3>{t("03 / Rehearse the exam", "03 / Simuler l’examen")}</h3></div>
              <p>{t("Try a timed mock exam. Use progress tracking to see which topics need another look.", "Passez un examen blanc chronométré. Le suivi de vos progrès vous indique les sujets à revoir.")}</p>
              <a href="#find-course" className="homepage-text-link">{t("Choose your exam", "Choisir mon examen")} <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
          </div>
          <p className="homepage-availability-note">{t("Tools vary by course. Water OIT and Ontario Class 1 Water also include five deeper games, from Calculation Ladder to Exam Escape Room. Red Seal Electrician has question drills and a matching game.", "Les outils varient selon le cours. Les cours du Québec comprennent la pratique, l'examen blanc, les cartes mémoire et le Tuteur IA, en français. Les jeux interactifs sont offerts pour certains cours de l'Ontario, en anglais.")}</p>
        </section>

        <details open className="homepage-disclosure homepage-tours" onToggle={event => {
          if (!event.currentTarget.open) event.currentTarget.querySelectorAll("video").forEach(video => video.pause());
        }}>
          <summary><Play size={16} aria-hidden="true" /> {t("Watch narrated plant tours", "Voir les visites commentées (en anglais)")} <ChevronDown size={18} aria-hidden="true" /></summary>
          <TrainingShowcase compact />
        </details>

        <LearnerReviews />

        <HomepageTeams />

        <section id="continuing-education" className="homepage-section homepage-education" aria-labelledby="homepage-education-title">
          <div className="homepage-education-copy">
            <span className="homepage-kicker"><GraduationCap size={17} aria-hidden="true" /> {t("Continuing education", "Formation continue")}</span>
            <h2 id="homepage-education-title">{t("Keep your skills current", "Maintenez vos compétences à jour")}</h2>
            <p>{t(`${CEU_COURSES.length} self-paced operator courses with saved progress and final assessments.`, `${CEU_COURSES.length} cours autonomes pour opérateurs, avec leçons structurées, progression enregistrée et évaluations finales. Offerts en anglais.`)}</p>
            <Link href="/continuing-education" className="homepage-primary-button">{t(`Browse ${CEU_COURSES.length} courses`, `Voir les ${CEU_COURSES.length} cours`)} <ArrowRight size={17} aria-hidden="true" /></Link>
            <p className="homepage-education-disclosure">{t("Available now as non-credit pilot courses. No approved CEUs, accreditation or regulatory recognition are awarded.", "Offerts comme cours pilotes sans crédit. Aucune UEC approuvée, accréditation ni reconnaissance réglementaire n'est accordée.")}</p>
          </div>
          <div className="homepage-education-subjects" aria-label={t("Examples from the continuing education catalogue", "Exemples du catalogue de formation continue")}>
            {CEU_COURSES.filter(course => ["ceu-basic-hydraulics", "ceu-chlorination-principles", "ceu-supervisor-essentials"].includes(course.key)).map(course => (
              <Link key={course.key} href={`/continuing-education/${course.key}`} className="homepage-education-course">
                <BookOpen size={21} aria-hidden="true" /><span><strong>{course.shortTitle}</strong></span><ArrowRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>


        <section id="faq" className="homepage-section homepage-faq-section" aria-labelledby="homepage-faq-title">
          <div className="homepage-section-heading"><span className="homepage-kicker">{t("Before you start", "Avant de commencer")}</span><h2 id="homepage-faq-title">{t("Common questions", "Questions fréquentes")}</h2></div>
          <div className="homepage-faq-list">
            <FaqItem question={t("How many practice questions are available?", "Combien de questions de pratique sont offertes?")} answer={operatorCountAnswer(inventory, currentSiteLanguage())} />
            <FaqItem question={t("Can I try a course before I buy?", "Puis-je essayer un cours avant d'acheter?")} answer={t("Yes. Paid courses, including Red Seal Electrician, include a free practice preview without an account or credit card. Ontario 429A Machinist practice and mock exams are free.", "Oui. Les cours payants, dont le cours d'électricien Sceau rouge, comprennent un aperçu de pratique gratuit, sans compte ni carte de crédit. La pratique et les examens blancs du cours de machiniste 429A de l'Ontario sont gratuits.")} />
            <FaqItem question={t("How does course access work?", "Comment fonctionne l'accès aux cours?")} answer={t("An Individual Exam Pass provides 12 months of access to one selected course from successful payment. For operator courses, access can also come through an assigned team licence. Red Seal Electrician requires an Individual Exam Pass.", "Pour les cours payants, un accès individuel donne 12 mois d'accès à un cours choisi à partir du paiement, ou, pour les cours d'opérateur, l'accès peut venir d'une licence d'équipe attribuée. Le cours d'électricien Sceau rouge exige un accès individuel.")} />
            <FaqItem question={t("Do the questions match the real exam?", "Les questions correspondent-elles au vrai examen?")} answer={t("The question banks are designed around relevant exam blueprints and reviewed through Echelon's content-quality process. Echelon is an independent preparation provider; confirm current requirements with your certifying authority.", "Les banques de questions sont conçues selon les plans d'examen pertinents. Echelon est un fournisseur de préparation indépendant; confirmez les exigences actuelles auprès de votre organisme de certification. Au Québec, c'est le ministère du Travail, de l'Emploi et de la Solidarité sociale.")} />
            <FaqItem question={t("What is included in a course?", "Qu'est-ce qui est inclus dans un cours?")} answer={t("Echelon brings together practice questions with explanations, AI tutoring, timed mock exams, flashcards, study notes, formulas and progress tracking. Interactive learning games add another way to practise. Open your course to see its available tools. Continuing education courses offer separate self-paced non-credit pilot learning and do not award approved CEUs or regulatory recognition. The pricing page confirms paid-course inclusions and access before checkout.", "Echelon réunit des questions de pratique expliquées, le Tuteur IA, des examens blancs chronométrés, des cartes mémoire et le suivi de progression. Ouvrez votre cours pour voir ses outils. Les cours du Québec sont en français; les autres cours sont en anglais. La formation continue est offerte en anglais, sans UEC approuvées ni reconnaissance réglementaire.")} />
            <FaqItem question={t("Can my employer pay for my training?", "Mon employeur peut-il payer ma formation?")} answer={t("Self-serve team plans cover Ontario, Western Canada and Nova Scotia. Send your supervisor the Team training page (echeloninstitute.ca/teams) for supported courses and pricing. Quebec employers should email abello@echeloninstitute.ca to confirm course coverage. Managers can request a quote, purchase-order arrangements or a 3-operator pilot; requests are reviewed before any invoice or access is created.", "Les forfaits d'équipe en libre-service couvrent l'Ontario, l'Ouest canadien et la Nouvelle-Écosse. Transmettez la page Formation d'équipe (echeloninstitute.ca/teams) à votre superviseur pour connaître les cours offerts et les tarifs. Les employeurs du Québec doivent écrire à abello@echeloninstitute.ca pour confirmer les cours couverts. Les gestionnaires peuvent demander une soumission, une entente par bon de commande ou un projet pilote de 3 opérateurs; les demandes sont révisées avant toute facture ou création d'accès.")} />
            <FaqItem question={t("Can I get a refund?", "Puis-je obtenir un remboursement?")} answer={t(`${INDIVIDUAL_REFUND_SUMMARY} Email ${REFUND_CONTACT_EMAIL} with your purchase email and Stripe receipt.`, `Consultez notre politique de remboursement. Écrivez à ${REFUND_CONTACT_EMAIL} avec le courriel utilisé pour l'achat et votre reçu Stripe.`)} />
          </div>
        </section>

        <BlogPreviewSection />
        <ContactSection />
      </main>

      <footer className="homepage-footer">
        <div className="homepage-footer-main">
          <SiteHomeLink className="homepage-footer-brand" aria-label={t("Echelon Institute home", "Accueil Echelon Institute")}><img className="homepage-footer-logo" src={ECHELON_LOGO_URL} alt={t("Echelon Institute logo", "Logo Echelon Institute")} /><div><strong>Echelon Institute</strong><p>{t("AI-powered exam preparation, interactive learning and continuing education for the skilled-trades workforce, starting with water and wastewater.", "Préparation aux examens propulsée par l'IA, apprentissage interactif et formation continue pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées.")}</p></div></SiteHomeLink>
          <div className="homepage-footer-links">
            <div><strong>{t("Explore", "Explorer")}</strong><Link href="/#find-course">{t("Find your course", "Trouver mon cours")}</Link><Link href="/continuing-education">{t("Continuing education", "Formation continue")}</Link><Link href="/equipment-lab">{t("Equipment Lab", "Labo d’équipement")}</Link><Link href="/guides">{t("Study guides", "Guides d'étude")}</Link><Link href="/formulas">{t("Formula library", "Formules")}</Link></div>
            <div><strong>{t("Teams", "Équipes")}</strong><Link href="/teams">{t("Team training", "Formation d'équipe")}</Link><Link href="/partnerships">{t("Partnerships", "Partenariats")}</Link><Link href="/jobs">{t("Jobs", "Emplois")}</Link></div>
            <div><strong>{t("Support", "Aide")}</strong><a href="#contact">{t("Contact", "Nous joindre")}</a><Link href="/about">{t("About Echelon", "À propos d'Echelon")}</Link><Link href="/refund">{t("Refund policy", "Politique de remboursement")}</Link><Link href="/privacy">{t("Privacy", "Confidentialité")}</Link><Link href="/terms">{t("Terms", "Conditions")}</Link></div>
          </div>
        </div>
        <div className="homepage-footer-bottom"><span>© {new Date().getFullYear()} Echelon Institute. {t("All rights reserved.", "Tous droits réservés.")}</span></div>
      </footer>
    </div>
  );
}
