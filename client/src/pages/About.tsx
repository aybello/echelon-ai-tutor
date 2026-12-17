// Echelon Institute — About Page (accurate content only)

import { Link } from "wouter";
import { Brain, Target, TrendingUp } from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import LandingNav from "@/components/LandingNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatChangelogTimestamp, latestChangelogTimestamp } from "@shared/changelog";
import type { ChangelogEntry } from "../../../drizzle/schema";
import { tr, useT } from "@/lib/siteLanguage";

// Built while rendering so the wording follows the site language.
const timeline = () => [
  {
    year: "2025",
    title: tr("The Gap Identified", "Un manque constaté"),
    body: tr("Ay Bello, an Environmental Engineer (EIT) and Master of Digital Transformation and Innovation graduate from the University of Ottawa, identified a clear gap in Canada's water sector — operators were studying for some of the most technically demanding exams in the trades with resources that hadn't evolved in decades.", "Ay Bello, ingénieur en environnement (EIT) et diplômé de la maîtrise en transformation numérique et innovation de l'Université d'Ottawa, a constaté un manque évident dans le secteur de l'eau au Canada : les opérateurs préparaient certains des examens les plus techniques des métiers avec des ressources qui n'avaient pas évolué depuis des décennies."),
  },
  {
    year: tr("Early 2026", "Début 2026"),
    title: tr("Built from Scratch", "Conçu de A à Z"),
    body: tr("Using AI-assisted development, Echelon Institute was designed and built from the ground up — interactive SVG process diagrams, an adaptive practice engine, an AI tutor with confidence scoring and pattern detection, and a full career path and salary map based on real 2025 OCWA data.", "Avec un développement assisté par l'IA, Echelon Institute a été conçu et bâti de A à Z : schémas de procédés interactifs, moteur de pratique adaptatif, tuteur IA qui mesure la confiance et repère les tendances, et carte complète des carrières et des salaires fondée sur des données réelles de l'OCWA de 2025."),
  },
  {
    year: "2026",
    title: tr("Platform Launched", "Lancement de la plateforme"),
    body: tr("Echelon Institute launched publicly in Ontario with 400+ OIT practice questions, 10 study modules, interactive process diagrams for drinking water and wastewater treatment, pumping and laboratory modules, and a formula reference. It later expanded with WPI-aligned preparation for operators in British Columbia, Alberta, Saskatchewan, and Manitoba.", "Echelon Institute a été lancé en Ontario avec plus de 400 questions de pratique OIT, 10 modules d'étude, des schémas interactifs du traitement de l'eau potable et des eaux usées, des modules sur le pompage et le laboratoire, et un aide-mémoire de formules. La plateforme s'est ensuite étendue à la préparation alignée sur le WPI pour les opérateurs de la Colombie-Britannique, de l'Alberta, de la Saskatchewan et du Manitoba, puis aux cours en français pour le Québec."),
  },
];

const values = () => [
  {
    icon: Target,
    title: tr("Operator-First", "L'opérateur d'abord"),
    body: tr("Courses are organized around Ontario-specific or WPI-aligned operator topics. Echelon is an independent preparation provider, and candidates should always confirm current requirements with OWWCO, EOCP, or their applicable certifying authority.", "Les cours sont organisés selon les sujets propres à chaque autorité : Ontario, WPI ou Québec. Echelon est un fournisseur de préparation indépendant, et les candidats doivent toujours confirmer les exigences en vigueur auprès de l'organisme de certification applicable, comme l'OWWCO, l'EOCP ou le ministère de l'Emploi et de la Solidarité sociale au Québec."),
  },
  {
    icon: Brain,
    title: tr("Understand, Don't Memorize", "Comprendre plutôt que mémoriser"),
    body: tr("The AI Tutor doesn't just tell you the answer — it explains why a CT value matters, how to calculate a chlorine dose for a specific flow rate, and what O. Reg. 170/03 requires for turbidity monitoring. Understanding beats memorization every time.", "Le tuteur IA ne se contente pas de donner la réponse : il explique pourquoi la valeur CT compte, comment calculer une dose de chlore pour un débit donné et ce que la réglementation exige pour le suivi de la turbidité. Comprendre vaut toujours mieux que mémoriser."),
  },
  {
    icon: TrendingUp,
    title: tr("Career-Long Learning", "Apprendre tout au long de sa carrière"),
    body: tr("Certification is not a destination — it's a career ladder. Echelon Institute is designed to support operators from their first OIT exam through Class 4, with content that grows with your career.", "La certification n'est pas une fin en soi : c'est une échelle de carrière. Echelon Institute accompagne les opérateurs de leur premier examen jusqu'aux classes supérieures, avec un contenu qui évolue avec leur carrière."),
  },
];

