/**
 * Quebec section landing page, in French.
 *
 * Built from the homepage's own sections and styles (Landing.css, the course
 * finder box, the interactive example and the footer), so it looks and works
 * like the homepage. Sections whose content exists only in English (narrated
 * plant videos, the English review and blog articles) are left out rather
 * than shown in English on a French page.
 */
import { useEffect, useId, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { ArrowRight, BookOpen, Check, ClipboardCheck, GraduationCap, Layers, MessageSquareText } from "lucide-react";
import LandingNav from "@/components/LandingNav";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import HomepageProductDemo from "@/components/HomepageProductDemo";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import QcCoursePurchase from "@/components/QcCoursePurchase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { QUEBEC_PRACTICE_BANKS, QUEBEC_OFFICIAL_EXAM } from "@shared/quebecBanks";
import { getCourseByKey } from "@shared/courseRegistry";
import { CEU_COURSES } from "@shared/ceuCourses";
import { getQuebecProductByKey } from "@shared/products";
import "./Landing.css";
import "@/components/HomepageCourseDiscovery.css";
import "@/components/StudyWorkspace.css";

const MINISTRY = "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/certifications-domaine-eau-potable";

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="homepage-faq-item">
      <h3><button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>
        <span>{question}</span><span aria-hidden="true" className={open ? "is-open" : ""}>+</span>
      </button></h3>
      {open && <p>{answer}</p>}
    </article>
  );
}

