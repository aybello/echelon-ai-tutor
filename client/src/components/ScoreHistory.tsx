/**
 * ScoreHistory — displays the last 5 mock exam attempts for a given session/stream.
 * Used on the results screen of Class1MockExam and WQAMockExam.
 */
import { trpc } from "@/lib/trpc";
import { isPaCourse } from "@shared/pennsylvaniaSession";
import { quebecStudyBank, type QuebecStudyKey } from "@shared/quebecStudyBanks";
import { QC_PRACTICE_MOCK } from "@shared/quebecBanks";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS } from "@shared/texasElectricianBlueprint";

interface ScoreHistoryProps {
  sessionId: string;
  examType: "class1" | "wqa" | "oit" | "oit-ww" | "class1-water" | "class1-ww" | "class2-water" | "class2-ww" | "class3-water" | "class3-ww" | "class4-water" | "class4-ww" | "wpi-class1-water" | "wpi-class2-water" | "wpi-class3-water" | "wpi-class4-water" | "wpi-class1-wastewater" | "wpi-class2-wastewater" | "wpi-class3-wastewater" | "wpi-class4-wastewater" | "wpi-class1-water-dist" | "wpi-class2-water-dist" | "wpi-class3-water-dist" | "wpi-class4-water-dist" | "wpi-class1-water-coll" | "wpi-class2-water-coll" | "wpi-class3-water-coll" | "wpi-class4-water-coll" | "class1-water-dist" | "limited-surface-water" | "class2-water-dist" | "class3-water-dist" | "class4-water-dist" | "class1-wastewater-coll" | "class2-wastewater-coll" | "class3-wastewater-coll" | "class4-wastewater-coll" | "us-class1-water" | "us-class1-water-dist" | "us-texas-class-d-water" | "pa-class-e-water-distribution" | "pa-wastewater-collection-e4" | "fl-water-distribution-l3" | "ca-wastewater-collection-csm1" | "ca-water-distribution-d1" | "ca-water-treatment-t1" | "ca-water-treatment-t2" | "ca-water-treatment-t3" | "ca-water-treatment-t4" | "ca-water-treatment-t5" | "ca-water-distribution-d2" | "ca-water-distribution-d3" | "ca-water-distribution-d4" | "ca-water-distribution-d5" | "ca-wastewater-treatment-i" | "ca-wastewater-treatment-iv" | "ca-wastewater-treatment-v" | "ca-wastewater-collection-csm2" | "ca-wastewater-collection-csm3" | "ca-wastewater-collection-csm4" | "fl-water-treatment-c" | "fl-water-treatment-d" | "fl-water-treatment-b" | "fl-water-treatment-a" | "fl-water-distribution-l2" | "fl-water-distribution-l1" | "fl-wastewater-treatment-d" | "fl-wastewater-treatment-c" | "fl-wastewater-treatment-b" | "fl-wastewater-treatment-a" | "nm-cs1-wastewater-collection" | "pa-wastewater-treatment-part1-general" | "tx-wastewater-d" | "tx-wastewater-treatment-c" | "tx-wastewater-b" | "tx-wastewater-a" | "tx-water-c" | "tx-water-b" | "tx-water-a" | "ut-water-distribution-d1" | "la-water-distribution" | "de-wastewater-treatment" | "ky-water-treatment-surface" | "ky-water-treatment-groundwater" | "ne-water-operator-grade-iv" | "nd-water-distribution" | "nm-water-distribution-ds1" | "wi-wastewater-general" | "newea-collection-grade-1" | "tx-water-c-distribution" | "tx-water-c-groundwater" | "tx-water-c-surface" | "tx-water-b-distribution" | "tx-water-b-groundwater" | "tx-water-b-surface" | "tx-wastewater-collection-i" | "tx-wastewater-collection-ii" | "tx-wastewater-collection-iii" | "pa-water-treatment" | "ca-wastewater-treatment" | "wi-water-treatment" | "wi-water-distribution" | "ut-water-treatment" | "ky-water-distribution" | "de-water-treatment" | "de-water-distribution" | "ne-water-treatment" | "nm-water-treatment" | "nm-wastewater-treatment" | "fl-wastewater-treatment" | "ne-wastewater-treatment" | "wi-wastewater-ss-basic" | "ky-wastewater-treatment" | "ky-wastewater-collection" | "ut-wastewater-treatment" | "ut-wastewater-collection" | "oh-water-treatment" | "oh-water-distribution" | "oh-wastewater-treatment" | "oh-wastewater-collection" | "nc-water-treatment" | "nc-water-distribution" | "nc-wastewater-treatment" | "nc-wastewater-collection" | "abc-water-treatment" | "abc-water-distribution" | "abc-wastewater-treatment" | "abc-wastewater-collection" | "il-water-supply" | "il-wastewater-treatment" | "il-wastewater-collection" | "mi-water-treatment" | "mi-water-distribution" | "mi-wastewater-treatment" | "ny-water-treatment" | "ny-water-distribution" | "in-water-treatment" | "in-water-distribution" | "in-wastewater-treatment" | "mn-water-supply" | "mn-wastewater-treatment" | "mn-wastewater-collection" | "ok-water-treatment" | "ok-water-distribution" | "ok-wastewater-treatment" | "ok-wastewater-collection" | "la-water-treatment" | "la-wastewater-treatment" | "la-wastewater-collection" | "nd-water-treatment" | "nd-wastewater-treatment" | "nd-wastewater-collection" | "ks-water-supply" | "ks-wastewater-treatment" | "wv-water-treatment" | "wv-water-distribution" | "wv-wastewater-treatment" | "ri-wastewater-treatment" | "ar-wastewater-treatment" | "co-water-treatment" | "co-water-distribution" | "co-wastewater-treatment" | "co-wastewater-collection" | "ia-water-treatment" | "ia-water-distribution" | "ia-wastewater-treatment" | "ia-wastewater-collection" | "ms-water-treatment" | "ms-water-distribution" | "ms-wastewater-treatment" | "ms-wastewater-collection" | "mo-water-treatment" | "mo-water-distribution" | "mo-wastewater-treatment" | "mo-wastewater-collection" | "vt-water-treatment" | "vt-water-distribution" | "vt-wastewater-treatment" | "vt-wastewater-collection" | "electrician-309a" | "tx-journeyman-electrician" | QuebecStudyKey;
  stream?: "water" | "wastewater";
  /** The current attempt's score (0–1) — excluded from the history list since it's already shown in the hero */
  currentResultId?: number;
  /** If true, only shows Math Practice (calc-only) sessions */
  calcOnly?: boolean;
}

