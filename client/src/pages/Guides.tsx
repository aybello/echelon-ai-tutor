import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Bookmark,
  Brain,
  Building2,
  Clock3,
  Eye,
  Wrench,
} from "lucide-react";
import SiteFooter from "@/components/SiteFooter";
import { Link } from "wouter";
import GuideIcon from "@/components/GuideIcon";
import LandingNav from "@/components/LandingNav";
import { useGuideOverview } from "@/hooks/useGuideProgress";
import { GUIDE_REGISTRY } from "@/lib/guideRegistry";
import { usePageMeta } from "@/hooks/usePageMeta";
import { tr, useT } from "@/lib/siteLanguage";

// Built while rendering so the wording follows the site language.
const learningLoop = () => [
  { label: tr("See it", "Voir"), detail: tr("Follow the system", "Suivre le procédé"), icon: Eye },
  { label: tr("Understand it", "Comprendre"), detail: tr("Learn why it works", "Savoir pourquoi ça fonctionne"), icon: BookOpen },
  { label: tr("Operate it", "Exploiter"), detail: tr("Read field conditions", "Lire les conditions sur le terrain"), icon: Wrench },
  { label: tr("Remember it", "Retenir"), detail: tr("Lock in exam points", "Fixer les points d'examen"), icon: Brain },
  { label: tr("Prove it", "Démontrer"), detail: tr("Practise the topic", "Pratiquer le sujet"), icon: BadgeCheck },
];

