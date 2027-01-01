/**
 * ModuleOverview — Study note panel shown above the question card
 * when a specific module is selected in the quiz.
 *
 * Auto-expands when first shown (defaultExpanded=true).
 * Renders: intro paragraph, key concept cards, optional table, and exam tips.
 */

import { ChevronDown, NotebookText } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ModuleOverview } from "@/lib/questionTypes";
import { useStudyText } from "@/lib/studyLocale";

// Normalise legacy `keyTopics: string[]` shape into `keyPoints` so the component
// never crashes on distribution/collection banks that were seeded with the old schema.
function normaliseOverview(overview: ModuleOverview & { keyTopics?: string[] }): ModuleOverview {
  if (overview.keyPoints) return overview as ModuleOverview;
  const topics: string[] = (overview as any).keyTopics ?? [];
  return {
    ...overview,
    keyPoints: topics.map(t => ({ heading: t, body: "" })),
    examTips: (overview as any).examTips ?? [],
  };
}

interface ModuleOverviewProps {
  overview: ModuleOverview;
  moduleName: string;
  moduleColor?: string;
  moduleBg?: string;
  defaultExpanded?: boolean;
  children?: ReactNode;
}

export default function ModuleOverviewPanel({
  overview,
  moduleName,
  moduleColor = "#0369A1",
  moduleBg = "#DBEAFE",
  defaultExpanded = true,
  children,
}: ModuleOverviewProps) {
  const t = useStudyText();
  const [expanded, setExpanded] = useState(defaultExpanded);
  // Normalise legacy keyTopics shape so we never crash on old-schema banks
  overview = normaliseOverview(overview as any);

  return (
    <div style={{
      background: "#fff",
      borderRadius: 14,
      marginBottom: 16,
      border: `1.5px solid ${moduleColor}33`,
      overflow: "hidden",
      fontFamily: "'Sora', sans-serif",
      boxShadow: expanded ? `0 2px 12px ${moduleColor}18` : "none",
    }}>
      {/* ── Header / toggle ── */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(v => !v)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 18px",
          background: moduleBg,
          border: "none",
          cursor: "pointer",
          fontFamily: "inherit",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <NotebookText size={21} color={moduleColor} aria-hidden style={{ flexShrink: 0 }} />
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 16, fontWeight: 750, color: "#172d48" }}>
              {t("notes.overview", { module: moduleName })}
            </div>
            <div style={{ fontSize: 13, color: "#425774", marginTop: 1 }}>
              {t(expanded ? "notes.collapse" : "notes.expand")}
            </div>
          </div>
        </div>
        <ChevronDown size={20} aria-hidden color={moduleColor}
          style={{ flexShrink: 0, transform: expanded ? "rotate(180deg)" : undefined }} />
      </button>

      {/* ── Expanded content ── */}
      {expanded && (
        <div style={{ padding: "20px 18px 18px" }}>

          {/* Intro */}
          <p style={{ fontSize: 16, color: "#233b58", lineHeight: 1.7, marginBottom: 18, marginTop: 0 }}>
            {overview.intro}
          </p>

          {/* Formula hint */}
          {overview.formulaHint && (
            <div style={{
              background: "#F0FDF4",
              border: "1.5px solid #86EFAC",
              borderRadius: 10,
              padding: "10px 14px",
              marginBottom: 18,
              fontSize: 13,
              color: "#166534",
              fontWeight: 700,
            }}>
              <div>{t("notes.formula")}</div>
              {overview.formulaHint}
            </div>
          )}

          {/* Key points */}
          {overview.keyPoints.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 12, marginBottom: 18 }}>
            {overview.keyPoints.map((kp, i) => (
              <div key={i} style={{
                background: "#F8FAFC",
                borderRadius: 10,
                padding: "12px 14px",
                borderLeft: `3px solid ${moduleColor}`,
              }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#17385e", marginBottom: 5 }}>
                  {kp.heading}
                </div>
                <div style={{ fontSize: 15, color: "#344861", lineHeight: 1.6 }}>
                  {kp.body}
                </div>
              </div>
            ))}
          </div>}

          {/* Optional table */}
          {overview.tableHeadings && overview.tableRows && (
            <div tabIndex={0} role="region" aria-label={moduleName} style={{ overflowX: "auto", marginBottom: 18 }}>
              <table style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 12,
                fontFamily: "inherit",
              }}>
                <thead>
                  <tr style={{ background: moduleBg }}>
                    {overview.tableHeadings.map((h, i) => (
                      <th key={i} style={{
                        padding: "8px 12px",
                        textAlign: "left",
                        color: moduleColor,
                        fontWeight: 800,
                        borderBottom: `2px solid ${moduleColor}33`,
                        whiteSpace: "nowrap",
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {overview.tableRows.map((row, ri) => (
                    <tr key={ri} style={{ borderBottom: "1px solid #E2E8F0" }}>
                      {row.map((cell, ci) => (
                        <td key={ci} style={{
                          padding: "8px 12px",
                          color: ci === 0 ? "#0F172A" : "#475569",
                          fontWeight: ci === 0 ? 700 : 400,
                          verticalAlign: "top",
                        }}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Exam tips */}
          {overview.examTips.length > 0 && <div style={{
            background: "#FFFBEB",
            border: "1.5px solid #FCD34D",
            borderRadius: 10,
            padding: "12px 14px",
          }}>
            <div style={{ fontSize: 14, fontWeight: 750, color: "#92400E", marginBottom: 8 }}>
              {t("notes.tips")}
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {overview.examTips.map((tip, i) => (
                <li key={i} style={{ fontSize: 14, color: "#78350F", lineHeight: 1.6, marginBottom: 3 }}>
                  {tip}
                </li>
              ))}
            </ul>
          </div>}

          {children && <div style={{ marginTop: 18 }}>{children}</div>}

        </div>
      )}
    </div>
  );
}
