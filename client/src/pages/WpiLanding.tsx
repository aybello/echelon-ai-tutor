import { getRegionSeoPage } from "@shared/seoCatalog";
// WPI Landing Page - BC / AB / SK / MB water & wastewater operator exam prep
// Rebuilt: Hero → Province table → Tabbed track selector → FAQ → Footer CTA

import { useState } from "react";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { inventoryDate } from "@shared/operatorInventory";
import { WPI_PAGE_COPY, WPI_OFFICIAL_SOURCES } from "@shared/wpiContent";
import { Link, useLocation } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import LandingNav from "@/components/LandingNav";
import ProvinceBanner from "@/components/ProvinceBanner";
import { useAuth } from "@/_core/hooks/useAuth";
import { useProvince, type ProvinceId } from "@/hooks/useProvince";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";

// ── Data ──────────────────────────────────────────────────────────────────────

const PROVINCES = [
  { code: "BC", name: "British Columbia", body: "EOCP",  url: getRegionSeoPage("british-columbia")!.authorityUrl },
  { code: "AB", name: "Alberta",          body: "Government of Alberta", url: getRegionSeoPage("alberta")!.authorityUrl },
  { code: "SK", name: "Saskatchewan",     body: "Operator Certification Board",  url: getRegionSeoPage("saskatchewan")!.authorityUrl },
  { code: "MB", name: "Manitoba",         body: "Government of Manitoba",  url: getRegionSeoPage("manitoba")!.authorityUrl },
];

type ClassEntry = {
  label: string;
  code: string;
  price: string;
  color: string;
  quizHref: string;
  badge?: string;
  topics: string[];
};

type Track = {
  id: string;
  label: string;
  icon: string;
  classes: ClassEntry[];
};