function ChangelogList({ entries, isLoading, error }: {
  entries: ChangelogEntry[] | undefined;
  isLoading: boolean;
  error: { message: string } | null;
}) {
  if (isLoading) return <div style={{ textAlign: "center", padding: 40, color: "#94A3B8" }}>{tr("Loading changelog...", "Chargement de l'historique...")}</div>;
  if (error) return <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>{tr("The latest platform updates are temporarily unavailable.", "Les dernières mises à jour de la plateforme sont temporairement indisponibles.")}</div>;
  if (!entries || entries.length === 0) return <div style={{ textAlign: "center", padding: 40, color: "#64748B" }}>{tr("No platform updates have been published yet.", "Aucune mise à jour n'a encore été publiée.")}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {entries.map((item) => (
        <div key={item.id} className="about-changelog-row" style={{
          display: "flex",
          gap: 16,
          padding: "18px 22px",
          background: "#fff",
          borderRadius: 14,
          border: "1px solid #E2E8F0",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          alignItems: "flex-start",
        }}>
          <div style={{ flexShrink: 0, paddingTop: 2 }}>
            <div style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: item.badgeColor,
              marginTop: 4,
            }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                {item.date}
              </span>
              {item.badge && (
                <span style={{
                  background: item.badgeColor,
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 800,
                  padding: "2px 8px",
                  borderRadius: 20,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}>{item.badge}</span>
              )}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#0F172A", marginBottom: 4 }}>{item.title}</div>
            <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.7, margin: 0 }}>{item.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function About() {
  const t = useT();
  usePageMeta({
    title: t("About — Echelon Institute", "À propos — Echelon Institute"),
    description: t("Echelon Institute provides AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses, supported US preparation and free Ontario 309A practice and mock exams.", "Echelon Institute offre une préparation aux examens appuyée par l'IA pour les métiers spécialisés, en commençant par l'eau potable et les eaux usées. Cours canadiens, dont des cours en français pour le Québec, et préparation pour les États-Unis."),
  });
  const TIMELINE = timeline();
  const VALUES = values();

  const { isAuthenticated } = useAuth({ lazy: true });
  const changelogQuery = trpc.changelog.list.useQuery(undefined, {
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const changelogUpdatedAt = formatChangelogTimestamp(
    latestChangelogTimestamp(changelogQuery.data ?? []),
  );

  return (
    <div className="public-redesign public-redesign-about" style={{ background: "#F8FAFC", minHeight: "100vh", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        @media (max-width: 640px) {
          .about-hero { padding: 48px 16px 40px !important; }
          .about-section { padding: 48px 16px !important; }
          .about-timeline { padding-left: 24px !important; }
          .about-cta-btns { flex-direction: column !important; align-items: stretch !important; }
          .about-cta-btns a, .about-cta-btns button { width: 100% !important; box-sizing: border-box; }
          .about-changelog-row { flex-direction: column !important; gap: 8px !important; }
        }
      `}</style>

      <LandingNav isAuthenticated={isAuthenticated} currentPath="/about" />

      {/* ── HERO ── */}
      <section className="about-hero" style={{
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
            textTransform: "uppercase",
            marginBottom: 24,
          }}>
            {t("About Echelon Institute", "À propos d'Echelon Institute")}
          </div>
          <h1 style={{
            fontSize: "clamp(28px, 5vw, 44px)",
            fontWeight: 900,
            color: "#FFFFFF",
            margin: "0 0 20px",
            lineHeight: 1.15,
            letterSpacing: "-0.02em",
          }}>
            {t("Built by an Engineer", "Conçu par un ingénieur")}<br />{t("Who Knows What's Missing", "qui sait ce qui manque")}
          </h1>
          <p style={{
            fontSize: 17,
            color: "rgba(255,255,255,0.72)",
            lineHeight: 1.75,
            margin: "0 auto",
            maxWidth: 580,
          }}>
            {t("AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses and supported US preparation, plus free Ontario 309A practice and mock exams.", "Une préparation aux examens appuyée par l'IA pour les métiers spécialisés, en commençant par l'eau potable et les eaux usées. Des cours canadiens, dont des cours en français pour les certificats du Québec, et une préparation pour les États-Unis.")}
          </p>
        </div>
      </section>

      {/* ── WHY ECHELON EXISTS ── */}
      <section className="about-section" style={{ padding: "72px 24px", maxWidth: 800, margin: "0 auto" }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, color: "#0F172A", margin: "0 0 28px", letterSpacing: "-0.01em" }}>
          {t("Why Echelon Exists", "Pourquoi Echelon existe")}
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {[
            t("Water and wastewater operators work in one of the most regulated and technically demanding fields in the trades. Whether you are sitting the Ontario OIT or a WPI Class II Water Treatment exam in Iowa, the path to certification requires mastering process chemistry, hydraulics, complex dosing calculations, and a dense body of regulatory knowledge specific to your jurisdiction.", "Les opérateurs en eau potable et en eaux usées travaillent dans l'un des domaines les plus réglementés et les plus techniques des métiers. Que vous passiez l'examen OIT en Ontario, un certificat de qualification au Québec ou un examen WPI aux États-Unis, la certification exige de maîtriser la chimie des procédés, l'hydraulique, des calculs de dosage complexes et une réglementation dense propre à votre territoire."),
            t("Yet the only study resources available were dense government study manuals, expensive in-person courses built on decade-old PowerPoint slides, and generic prep apps that referenced the wrong regulations entirely. There was nothing interactive. Nothing visual. Nothing that actually showed operators how a clarifier works before asking them to answer questions about it.", "Pourtant, les seules ressources offertes étaient des manuels gouvernementaux arides, des cours en classe coûteux fondés sur de vieilles présentations, et des applications génériques qui citaient la mauvaise réglementation. Rien d'interactif. Rien de visuel. Rien qui montrait aux opérateurs comment fonctionne un décanteur avant de les interroger à ce sujet."),
            t("Echelon Institute was built to fix that. Every question is mapped to the actual exam framework — provincial for Canadian operators, WPI/ABC for US operators. Every visual module lets you see and interact with real treatment processes. The AI Tutor can explain why a CT value matters, how to calculate a chlorine dose for a specific flow rate, or what regulations require for turbidity monitoring — in plain language, with worked examples.", "Echelon Institute a été créé pour changer cela. Chaque question est rattachée au cadre réel de l'examen : provincial pour les opérateurs canadiens, WPI/ABC pour les opérateurs américains. Les modules visuels permettent de voir et de manipuler de vrais procédés de traitement. Le tuteur IA explique pourquoi la valeur CT compte, comment calculer une dose de chlore pour un débit donné ou ce que la réglementation exige pour la turbidité, en langage simple et avec des exemples résolus."),
          ].map((para, i) => (
            <p key={i} style={{
              fontSize: 16,
              color: "#334155",
              lineHeight: 1.8,
              margin: 0,
              padding: "20px 24px",
              background: "#fff",
              borderRadius: 14,
              border: "1px solid #E2E8F0",
              boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
            }}>
              {para}
            </p>
          ))}
        </div>
      </section>

      {/* ── TIMELINE ── */}
      <section className="about-section" style={{ padding: "0 24px 72px", maxWidth: 800, margin: "0 auto" }}>
        <h2 style={{ fontSize: 26, fontWeight: 800, color: "#0F172A", margin: "0 0 36px", letterSpacing: "-0.01em" }}>
          {t("How We Got Here", "Notre parcours")}
        </h2>

        <div className="about-timeline" style={{ position: "relative", paddingLeft: 32 }}>
          {/* Vertical line */}
          <div style={{
            position: "absolute",
            left: 11,
            top: 8,
            bottom: 8,
            width: 2,
            background: "linear-gradient(180deg, #1D4ED8, #1757B8)",
            borderRadius: 2,
          }} />

          {TIMELINE.map((item, i) => (
            <div key={i} style={{ position: "relative", marginBottom: i < TIMELINE.length - 1 ? 36 : 0 }}>
              {/* Dot */}
              <div style={{
                position: "absolute",
                left: -32,
                top: 6,
                width: 22,
                height: 22,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #1D4ED8, #1757B8)",
                border: "3px solid #F8FAFC",
                boxShadow: "0 0 0 2px #1D4ED8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }} />

              <div style={{
                background: "#fff",
                borderRadius: 14,
                padding: "20px 24px",
                border: "1px solid #E2E8F0",
                boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
              }}>
                <div style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#1D4ED8",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  marginBottom: 6,
                }}>
                  {item.year}
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
                  {item.title}
                </div>
                <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.75, margin: 0 }}>
                  {item.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── WHAT WE STAND FOR ── */}
      <section style={{
        background: "#0F172A",
        padding: "72px 24px",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: "#fff", margin: "0 0 12px", letterSpacing: "-0.01em" }}>
            {t("What We Stand For", "Nos valeurs")}
          </h2>
          <p style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", margin: "0 0 40px", lineHeight: 1.7 }}>
            {t("The curriculum was developed by an environmental engineer with deep knowledge of Canadian provincial regulatory frameworks — including Ontario (O. Reg. 170/03, 128/04, 129/04, OWWCO/MECP), BC (EOCP), and Alberta (EPA). Content reflects what actually appears on provincial exams and what matters in real plant operations.", "Le contenu a été élaboré par un ingénieur en environnement qui connaît bien les cadres réglementaires provinciaux, dont ceux de l'Ontario (Règl. de l'Ont. 170/03, 128/04, 129/04, OWWCO/MEPP), de la Colombie-Britannique (EOCP), de l'Alberta et du Québec (Règlement sur la qualité de l'eau potable). Il reflète ce qui est évalué aux examens et ce qui compte vraiment en exploitation.")}
          </p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20 }}>
            {VALUES.map((v) => (
              <div key={v.title} style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 16,
                padding: "28px 24px",
              }}>
                <div style={{ fontSize: 32, marginBottom: 14 }}><v.icon size={28} color="#8DB8F2" aria-hidden="true" /></div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", marginBottom: 10 }}>{v.title}</div>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.75, margin: 0 }}>{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PLATFORM CHANGELOG ── */}
      <section style={{ padding: "72px 24px", maxWidth: 860, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: "#0F172A", margin: 0, letterSpacing: "-0.01em" }}>
            {t("Platform Changelog", "Historique de la plateforme")}
          </h2>
          <span style={{
            background: "linear-gradient(135deg, #0F766E, #0E7490)",
            color: "#fff",
            fontSize: 11,
            fontWeight: 800,
            padding: "3px 10px",
            borderRadius: 20,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}>{t("Platform release history", "Versions de la plateforme")}</span>
          <span className="about-changelog-updated" style={{ fontSize: 12, color: "#94A3B8", marginLeft: 8 }}>{t("Last updated:", "Dernière mise à jour :")} {changelogUpdatedAt}</span>
        </div>
        <p style={{ fontSize: 15, color: "#64748B", margin: "0 0 36px", lineHeight: 1.7 }}>
          {t("A running record of course and feature updates. Older entries may describe retired products or prices;", "Un registre des mises à jour des cours et des fonctions, rédigé en anglais. Les anciennes entrées peuvent décrire des produits ou des prix retirés;")} <Link href="/pricing">{t("see current pricing and terms", "consultez les prix et conditions en vigueur")}</Link> {t("before purchasing.", "avant d'acheter.")}
        </p>

        <ChangelogList
          entries={changelogQuery.data}
          isLoading={changelogQuery.isLoading}
          error={changelogQuery.error}
        />
      </section>

      {/* ── CTA ── */}
      <section style={{
        background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 50%, #0E7490 100%)",
        padding: "80px 24px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)",
          backgroundSize: "32px 32px",
        }} />
        <div style={{ maxWidth: 560, margin: "0 auto", position: "relative" }}>
          <h2 style={{ fontSize: 30, fontWeight: 900, color: "#fff", margin: "0 0 14px", letterSpacing: "-0.02em" }}>
            {t("Ready to Start Studying?", "Prêt à commencer?")}
          </h2>
          <p style={{ fontSize: 16, color: "rgba(255,255,255,0.7)", marginBottom: 36, lineHeight: 1.7 }}>
            {t("Try Echelon free: every course's preview includes 15 practice questions and 10 AI Tutor messages, and the OIT preview adds 50 flashcards and 30 mock-exam questions. No account or credit card required.", "Essayez Echelon gratuitement : l'aperçu de chaque cours comprend 15 questions de pratique et 10 messages au tuteur IA. Aucun compte ni carte de crédit requis.")}
          </p>
          {/* Google Review CTA */}
          <a
            href="https://g.page/r/CWsjBbkUlS8rEBM/review"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 20px",
              borderRadius: 10,
              background: "#FEF9C3",
              border: "1.5px solid #FDE047",
              color: "#713F12",
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              marginBottom: 20,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            <span style={{ fontSize: 16 }}>⭐</span>
            {t("Enjoying Echelon? Leave us a Google Review", "Vous aimez Echelon? Laissez-nous un avis Google")}
          </a>
          <div className="about-cta-btns" style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href={t("/quiz", "/quebec")} style={{ padding: "14px 28px", borderRadius: 10, background: "linear-gradient(135deg, #1D4ED8, #1757B8)", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 4px 16px rgba(29,78,216,0.3)", textDecoration: "none", textAlign: "center" }}>
              {t("Start Free OIT Practice →", "Voir les cours du Québec →")}
            </Link>
            <Link href="/formulas" style={{ padding: "14px 28px", borderRadius: 10, border: "1.5px solid rgba(255,255,255,0.3)", background: "rgba(255,255,255,0.1)", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", textDecoration: "none", textAlign: "center" }}>
              {t("View Formula Sheet", "Voir les formules")}
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <SiteFooter />

    </div>
  );
}
