// Echelon Institute — Partnerships Page
// For utility managers, training coordinators, and institutional partners

import { useRef, useState } from "react";
import { BarChart3, CircleCheck, CircleDollarSign, ClipboardList, Factory, GraduationCap, Handshake, Landmark, Target, Wrench } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { trpc } from "@/lib/trpc";
import type { PartnershipInquiryInput } from "@shared/partnershipInquiry";
import LandingNav from "@/components/LandingNav";
import TrainingShowcase from "@/components/TrainingShowcase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/_core/hooks/useAuth";
import { tr, useT } from "@/lib/siteLanguage";

// Built while rendering so the wording follows the site language.
const partnerTypes = () => [
  {
    icon: Factory,
    title: tr("Municipal Utilities", "Services publics municipaux"),
    link: {
      href: "/municipal-solutions",
      label: tr("Explore custom dashboards and automation", "Tableaux de bord et automatisation sur mesure"),
    },
    body: tr("Assign courses to your operators, track certification progress, and ensure your team meets regulatory requirements. Bulk seat pricing available for teams of 5 or more.", "Attribuez des cours à vos opérateurs, suivez leur progression vers la certification et assurez-vous que votre équipe respecte les exigences réglementaires. Prix de groupe offerts à partir de 5 licences."),
  },
  {
    icon: GraduationCap,
    title: tr("Training Providers", "Formateurs"),
    body: tr("Supplement your in-person or online training programs with Echelon's question banks and AI tutor. White-label and co-branded options available for established training organizations.", "Complétez vos formations en classe ou en ligne avec les banques de questions et le tuteur IA d'Echelon. Options en marque blanche ou en coimage offertes aux organismes de formation établis."),
  },
  {
    icon: Landmark,
    title: tr("Colleges & Universities", "Cégeps, collèges et universités"),
    body: tr("Integrate Echelon into environmental technology, civil engineering, or water resources programs. Student group pricing and curriculum alignment support available.", "Intégrez Echelon aux programmes de technologie de l'environnement, de génie civil ou de gestion de l'eau. Prix de groupe pour étudiants et soutien à l'arrimage aux programmes offerts."),
  },
  {
    icon: Handshake,
    title: tr("Industry Associations", "Associations professionnelles"),
    body: tr("Partner with Echelon to offer discounted access to your members. Our content is independently developed and aligned to published certification outlines across Ontario, Quebec, BC, Alberta, Saskatchewan, and Manitoba.", "Associez-vous à Echelon pour offrir un accès à prix réduit à vos membres. Notre contenu est élaboré de façon indépendante et aligné sur les plans de certification publiés au Québec, en Ontario, en Colombie-Britannique, en Alberta, en Saskatchewan et au Manitoba."),
  },
];

const benefits = () => [
  // Verified against the authoritative learner-visible bank count on 2026-10-30.
  { stat: "24,100+", label: tr("Practice questions across the course catalogue", "Questions de pratique dans l'ensemble du catalogue") },
  { stat: "6", label: tr("Provinces supported (ON, QC, BC, AB, SK, MB)", "Provinces couvertes (ON, QC, C.-B., AB, SK, MB)") },
  { stat: "4", label: tr("WPI streams (Water, Wastewater, Distribution, Collection)", "Volets WPI (eau potable, eaux usées, distribution, collecte)") },
  { stat: tr("AI", "IA"), label: tr("Tutor with confidence scoring and pattern detection", "Tuteur qui mesure la confiance et repère les tendances") },
];