/** Same box as the homepage's "Find your course", for the Quebec certificates. */
function QuebecCourseFinder() {
  const id = useId();
  // "Débloquer" and "Tarifs" links arrive as /quebec#achat-<course>, which
  // opens the finder on that course with its buy box showing.
  const [courseKey, setCourseKey] = useState(() => {
    const fromHash = typeof window === "undefined" ? "" : window.location.hash.replace(/^#achat-/, "");
    return QUEBEC_PRACTICE_BANKS.some(item => item.courseKey === fromHash) ? fromHash : "";
  });
  useEffect(() => {
    if (courseKey && window.location.hash === `#achat-${courseKey}`) document.getElementById(`achat-${courseKey}`)?.scrollIntoView({ block: "center" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bank = QUEBEC_PRACTICE_BANKS.find(item => item.courseKey === courseKey);
  const course = bank ? getCourseByKey(bank.courseKey) : undefined;
  const exam = bank ? QUEBEC_OFFICIAL_EXAM[bank.courseKey] : undefined;
  return (
    <div className="homepage-course-discovery">
      <h2 className="homepage-course-discovery__title">Trouvez votre cours</h2>
      <p className="homepage-course-discovery__intro">Choisissez le certificat que vous préparez. Chaque banque compte {QUEBEC_PRACTICE_BANKS[0].count} questions de pratique en français, avec solutions expliquées.</p>
      <div className="homepage-course-discovery__panel">
        <section className="course-finder" aria-labelledby={`${id}-title`}>
          <h3 id={`${id}-title`} className="sr-only">Trouvez votre cours</h3>
          <div className="course-finder-fields">
            <label htmlFor={`${id}-region`}><span>1. Province</span>
              <select id={`${id}-region`} value="qc" disabled><option value="qc">Québec</option></select></label>
            <label htmlFor={`${id}-system`}><span>2. Domaine</span>
              <select id={`${id}-system`} value="eau" disabled><option value="eau">Eau potable</option></select></label>
            <label htmlFor={`${id}-course`}><span>3. Certificat</span>
              <select id={`${id}-course`} value={courseKey} onChange={event => setCourseKey(event.target.value)}>
                <option value="">Choisissez votre certificat</option>
                {QUEBEC_PRACTICE_BANKS.map(item => <option key={item.courseKey} value={item.courseKey}>{item.label}</option>)}
              </select></label>
          </div>
          <div className="course-finder-result" aria-live="polite">
            {bank && course?.isActive && exam ? <>
              <div><strong><BookOpen size={17} /> {bank.label}</strong>
                <p>Examen officiel : {exam.minQuestions} à {exam.maxQuestions} questions · {exam.durationHours} heures · note de passage {Math.round(exam.passMark * 100)} %</p></div>
              <a className="workspace-primary" href={course.quizPath}>Essayer ce cours <ArrowRight size={17} /></a>
            </> : <p>Choisissez votre certificat pour ouvrir le bon cours. Vous pouvez essayer des questions gratuitement avant d'acheter.</p>}
          </div>
          {bank && course?.isActive && <div id={`achat-${bank.courseKey}`}><QcCoursePurchase courseKey={bank.courseKey} /></div>}
        </section>
      </div>
      <div className="homepage-course-discovery__team"><a href="/teams">Vous formez une équipe?</a></div>
    </div>
  );
}

function ContactSection() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [fieldErrors, setFieldErrors] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const sendContact = trpc.contact.send.useMutation({
    onSuccess: () => setSubmitted(true),
    onError: () => setError("Nous n'avons pas pu envoyer ce message. Veuillez réessayer."),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    const nextErrors = {
      name: form.name.trim() ? "" : "Entrez votre nom.",
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? "" : "Entrez une adresse courriel valide.",
      subject: form.subject ? "" : "Choisissez un sujet.",
      message: form.message.trim().length >= 10 ? "" : "Entrez au moins 10 caractères pour que nous puissions vous aider.",
    };
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    sendContact.mutate(form);
  };
  const updateField = (field: keyof typeof form, value: string) => {
    setForm(current => ({ ...current, [field]: value }));
    setFieldErrors(current => ({ ...current, [field]: "" }));
  };
  return (
    <section id="contact" className="homepage-section homepage-contact-section" aria-labelledby="qc-contact-title">
      <div className="homepage-contact-copy">
        <span className="homepage-kicker">Parlez à Echelon</span>
        <h2 id="qc-contact-title">Des questions sur votre cours ou votre équipe?</h2>
        <p>Obtenez de l'aide pour un parcours de certification, l'accès à un cours ou la formation d'une équipe. Nous répondons en un jour ouvrable.</p>
        <a href="mailto:abello@echeloninstitute.ca" className="homepage-text-link">abello@echeloninstitute.ca <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
      <div className="homepage-contact-card">
        {submitted ? (
          <div className="homepage-contact-success"><Check size={25} aria-hidden="true" /><h3>Message reçu</h3><p>Merci. Nous vous répondrons en un jour ouvrable.</p><button type="button" onClick={() => { setSubmitted(false); setForm({ name: "", email: "", subject: "", message: "" }); }}>Envoyer un autre message</button></div>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="homepage-contact-row">
              <label>Nom<input value={form.name} onChange={event => updateField("name", event.target.value)} autoComplete="name" aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "qc-contact-name-error" : undefined} />{fieldErrors.name && <span id="qc-contact-name-error" className="homepage-field-error">{fieldErrors.name}</span>}</label>
              <label>Courriel<input value={form.email} onChange={event => updateField("email", event.target.value)} type="email" autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "qc-contact-email-error" : undefined} />{fieldErrors.email && <span id="qc-contact-email-error" className="homepage-field-error">{fieldErrors.email}</span>}</label>
            </div>
            {/* Topic values stay in English so every message lands in the same inbox categories. */}
            <label>Comment pouvons-nous vous aider?<select value={form.subject} onChange={event => updateField("subject", event.target.value)} aria-invalid={Boolean(fieldErrors.subject)} aria-describedby={fieldErrors.subject ? "qc-contact-subject-error" : undefined}><option value="">Choisissez un sujet</option><option value="Course Question">Question sur un cours</option><option value="Certification Help">Aide sur la certification</option><option value="Technical Support">Soutien technique</option><option value="Billing & Payments">Facturation et paiements</option><option value="Partnership Inquiry">Demande de partenariat</option><option value="Other">Autre</option></select>{fieldErrors.subject && <span id="qc-contact-subject-error" className="homepage-field-error">{fieldErrors.subject}</span>}</label>
            <label>Message <small>Au moins 10 caractères</small><textarea value={form.message} onChange={event => updateField("message", event.target.value)} rows={4} aria-invalid={Boolean(fieldErrors.message)} aria-describedby={fieldErrors.message ? "qc-contact-message-error" : undefined} />{fieldErrors.message && <span id="qc-contact-message-error" className="homepage-field-error">{fieldErrors.message}</span>}</label>
            {error && <p role="alert" className="homepage-contact-error">{error}</p>}
            <button type="submit" className="homepage-primary-button" disabled={sendContact.isPending}>{sendContact.isPending ? "Envoi…" : "Envoyer le message"}<ArrowRight size={17} aria-hidden="true" /></button>
          </form>
        )}
      </div>
    </section>
  );
}

export default function QuebecLanding() {
  const anyLive = QUEBEC_PRACTICE_BANKS.some(bank => getCourseByKey(bank.courseKey)?.isActive);
  const firstCourse = getCourseByKey(QUEBEC_PRACTICE_BANKS[0].courseKey);
  const product = getQuebecProductByKey(QUEBEC_PRACTICE_BANKS[0].courseKey);
  const price = product ? new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" }).format(product.priceCAD / 100) : "";
  const { isAuthenticated } = useAuth({ lazy: true });
  usePageMeta({
    title: "Préparation aux examens des opérateurs en eau potable du Québec",
    description: "Questions de pratique en français pour les certificats de qualification des opérateurs en eau potable du Québec : préposé à l'aqueduc (OPA) et réseau de distribution (ORD).",
    locale: "fr",
    noindex: !anyLive,
  });

  return (
    <div className="echelon-homepage" lang="fr">
      <LandingNav
        isAuthenticated={isAuthenticated}
        currentPath="/quebec"
        rightSlot={<a className="homepage-get-started" href="#qc-certificats">Commencer <ArrowRight size={14} aria-hidden="true" /></a>}
      />
      <main>
        <section className="homepage-hero" aria-labelledby="qc-hero-title">
          <div className="homepage-hero-copy">
            <div className="course-path-hero">
              <span className="homepage-kicker">Préparation aux examens du Québec, en français</span>
              <h1 id="qc-hero-title" className="landing-hero-reveal landing-hero-reveal-1">
                Apprenez la matière. <span>Réussissez votre examen.</span>
              </h1>
              <p className="course-path-intro landing-hero-reveal landing-hero-reveal-2">
                Questions de pratique en français, examens blancs chronométrés, cartes mémoire et Tuteur IA pour les certificats de qualification des opérateurs en eau potable du Québec.
              </p>
              <div className="homepage-hero-actions">
                <a className="homepage-primary-button" href="#qc-certificats">Trouver mon cours <ArrowRight size={18} aria-hidden="true" /></a>
                <Link href="/teams" className="homepage-secondary-button">Former votre équipe <ArrowRight size={17} aria-hidden="true" /></Link>
              </div>
              <p className="homepage-hero-note">Pour votre prochain examen. Pour les compétences qui suivent.</p>
            </div>
          </div>
          <div className="homepage-hero-visual">
            <HomepageProductDemo locale="fr" />
          </div>
        </section>

        <TrustedOrganizations heading="Utilisé par des opérateurs de" label="Organisations clientes" />

        <section id="courses" className="homepage-finder-section" aria-label="Trouvez votre cours de certification">
          <span id="qc-certificats" className="homepage-anchor-target" aria-hidden="true" />
          <QuebecCourseFinder />
        </section>

        <section id="tools" className="homepage-section homepage-tools-section" aria-labelledby="qc-tools-title">
          <div className="homepage-section-heading homepage-section-heading-left">
            <span className="homepage-kicker">Plus qu'une banque de questions</span>
            <h2 id="qc-tools-title">Comprenez-le. Pratiquez-le. Mettez-le à l'épreuve.</h2>
            <p>Un seul parcours, de la notion qui ne passe pas jusqu'à la question que vous réussissez seul.</p>
          </div>
          <div className="homepage-learning-stages">
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><MessageSquareText size={24} aria-hidden="true" /><span>01 / Comprendre</span></div>
              <h3>Dépassez ce qui vous bloque.</h3>
              <p>Posez vos questions au Tuteur IA. Décomposez les calculs avec des solutions détaillées, puis revoyez les notions.</p>
              <ul><li>Explications de l'IA que vous pouvez questionner</li><li>Calculs expliqués étape par étape</li><li>Solutions détaillées pour chaque question</li></ul>
              <a href="#qc-certificats" className="homepage-text-link">Trouver mon espace d'étude <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
            <article className="homepage-learning-stage homepage-learning-stage-featured">
              <div className="homepage-stage-top"><Layers size={24} aria-hidden="true" /><span>02 / Mémoriser</span></div>
              <h3>Retenez l'essentiel.</h3>
              <p>Les cartes mémoire reprennent les notions de chaque module de l'examen, pour réviser en quelques minutes, où que vous soyez.</p>
              <ul><li>Cartes mémoire par module</li><li>Révision rapide sur téléphone</li><li>Progression enregistrée</li></ul>
              {firstCourse?.flashcardPath && <a href={firstCourse.flashcardPath} className="homepage-text-link">Voir les cartes mémoire OPA <ArrowRight size={16} aria-hidden="true" /></a>}
            </article>
            <article className="homepage-learning-stage">
              <div className="homepage-stage-top"><ClipboardCheck size={24} aria-hidden="true" /><span>03 / Répéter l'examen</span></div>
              <h3>Trouvez vos lacunes avant l'examen.</h3>
              <p>Pratiquez avec explications, faites un examen blanc chronométré et servez-vous de vos résultats pour choisir quoi réviser.</p>
              <ul><li>Questions propres à votre certificat</li><li>Examens blancs chronométrés et révision</li><li>Résultats et suivi de progression</li></ul>
              <a href="#qc-certificats" className="homepage-text-link">Choisir ma préparation <ArrowRight size={16} aria-hidden="true" /></a>
            </article>
          </div>
          <p className="homepage-availability-note">Pour chaque certificat : questions de pratique, examen blanc, cartes mémoire et Tuteur IA. Les jeux interactifs sont offerts pour certains cours de l'Ontario, en anglais.</p>
        </section>

        <section id="continuing-education" className="homepage-section homepage-education" aria-labelledby="qc-education-title">
          <div className="homepage-education-copy">
            <span className="homepage-kicker"><GraduationCap size={17} aria-hidden="true" /> Formation continue</span>
            <h2 id="qc-education-title">Votre apprentissage ne s'arrête pas à l'examen.</h2>
            <p>{CEU_COURSES.length} cours autonomes pour opérateurs, avec leçons structurées, progression enregistrée et évaluations finales. Offerts en anglais.</p>
            <Link href="/continuing-education" className="homepage-primary-button">Voir les {CEU_COURSES.length} cours <ArrowRight size={17} aria-hidden="true" /></Link>
            <p className="homepage-education-disclosure">Offerts comme cours pilotes sans crédit. Aucune UEC approuvée, accréditation ni reconnaissance réglementaire n'est accordée.</p>
          </div>
          <div className="homepage-education-subjects" aria-label="Exemples du catalogue de formation continue">
            {CEU_COURSES.filter(course => ["ceu-basic-hydraulics", "ceu-chlorination-principles", "ceu-supervisor-essentials"].includes(course.key)).map(course => (
              <Link key={course.key} href={`/continuing-education/${course.key}`} className="homepage-education-course">
                <BookOpen size={21} aria-hidden="true" /><span><small>Apprentissage autonome · en anglais</small><strong>{course.shortTitle}</strong><span>Leçons · Progression enregistrée · Évaluation finale</span></span><ArrowRight size={18} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>

        <section id="teams" className="homepage-team-section" aria-labelledby="qc-team-title">
          <div className="homepage-team-content">
            <span className="homepage-kicker">Pour les municipalités et les employeurs</span>
            <h2 id="qc-team-title">Voyez qui pratique. Sachez où les soutenir.</h2>
            <p>Donnez à chaque opérateur un parcours structuré vers son prochain examen. Consultez les séances, les résultats et les sujets à revoir pour que les discussions de formation s'appuient sur des faits.</p>
            <div className="homepage-employer-actions"><Link href="/teams" className="homepage-primary-button">Découvrir la formation d'équipe <ArrowRight size={17} aria-hidden="true" /></Link><a href="mailto:abello@echeloninstitute.ca?subject=Formation%20d%27%C3%A9quipe%20-%20Qu%C3%A9bec" className="homepage-text-link">Nous écrire au sujet d'une équipe <ArrowRight size={16} aria-hidden="true" /></a></div>
          </div>
          <div className="homepage-team-preview" aria-label="Aperçu illustratif de la formation d'équipe">
            <div><span>Aperçu de la formation d'équipe</span><small>Aperçu illustratif</small></div>
            <dl><div><dt>Organiser</dt><dd>Attribuer les licences</dd></div><div><dt>Suivre</dt><dd>Activité de chaque opérateur</dd></div><div><dt>Soutenir</dt><dd>Résultats et sujets à revoir</dd></div></dl>
            <p><Check size={15} aria-hidden="true" /> Suivez la préparation de chaque opérateur au même endroit.</p>
          </div>
        </section>

        <section id="faq" className="homepage-section homepage-faq-section" aria-labelledby="qc-faq-title">
          <div className="homepage-section-heading"><span className="homepage-kicker">Avant de commencer</span><h2 id="qc-faq-title">Quelques réponses utiles.</h2></div>
          <div className="homepage-faq-list">
            <FaqItem question="Puis-je essayer un cours avant d'acheter?" answer="Oui. Chaque cours offre des questions de pratique gratuites, sans compte ni carte de crédit." />
            <FaqItem question="Comment fonctionne l'accès?" answer={`L'accès complet à un cours coûte ${price}, en un paiement unique, et dure 12 mois à partir du paiement.`} />
            <FaqItem question="Les questions correspondent-elles au vrai examen?" answer="Les questions sont originales et suivent la répartition des questions que le Ministère publie pour chaque examen. Ce n'est pas l'examen officiel. Échelon est un fournisseur de préparation indépendant, non affilié au Ministère." />
            <FaqItem question="Qu'est-ce qui est inclus dans un cours?" answer="Toutes les questions avec solutions expliquées, un examen blanc chronométré, des cartes mémoire, le Tuteur IA et le suivi de votre progression." />
            <FaqItem question="Où m'inscrire à l'examen officiel?" answer="Les conditions d'admissibilité, l'inscription, les droits exigibles et le renouvellement relèvent du ministère du Travail, de l'Emploi et de la Solidarité sociale. Consultez le site du Ministère." />
          </div>
          <p className="homepage-availability-note"><a href={MINISTRY} rel="noopener noreferrer">Site du Ministère : certifications dans le domaine de l'eau potable</a></p>
        </section>

        <ContactSection />
      </main>

      <footer className="homepage-footer">
        <div className="homepage-footer-main">
          <div className="homepage-footer-brand"><img className="homepage-footer-logo" src={ECHELON_LOGO_URL} alt="Logo Echelon Institute" /><div><strong>Echelon Institute</strong><p>Préparation aux examens propulsée par l'IA, apprentissage interactif et formation continue pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées.</p></div></div>
          <div className="homepage-footer-links">
            <div><strong>Explorer</strong><a href="#qc-certificats">Trouver mon cours</a><Link href="/continuing-education">Formation continue</Link><Link href="/guides">Guides d'étude</Link><Link href="/formulas">Formules</Link></div>
            <div><strong>Équipes</strong><Link href="/teams">Formation d'équipe</Link><Link href="/partnerships">Partenariats</Link><Link href="/jobs">Emplois</Link></div>
            <div><strong>Aide</strong><Link href="/about">À propos d'Echelon</Link><Link href="/refund">Politique de remboursement</Link><Link href="/privacy">Confidentialité</Link><Link href="/terms">Conditions</Link></div>
          </div>
        </div>
        <div className="homepage-footer-bottom"><span>© {new Date().getFullYear()} Echelon Institute. Tous droits réservés.</span></div>
      </footer>
    </div>
  );
}