const TRACKS: Track[] = [
  {
    id: "water",
    label: "Water Treatment",
    icon: "💧",
    classes: [
      {
        label: "Class I", code: "WPI-W1", price: "CA$149", color: "#0E7490",
        quizHref: "/wpi-class1-water",
        topics: ["Source water & intake", "Coagulation & flocculation", "Sedimentation & filtration", "Disinfection & CT values", "Basic regulations & safety"],
      },
      {
        label: "Class II", code: "WPI-W2", price: "CA$199", color: "#0F766E",
        quizHref: "/wpi-class2-water",
        topics: ["Advanced treatment processes", "System design & hydraulics", "Lab monitoring & analysis", "Source water management", "Regulatory compliance"],
      },
      {
        label: "Class III", code: "WPI-W3", price: "CA$249", color: "#1D4ED8",
        quizHref: "/wpi-class3-water",
        topics: ["LSI, CT values & membranes", "Lime softening & advanced processes", "SCADA & automation", "Water quality monitoring programs", "Senior operator responsibilities"],
      },
      {
        label: "Class IV", code: "WPI-W4", price: "CA$299", color: "#7C3AED",
        quizHref: "/wpi-class4-water", badge: "Class IV preparation",
        topics: ["Full system management", "Asset management & capital planning", "Advanced water quality & DWQMS", "Strategic regulatory compliance", "Emergency response & resilience"],
      },
    ],
  },
  {
    id: "wastewater",
    label: "Wastewater Treatment",
    icon: "🌊",
    classes: [
      {
        label: "Class I", code: "WPI-WW1", price: "CA$149", color: "#B45309",
        quizHref: "/wpi-class1-wastewater",
        topics: ["Collection systems & pipe materials", "Primary & secondary treatment", "Solids handling & biosolids", "Lab & monitoring", "Safety & regulations"],
      },
      {
        label: "Class II", code: "WPI-WW2", price: "CA$199", color: "#0F766E",
        quizHref: "/wpi-class2-wastewater",
        topics: ["Secondary treatment processes", "Nutrient removal (N & P)", "Biosolids management", "Advanced treatment", "Process control & safety"],
      },
      {
        label: "Class III", code: "WPI-WW3", price: "CA$249", color: "#1D4ED8",
        quizHref: "/wpi-class3-wastewater",
        topics: ["Advanced biological processes", "Tertiary treatment & reuse", "Sludge digestion & dewatering", "SCADA & instrumentation", "Regulatory reporting"],
      },
      {
        label: "Class IV", code: "WPI-WW4", price: "CA$299", color: "#6D28D9",
        quizHref: "/wpi-class4-wastewater", badge: "Class IV preparation",
        topics: ["Utility management & leadership", "Advanced process engineering", "Environmental compliance", "Capital planning & asset management", "Emerging technologies"],
      },
    ],
  },
  {
    id: "distribution",
    label: "Water Distribution",
    icon: "🔧",
    classes: [
      {
        label: "Class I", code: "WPI-D1", price: "CA$149", color: "#0369A1",
        quizHref: "/wpi-class1-water-dist",
        topics: ["Distribution system basics", "Pipe materials & fittings", "Pressure & flow fundamentals", "Chlorine residual maintenance", "Valve & hydrant operation"],
      },
      {
        label: "Class II", code: "WPI-D2", price: "CA$199", color: "#0F766E",
        quizHref: "/wpi-class2-water-dist",
        topics: ["Hydraulic analysis", "Pressure zone design", "Water quality management", "Cross-connection control", "Regulatory compliance"],
      },
      {
        label: "Class III", code: "WPI-D3", price: "CA$249", color: "#1D4ED8",
        quizHref: "/wpi-class3-water-dist",
        topics: ["Advanced hydraulic modelling", "Transmission main design", "Multi-zone systems", "SCADA & automation", "Water quality monitoring programs"],
      },
      {
        label: "Class IV", code: "WPI-D4", price: "CA$299", color: "#4C1D95",
        quizHref: "/wpi-class4-water-dist", badge: "Class IV preparation",
        topics: ["Large-scale system management", "Asset management & capital planning", "Advanced water quality & DWQMS", "Strategic regulatory compliance", "Emergency response & resilience"],
      },
    ],
  },
  {
    id: "collection",
    label: "Wastewater Collection",
    icon: "🚧",
    classes: [
      {
        label: "Class I", code: "WPI-C1", price: "CA$149", color: "#065F46",
        quizHref: "/wpi-class1-water-coll",
        topics: ["Collection system components", "Lift station operation & maintenance", "Confined space & safety", "Basic hydraulics & flow calculations", "Environmental & public health"],
      },
      {
        label: "Class II", code: "WPI-C2", price: "CA$199", color: "#1E3A5F",
        quizHref: "/wpi-class2-water-coll",
        topics: ["Advanced collection system design", "Intermediate lift station operations", "System maintenance & rehabilitation", "Hydraulics & flow analysis", "Regulatory compliance & reporting"],
      },
      {
        label: "Class III", code: "WPI-C3", price: "CA$249", color: "#7C3AED",
        quizHref: "/wpi-class3-water-coll",
        topics: ["Complex system operations & SCADA", "Advanced pump station engineering", "System hydraulic modelling", "Advanced maintenance management", "Leadership, safety & regulatory management"],
      },
      {
        label: "Class IV", code: "WPI-C4", price: "CA$299", color: "#7F1D1D",
        quizHref: "/wpi-class4-water-coll", badge: "Class IV preparation",
        topics: ["System planning & capital improvement", "Advanced engineering & design", "Utility management & leadership", "Advanced regulatory & environmental management", "Emerging technologies & innovation"],
      },
    ],
  },
];

const FAQS = [
  {
    q: "What is Water Professionals International?",
    a: WPI_PAGE_COPY.identity,
  },
  {
    q: "Does Ontario also use WPI examinations?",
    a: `${WPI_PAGE_COPY.ontario} ${WPI_PAGE_COPY.version}`,
  },
  {
    q: "Can I try before I buy?",
    a: "Yes - the first 15 questions of every course are free with no account required. You'll see the full question format, difficulty, and explanation style before purchasing.",
  },
  {
    q: "What's included in a practice pass?",
    a: "Your pass includes the practice bank for one selected course, a timed mock exam, a formula sheet, AI Tutor access, 400+ flashcards and module study notes for 12 months from successful payment. See each course card for its question count.",
  },
  {
    q: "Do I need an account to start?",
    a: "No account is needed for the first 15 free questions. To save your progress, access the mock exam, and unlock all questions, you'll need to create a free account and purchase a pass.",
  },
];

// ── Component ─────────────────────────────────────────────────────────────────