function formatDate(d: Date | string, french: boolean): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString(french ? "fr-CA" : "en-CA", { month: "short", day: "numeric", year: "numeric" });
}

function formatTime(seconds: number | null): string {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

export default function ScoreHistory({ sessionId, examType, stream, calcOnly }: ScoreHistoryProps) {
  const { data: saved, isLoading } = trpc.exam.getHistory.useQuery(
    { sessionId, examType, stream, calcOnly },
    { enabled: !!sessionId }
  );

  const bank = quebecStudyBank(examType);
  const french = !!bank;
  // The two Texas electrician parts are separate exams. Show only the part just finished, which its scored length identifies.
  const part = examType === TEXAS_ELECTRICIAN.courseKey
    ? TEXAS_ELECTRICIAN_PART_KEYS.find(key => TEXAS_ELECTRICIAN_PARTS[key].scored === saved?.[0]?.total) : undefined;
  const history = part ? saved?.filter(result => result.total === TEXAS_ELECTRICIAN_PARTS[part].scored) : saved;
  const title = french ? "Historique des résultats" : part ? `Your ${TEXAS_ELECTRICIAN_PARTS[part].name} Scores` : "Your Score History";
  const threshold = bank && "passPercent" in bank ? bank.passPercent : Math.round(QC_PRACTICE_MOCK.passThreshold * 100);
  if (isLoading) {
    return (
      <div style={{ background: "#fff", borderRadius: 20, padding: "24px", marginBottom: 24, boxShadow: "0 2px 12px rgba(0,0,0,0.05)" }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#0F172A", marginBottom: 16 }}>📈 {title}</div>
        <div style={{ display: "flex", gap: 8 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{ flex: 1, height: 60, background: "#F1F5F9", borderRadius: 12, animation: "pulse 1.5s infinite" }} />
          ))}
        </div>
      </div>
    );
  }

  if (!history || history.length === 0) {
    return null; // Don't show the panel if there's no history yet
  }

  // Reverse so oldest is on the left (trend left→right)
  const sorted = [...history].reverse();

  // Trend arrow: compare most recent to second most recent
  const latest = history[0];
  const prev = history[1];
  let trendIcon = "";
  let trendColor = "#64748B";
  if (prev) {
    const latestPct = latest.score / latest.total;
    const prevPct = prev.score / prev.total;
    if (latestPct > prevPct + 0.02) { trendIcon = "↑"; trendColor = "#15803D"; }
    else if (latestPct < prevPct - 0.02) { trendIcon = "↓"; trendColor = "#B91C1C"; }
    else { trendIcon = "→"; trendColor = "#92400E"; }
  }

  return (
    <div style={{ background: "#fff", borderRadius: 20, padding: "24px", marginBottom: 24, boxShadow: "0 2px 12px rgba(0,0,0,0.05)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#0F172A" }}>📈 {title}</div>
          {calcOnly && (
            <span style={{ fontSize: 12, fontWeight: 700, color: "#7C3AED", background: "#F5F3FF", padding: "2px 8px", borderRadius: 6, border: "1px solid #DDD6FE" }}>🧮 {french ? "Calculs" : "Math Practice"}</span>
          )}
        </div>
        {trendIcon && (
          <div style={{ fontSize: 13, fontWeight: 700, color: trendColor }}>
            {trendIcon} {french
              ? (trendIcon === "↑" ? "Progression" : trendIcon === "↓" ? "Baisse" : "Stable")
              : (trendIcon === "↑" ? "Improving" : trendIcon === "↓" ? "Declining" : "Steady")}
          </div>
        )}
      </div>

      {/* Mini bar chart */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 56, marginBottom: 16 }}>
        {sorted.map((r, i) => {
          const pct = r.score / r.total;
          const isLatest = i === sorted.length - 1;
          const barColor = r.passed === "yes" ? "#15803D" : "#B91C1C";
          const barHeight = Math.max(8, Math.round(pct * 56));
          return (
            <div
              key={r.id}
              title={`${Math.round(pct * 100)}% — ${formatDate(r.createdAt, french)}`}
              style={{
                flex: 1,
                height: barHeight,
                background: barColor,
                borderRadius: "4px 4px 0 0",
                opacity: isLatest ? 1 : 0.55,
                border: isLatest ? `2px solid ${barColor}` : "none",
                cursor: "default",
                transition: "height 0.4s ease",
              }}
            />
          );
        })}
        {/* Fill empty slots so bars are consistent width */}
        {Array.from({ length: Math.max(0, 5 - sorted.length) }).map((_, i) => (
          <div key={`empty-${i}`} style={{ flex: 1, height: 4, background: "#F1F5F9", borderRadius: "4px 4px 0 0" }} />
        ))}
      </div>

      {/* Pennsylvania history may mix the general practice mock and state sessions. */}
      <div style={{ fontSize: 12, color: "#5B6B82", marginBottom: 12, textAlign: "right" }}>
        {french
          ? <>Seuil de réussite de la simulation : {threshold} % &nbsp;|&nbsp; {history.length === 1 ? "Dernière tentative" : `${history.length} dernières tentatives`}</>
          : <>{isPaCourse(examType) ? "Pass mark varies by test" : "Pass mark: 70%"} &nbsp;|&nbsp; Last {history.length} attempt{history.length !== 1 ? "s" : ""}</>}
      </div>

      {/* Attempt rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {history.map((r, i) => {
          const pct = r.score / r.total;
          const passed = r.passed === "yes";
          const isLatest = i === 0;
          return (
            <div
              key={r.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 14px",
                borderRadius: 12,
                background: isLatest ? (passed ? "#F0FDF4" : "#FEF2F2") : "#F8FAFC",
                border: isLatest ? `1px solid ${passed ? "#BBF7D0" : "#FECACA"}` : "1px solid #F1F5F9",
              }}
            >
              {/* Pass/fail badge */}
              <div style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: passed ? "#15803D" : "#B91C1C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                flexShrink: 0,
              }}>
                {passed ? "✓" : "✗"}
              </div>

              {/* Score + date */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: french ? "wrap" : undefined }}>
                  <span style={{ fontSize: 18, fontWeight: 800, color: passed ? "#15803D" : "#B91C1C" }}>
                    {Math.round(pct * 100)}%
                  </span>
                  <span style={{ fontSize: 12, color: "#5B6B82" }}>
                    {r.score}/{r.total} {french ? "bonnes réponses" : "correct"}
                  </span>
                  {isLatest && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#7C3AED", background: "#F5F3FF", padding: "2px 6px", borderRadius: 6 }}>
                      {french ? "Dernière" : "Latest"}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: "#5B6B82", marginTop: 2 }}>
                  {formatDate(r.createdAt, french)} &nbsp;·&nbsp; {formatTime(r.timeTakenSeconds)}
                  {r.stream && <span> &nbsp;·&nbsp; {french
                    ? (r.stream === "wastewater" ? "Eaux usées" : "Eau potable")
                    : r.stream.charAt(0).toUpperCase() + r.stream.slice(1)}</span>}
                  {r.calcOnly === "yes" && <span style={{ color: "#7C3AED", fontWeight: 600 }}> &nbsp;·&nbsp; 🧮 {french ? "Calculs" : "Math"}</span>}
                </div>
              </div>

              {/* Score bar */}
              <div style={{ width: 60, flexShrink: 0 }}>
                <div style={{ height: 6, background: "#E2E8F0", borderRadius: 100 }}>
                  <div style={{
                    height: "100%",
                    width: `${pct * 100}%`,
                    background: passed ? "#15803D" : "#B91C1C",
                    borderRadius: 100,
                  }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