export default function Partnerships() {
  const t = useT();
  usePageMeta({
    title: t("Partnerships — Echelon Institute | Utility & Institutional Partners", "Partenariats — Echelon Institute | Services publics et établissements"),
    description: t("Partner with Echelon Institute to provide AI-powered water and wastewater operator exam prep to your team, students, or members. Bulk pricing, white-label, and curriculum integration available.", "Associez-vous à Echelon Institute pour offrir à votre équipe, à vos étudiants ou à vos membres une préparation aux examens d'opérateur appuyée par l'IA. Prix de groupe, marque blanche et intégration aux programmes offerts."),
  });
  const PARTNER_TYPES = partnerTypes();
  const BENEFITS = benefits();

  const { isAuthenticated } = useAuth({ lazy: true });
  const [form, setForm] = useState({ name: "", org: "", email: "", type: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [website, setWebsite] = useState("");
  const submittingRef = useRef(false);
  const inquiryRef = useRef<PartnershipInquiryInput | null>(null);
  const sendInquiry = trpc.contact.partnership.useMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError("");
    inquiryRef.current ??= {
      requestKey: crypto.randomUUID(), name: form.name, email: form.email,
      organization: form.org, partnershipType: form.type as PartnershipInquiryInput["partnershipType"],
      message: form.message, website,
    };
    try {
      await sendInquiry.mutateAsync(inquiryRef.current);
      setSubmitted(true);
    } catch (error) {
      const invalidInput = (error as { data?: { code?: string } }).data?.code === "BAD_REQUEST";
      if (invalidInput) inquiryRef.current = null;
      setSubmitError(invalidInput ? tr("Please check your form fields. Name, organization and a message of at least 10 characters are required.", "Vérifiez les champs du formulaire. Le nom, l'organisation et un message d'au moins 10 caractères sont requis.") : tr("We could not confirm that your inquiry was saved. Retry safely below; your original form has been kept.", "Nous n'avons pas pu confirmer l'enregistrement de votre demande. Vous pouvez réessayer sans risque ci-dessous; votre formulaire a été conservé."));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="public-redesign public-redesign-partnerships" style={{ background: "#F8FAFC", minHeight: "100vh", fontFamily: "'Sora', sans-serif" }}>
      <LandingNav isAuthenticated={isAuthenticated} currentPath="/partnerships" />

      {/* Hero */}
      <section style={{
        background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)",
        padding: "80px 24px 72px",
        textAlign: "center",
      }}>
        <div style={{ maxWidth: 720, margin: "0 auto" }}>
          <div style={{
            display: "inline-block",
            background: "rgba(96,165,250,0.12)",
            border: "1px solid rgba(96,165,250,0.25)",
            borderRadius: 20,
            padding: "6px 16px",
            fontSize: 12,
            fontWeight: 700,
            color: "#60A5FA",
            letterSpacing: "0.08em",
            textTransform: "uppercase" as const,
            marginBottom: 24,
          }}>
            {t("Partnerships", "Partenariats")}
          </div>
          <h1 style={{
            fontSize: "clamp(28px, 5vw, 44px)",
            fontWeight: 900,
            color: "#FFFFFF",
            margin: "0 0 20px",
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
          }}>
            {t("Train Your Team.", "Formez votre équipe.")}<br />{t("Meet Your Compliance Goals.", "Atteignez vos objectifs de conformité.")}
          </h1>
          <p style={{
            fontSize: 17,
            color: "rgba(255,255,255,0.72)",
            lineHeight: 1.75,
            margin: "0 auto 36px",
            maxWidth: 560,
          }}>
            {t("Echelon Institute partners with utilities, training providers, colleges, and industry associations to deliver AI-powered exam prep at scale.", "Echelon Institute collabore avec des services publics, des formateurs, des établissements d'enseignement et des associations professionnelles pour offrir à grande échelle une préparation aux examens appuyée par l'IA.")}
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" as const }}>
            <a href="/teams" style={{
              background: "#3B82F6",
              color: "#fff",
              padding: "12px 28px",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 15,
              textDecoration: "none",
              display: "inline-block",
            }}>
              {t("View Team Pricing", "Voir les prix pour équipes")}
            </a>
            <a href="#contact" style={{
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              padding: "12px 28px",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: 15,
              textDecoration: "none",
              border: "1px solid rgba(255,255,255,0.2)",
              display: "inline-block",
            }}>
              {t("Contact Us", "Nous joindre")}
            </a>
          </div>
        </div>
      </section>

      <div className="partnerships-training-examples">
        <TrainingShowcase />
      </div>

      {/* Stats strip */}
      <section style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "32px 24px" }}>
        <div style={{
          maxWidth: 900,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 24,
          textAlign: "center",
        }}>
          {BENEFITS.map((b) => (
            <div key={b.label}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#1D4ED8", marginBottom: 4 }}>{b.stat}</div>
              <div style={{ fontSize: 13, color: "#64748B", lineHeight: 1.5 }}>{b.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Partner types */}
      <section style={{ padding: "72px 24px", maxWidth: 960, margin: "0 auto" }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, color: "#0F172A", margin: "0 0 12px", letterSpacing: "-0.01em" }}>
          {t("Who We Work With", "Avec qui nous travaillons")}
        </h2>
        <p style={{ fontSize: 15, color: "#64748B", margin: "0 0 40px", lineHeight: 1.7 }}>
          {t("We work with organizations across the water sector to make certification prep accessible and effective.", "Nous travaillons avec des organisations de tout le secteur de l'eau pour rendre la préparation à la certification accessible et efficace.")}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          {PARTNER_TYPES.map((p) => (
            <div key={p.title} style={{
              background: "#fff",
              border: "1px solid #E2E8F0",
              borderRadius: 16,
              padding: "28px 24px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }}>
              <div style={{ fontSize: 32, marginBottom: 14 }}><p.icon size={28} color="#1757B8" aria-hidden="true" /></div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#0F172A", marginBottom: 10 }}>{p.title}</div>
              <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.75, margin: 0 }}>{p.body}</p>
              {p.link && (
                <a href={p.link.href} className="mt-3 inline-block text-sm font-semibold text-[#1757b8] underline underline-offset-4 hover:text-[#10458f]">
                  {p.link.label}
                </a>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* What partners get */}
      <section style={{ background: "#0F172A", padding: "72px 24px" }}>
        <div style={{ maxWidth: 860, margin: "0 auto" }}>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: "#fff", margin: "0 0 12px", letterSpacing: "-0.01em" }}>
            {t("What Partners Get", "Ce que nos partenaires obtiennent")}
          </h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", margin: "0 0 40px", lineHeight: 1.7 }}>
            {t("Every partnership includes access to the full Echelon platform with dedicated support.", "Chaque partenariat comprend l'accès à toute la plateforme Echelon et un soutien dédié.")}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
            {[
              { icon: BarChart3, title: t("Team Dashboard", "Tableau de bord d'équipe"), body: t("Assign courses, track completion rates, and monitor certification readiness across your entire team.", "Attribuez des cours, suivez les taux d'achèvement et surveillez la préparation à la certification de toute votre équipe.") },
              { icon: CircleDollarSign, title: t("Bulk Seat Pricing", "Prix de groupe"), body: t("Significant discounts for teams of 5 or more. Custom pricing for large utilities and training organizations.", "Rabais importants à partir de 5 licences. Prix sur mesure pour les grands services publics et les organismes de formation.") },
              { icon: Target, title: t("Content Alignment", "Contenu aligné"), body: t("We align course content to your provincial regulatory framework and exam body requirements.", "Nous alignons le contenu des cours sur le cadre réglementaire de votre province et les exigences de l'organisme d'examen.") },
              { icon: Handshake, title: t("Dedicated Support", "Soutien dédié"), body: t("A dedicated account manager for onboarding, training, and ongoing support throughout your partnership.", "Un gestionnaire de compte dédié pour l'intégration, la formation et le soutien tout au long du partenariat.") },
              { icon: ClipboardList, title: t("Compliance Reporting", "Rapports de conformité"), body: t("Export operator progress reports for regulatory audits and internal compliance documentation.", "Exportez des rapports de progression des opérateurs pour les audits réglementaires et la documentation interne.") },
              { icon: Wrench, title: t("Custom Integration", "Intégration sur mesure"), body: t("API access and LMS integration available for established training providers and educational institutions.", "Accès API et intégration à votre plateforme d'apprentissage offerts aux formateurs établis et aux établissements d'enseignement.") },
            ].map((item) => (
              <div key={item.title} style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 14,
                padding: "22px 20px",
              }}>
                <div style={{ fontSize: 24, marginBottom: 10 }}><item.icon size={28} color="#1757B8" aria-hidden="true" /></div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#fff", marginBottom: 8 }}>{item.title}</div>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.7, margin: 0 }}>{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact form */}
      <section id="contact" style={{ padding: "72px 24px", maxWidth: 640, margin: "0 auto" }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, color: "#0F172A", margin: "0 0 12px", letterSpacing: "-0.01em" }}>
          {t("Get in Touch", "Écrivez-nous")}
        </h2>
        <p style={{ fontSize: 15, color: "#64748B", margin: "0 0 36px", lineHeight: 1.7 }}>
          {t("Tell us about your organization and what you are looking for. We will respond within one business day.", "Parlez-nous de votre organisation et de vos besoins. Nous répondons en un jour ouvrable.")}
        </p>

        {submitted ? (
          <div style={{
            background: "#F0FDF4",
            border: "1px solid #BBF7D0",
            borderRadius: 14,
            padding: "32px 28px",
            textAlign: "center",
          }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}><CircleCheck size={28} color="#1757B8" aria-hidden="true" /></div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#15803D", marginBottom: 8 }}>{t("Inquiry received", "Demande reçue")}</div>
            <p style={{ fontSize: 14, color: "#166534", margin: 0 }}>
              {t("Your inquiry has been saved for follow-up. No email application is required. Our team will review your organization and partnership request.", "Votre demande a été enregistrée pour suivi. Aucun courriel supplémentaire n'est nécessaire. Notre équipe examinera votre organisation et votre demande de partenariat.")}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-busy={submitting} style={{ display: "flex", flexDirection: "column" as const, gap: 16 }}>
            <label style={{ position: "absolute", left: -10000 }} aria-hidden="true">
              Website <input name="website" value={website} onChange={e => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
            </label>
            {submitError && <p role="alert" style={{ color: "#B91C1C", fontSize: 13, margin: 0 }}>{submitError}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
                  {t("Your Name *", "Votre nom *")}
                </label>
                <input
                  required
                  maxLength={100}
                  disabled={submitting || !!inquiryRef.current}
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t("Jane Smith", "Marie Tremblay")}
                  style={{
                    width: "100%", padding: "10px 14px", borderRadius: 8,
                    border: "1px solid #D1D5DB", fontSize: 14, outline: "none",
                    boxSizing: "border-box" as const,
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
                  {t("Organization *", "Organisation *")}
                </label>
                <input
                  required
                  maxLength={128}
                  disabled={submitting || !!inquiryRef.current}
                  type="text"
                  value={form.org}
                  onChange={(e) => setForm({ ...form, org: e.target.value })}
                  placeholder={t("Example Municipal Utility", "Service public municipal (exemple)")}
                  style={{
                    width: "100%", padding: "10px 14px", borderRadius: 8,
                    border: "1px solid #D1D5DB", fontSize: 14, outline: "none",
                    boxSizing: "border-box" as const,
                  }}
                />
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
                {t("Work Email *", "Courriel professionnel *")}
              </label>
              <input
                required
                maxLength={320}
                disabled={submitting || !!inquiryRef.current}
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder={t("your work email", "votre courriel professionnel")}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8,
                  border: "1px solid #D1D5DB", fontSize: 14, outline: "none",
                  boxSizing: "border-box" as const,
                }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
                {t("Partnership Type", "Type de partenariat")}
              </label>
              <select
                disabled={submitting || !!inquiryRef.current}
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8,
                  border: "1px solid #D1D5DB", fontSize: 14, outline: "none",
                  background: "#fff", boxSizing: "border-box" as const,
                }}
              >
                <option value="">{t("Select a type…", "Choisir un type…")}</option>
                <option value="Municipal Utility">{t("Municipal Utility", "Service public municipal")}</option>
                <option value="Training Provider">{t("Training Provider", "Formateur")}</option>
                <option value="College or University">{t("College or University", "Cégep, collège ou université")}</option>
                <option value="Industry Association">{t("Industry Association", "Association professionnelle")}</option>
                <option value="Other">{t("Other", "Autre")}</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
                {t("Message *", "Message *")}
              </label>
              <textarea
                required
                minLength={10}
                maxLength={2000}
                disabled={submitting || !!inquiryRef.current}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder={t("Tell us about your team size, certification goals, and what you are looking for in a partnership…", "Parlez-nous de la taille de votre équipe, de vos objectifs de certification et de ce que vous attendez d'un partenariat…")}
                rows={5}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8,
                  border: "1px solid #D1D5DB", fontSize: 14, outline: "none",
                  resize: "vertical" as const, boxSizing: "border-box" as const,
                }}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              style={{
                background: "#1D4ED8",
                color: "#fff",
                padding: "13px 28px",
                borderRadius: 10,
                fontWeight: 700,
                fontSize: 15,
                border: "none",
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {submitting ? t("Saving…", "Enregistrement…") : submitError ? t("Retry inquiry", "Réessayer") : t("Send Partnership Inquiry", "Envoyer la demande de partenariat")}
            </button>
            <p className="partnerships-contact-caption" style={{ fontSize: 12, color: "#9CA3AF", margin: 0, textAlign: "center" as const }}>
              {t("Or email us directly at", "Ou écrivez-nous directement à")}{" "}
              <a href="mailto:abello@echeloninstitute.ca" style={{ color: "#1D4ED8" }}>abello@echeloninstitute.ca</a>
            </p>
          </form>
        )}
      </section>

      {/* Footer */}
      <SiteFooter />
    </div>
  );
}