export default function WpiLanding() {
  const { isAuthenticated } = useAuth({ lazy: true });
  usePageMeta({
    title: WPI_PAGE_COPY.title,
    description: WPI_PAGE_COPY.description,
    path: "/wpi",
    keywords:
      "WPI exam prep, BC EOCP water treatment, Alberta water operator exam prep, Saskatchewan water operator exam prep, Manitoba water operator exam prep, WPI Class I practice questions, WPI Class II practice questions",
  });

  const [activeTrack, setActiveTrack] = useState<string>("water");
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [, navigate] = useLocation();
  const { showPrompt, setProvince, dismiss } = useProvince();
  const trackCourseSelection = trpc.funnelAnalytics.track.useMutation();
  const inventory = useOperatorInventory();
  const courses = TRACKS.flatMap(track => track.classes);
  const countedBanks = courses.filter(course => inventory.countFor(course.quizHref.slice(1))).length;

  const handleProvinceSelect = (id: ProvinceId) => {
    setProvince(id);
    // Keep Ontario visitors on the Ontario-specific catalogue.
    if (id === "on") {
      navigate("/canada/ontario");
    }
    // Nova Scotia uses the scoped finder and its exam-version guidance.
    if (id === "ns") navigate("/?province=NS#find-course");
    // Other listed jurisdictions remain on this catalogue.
  };

  const track = TRACKS.find(t => t.id === activeTrack)!;

  return (
    <div style={{ fontFamily: "'Sora', sans-serif", background: "#F8FAFC", minHeight: "100vh" }}>
      <style>{`
        .wpi-track-tab { transition: background 0.15s, color 0.15s, border-color 0.15s; }
        .wpi-track-tab:hover { background: #EFF6FF !important; color: #1D4ED8 !important; }
        .wpi-class-card { transition: box-shadow 0.15s, transform 0.15s; }
        .wpi-class-card:hover { box-shadow: 0 8px 24px rgba(0,0,0,0.10) !important; transform: translateY(-2px); }
        @media (max-width: 768px) {
          .wpi-cards-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .wpi-province-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 480px) {
          .wpi-cards-grid { grid-template-columns: 1fr !important; }
          .wpi-track-tabs { flex-wrap: wrap !important; }
          .wpi-hero-section { padding: 48px 16px 36px !important; }
          .wpi-section-pad { padding: 36px 16px !important; }
        }
      `}</style>

      <LandingNav isAuthenticated={isAuthenticated} currentPath="/wpi" />
      {showPrompt && (
        <ProvinceBanner onSelect={handleProvinceSelect} onDismiss={dismiss} />
      )}

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="wpi-hero-section" style={{
        background: "linear-gradient(135deg, #0C4A6E 0%, #0E7490 50%, #0F766E 100%)",
        padding: "72px 20px 56px",
        textAlign: "center",
      }}>
        <div style={{ maxWidth: 720, margin: "0 auto" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: 100, padding: "6px 16px", marginBottom: 24,
          }}>
            <span style={{ fontSize: 14, color: "rgba(255,255,255,0.9)", fontWeight: 600 }}>
              🌊 WPI Exam Prep - BC · AB · SK · MB
            </span>
          </div>
          <h1 style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: "clamp(28px, 5vw, 46px)",
            fontWeight: 800, color: "#FFFFFF", lineHeight: 1.15,
            marginBottom: 20, letterSpacing: "-0.02em",
          }}>
            {WPI_PAGE_COPY.heading}
          </h1>
          <p style={{
            fontSize: "clamp(15px, 2vw, 17px)", color: "rgba(255,255,255,0.8)",
            lineHeight: 1.7, marginBottom: 32, maxWidth: 560, margin: "0 auto 32px",
          }}>
            Independent preparation with course-specific practice questions, mock exams, flashcards and an AI tutor. Your certifying authority determines the examination and eligibility requirements.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/wpi-class1-water">
              <button style={{
                background: "#0EA5E9", color: "#FFFFFF", border: "none",
                borderRadius: 10, padding: "13px 28px", fontSize: 15, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}>
                Try Free - Class I Water →
              </button>
            </Link>
            <a href="#pricing">
              <button style={{
                background: "rgba(255,255,255,0.12)", color: "#FFFFFF",
                border: "1px solid rgba(255,255,255,0.25)", borderRadius: 10,
                padding: "13px 28px", fontSize: 15, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}>
                View All Passes
              </button>
            </a>
          </div>
          <div style={{ marginTop: 32, display: "flex", gap: 28, justifyContent: "center", flexWrap: "wrap" }}>
            {[
              ...(countedBanks ? [[inventory.western.toLocaleString("en-CA"), `Practice questions across ${countedBanks} WPI bank${countedBanks === 1 ? "" : "s"}`]] : []),
              [String(TRACKS.length), "Certification tracks"],
              [String(courses.length), "Courses"],
              ["15", "Free questions per course"],
            ].map(([stat, label]) => (
              <div key={label} style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 22, fontWeight: 800, color: "#38BDF8" }}>{stat}</div>
                <div style={{ fontSize: 12, color: "#5B6B82", fontWeight: 500 }}>{label}</div>
              </div>
            ))}
          </div>
          {!inventory.live && <p style={{ marginTop: 12, color: "#CBD5E1", fontSize: 13 }}>
            Question counts as of {inventoryDate("en")}.
          </p>}
        </div>
      </section>

      {/* ── WPI exam framework ─────────────────────────────────────────── */}
      <section style={{ background: "#FFFFFF", padding: "40px 20px", borderBottom: "1px solid #E2E8F0" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 18, fontWeight: 800, color: "#0F172A", textAlign: "center", marginBottom: 6 }}>
            WPI Exam Framework and Provincial Requirements
          </h2>
          <p style={{ fontSize: 13, color: "#5B6B82", textAlign: "center", marginBottom: 20 }}>
            {WPI_PAGE_COPY.identity}
          </p>
          <div className="wpi-province-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            {PROVINCES.map(p => (
              <a key={p.code} href={p.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
                <div style={{
                  background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12,
                  padding: "16px 12px", textAlign: "center", cursor: "pointer",
                  transition: "border-color 0.15s",
                }}>
                  <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 800, color: "#0F172A", marginBottom: 2 }}>{p.code}</div>
                  <div style={{ fontSize: 11, color: "#5B6B82", fontWeight: 500, marginBottom: 6 }}>{p.name}</div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#0E7490", background: "#F0FDFF", padding: "3px 8px", borderRadius: 6, display: "inline-block" }}>{p.body}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Tabbed Track Selector + Class Cards ───────────────────────── */}
      <section id="pricing" style={{ background: "#F8FAFC", padding: "56px 20px" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 22, fontWeight: 800, color: "#0F172A", textAlign: "center", marginBottom: 8 }}>
            Choose Your Certification Track
          </h2>
          <p style={{ fontSize: 14, color: "#5B6B82", textAlign: "center", marginBottom: 32 }}>
            Select a track, then choose your class level. Click any card to see the topic breakdown.
          </p>

          {/* Track tabs */}
          <div className="wpi-track-tabs" style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 32, flexWrap: "wrap" }}>
            {TRACKS.map(t => {
              const isActive = t.id === activeTrack;
              return (
                <button
                  key={t.id}
                  className="wpi-track-tab"
                  onClick={() => { setActiveTrack(t.id); setExpandedCard(null); }}
                  style={{
                    background: isActive ? "#0F172A" : "#FFFFFF",
                    color: isActive ? "#FFFFFF" : "#475569",
                    border: `1px solid ${isActive ? "#0F172A" : "#E2E8F0"}`,
                    borderRadius: 10, padding: "10px 20px", fontSize: 13, fontWeight: 700,
                    cursor: "pointer", fontFamily: "inherit",
                    display: "flex", alignItems: "center", gap: 6,
                  }}
                >
                  <span>{t.icon}</span> {t.label}
                </button>
              );
            })}
          </div>

          {/* Class cards grid */}
          <div className="wpi-cards-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
            {track.classes.map(cls => {
              const isExpanded = expandedCard === cls.code;
              const questions = inventory.countFor(cls.quizHref.slice(1));
              return (
                <div
                  key={cls.code}
                  className="wpi-class-card"
                  style={{
                    background: "#FFFFFF",
                    border: `1px solid ${isExpanded ? cls.color + "55" : "#E2E8F0"}`,
                    borderRadius: 16, overflow: "hidden",
                    display: "flex", flexDirection: "column",
                    boxShadow: isExpanded ? `0 4px 16px ${cls.color}22` : "0 2px 8px rgba(0,0,0,0.06)",
                  }}
                >
                  {/* Accent bar */}
                  <div style={{ height: 4, background: cls.color, flexShrink: 0 }} />

                  <div style={{ padding: "16px 16px 0", flex: 1 }}>
                    {/* Header row */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                      <span style={{
                        fontSize: 10, fontWeight: 700, color: cls.color,
                        background: cls.color + "18", padding: "3px 8px", borderRadius: 5,
                        letterSpacing: "0.06em", textTransform: "uppercase" as const,
                      }}>
                        {cls.code}
                      </span>
                      {questions !== undefined && <span style={{
                        fontSize: 11, fontWeight: 700, color: cls.color,
                        background: cls.color + "12", padding: "3px 8px", borderRadius: 20, whiteSpace: "nowrap" as const,
                      }}>
                        {questions.toLocaleString("en-CA")} questions
                      </span>}
                    </div>

                    {/* Class label + badge */}
                    <div style={{ marginBottom: 4 }}>
                      <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 16, fontWeight: 800, color: "#0F172A" }}>{cls.label}</div>
                      {cls.badge && <div style={{ fontSize: 11, fontWeight: 700, color: cls.color, marginTop: 2 }}>{cls.badge}</div>}
                    </div>

                    {/* Price */}
                    <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, fontWeight: 800, color: "#0F172A", lineHeight: 1, marginBottom: 2 }}>{cls.price}</div>
                    <div style={{ fontSize: 11, color: "#5B6B82", marginBottom: 12 }}>One-time payment · 12 months from successful payment</div>

                    {/* Free trial */}
                    <div style={{ fontSize: 11, color: "#16A34A", fontWeight: 600, marginBottom: 12 }}>✓ 15 questions free - no account needed</div>

                    {/* Topics toggle */}
                    <button
                      onClick={() => setExpandedCard(isExpanded ? null : cls.code)}
                      style={{
                        width: "100%",
                        background: isExpanded ? cls.color + "0E" : "#F8FAFC",
                        border: `1px solid ${isExpanded ? cls.color + "33" : "#E2E8F0"}`,
                        borderRadius: 8, padding: "8px 12px",
                        fontSize: 12, fontWeight: 600,
                        color: isExpanded ? cls.color : "#475569",
                        cursor: "pointer", fontFamily: "inherit",
                        textAlign: "left" as const,
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        marginBottom: isExpanded ? 10 : 14,
                      }}
                    >
                      <span>📋 Topics covered</span>
                      <span style={{ fontSize: 14 }}>{isExpanded ? "−" : "+"}</span>
                    </button>

                    {/* Expanded topics */}
                    {isExpanded && (
                      <ul style={{ margin: "0 0 14px", padding: 0, listStyle: "none", display: "flex", flexDirection: "column" as const, gap: 5 }}>
                        {cls.topics.map(topic => (
                          <li key={topic} style={{ fontSize: 12, color: "#475569", display: "flex", alignItems: "flex-start", gap: 6 }}>
                            <span style={{ color: cls.color, fontWeight: 700, flexShrink: 0, marginTop: 1 }}>·</span>
                            {topic}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* CTA pinned to bottom */}
                  <div style={{ padding: "0 16px 16px", marginTop: "auto" }}>
                    <Link
                      href={cls.quizHref}
                      // "Start Studying" opens free practice. It is never a
                      // purchase, so it must not appear in the buying funnel.
                      onClick={() => trackCourseSelection.mutate({
                        event: "course_browsed",
                        courseKey: cls.quizHref.slice(1),
                        surface: "study_link",
                        visitorId: getAnonymousAnalyticsId(),
                        ...getMarketingAttribution("/wpi"),
                        province: "western",
                      })}
                    >
                      <button style={{
                        width: "100%", background: cls.color, color: "#FFFFFF",
                        border: "none", borderRadius: 8, padding: "11px",
                        fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 8,
                      }}>
                        Start Studying →
                      </button>
                    </Link>
                    <Link href="/pricing?tab=western">
                      <div style={{ textAlign: "center" as const, fontSize: 12, color: "#5B6B82", fontWeight: 600, cursor: "pointer" }}>View Plans →</div>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── WPI vs OWWCO Comparison ───────────────────────────────────── */}
      <section style={{ background: "#FFFFFF", padding: "56px 20px", borderTop: "1px solid #E2E8F0" }}>
        <div style={{ maxWidth: 700, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 800, color: "#0F172A", textAlign: "center", marginBottom: 8 }}>
            Confirm Your Jurisdiction and Exam Version
          </h2>
          <p style={{ fontSize: 13, color: "#5B6B82", textAlign: "center", marginBottom: 28 }}>
            {WPI_PAGE_COPY.ontario}
          </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#F8FAFC" }}>
                  <th style={{ padding: "10px 16px", textAlign: "left", fontWeight: 700, color: "#0F172A", borderBottom: "2px solid #E2E8F0" }}>Feature</th>
                  <th style={{ padding: "10px 16px", textAlign: "center", fontWeight: 700, color: "#0E7490", borderBottom: "2px solid #E2E8F0" }}>BC and other jurisdictions</th>
                  <th style={{ padding: "10px 16px", textAlign: "center", fontWeight: 700, color: "#1D4ED8", borderBottom: "2px solid #E2E8F0" }}>OWWCO (Ontario)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Jurisdiction", "BC, AB, SK, MB: confirm locally", "Ontario"],
                  ["Certification", "EOCP or applicable provincial authority", "MECP program, administered by OWWCO"],
                  ["Class levels",     "Class I – IV",                                "OIT, Class 1 – 4"],
                  ["Class I to IV / 1 to 4 exams", "WPI adoption and version vary", "WPI standardized exams in all four streams"],
                  ["Entry / other exams", "OIT and small systems have separate requirements", "OIT, WQA and limited systems use Ontario content"],
                  ["Choose preparation", "Match authority criteria to your stream and level", "Use the Ontario course catalogue"],
                ].map(([feature, wpi, owwco], i) => (
                  <tr key={feature} style={{ background: i % 2 === 0 ? "#FFFFFF" : "#F8FAFC" }}>
                    <td style={{ padding: "10px 16px", color: "#475569", fontWeight: 600, borderBottom: "1px solid #F1F5F9" }}>{feature}</td>
                    <td style={{ padding: "10px 16px", color: "#0F172A", textAlign: "center" as const, borderBottom: "1px solid #F1F5F9" }}>{wpi}</td>
                    <td style={{ padding: "10px 16px", color: "#0F172A", textAlign: "center" as const, borderBottom: "1px solid #F1F5F9" }}>{owwco}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: "#475569", marginTop: 20 }}>{WPI_PAGE_COPY.version}</p>
          <p style={{ fontSize: 13, color: "#475569", marginTop: 12 }}>{WPI_PAGE_COPY.independence}</p>
          <p style={{ fontSize: 13, marginTop: 12 }}><a href={WPI_OFFICIAL_SOURCES.ontario}>OWWCO exam preparation</a> · <a href={WPI_OFFICIAL_SOURCES.criteria}>WPI exam criteria</a> · <a href={WPI_OFFICIAL_SOURCES.eocp}>EOCP exam update</a> · <Link href="/canada/ontario">Ontario courses</Link></p>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────── */}
      <section style={{ background: "#F8FAFC", padding: "56px 20px", borderTop: "1px solid #E2E8F0" }}>
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, fontWeight: 800, color: "#0F172A", textAlign: "center", marginBottom: 32 }}>
            Frequently Asked Questions
          </h2>
          <div style={{ display: "flex", flexDirection: "column" as const, gap: 8 }}>
            {FAQS.map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div key={i} style={{
                  background: "#FFFFFF",
                  border: `1px solid ${isOpen ? "#0E749044" : "#E2E8F0"}`,
                  borderRadius: 12, overflow: "hidden",
                }}>
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    style={{
                      width: "100%", background: "transparent", border: "none",
                      padding: "16px 20px", textAlign: "left" as const, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      gap: 12, fontFamily: "inherit",
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 600, color: "#0F172A" }}>{faq.q}</span>
                    <span style={{ color: "#5B6B82", fontSize: 18, flexShrink: 0 }}>{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && (
                    <div style={{ padding: "0 20px 16px", fontSize: 13, color: "#475569", lineHeight: 1.7 }}>{faq.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer CTA ────────────────────────────────────────────────── */}
      <section style={{ background: "linear-gradient(135deg, #0F172A 0%, #1E3A5F 100%)", padding: "56px 20px", textAlign: "center" }}>
        <div style={{ maxWidth: 560, margin: "0 auto" }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, fontWeight: 800, color: "#FFFFFF", marginBottom: 12 }}>
            Ready to start studying?
          </h2>
          <p style={{ fontSize: 14, color: "#5B6B82", marginBottom: 28, lineHeight: 1.7 }}>
            First 15 questions are free on every course - no account or credit card needed.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/wpi-class1-water">
              <button style={{
                background: "#0EA5E9", color: "#FFFFFF", border: "none",
                borderRadius: 10, padding: "13px 28px", fontSize: 15, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}>
                Try Free Now →
              </button>
            </Link>
            <Link href="/pricing?tab=western">
              <button style={{
                background: "rgba(255,255,255,0.1)", color: "#FFFFFF",
                border: "1px solid rgba(255,255,255,0.25)", borderRadius: 10,
                padding: "13px 28px", fontSize: 15, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit",
              }}>
                View All Passes
              </button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
