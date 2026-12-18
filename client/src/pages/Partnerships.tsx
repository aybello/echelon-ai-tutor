import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight,
  CircleCheck, CirclePlay, Factory, GraduationCap, Mail, Users, Wrench,
} from "lucide-react";
import { partnershipInquirySchema, type PartnershipInquiryInput } from "@shared/partnershipInquiry";
import { useAuth } from "@/_core/hooks/useAuth";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import TrainingShowcase from "@/components/TrainingShowcase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { partnershipInventory } from "@/lib/partnershipInventory";
import { TRAINING_EXAMPLES } from "@/lib/trainingExamples";
import "@/styles/Partnerships.css";

type PartnerType = PartnershipInquiryInput["partnershipType"];

type Inventory = ReturnType<typeof partnershipInventory>;

function Introduction({ inventory }: { inventory: Inventory }) {
  const t = useT();
  const facts = [
    {
      stat: inventory.questions.toLocaleString(t("en-CA", "fr-CA")),
      label: inventory.live
        ? t("Operator practice questions across Canada and the US", "Questions d’exercice au Canada et aux États-Unis")
        : t("Operator practice questions in December 2026", "Questions d’exercice en décembre 2026"),
    },
    { stat: "5–500", label: t("Operator licences per team order", "Licences par commande d’équipe") },
    { stat: String(TRAINING_EXAMPLES.length), label: t("Narrated 3D training examples", "Exemples de formation 3D commentés") },
  ];
  return (
    <header className="partners-wrap partners-intro">
      <div className="partners-hero">
        <div>
          <p className="partners-label">{t("Partnerships", "Partenariats")}</p>
          <h1>{t("Bring your plant into the classroom.", "Faites entrer votre usine en classe.")}</h1>
          <p>{t("Help water and wastewater operators prepare for certification with group study tools, or turn your own equipment into a narrated 3D walkthrough.",
            "Aidez les opérateurs en eau potable et en eaux usées à préparer leurs examens en groupe ou créez une visite 3D commentée de vos équipements.")}</p>
          <div className="partners-actions">
            <a className="partners-button" href="#contact">
              {t("Discuss a project", "Parlons de votre projet")}<ArrowRight aria-hidden="true" />
            </a>
            <a className="partners-link" href="#training-examples">
              <CirclePlay aria-hidden="true" />{t("Watch examples", "Voir les vidéos")}
            </a>
          </div>
        </div>
        <img src="/images/partnerships-plant.webp" width="1536" height="1024" fetchPriority="high"
          alt={t("Illustration of a treatment plant with a circular clarifier, filter beds and a cutaway pump room.",
            "Illustration d’une usine de traitement avec un décanteur circulaire, des filtres et une salle de pompage en coupe.")} />
      </div>
      <ul className="partners-facts">
        {facts.map(({ stat, label }) => (
          <li key={label}><strong>{stat}</strong><span>{label}</span></li>
        ))}
      </ul>
    </header>
  );
}

