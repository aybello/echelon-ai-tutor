// Echelon — Water Distribution Process Guide
// Interactive step-by-step guide to the water distribution system
// Mirrors the structure of Process.tsx (drinking water treatment guide)

import { lazy, Suspense, useState } from "react";
import { useSearch } from "wouter";
import { DIST_STEPS, DIST_LABEL_INFO, type DistributionStep } from "@/lib/distributionData";
import { DistDiagramFor } from "@/components/DistributionDiagrams";
import DistributionMap from "@/components/DistributionMap";
import SiteNav from "@/components/SiteNav";
import GuideNav from "@/components/GuideNav";
import { getGuideResumeStep, shouldResumeGuide } from "@/hooks/useGuideProgress";
import { usePageMeta } from "@/hooks/usePageMeta";

function WQCard({ quality, color }: { quality: Record<string, string>; color: string }) {
  return (
    <div style={{ background: "#F8FAFC", borderRadius: 12, padding: "14px 16px", border: "1px solid #E5E7EB" }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 10 }}>
        🚰 ILLUSTRATIVE READINGS
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {Object.entries(quality).map(([k, v]) => (
          <div key={k} style={{ background: "#fff", borderRadius: 8, padding: "8px 10px", border: "1px solid #F1F5F9" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", textTransform: "uppercase", marginBottom: 2 }}>{k}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color }}>{v}</div>
          </div>
        ))}
      </div>
      <p style={{ margin: "10px 0 0", fontSize: 12, lineHeight: 1.5, color: "#475569" }}>These values are examples. Follow local requirements and approved site procedures.</p>
    </div>
  );
}

function FlowMap({ active, onSelect }: { active: DistributionStep; onSelect: (s: DistributionStep) => void }) {
  return (
    <div role="region" aria-label="Process diagram" tabIndex={0} style={{ overflowX: "auto", paddingBottom: 4 }}>
      <div style={{ display: "flex", alignItems: "center", minWidth: 900, padding: "4px" }}>
        {DIST_STEPS.map((s, i) => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
            <button
              onClick={() => onSelect(s)}
              style={{
                flexShrink: 0,
                width: 132,
                padding: "12px 6px",
                borderRadius: 14,
                border: `2px solid ${active?.id === s.id ? s.color : "#E5E7EB"}`,
                background: active?.id === s.id ? s.bg : "#fff",
                boxShadow: active?.id === s.id ? `0 4px 16px ${s.color}30` : "0 1px 4px rgba(0,0,0,0.05)",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
                fontFamily: "inherit",
                transition: "all 0.2s",
              }}
            >
              <span style={{ fontSize: 22 }}>{s.icon}</span>
              <div style={{
                fontSize: 12, fontWeight: 700,
                color: active?.id === s.id ? s.color : "#0F172A",
                textAlign: "center", lineHeight: 1.3,
              }}>{s.label}</div>
              <div style={{ fontSize: 12, color: "#5B6B82", textAlign: "center", lineHeight: 1.3 }}>{s.shortDesc}</div>
            </button>
            {i < DIST_STEPS.length - 1 && (
              <div style={{ flexShrink: 0, display: "flex", alignItems: "center" }}>
                <div style={{ width: 12, height: 2, background: "#E5E7EB" }} />
                <svg width={10} height={14} viewBox="0 0 10 14">
                  <polygon points="0,2 8,7 0,12" fill={active?.id === DIST_STEPS[i + 1]?.id ? "#0369A1" : "#CBD5E1"} />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const OperatorLab = lazy(() => import("./ProcessLab").then(({ OperatorLab }) => ({ default: OperatorLab })));
export default function WaterDistributionGuide() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  if (params.get("resume") === "1" || params.has("step"))
    return <StudyNotes key={search} />;
  return <Suspense fallback={<p role="status">Loading 3D guide…</p>}><OperatorLab initialNetwork="supply"/></Suspense>;
}

function StudyNotes() {
  usePageMeta({
    title: "Water Distribution",
    description: "Water distribution system operator exam prep. Practice questions and study materials.",
    noindex: true
  });

  const [activeStep, setActiveStep] = useState<DistributionStep>(() => {
    const resumeId = getGuideResumeStep("water-distribution", DIST_STEPS.map((step) => step.id));
    return DIST_STEPS.find((step) => step.id === resumeId) ?? DIST_STEPS[0];
  });
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [view, setView] = useState<"learn" | "overview" | "map">(() => shouldResumeGuide() || new URLSearchParams(window.location.search).has("step") ? "learn" : "map");

  const labelDesc = activeLabel ? (DIST_LABEL_INFO[activeLabel] || null) : null;

  const handleLabelClick = (id: string | null) => {
    setActiveLabel(prev => prev === id ? null : id);
  };

  const handleStepSelect = (step: DistributionStep) => {
    setActiveStep(step);
    setActiveLabel(null);
  };

  const stepIdx = DIST_STEPS.findIndex(s => s.id === activeStep.id);

  return (
    <div style={{ minHeight: "100vh", background: "#F1F5F9", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        .guide-diagram-hint { display: none; margin: 0 0 8px; color: #475569; font-size: 13px; }
        .guide-diagram-scroll:focus-visible { outline: 3px solid #1d4ed8; outline-offset: 3px; }
        @keyframes flow    { 0%{stroke-dashoffset:30} 100%{stroke-dashoffset:0} }
        @keyframes ping    { 0%{r:8;opacity:0.8} 100%{r:18;opacity:0} }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .step-btn-hover { transition: all 0.2s; }
        .step-btn-hover:hover { transform: translateY(-3px); }
        @media (max-width: 900px) {
          .process-step-grid { grid-template-columns: minmax(0, 1fr) !important; }
        }
        @media (max-width: 640px) {
          .process-main { padding: 12px 12px 60px !important; }
          .process-step-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .guide-diagram-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .guide-diagram-scroll > div { min-width: 760px; }
          .guide-diagram-hint { display: block !important; }
          .process-overview-row { grid-template-columns: 48px minmax(0, 1fr) !important; }
          .process-overview-row .overview-right-cols { grid-column: 2; }
          .process-overview-row .overview-right-cols button { min-height: 44px; }
          .process-view-toggles { padding: 8px 12px !important; flex-wrap: wrap !important; gap: 6px !important; }
          .process-view-toggles .stream-switcher { width: 100% !important; justify-content: center !important; margin-right: 0 !important; }
          .process-view-toggles .view-divider { display: none !important; }
          .process-view-toggles .view-btn { flex: 1 !important; text-align: center !important; min-height: 36px !important; }
          .process-flow-map-card { padding: 14px 12px !important; }
          .process-flow-map-label { font-size: 12px !important; }
        }
      `}</style>

      <SiteNav currentPath="/distribution-guide" />
      <GuideNav
        guideId="water-distribution"
        currentStepId={activeStep.id}
        currentStepLabel={activeStep.label}
        totalSteps={DIST_STEPS.length}
      />

      {/* ── VIEW TOGGLES ── */}
      <div className="process-view-toggles" style={{ background: "#F8FAFC", borderBottom: "1px solid #E5E7EB", padding: "9px 28px", display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {([['map', '🗺️ Process Map'], ['learn', '🔬 Step Explorer'], ['overview', '📋 Full Overview']] as const).map(([v, l]) => (
          <button key={v} className="view-btn" onClick={() => setView(v)} style={{
            padding: "7px 16px", borderRadius: 8,
            border: `1px solid ${view === v ? "#0369A1" : "#E5E7EB"}`,
            background: view === v ? "#E0F2FE" : "transparent",
            color: view === v ? "#0369A1" : "#64748B",
            fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
            transition: "all 0.15s",
          }}>{l}</button>
        ))}
      </div>

      {/* ── MAIN ── */}
      <div className="process-main" style={{ padding: "24px 28px 60px", maxWidth: 1200, margin: "0 auto" }}>

        {/* Flow map */}
        <div className="process-flow-map-card" style={{
          background: "#fff", borderRadius: 16, padding: "20px", marginBottom: 20,
          boxShadow: "0 2px 12px rgba(0,0,0,0.05)", border: "1px solid #E5E7EB",
        }}>
          <div className="process-flow-map-label" style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 14 }}>
            WATER DISTRIBUTION SYSTEM — SELECT ANY STEP TO EXPLORE
          </div>
          <FlowMap active={activeStep} onSelect={handleStepSelect} />
        </div>

        {/* ── PROCESS MAP ── */}
        {view === "map" && (
          <div style={{ animation: "fadeUp 0.35s ease both" }}>
            <div style={{ background: "#fff", borderRadius: 16, padding: "28px 24px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #E5E7EB" }}>
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#0F172A", marginBottom: 4 }}>Complete Water Distribution System</div>
                <div style={{ fontSize: 13, color: "#5B6B82" }}>All 7 stages from treatment plant to consumer tap — tap any step to open it in the Step Explorer</div>
              </div>
              <DistributionMap
                activeStepId={activeStep.id}
                onStepClick={(id) => {
                  const step = DIST_STEPS.find(s => s.id === id);
                  if (step) { handleStepSelect(step); setView("learn"); }
                }}
              />
              <div style={{ marginTop: 24, borderTop: "1px solid #F1F5F9", paddingTop: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 12 }}>CHLORINE RESIDUAL JOURNEY THROUGH DISTRIBUTION</div>
                <div role="region" aria-label="Distribution system stages" tabIndex={0} style={{ display: "flex", alignItems: "center", gap: 0, overflowX: "auto" }}>
                  {[
                    { label: "Pump Station", value: "0.5–2.0 mg/L", color: "#0369A1", bg: "#E0F2FE" },
                    { label: "Transmission", value: "0.3–1.5 mg/L", color: "#1D4ED8", bg: "#EFF6FF" },
                    { label: "Storage", value: "0.2–1.0 mg/L", color: "#7C3AED", bg: "#EDE9FE" },
                    { label: "Pressure Zones", value: "0.2–1.0 mg/L", color: "#047857", bg: "#D1FAE5" },
                    { label: "Dist. Mains", value: "0.1–0.8 mg/L", color: "#B45309", bg: "#FEF3C7" },
                    { label: "Service Conn.", value: "0.05–0.5 mg/L", color: "#B91C1C", bg: "#FEE2E2" },
                    { label: "Consumer Tap", value: "≥0.05 mg/L ✓", color: "#047857", bg: "#D1FAE5" },
                  ].map((q, qi, arr) => (
                    <div key={qi} style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                      <div style={{ background: q.bg, border: `1px solid ${q.color}40`, borderRadius: 10, padding: "8px 12px", textAlign: "center", minWidth: 90 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: q.color, marginBottom: 2 }}>{q.label}</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#374151" }}>{q.value}</div>
                      </div>
                      {qi < arr.length - 1 && (
                        <div style={{ display: "flex", alignItems: "center", padding: "0 4px" }}>
                          <div style={{ width: 16, height: 2, background: "#E2E8F0" }} />
                          <span style={{ fontSize: 12, color: "#CBD5E1" }}>›</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── STEP EXPLORER ── */}
        {view === "learn" && (
          <div key={activeStep.id} style={{ animation: "fadeUp 0.35s ease both" }}>
            <div className="process-step-grid" style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: 20 }}>

              {/* LEFT */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                {/* Diagram card */}
                <div style={{
                  background: "#fff", borderRadius: 16, padding: "24px",
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
                  border: `1px solid ${activeStep.color}25`,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <div style={{
                      width: 42, height: 42, borderRadius: 10, background: activeStep.bg,
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
                    }}>{activeStep.icon}</div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{
                          fontSize: 12, fontWeight: 700, color: activeStep.color,
                          background: activeStep.bg, padding: "3px 8px", borderRadius: 20,
                        }}>STEP {activeStep.num}</span>
                        <span style={{ fontSize: 12, color: "#5B6B82" }}>{activeStep.equipment}</span>
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#0F172A", marginTop: 2 }}>
                        {activeStep.label}
                      </div>
                    </div>
                  </div>

                  {/* Instruction banner */}
                  <div style={{
                    background: activeStep.bg, borderRadius: 10, padding: "10px 14px",
                    marginBottom: 16, display: "flex", alignItems: "center", gap: 8,
                  }}>
                    <span style={{ fontSize: 16 }}>👆</span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: activeStep.color }}>
                        Interactive Diagram
                      </div>
                      <div style={{ fontSize: 12, color: "#5B6B82" }}>
                        Select a label on the diagram to learn about that part
                      </div>
                    </div>
                  </div>

                  {/* SVG diagram */}
                  <p className="guide-diagram-hint">Swipe sideways to see the whole diagram.</p>
                  <div className="guide-diagram-scroll" role="region" aria-label="Step diagram" tabIndex={0} style={{ width: "100%" }}>
                    <div style={{ width: "100%" }}>
                      <DistDiagramFor
                        stepId={activeStep.id}
                        color={activeStep.color}
                        active={activeLabel}
                        onClick={handleLabelClick}
                      />
                    </div>
                  </div>

                  {/* Label info popup */}
                  {activeLabel && labelDesc && (
                    <div style={{
                      marginTop: 14, background: activeStep.bg, borderRadius: 12,
                      padding: "14px 16px", border: `1px solid ${activeStep.color}40`,
                      animation: "fadeUp 0.25s ease both",
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: activeStep.color }}>
                          📍 Component Detail
                        </div>
                        <button onClick={() => setActiveLabel(null)} style={{
                          background: "none", border: "none", cursor: "pointer",
                          color: "#5B6B82", fontSize: 18, lineHeight: 1,
                        }}>×</button>
                      </div>
                      <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.7 }}>{labelDesc}</div>
                    </div>
                  )}
                  {activeLabel && !labelDesc && (
                    <div style={{
                      marginTop: 14, background: "#F1F5F9", borderRadius: 12,
                      padding: "12px 16px", border: "1px solid #E5E7EB",
                      animation: "fadeUp 0.25s ease both",
                    }}>
                      <div style={{ fontSize: 13, color: "#5B6B82" }}>
                        Detailed description coming soon for this component.
                      </div>
                    </div>
                  )}
                </div>

                {/* System status card */}
                <WQCard quality={activeStep.waterQuality} color={activeStep.color} />
              </div>

              {/* RIGHT */}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                {/* Description */}
                <div style={{
                  background: "#fff", borderRadius: 16, padding: "22px",
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #E5E7EB",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 10 }}>
                    WHAT HAPPENS HERE
                  </div>
                  <div style={{ fontSize: 13, color: "#374151", lineHeight: 1.75 }}>{activeStep.fullDesc}</div>
                </div>

                {/* Key exam points */}
                <div style={{
                  background: "#fff", borderRadius: 16, padding: "22px",
                  boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #E5E7EB",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", letterSpacing: "0.1em", marginBottom: 12 }}>
                    ⚡ KEY EXAM POINTS
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {activeStep.keyPoints.map((pt, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        <div style={{
                          width: 20, height: 20, borderRadius: "50%", background: activeStep.bg,
                          border: `2px solid ${activeStep.color}`, display: "flex", alignItems: "center",
                          justifyContent: "center", fontSize: 12, fontWeight: 800,
                          color: activeStep.color, flexShrink: 0, marginTop: 1,
                        }}>{i + 1}</div>
                        <div style={{ fontSize: 12, color: "#374151", lineHeight: 1.55 }}>{pt}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Content authority */}
                <div style={{
                  background: "#E0F2FE", borderRadius: 14, padding: "16px 18px",
                  border: "1px solid #BAE6FD", borderLeft: "4px solid #0369A1",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0369A1", letterSpacing: "0.1em", marginBottom: 6 }}>
                    EXAM GUIDANCE · ONTARIO CONTEXT
                  </div>
                  <div style={{ fontSize: 13, color: "#0C4A6E", lineHeight: 1.65 }}>{activeStep.regulation}</div>
                  <div style={{ fontSize: 12, color: "#5B6B82", lineHeight: 1.55, marginTop: 8 }}>
                    Confirm current requirements against the official legislation and your facility procedures.
                  </div>
                </div>

                {/* Prev / Next */}
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={() => stepIdx > 0 && handleStepSelect(DIST_STEPS[stepIdx - 1])}
                    disabled={stepIdx === 0}
                    style={{
                      flex: 1, padding: "11px", borderRadius: 10, border: "1px solid #E5E7EB",
                      background: "#fff", color: "#374151", fontSize: 12, fontWeight: 600,
                      cursor: stepIdx === 0 ? "not-allowed" : "pointer",
                      opacity: stepIdx === 0 ? 0.4 : 1, fontFamily: "inherit", transition: "all 0.15s",
                    }}
                  >← Previous</button>
                  <button
                    onClick={() => stepIdx < DIST_STEPS.length - 1 && handleStepSelect(DIST_STEPS[stepIdx + 1])}
                    disabled={stepIdx === DIST_STEPS.length - 1}
                    style={{
                      flex: 1, padding: "11px", borderRadius: 10, border: "none",
                      background: stepIdx === DIST_STEPS.length - 1 ? "#E5E7EB" : "linear-gradient(135deg,#0369A1,#1757B8)",
                      color: stepIdx === DIST_STEPS.length - 1 ? "#94A3B8" : "#fff",
                      fontSize: 12, fontWeight: 700,
                      cursor: stepIdx === DIST_STEPS.length - 1 ? "not-allowed" : "pointer",
                      fontFamily: "inherit", transition: "all 0.15s",
                    }}
                  >Next Step →</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── FULL OVERVIEW ── */}
        {view === "overview" && (
          <div style={{ animation: "fadeUp 0.35s ease both" }}>
            <div style={{
              background: "#fff", borderRadius: 16, padding: "28px",
              boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #E5E7EB",
            }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#0F172A", marginBottom: 22 }}>
                Complete Water Distribution System — WPI / Ontario
              </div>
              {DIST_STEPS.map((s, i) => (
                <div key={s.id}>
                  <div className="process-overview-row" style={{
                    display: "grid", gridTemplateColumns: "48px 1fr 1fr 200px",
                    gap: 16, alignItems: "start", padding: "20px 0",
                    borderBottom: i < DIST_STEPS.length - 1 ? "1px solid #F1F5F9" : "none",
                  }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: 12, background: s.bg,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      border: `2px solid ${s.color}50`, fontSize: 22,
                    }}>{s.icon}</div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{
                          fontSize: 12, fontWeight: 700, color: s.color,
                          background: s.bg, padding: "2px 8px", borderRadius: 20,
                        }}>STEP {s.num}</span>
                        <span style={{ fontSize: 13, fontWeight: 800, color: "#0F172A" }}>{s.label}</span>
                      </div>
                      <div style={{ fontSize: 13, color: "#5B6B82", lineHeight: 1.6 }}>{s.fullDesc}</div>
                    </div>
                    <div className="overview-right-cols">
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", marginBottom: 8, letterSpacing: "0.08em" }}>
                        KEY POINTS
                      </div>
                      {s.keyPoints.slice(0, 3).map((p, pi) => (
                        <div key={pi} style={{ fontSize: 13, color: "#374151", marginBottom: 5, display: "flex", gap: 6 }}>
                          <span style={{ color: s.color, fontWeight: 700 }}>›</span>{p}
                        </div>
                      ))}
                    </div>
                    <div className="overview-right-cols">
                      <div style={{ fontSize: 13, fontWeight: 700, color: s.color, marginBottom: 6 }}>
                        {Object.entries(s.waterQuality)[0]?.[0]}: {Object.entries(s.waterQuality)[0]?.[1]}
                      </div>
                      <button
                        onClick={() => { handleStepSelect(s); setView("learn"); }}
                        style={{
                          padding: "6px 14px", borderRadius: 8, border: `1px solid ${s.color}40`,
                          background: s.bg, color: s.color, fontSize: 12, fontWeight: 700,
                          cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                        }}
                      >Explore →</button>
                    </div>
                  </div>
                  {i < DIST_STEPS.length - 1 && (
                    <div style={{ padding: "2px 0 2px 20px", display: "flex", alignItems: "center", gap: 4 }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#CBD5E1" }} />
                      <div style={{ width: 1, height: 14, background: "#E5E7EB", marginLeft: 4 }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