export default function Guides() {
  const t = useT();
  usePageMeta({
    title: t("Interactive Process Guides for Water Operators", "Guides interactifs des procédés pour opérateurs"),
    description: t("Explore interactive drinking water, wastewater, distribution, collection, pumping, instrumentation and chemical feed guides. Save progress and practise each topic for your operator exam.", "Explorez des guides interactifs sur l'eau potable, les eaux usées, la distribution, la collecte, le pompage, l'instrumentation et le dosage des produits chimiques. Les guides sont en anglais."),
  });
  const LEARNING_LOOP = learningLoop();

  const progress = useGuideOverview();
  const completedTotal = GUIDE_REGISTRY.reduce(
    (sum, guide) => sum + (progress.guides[guide.id]?.completedStepIds?.length ?? 0),
    0,
  );
  const totalSteps = GUIDE_REGISTRY.reduce((sum, guide) => sum + guide.stepCount, 0);
  const bookmarksTotal = GUIDE_REGISTRY.reduce(
    (sum, guide) => sum + (progress.guides[guide.id]?.bookmarkedStepIds?.length ?? 0),
    0,
  );
  const startedGuides = GUIDE_REGISTRY.filter((guide) => progress.guides[guide.id]?.lastStepId).length;

  return (
    <div className="guides-page learning-redesign" style={{ minHeight: "100vh", background: "#F5F8FC", color: "#0B1F38", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        .guides-page * { box-sizing: border-box; }
        .guides-hero-grid {
          background-image:
            linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
          background-size: 36px 36px;
        }
        .guide-card { transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
        .guide-card:hover { transform: translateY(-4px); box-shadow: 0 18px 42px rgba(15, 35, 65, .12) !important; }
        .guide-card__cta { transition: gap .16s ease; }
        .guide-card:hover .guide-card__cta { gap: 10px !important; }
        @media (max-width: 900px) {
          .guides-hero__inner { grid-template-columns: 1fr !important; }
          .guides-hero__stats { max-width: none !important; }
          .guides-loop { grid-template-columns: repeat(3, 1fr) !important; }
          .guides-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .guides-institution { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 620px) {
          .guides-hero { padding: 54px 18px 74px !important; }
          .guides-hero h1 { font-size: 38px !important; }
          .guides-section { padding-left: 16px !important; padding-right: 16px !important; }
          .guides-loop { grid-template-columns: 1fr !important; }
          .guides-loop__item { border-right: 0 !important; border-bottom: 1px solid #E2E8F0; }
          .guides-loop__item:last-child { border-bottom: 0; }
          .guides-grid { grid-template-columns: 1fr !important; }
          .guides-card-topics { display: none !important; }
        }
      `}</style>

      <LandingNav currentPath="/guides" />

      <header className="guides-hero guides-hero-grid" style={{ backgroundColor: "#071A33", padding: "78px 24px 96px", color: "#fff", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", width: 430, height: 430, borderRadius: "50%", background: "#0B63CE", filter: "blur(110px)", opacity: 0.25, top: -180, right: -60 }} />
        <div className="guides-hero__inner" style={{ maxWidth: 1180, margin: "0 auto", display: "grid", gridTemplateColumns: "minmax(0, 1.45fr) minmax(310px, .55fr)", gap: 64, alignItems: "end", position: "relative" }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 11px", borderRadius: 99, border: "1px solid rgba(255,255,255,.15)", background: "rgba(255,255,255,.06)", color: "#9CC5FF", fontSize: 10, fontWeight: 800, letterSpacing: ".12em", marginBottom: 24 }}>
              {t("ECHELON PROCESS GUIDES", "GUIDES DES PROCÉDÉS ECHELON")}
            </div>
            <h1 style={{ margin: 0, maxWidth: 760, fontSize: 58, lineHeight: 1.02, letterSpacing: "-.045em", fontWeight: 850 }}>
              {t("Understand the system.", "Comprenez le procédé.")}<br />{t("Practise the exam.", "Pratiquez l'examen.")}
            </h1>
            <p style={{ maxWidth: 680, margin: "22px 0 0", color: "#B8C6D9", fontSize: 17, lineHeight: 1.72 }}>
              {t("Interactive technical guides that connect process flow, equipment behaviour and operator decisions to the certification questions you need to master.", "Des guides techniques interactifs qui relient le cheminement du procédé, le comportement de l'équipement et les décisions de l'opérateur aux questions de certification à maîtriser. Les guides sont offerts en anglais.")}
            </p>
          </div>

          <div className="guides-hero__stats" style={{ background: "rgba(255,255,255,.075)", border: "1px solid rgba(255,255,255,.13)", borderRadius: 18, padding: 20, backdropFilter: "blur(12px)", maxWidth: 380 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 11 }}>
              <span style={{ color: "#D6E2F2", fontSize: 12, fontWeight: 700 }}>{t("Your guide progress", "Votre progression")}</span>
              <span style={{ color: "#fff", fontSize: 19, fontWeight: 850 }}>{completedTotal}/{totalSteps}</span>
            </div>
            <div style={{ height: 7, borderRadius: 99, background: "rgba(255,255,255,.12)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${Math.round((completedTotal / totalSteps) * 100)}%`, borderRadius: 99, background: "linear-gradient(90deg,#54A4FF,#56D6C2)" }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
              <div style={{ padding: "12px 13px", borderRadius: 12, background: "rgba(255,255,255,.06)" }}>
                <div style={{ fontSize: 21, fontWeight: 850 }}>{startedGuides}</div>
                <div style={{ color: "#9FB0C5", fontSize: 10, marginTop: 2 }}>{t("Guides started", "Guides commencés")}</div>
              </div>
              <div style={{ padding: "12px 13px", borderRadius: 12, background: "rgba(255,255,255,.06)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 21, fontWeight: 850 }}><Bookmark size={17} /> {bookmarksTotal}</div>
                <div style={{ color: "#9FB0C5", fontSize: 10, marginTop: 2 }}>{t("Topics saved", "Sujets enregistrés")}</div>
              </div>
            </div>
            <div style={{ marginTop: 13, color: "#8093AA", fontSize: 9, lineHeight: 1.5 }}>{t("Progress is saved automatically on this device.", "La progression est enregistrée automatiquement sur cet appareil.")}</div>
          </div>
        </div>
      </header>

      <main>
        <section className="guides-section" style={{ maxWidth: 1180, margin: "-34px auto 0", padding: "0 24px", position: "relative" }}>
          <div className="guides-loop" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", background: "#fff", border: "1px solid #DCE5EF", borderRadius: 17, boxShadow: "0 15px 40px rgba(19,41,72,.09)", overflow: "hidden" }}>
            {LEARNING_LOOP.map(({ label, detail, icon: Icon }, index) => (
              <div key={label} className="guides-loop__item" style={{ padding: "18px 18px", display: "flex", alignItems: "center", gap: 12, borderRight: index < LEARNING_LOOP.length - 1 ? "1px solid #E2E8F0" : 0 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: "#EAF3FF", color: "#0B63CE", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon size={17} /></div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 850, color: "#0F172A" }}>{label}</div>
                  <div style={{ fontSize: 9, color: "#7A8A9F", marginTop: 2 }}>{detail}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="guides-section" style={{ maxWidth: 1180, margin: "0 auto", padding: "76px 24px 40px" }}>
          <div style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 24, marginBottom: 28, flexWrap: "wrap" }}>
            <div>
              <div style={{ color: "#0B63CE", fontSize: 10, fontWeight: 850, letterSpacing: ".13em", marginBottom: 9 }}>{t("CHOOSE A SYSTEM", "CHOISISSEZ UN PROCÉDÉ")}</div>
              <h2 style={{ margin: 0, color: "#0B1F38", fontSize: 31, lineHeight: 1.15, letterSpacing: "-.025em" }}>{t("Learn the plant as one connected system.", "Apprenez l'installation comme un tout.")}</h2>
            </div>
            <p style={{ margin: 0, maxWidth: 430, color: "#63758B", fontSize: 13, lineHeight: 1.65 }}>{t("Select your jurisdiction and certification level inside any guide. Echelon sends you to the matching practice course and topic.", "Choisissez votre territoire et votre niveau de certification dans chaque guide. Echelon vous dirige vers le cours et le sujet de pratique correspondants.")}</p>
          </div>

          <div className="guides-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 18 }}>
            {GUIDE_REGISTRY.map((guide, index) => {
              const record = progress.guides[guide.id];
              const completed = record?.completedStepIds?.length ?? 0;
              const percent = Math.round((completed / guide.stepCount) * 100);
              const started = Boolean(record?.lastStepId);
              const href = started ? `${guide.route}?resume=1` : guide.route;

              return (
                <article
                  key={guide.id}
                  className="guide-card"
                  style={{
                    background: "#fff",
                    border: "1px solid #DDE6F0",
                    borderRadius: 18,
                    overflow: "hidden",
                    boxShadow: "0 4px 15px rgba(20, 43, 75, .04)",
                    gridColumn: index === 0 || index === 1 ? "span 1" : undefined,
                  }}
                >
                  <div style={{ height: 5, background: guide.accent }} />
                  <div style={{ padding: "22px 22px 20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 }}>
                      <div style={{ width: 47, height: 47, borderRadius: 14, display: "grid", placeItems: "center", color: guide.accent, background: guide.softAccent }}>
                        <GuideIcon guideId={guide.id} size={24} strokeWidth={1.9} />
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#718196", fontSize: 9, fontWeight: 700 }}><Clock3 size={12} /> {guide.estimatedMinutes} min</div>
                    </div>
                    <div style={{ color: guide.accent, fontSize: 9, fontWeight: 850, letterSpacing: ".11em", textTransform: "uppercase", marginTop: 17 }}>{guide.eyebrow}</div>
                    <h3 style={{ margin: "7px 0 8px", fontSize: 19, lineHeight: 1.2, letterSpacing: "-.015em", color: "#0B1F38" }}>{guide.title}</h3>
                    <p style={{ margin: 0, minHeight: 60, color: "#63758B", fontSize: 12, lineHeight: 1.65 }}>{guide.description}</p>

                    <div style={{ marginTop: 17, padding: "11px 12px", borderRadius: 11, background: "#F7F9FC", border: "1px solid #E8EDF3" }}>
                      <div style={{ color: "#8090A4", fontSize: 8, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase" }}>{t("Track through the system", "Parcours dans le procédé")}</div>
                      <div style={{ color: "#31445C", fontSize: 10, fontWeight: 750, marginTop: 4 }}>{guide.metric}</div>
                    </div>

                    <div className="guides-card-topics" style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 14 }}>
                      {guide.topics.map((topic) => <span key={topic} style={{ padding: "5px 7px", borderRadius: 7, background: guide.softAccent, color: guide.accent, fontSize: 8, fontWeight: 800 }}>{topic}</span>)}
                    </div>

                    {started && (
                      <div style={{ marginTop: 17 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", color: "#728297", fontSize: 9, fontWeight: 700, marginBottom: 5 }}>
                          <span>{t(`${completed} of ${guide.stepCount} topics complete`, `${completed} sujets terminés sur ${guide.stepCount}`)}</span><span>{percent}%</span>
                        </div>
                        <div style={{ height: 5, borderRadius: 99, background: "#E8EDF3", overflow: "hidden" }}><div style={{ height: "100%", width: `${percent}%`, background: guide.accent }} /></div>
                      </div>
                    )}

                    <Link href={href} className="guide-card__cta" style={{ marginTop: 20, display: "inline-flex", alignItems: "center", gap: 7, color: guide.accent, fontSize: 11, fontWeight: 850, textDecoration: "none" }}>
                      {started ? t("Continue guide", "Continuer le guide") : t("Start guide", "Commencer le guide")} <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="guides-section" style={{ maxWidth: 1180, margin: "0 auto", padding: "38px 24px 86px" }}>
          <div className="guides-institution" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 40, alignItems: "center", padding: "34px 38px", borderRadius: 20, background: "#E8F1FC", border: "1px solid #CFE0F3" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 18 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: "#fff", display: "grid", placeItems: "center", color: "#0B63CE", boxShadow: "0 5px 16px rgba(11,99,206,.12)", flexShrink: 0 }}><Building2 size={24} /></div>
              <div>
                <div style={{ color: "#0B63CE", fontSize: 9, fontWeight: 850, letterSpacing: ".12em", marginBottom: 8 }}>{t("FOR UTILITIES AND TRAINING TEAMS", "POUR LES SERVICES PUBLICS ET LES ÉQUIPES DE FORMATION")}</div>
                <h2 style={{ margin: 0, fontSize: 24, lineHeight: 1.22, letterSpacing: "-.02em" }}>{t("See where operators understand the process and where they need support.", "Voyez ce que vos opérateurs comprennent et où ils ont besoin de soutien.")}</h2>
                <p style={{ margin: "10px 0 0", color: "#5C7087", fontSize: 12, lineHeight: 1.65, maxWidth: 760 }}>{t("Use the guides alongside Echelon’s practice analytics to help managers connect process topics with readiness patterns, not question counts alone.", "Utilisez les guides avec les analyses de pratique d’Echelon pour aider les gestionnaires à relier les sujets des procédés à la préparation, et pas seulement au nombre de questions.")}</p>
              </div>
            </div>
            <Link href="/teams" style={{ minHeight: 42, display: "inline-flex", alignItems: "center", gap: 8, padding: "0 16px", background: "#071A33", color: "#fff", borderRadius: 10, textDecoration: "none", fontSize: 11, fontWeight: 850, whiteSpace: "nowrap" }}>{t("Explore Teams", "Découvrir Équipes")} <ArrowRight size={15} /></Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
