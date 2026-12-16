import { Link, useSearch } from "wouter";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  MessageSquareText,
  Play,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import CoursePathHero from "@/components/CoursePathHero";
import HomepageProductDemo from "@/components/HomepageProductDemo";
import HomepageCourseDiscovery from "@/components/HomepageCourseDiscovery";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import LearnerReviews from "@/components/LearnerReviews";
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
        <span className="homepage-kicker">{t("From the resource library", "De la bibliothèque de ressources")}</span>
        <h2 id="homepage-blog-title">{t("Built for the work behind the exam.", "Conçu pour le travail derrière l'examen.")}</h2>
        <p>{t("Clear, practical study guides for water and wastewater operators.", "Des guides d'étude clairs et pratiques pour les opérateurs en eau potable et en eaux usées. Articles en anglais.")}</p>
      </div>
      <div className="homepage-blog-grid">
        {posts.map((post: { slug: string; title: string; excerpt: string; tags: string | null; readingTimeMinutes: number }) => (
          <Link key={post.slug} href={`/blog/${post.slug}`} className="homepage-blog-card">
            <span>{post.tags?.split(",")[0]?.trim() || t("Study guide", "Guide d'étude")}</span>
            <h3>{post.title}</h3>
            <p>{post.excerpt.slice(0, 150)}{post.excerpt.length > 150 ? "…" : ""}</p>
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
    </section>
  );
}

/**
 * The homepage, in English or French. `quebec` is the /quebec entry: the same
 * page in French with the course finder opened on Québec.
 */
export default function Landing({ quebec = false }: { quebec?: boolean; params?: unknown } = {}) {
  const t = useT();
  usePageMeta(quebec ? {
    title: "Préparation aux examens des opérateurs en eau potable du Québec",
    description: "Questions de pratique en français pour les certificats de qualification des opérateurs en eau potable du Québec : préposé à l'aqueduc (OPA) et réseau de distribution (ORD).",
    path: "/quebec",
    locale: "fr",
  } : {
    title: t("AI-Powered Exam Prep for Skilled Trades", "Préparation aux examens des métiers propulsée par l'IA"),
    description: t("AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses and supported US preparation, plus free Ontario 309A practice and mock exams.", "Préparation aux examens propulsée par l'IA pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées, avec des cours en français pour le Québec."),
    keywords: "skilled trades exam prep, AI-powered exam prep, Ontario 309A electrician, water operator exam prep, OIT exam, wastewater certification, operator practice questions, WPI exam prep, water quality analyst, ABC certification",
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
    const encodedFragment = window.location.hash.slice(1);
    if (!encodedFragment) return;
    let fragment: string;
    try {
      fragment = decodeURIComponent(encodedFragment);
    } catch {
      return;
    }
    const target = document.getElementById(fragment);
    if (!target) return;
    requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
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
        rightSlot={<a className="homepage-get-started" href="#find-course">{t("Get started", "Commencer")} <ArrowRight size={14} aria-hidden="true" /></a>}
      />
      <main>
        <section className="homepage-hero" aria-labelledby="homepage-hero-title">
          <div className="homepage-hero-copy">
            <CoursePathHero>
              <div className="homepage-hero-actions">
                <a className="homepage-primary-button" href="#find-course">{t("Find your course", "Trouver mon cours")} <ArrowRight size={18} aria-hidden="true" /></a>
                <Link href="/teams" className="homepage-secondary-button">{t("Train your team", "Former votre équipe")} <ArrowRight size={17} aria-hidden="true" /></Link>
              </div>
              <p className="homepage-hero-note">{t("For your next exam. For the skills beyond it.", "Pour votre prochain examen. Pour les compétences qui suivent.")}</p>
            </CoursePathHero>
          </div>
          <div className="homepage-hero-visual">
            <HomepageProductDemo />
          </div>
        </section>

        <TrustedOrganizations />

        <section id="courses" className="homepage-finder-section" aria-label={t("Find your certification course", "Trouvez votre cours de certification")}>
          <span id="find-course" className="homepage-anchor-target" aria-hidden="true" />
          {/* Quebec "Pricing" and course links land here too. */}
          <span id="qc-certificats" className="homepage-anchor-target" aria-hidden="true" />
          <HomepageCourseDiscovery initialProvince={finderProvince} onProvinceSelected={handleProvinceSelect} onCourseSelected={recordCourseBrowse} />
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
            <h2 id="homepage-tools-title">{t("Learn it. Practise it. Put it to the test.", "Comprenez-le. Pratiquez-le. Mettez-le à l'épreuve.")}</h2>
            <p>{t("One learning journey, from the concept that will not click to the question you can work through on your own.", "Un seul parcours, de la notion qui ne passe pas jusqu'à la question que vous réussissez seul.")}</p>
          </div>
          <div className="homepage-learning-stages">
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><MessageSquareText size={24} aria-hidden="true" /><span>{t("01 / Understand", "01 / Comprendre")}</span></div>
              <h3>{t("Get past the part that stops you.", "Dépassez ce qui vous bloque.")}</h3>
              <p>{t("Ask the AI tutor follow-up questions. Break down calculations with worked solutions, then revisit the concepts in study notes and flashcards.", "Posez vos questions au Tuteur IA. Décomposez les calculs avec des solutions détaillées, puis revoyez les notions dans les notes d'étude et les cartes mémoire.")}</p>
              <ul><li>{t("AI explanations you can question", "Des explications de l'IA que vous pouvez questionner")}</li><li>{t("Step-by-step calculation support", "Calculs expliqués étape par étape")}</li><li>{t("Study notes, formulas and flashcards", "Notes d'étude, formules et cartes mémoire")}</li></ul>
              <a href="#find-course" className="homepage-text-link">{t("Find your learning workspace", "Trouver mon espace d'étude")} <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
            <article className="homepage-learning-stage homepage-learning-stage-featured">
              <div className="homepage-stage-top"><Gamepad2 size={24} aria-hidden="true" /><span>{t("02 / Practise by doing", "02 / Pratiquer en faisant")}</span></div>
              <h3>{t("Do more than read the answer.", "Faites plus que lire la réponse.")}</h3>
              <p>{t("Match processes, find the flaw and work through cause and effect. Interactive learning games turn concepts into decisions you make yourself.", "Associez les procédés, trouvez l'erreur et suivez les causes et les effets. Les jeux interactifs transforment les notions en décisions que vous prenez vous-même.")}</p>
              <ul><li>{t("Six active-revision game modes", "Six modes de jeu de révision active")}</li><li>{t("Feedback that explains the answer", "Une rétroaction qui explique la réponse")}</li><li>{t("Deeper calculation and process challenges", "Des défis de calcul et de procédés plus poussés")}</li></ul>
              <Link href="/courses/oit/interactive" className="homepage-text-link">{t("Explore Water OIT games", "Découvrir les jeux OIT eau potable (en anglais)")} <ArrowRight size={16} aria-hidden="true" /></Link>
            </article>
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><ClipboardCheck size={24} aria-hidden="true" /><span>{t("03 / Rehearse the exam", "03 / Répéter l'examen")}</span></div>
              <h3>{t("Find the gaps before exam day.", "Trouvez vos lacunes avant l'examen.")}</h3>
              <p>{t("Practise with explanations, work against the clock in timed mock exams and use your results to decide what to study next.", "Pratiquez avec explications, faites des examens blancs chronométrés et servez-vous de vos résultats pour choisir quoi réviser.")}</p>
              <ul><li>{t("Course-specific practice questions", "Questions propres à votre cours")}</li><li>{t("Timed mock exams and review", "Examens blancs chronométrés et révision")}</li><li>{t("Results and progress tracking", "Résultats et suivi de progression")}</li></ul>
              <a href="#find-course" className="homepage-text-link">{t("Choose your exam preparation", "Choisir ma préparation")} <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
          </div>
          <p className="homepage-availability-note">{t("Tools vary by course. Water OIT and Ontario Class 1 Water also include five deeper games, from Calculation Ladder to Exam Escape Room. Ontario 309A offers free practice and mock exams, not interactive games.", "Les outils varient selon le cours. Les cours du Québec comprennent la pratique, l'examen blanc, les cartes mémoire et le Tuteur IA, en français. Les jeux interactifs sont offerts pour certains cours de l'Ontario, en anglais.")}</p>
        </section>

        <TrainingShowcase compact />

        <LearnerReviews />

        <section id="continuing-education" className="homepage-section homepage-education" aria-labelledby="homepage-education-title">
          <div className="homepage-education-copy">
            <span className="homepage-kicker"><GraduationCap size={17} aria-hidden="true" /> {t("Continuing education", "Formation continue")}</span>
            <h2 id="homepage-education-title">{t("Your learning does not end at the exam.", "Votre apprentissage ne s'arrête pas à l'examen.")}</h2>
            <p>{t(`${CEU_COURSES.length} self-paced operator courses. Build your understanding with structured lessons, saved progress and final assessments.`, `${CEU_COURSES.length} cours autonomes pour opérateurs, avec leçons structurées, progression enregistrée et évaluations finales. Offerts en anglais.`)}</p>
            <Link href="/continuing-education" className="homepage-primary-button">{t(`Browse ${CEU_COURSES.length} courses`, `Voir les ${CEU_COURSES.length} cours`)} <ArrowRight size={17} aria-hidden="true" /></Link>
            <p className="homepage-education-disclosure">{t("Available now as non-credit pilot courses. No approved CEUs, accreditation or regulatory recognition are awarded.", "Offerts comme cours pilotes sans crédit. Aucune UEC approuvée, accréditation ni reconnaissance réglementaire n'est accordée.")}</p>
          </div>
          <div className="homepage-education-subjects" aria-label={t("Examples from the continuing education catalogue", "Exemples du catalogue de formation continue")}>
            {CEU_COURSES.filter(course => ["ceu-basic-hydraulics", "ceu-chlorination-principles", "ceu-supervisor-essentials"].includes(course.key)).map(course => (
              <Link key={course.key} href={`/continuing-education/${course.key}`} className="homepage-education-course">
                <BookOpen size={21} aria-hidden="true" /><span><small>{t("Self-paced operator learning", "Apprentissage autonome · en anglais")}</small><strong>{course.shortTitle}</strong><span>{t("Lessons · Saved progress · Final assessment", "Leçons · Progression enregistrée · Évaluation finale")}</span></span><ArrowRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        <section id="teams" className="homepage-team-section" aria-labelledby="homepage-team-title">
          <div className="homepage-team-content">
            <span className="homepage-kicker">{t("For utilities and employers", "Pour les municipalités et les employeurs")}</span>
            <h2 id="homepage-team-title">{t("See who is practising. Know where to support them.", "Voyez qui pratique. Sachez où les soutenir.")}</h2>
            <p>{t("Give each operator a structured path to their next exam. Review individual assessment sessions, results and topic gaps so training conversations start with evidence, not guesswork.", "Donnez à chaque opérateur un parcours structuré vers son prochain examen. Consultez les séances, les résultats et les sujets à revoir pour que les discussions de formation s'appuient sur des faits.")}</p>
            <div className="homepage-employer-actions"><Link href="/teams" className="homepage-primary-button">{t("Explore team training", "Découvrir la formation d'équipe")} <ArrowRight size={17} aria-hidden="true" /></Link><a href="mailto:abello@echeloninstitute.ca?subject=Employer%20training%20enquiry" className="homepage-text-link">{t("Enquire about team training", "Nous écrire au sujet d'une équipe")} <ArrowRight size={16} aria-hidden="true" /></a></div>
          </div>
          <div className="homepage-team-preview" aria-label={t("Illustrative team training overview", "Aperçu illustratif de la formation d'équipe")}>
            <div><span>{t("Team training overview", "Aperçu de la formation d'équipe")}</span><small>{t("Illustrative preview", "Aperçu illustratif")}</small></div>
            <dl><div><dt>{t("Organize", "Organiser")}</dt><dd>{t("Assign operator licences", "Attribuer les licences")}</dd></div><div><dt>{t("Follow", "Suivre")}</dt><dd>{t("Individual assessment activity", "Activité de chaque opérateur")}</dd></div><div><dt>{t("Support", "Soutenir")}</dt><dd>{t("Results and topic gaps", "Résultats et sujets à revoir")}</dd></div></dl>
            <p><Check size={15} aria-hidden="true" /> {t("Follow each assigned operator's preparation in one place.", "Suivez la préparation de chaque opérateur au même endroit.")}</p>
          </div>
        </section>

        <section id="faq" className="homepage-section homepage-faq-section" aria-labelledby="homepage-faq-title">
          <div className="homepage-section-heading"><span className="homepage-kicker">{t("Before you start", "Avant de commencer")}</span><h2 id="homepage-faq-title">{t("A few useful answers.", "Quelques réponses utiles.")}</h2></div>
          <div className="homepage-faq-list">
            <FaqItem question={t("Can I try a course before I buy?", "Puis-je essayer un cours avant d'acheter?")} answer={t("Yes. Paid operator courses include a free practice preview without an account or credit card. Ontario 309A practice and mock exams are free.", "Oui. Les cours payants pour opérateurs comprennent un aperçu de pratique gratuit, sans compte ni carte de crédit. La pratique et les examens blancs 309A de l'Ontario sont gratuits.")} />
            <FaqItem question={t("How does course access work?", "Comment fonctionne l'accès aux cours?")} answer={t("For paid operator courses, an Individual Exam Pass provides 12 months of access to one selected course from successful payment, or access can come through an assigned team licence. Ontario 309A practice and mock exams are free.", "Pour les cours payants, un accès individuel donne 12 mois d'accès à un cours choisi à partir du paiement, ou l'accès peut venir d'une licence d'équipe attribuée. La pratique et les examens blancs 309A de l'Ontario sont gratuits.")} />
            <FaqItem question={t("Do the questions match the real exam?", "Les questions correspondent-elles au vrai examen?")} answer={t("The question banks are designed around relevant exam blueprints and reviewed through Echelon's content-quality process. Echelon is an independent preparation provider; confirm current requirements with your certifying authority.", "Les banques de questions sont conçues selon les plans d'examen pertinents. Echelon est un fournisseur de préparation indépendant; confirmez les exigences actuelles auprès de votre organisme de certification. Au Québec, c'est le ministère du Travail, de l'Emploi et de la Solidarité sociale.")} />
            <FaqItem question={t("What is included in a course?", "Qu'est-ce qui est inclus dans un cours?")} answer={t("Echelon brings together practice questions with explanations, AI tutoring, timed mock exams, flashcards, study notes, formulas and progress tracking. Interactive learning games add another way to practise. Open your course to see its available tools; Ontario 309A currently offers free practice and mock exams. Continuing education courses offer separate self-paced non-credit pilot learning and do not award approved CEUs or regulatory recognition. The pricing page confirms paid-course inclusions and access before checkout.", "Echelon réunit des questions de pratique expliquées, le Tuteur IA, des examens blancs chronométrés, des cartes mémoire et le suivi de progression. Ouvrez votre cours pour voir ses outils. Les cours du Québec sont en français; les autres cours sont en anglais. La formation continue est offerte en anglais, sans UEC approuvées ni reconnaissance réglementaire.")} />
            <FaqItem question={t("Can I get a refund?", "Puis-je obtenir un remboursement?")} answer={t(`${INDIVIDUAL_REFUND_SUMMARY} Email ${REFUND_CONTACT_EMAIL} with your purchase email and Stripe receipt.`, `Consultez notre politique de remboursement. Écrivez à ${REFUND_CONTACT_EMAIL} avec le courriel utilisé pour l'achat et votre reçu Stripe.`)} />
          </div>
        </section>

        <BlogPreviewSection />
        <ContactSection />
      </main>

      <footer className="homepage-footer">
        <div className="homepage-footer-main">
          <div className="homepage-footer-brand"><img className="homepage-footer-logo" src={ECHELON_LOGO_URL} alt={t("Echelon Institute logo", "Logo Echelon Institute")} /><div><strong>Echelon Institute</strong><p>{t("AI-powered exam preparation, interactive learning and continuing education for the skilled-trades workforce, starting with water and wastewater.", "Préparation aux examens propulsée par l'IA, apprentissage interactif et formation continue pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées.")}</p></div></div>
          <div className="homepage-footer-links">
            <div><strong>{t("Explore", "Explorer")}</strong><Link href="/#find-course">{t("Find your course", "Trouver mon cours")}</Link><Link href="/continuing-education">{t("Continuing education", "Formation continue")}</Link><Link href="/guides">{t("Study guides", "Guides d'étude")}</Link><Link href="/formulas">{t("Formula library", "Formules")}</Link></div>
            <div><strong>{t("Teams", "Équipes")}</strong><Link href="/teams">{t("Team training", "Formation d'équipe")}</Link><Link href="/partnerships">{t("Partnerships", "Partenariats")}</Link><Link href="/jobs">{t("Jobs", "Emplois")}</Link></div>
            <div><strong>{t("Support", "Aide")}</strong><Link href="/about">{t("About Echelon", "À propos d'Echelon")}</Link><Link href="/refund">{t("Refund policy", "Politique de remboursement")}</Link><Link href="/privacy">{t("Privacy", "Confidentialité")}</Link><Link href="/terms">{t("Terms", "Conditions")}</Link></div>
          </div>
        </div>
        <div className="homepage-footer-bottom"><span>© {new Date().getFullYear()} Echelon Institute. {t("All rights reserved.", "Tous droits réservés.")}</span></div>
      </footer>
    </div>
  );
}