function PartnerOptions({ onChoose }: { onChoose: (type: PartnerType) => void }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const options = [
    {
      type: "Municipal Utility", icon: Factory,
      label: t("Utilities", "Services d’eau"),
      title: t("Prepare a crew for its next exam", "Préparez votre équipe au prochain examen"),
      example: t("A utility can give new hires practice for their first operator exam while experienced staff prepare for a higher class.",
        "Un service d’eau peut aider ses recrues à préparer leur premier examen pendant que les opérateurs expérimentés visent une classe supérieure."),
      tools: [
        t("Assign licences and invite operators by email.", "Attribuez les licences et invitez vos opérateurs par courriel."),
        t("Follow study progress in the manager dashboard.", "Suivez les progrès dans le tableau de bord du gestionnaire."),
      ],
      action: t("Discuss team training", "Parler de formation d’équipe"),
      href: "/municipal-solutions", link: t("Municipal solutions", "Solutions municipales"),
    },
    {
      type: "Training Provider", icon: BookOpen,
      label: t("Training providers", "Organismes de formation"),
      title: t("Give learners practice between classes", "Proposez des exercices entre les cours"),
      example: t("After a lesson on chlorine dosing, learners can try a calculation on their own and ask the AI tutor to explain each step.",
        "Après un cours sur le dosage du chlore, vos participants peuvent effectuer un calcul et demander au tuteur IA d’expliquer chaque étape."),
      tools: [
        t("Match practice questions to the topics you teach.", "Choisissez des exercices adaptés aux thèmes de vos cours."),
        t("Discuss co-branding or integration with your learning platform.", "Étudiez les options de marque partagée ou d’intégration à votre plateforme."),
      ],
      action: t("Discuss a course", "Parler de votre cours"),
      href: "/formulas", link: t("Formula library", "Répertoire de formules"),
    },
    {
      type: "College or University", icon: GraduationCap,
      label: t("Colleges and universities", "Cégeps et universités"),
      title: t("Connect a lesson to a working plant", "Reliez la théorie au fonctionnement d’une usine"),
      example: t("Before a site visit, students can trace the path of water through a clarifier and identify where operators collect settled solids.",
        "Avant une visite, les étudiants peuvent suivre le trajet de l’eau dans un décanteur et repérer où les opérateurs récupèrent les boues."),
      tools: [
        t("Use equipment cutaways to introduce a lab.", "Présentez un travail pratique à l’aide de vues en coupe."),
        t("Plan group access around your curriculum and term dates.", "Planifiez l’accès selon votre programme et les dates de la session."),
      ],
      action: t("Discuss student access", "Parler d’accès étudiant"),
      href: "/equipment-lab#clarifier", link: t("Explore the Equipment Lab", "Explorer le labo en anglais"),
    },
    {
      type: "Industry Association", icon: Users,
      label: t("Industry associations", "Associations professionnelles"),
      title: t("Offer exam practice to your members", "Aidez vos membres à préparer leurs examens"),
      example: t("An association can bring together operators preparing for the same certification, even when they work in different communities.",
        "Une association peut réunir des opérateurs qui préparent la même certification dans plusieurs collectivités."),
      tools: [
        t("Identify the exams and regions your members need.", "Précisez les examens et les régions qui concernent vos membres."),
        t("Discuss member pricing and a shared start date.", "Discutez d’un tarif pour les membres et d’une date de début commune."),
      ],
      action: t("Discuss member access", "Parler d’accès pour vos membres"),
      href: "/career", link: t("Operator career map", "Parcours de carrière"),
    },
    {
      type: "Other", icon: Wrench,
      label: t("Equipment manufacturers", "Fabricants d’équipement"),
      title: t("Show what happens inside a machine", "Montrez l’intérieur d’une machine"),
      example: t("A cutaway of a dewatering centrifuge can show operators how the bowl and scroll separate solids from liquid.",
        "Une vue en coupe d’une centrifugeuse permet de montrer comment le bol et la vis séparent les solides du liquide."),
      tools: [
        t("Choose the parts or assembly steps to illustrate.", "Choisissez les pièces ou les étapes d’assemblage à illustrer."),
        t("Plan a narrated demonstration for operators or customers.", "Planifiez une démonstration commentée pour les opérateurs ou les clients."),
      ],
      action: t("Discuss a 3D model", "Parler d’un modèle 3D"),
      href: "#training-examples", link: t("Watch examples", "Voir les vidéos"),
    },
  ] as const;
  const option = options[index];

  return (
    <section className="partners-options" aria-labelledby="partners-options-title">
      <div className="partners-wrap">
        <div className="partners-heading">
          <h2 id="partners-options-title">{t("How we can work together", "Comment collaborer avec nous")}</h2>
          <Link className="partners-link" href="/teams">
            {t("View team pricing", "Voir les tarifs d’équipe")}<ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <div className="partners-choices">
          <div role="group" aria-label={t("Choose your organization", "Choisissez votre organisation")}>
            {options.map(({ type, label, icon: Icon }, i) => (
              <button key={type} type="button" aria-pressed={i === index} aria-controls="partner-example"
                onClick={() => setIndex(i)}>
                <Icon aria-hidden="true" />{label}<ChevronRight aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="partners-example" id="partner-example">
            <div aria-live="polite" aria-atomic="true">
              <h3>{option.title}</h3>
              <p>{option.example}</p>
              <ul>{option.tools.map(point => <li key={point}><Check aria-hidden="true" />{point}</li>)}</ul>
            </div>
            <div className="partners-actions">
              <a href="#contact" className="partners-button" onClick={() => onChoose(option.type)}>
                {option.action}<ArrowRight aria-hidden="true" />
              </a>
              {option.href.startsWith("#") ? (
                <a className="partners-link" href={option.href}>{option.link}<CirclePlay aria-hidden="true" /></a>
              ) : (
                <Link className="partners-link" href={option.href}>{option.link}<ArrowUpRight aria-hidden="true" /></Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function InquiryGuide({ inventory }: { inventory: Inventory }) {
  const t = useT();
  const count = (value: number) => value.toLocaleString(t("en-CA", "fr-CA"));
  return (
    <div className="partners-guide">
      <div>
        <p className="partners-label">{t("Get in touch", "Nous joindre")}</p>
        <h2 id="partners-contact-title">{t("Tell us what you’re planning", "Parlez-nous de votre projet")}</h2>
        <p>{t("Tell us who you’re training, what they need to learn and when you’d like to start. We’ll reply by email within one business day.",
          "Précisez à qui s’adresse la formation, les objectifs et la date de début souhaitée. Nous vous répondrons par courriel dans un délai d’un jour ouvrable.")}</p>
        <a className="partners-link" href="mailto:abello@echeloninstitute.ca">
          <Mail aria-hidden="true" />abello@echeloninstitute.ca
        </a>
      </div>
      <div className="partners-questions">
        <details>
          <summary>{t("How does team pricing work?", "Comment fonctionnent les tarifs d’équipe ?")}<ChevronDown aria-hidden="true" /></summary>
          <p>{t("Order 5 to 500 operator licences. Volume discounts start with the 10th licence and apply only to licences in each discount band.",
            "Commandez de 5 à 500 licences. Les rabais commencent à la 10e licence et s’appliquent uniquement aux licences de chaque tranche.")}{" "}
            <Link href="/teams">{t("Calculate your price", "Calculer votre tarif")}</Link>
          </p>
        </details>
        <details>
          <summary>{t("What does the question count include?", "Que comprend le total des questions ?")}<ChevronDown aria-hidden="true" /></summary>
          <p>
            {!inventory.live && t("Snapshot from December 18, 2026. ", "Données du 18 décembre 2026. ")}
            {t(`The ${count(inventory.banks)} operator exam banks include ${count(inventory.canada)} questions for Canada and ${count(inventory.us)} for the US. Each bank counts once. Your team’s access depends on the courses you choose.`,
              `Les ${count(inventory.banks)} banques de préparation aux examens d’opérateur regroupent ${count(inventory.canada)} questions pour le Canada et ${count(inventory.us)} pour les États-Unis. Chaque banque compte une seule fois. Les cours choisis déterminent l’accès de votre équipe.`)}
          </p>
        </details>
        <details>
          <summary>{t("What do you need for a 3D project?", "Que faut-il pour un projet 3D ?")}<ChevronDown aria-hidden="true" /></summary>
          <p>{t("Describe the machine or process and one task you want to explain. A short description is enough to start. Keep sensitive plant details and drawings out of this form.",
            "Décrivez la machine ou le procédé et une tâche à expliquer. Une courte description suffit. Évitez les plans et les renseignements sensibles sur votre installation.")}</p>
        </details>
        <details>
          <summary>{t("Does Echelon certify operators?", "Echelon délivre-t-il des certificats d’opérateur ?")}<ChevronDown aria-hidden="true" /></summary>
          <p>{t("Echelon provides independent exam preparation. Your certifying authority sets the requirements and issues operator credentials.",
            "Echelon propose une préparation indépendante aux examens. Votre organisme de certification fixe les exigences et délivre les certificats.")}</p>
        </details>
      </div>
    </div>
  );
}

const emptyForm = { name: "", organization: "", email: "", message: "" };
type Field = keyof typeof emptyForm;
type SubmitError = "invalid" | "retry" | "conflict" | null;

export default function Partnerships() {
  const t = useT();
  const { isAuthenticated } = useAuth({ lazy: true });
  usePageMeta({
    title: t("Operator Training Partnerships | Echelon Institute", "Partenariats en formation des opérateurs | Echelon Institute"),
    description: t("Plan group exam preparation or a custom 3D training walkthrough for water and wastewater operators. Explore examples, team pricing and partnership options.",
      "Préparez vos opérateurs aux examens en groupe ou créez une visite 3D sur mesure. Découvrez les exemples de formation et les tarifs d’équipe."),
    path: "/partnerships",
  });

  const catalogue = trpc.stripe.getCommercialAvailability.useQuery(undefined, { staleTime: 60_000 });
  const inventory = partnershipInventory(catalogue.data?.products);
  const [form, setForm] = useState(emptyForm);
  const [type, setType] = useState<PartnerType>("");
  const [website, setWebsite] = useState("");
  const [invalid, setInvalid] = useState<Field[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError>(null);
  const submittingRef = useRef(false);
  const inquiryRef = useRef<PartnershipInquiryInput | null>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const sendInquiry = trpc.contact.partnership.useMutation();
  const locked = submitting || submitError === "retry";
  const errors = {
    name: t("Enter your name.", "Indiquez votre nom."),
    organization: t("Enter your organization.", "Indiquez votre organisation."),
    email: t("Enter a valid email address.", "Indiquez une adresse courriel valide."),
    message: t("Write at least 10 characters.", "Rédigez un message d’au moins 10 caractères."),
  };

  useEffect(() => {
    // The homepage and navigation can link here before this route finishes loading.
    const id = window.location.hash.slice(1);
    if (id === "contact" || id === "training-examples") document.getElementById(id)?.scrollIntoView();
  }, []);
  useEffect(() => {
    if (submitted) receiptRef.current?.focus();
  }, [submitted]);

  function field(name: Field) {
    return {
      id: "partner-" + name,
      name,
      value: form[name],
      required: true,
      "aria-invalid": invalid.includes(name),
      "aria-describedby": invalid.includes(name) ? "error-" + name : name === "message" ? "partner-length" : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm({ ...form, [name]: event.target.value });
        setInvalid(invalid.filter(key => key !== name));
        setSubmitError(null);
      },
    };
  }
  function fieldError(name: Field) {
    return invalid.includes(name) && <span className="partners-error" id={"error-" + name}>{errors[name]}</span>;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitError(null);
    try {
      // Reuse the exact payload and receipt key when a response may have been lost.
      if (!inquiryRef.current) {
        const result = partnershipInquirySchema.safeParse({
          requestKey: crypto.randomUUID(), name: form.name.trim(), organization: form.organization.trim(),
          email: form.email.trim(), partnershipType: type, message: form.message.trim(), website,
        });
        if (!result.success) {
          const fields = (Object.keys(emptyForm) as Field[]).filter(name =>
            result.error.issues.some(issue => issue.path[0] === name));
          setInvalid(fields);
          if (fields.length) document.getElementById("partner-" + fields[0])?.focus();
          else setSubmitError("invalid");
          return;
        }
        inquiryRef.current = result.data;
      }
      setSubmitting(true);
      await sendInquiry.mutateAsync(inquiryRef.current);
      setSubmitted(true);
    } catch (error) {
      const code = (error as { data?: { code?: string } }).data?.code;
      if (code === "BAD_REQUEST" || code === "CONFLICT" || !inquiryRef.current) {
        inquiryRef.current = null;
        setSubmitError(code === "CONFLICT" ? "conflict" : "invalid");
      } else {
        setSubmitError("retry");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      <LandingNav isAuthenticated={isAuthenticated} currentPath="/partnerships" />
      <main className="partners-page">
        <Introduction inventory={inventory} />
        <PartnerOptions onChoose={choice => { if (!locked && !submitted) setType(choice); }} />
        <TrainingShowcase playlist />

        <section id="contact" className="partners-contact" tabIndex={-1} aria-labelledby="partners-contact-title">
          <div className="partners-wrap public-redesign-partnerships">
            <InquiryGuide inventory={inventory} />
            {submitted ? (
              <div ref={receiptRef} tabIndex={-1} role="status" className="partners-receipt">
                <CircleCheck aria-hidden="true" />
                <h3>{t("Inquiry received", "Demande reçue")}</h3>
                <p>{t("We’ve saved your request. Our team will review it and follow up at the email address you provided.",
                  "Nous avons enregistré votre demande. Notre équipe l’examinera et vous répondra à l’adresse courriel indiquée.")}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
                <fieldset disabled={locked}>
                  <legend className="sr-only">{t("Partnership inquiry", "Demande de partenariat")}</legend>
                  <label hidden aria-hidden="true">
                    Website <input name="website" value={website} onChange={e => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
                  </label>
                  <div className="partners-fields">
                    <div>
                      <label htmlFor="partner-name">{t("Your name", "Votre nom")}</label>
                      <input {...field("name")} type="text" autoComplete="name" maxLength={100} placeholder={t("Jane Smith", "Marie Tremblay")} />
                      {fieldError("name")}
                    </div>
                    <div>
                      <label htmlFor="partner-organization">{t("Organization", "Organisation")}</label>
                      <input {...field("organization")} type="text" autoComplete="organization" maxLength={128}
                        placeholder={t("Example Municipal Utility", "Service des eaux")} />
                      {fieldError("organization")}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="partner-email">{t("Work email", "Courriel professionnel")}</label>
                    <input {...field("email")} type="email" autoComplete="email" maxLength={320} placeholder={t("name@example.com", "nom@example.com")} />
                    {fieldError("email")}
                  </div>
                  <div>
                    <label htmlFor="partner-type">{t("Organization type", "Type d’organisation")} <span>{t("(optional)", "(facultatif)")}</span></label>
                    <select id="partner-type" value={type} onChange={event => setType(event.target.value as PartnerType)}>
                      <option value="">{t("Choose an organization type", "Choisir un type d’organisation")}</option>
                      <option value="Municipal Utility">{t("Municipal utility", "Service d’eau municipal")}</option>
                      <option value="Training Provider">{t("Training provider", "Organisme de formation")}</option>
                      <option value="College or University">{t("College or university", "Cégep, collège ou université")}</option>
                      <option value="Industry Association">{t("Industry association", "Association professionnelle")}</option>
                      <option value="Other">{t("Equipment manufacturer or other", "Fabricant d’équipement ou autre")}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="partner-message">{t("What would you like to do?", "Quel est votre projet ?")}</label>
                    <textarea {...field("message")} minLength={10} maxLength={2000} rows={4}
                      placeholder={t("We have 12 operators preparing for a water treatment exam this fall…",
                        "Cet automne, 12 de nos opérateurs préparent un examen en traitement de l’eau…")} />
                    {fieldError("message")}
                    <div id="partner-length">
                      <span>{t("Minimum 10 characters", "10 caractères minimum")}</span>
                      <span>{form.message.length} / 2000</span>
                    </div>
                  </div>
                </fieldset>
                {submitError && (
                  <p className="partners-error" role="alert">
                    {submitError === "retry" ? t("We couldn’t confirm your request. Retry with the same details to avoid sending a duplicate.",
                      "Nous n’avons pas pu confirmer votre demande. Réessayez avec les mêmes renseignements pour éviter un doublon.")
                      : submitError === "conflict" ? t("This reference was already used. Check your details before sending a new inquiry.",
                        "Cette référence a déjà servi. Vérifiez vos renseignements avant d’envoyer une nouvelle demande.")
                      : t("We couldn’t accept this form. Check your details or email us directly.",
                        "Le formulaire n’a pas été accepté. Vérifiez vos renseignements ou écrivez-nous directement.")}
                  </p>
                )}
                <button className="partners-button" type="submit" disabled={submitting}>
                  {submitting ? t("Saving…", "Enregistrement…") : submitError === "retry" ? t("Retry inquiry", "Réessayer")
                    : t("Send Partnership Inquiry", "Envoyer la demande de partenariat")}
                  <ArrowRight aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
