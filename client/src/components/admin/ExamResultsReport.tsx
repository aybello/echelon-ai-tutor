import ReviewOutcome from "./ReviewOutcome";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { formatAdminPercent } from "@/lib/adminDashboard";

type Days = 30 | 90 | 365 | 0;
const RANGES: { days: Days; label: string }[] = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
  { days: 0, label: "All time" },
];

const card: React.CSSProperties = { background: "#fff", border: "1px solid #DDE6EC", borderRadius: 14, padding: "16px 18px" };
const th: React.CSSProperties = { textAlign: "left", padding: "8px 10px", fontSize: 11, fontWeight: 800, color: "#5B6B7A", textTransform: "uppercase", letterSpacing: "0.05em", borderBottom: "1px solid #E2E8F0" };
const td: React.CSSProperties = { padding: "9px 10px", fontSize: 13, borderBottom: "1px solid #EEF2F5", verticalAlign: "top" };

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 12, color: "#5B6B7A", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 850, color: "#0F172A", marginTop: 4 }}>{value}</div>
      {note && <div style={{ fontSize: 12, color: "#5B6B82", marginTop: 4, lineHeight: 1.45 }}>{note}</div>}
    </div>
  );
}

/** Admin tab: official exam results, after-exam follow-up reach and learner feedback. */
export default function ExamResultsReport({ enabled }: { enabled: boolean }) {
  const [days, setDays] = useState<Days>(90);
  const report = trpc.admin.examResultsReport.useQuery({ days }, { enabled, retry: false });
  const data = report.data;

  return (
    <section aria-labelledby="exam-results-title" style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h2 id="exam-results-title" style={{ margin: 0, fontSize: 18 }}>Exam results</h2>
        <div role="group" aria-label="Time range" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {RANGES.map(range => (
            <button key={range.days} type="button" aria-pressed={days === range.days} onClick={() => setDays(range.days)}
              style={{ padding: "7px 12px", borderRadius: 999, border: "1px solid #CBD5E1", background: days === range.days ? "#0F172A" : "#fff", color: days === range.days ? "#fff" : "#0F172A", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <ReviewOutcome />
      {report.isLoading && <p role="status">Loading exam results…</p>}
      {report.isError && <p role="alert" style={{ color: "#B91C1C" }}>Exam results could not load: {report.error.message}</p>}

      {data && <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
          <Stat label="Pass rate" value={formatAdminPercent(data.totals.passRate)} note={`${data.totals.passed} passed · ${data.totals.failed} did not pass${data.totals.noShow ? ` · ${data.totals.noShow} no-show` : ""}`} />
          <Stat label="Results recorded" value={data.totals.recorded} note={`${data.totals.selfReported} by learners · ${data.totals.managerRecorded} by team managers`} />
          <Stat label="Follow-up emails sent" value={data.followUp.firstEmailsSent + data.followUp.remindersSent} note={`${data.followUp.firstEmailsSent} initial requests · ${data.followUp.remindersSent} reminders · ${data.followUp.pastExamDates} past exam dates in this range`} />
          <Stat label="Results for exams with follow-up" value={formatAdminPercent(data.followUp.responseRate)} note={`${data.followUp.answered} of ${data.followUp.firstEmailsSent} exams with a follow-up have a recorded result`} />
          <Stat label="How well Echelon prepared them" value={data.feedback.averageRating === null ? "—" : `${data.feedback.averageRating}/5`} note={`${data.feedback.count} ratings · ${[5, 4, 3, 2, 1].map(score => `${score}★ ${data.feedback.ratingCounts[score as 1 | 2 | 3 | 4 | 5]}`).join(" · ")}`} />
        </div>
        <p style={{ margin: 0, fontSize: 12, color: "#5B6B82" }}>
          Each learner counts once per course using the latest exam date available. The pass rate leaves out no-shows. Results are self-reported or entered by a team manager, not confirmed with the certifying body. Readiness averages include only learner estimates reconstructed from activity before the exam date (UTC). Older recording-time estimates and manager scores are excluded.
        </p>

        <div style={card}>
          <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>By course</h3>
          {data.byCourse.length === 0 ? <p style={{ margin: 0, color: "#5B6B82", fontSize: 13 }}>No exam results recorded in this range yet.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>
                  <th style={th}>Course</th><th style={th}>Passed</th><th style={th}>Did not pass</th><th style={th}>No-show</th><th style={th}>Pass rate</th><th style={th}>Avg readiness, passed</th><th style={th}>Avg readiness, did not pass</th>
                </tr></thead>
                <tbody>
                  {data.byCourse.map(row => (
                    <tr key={row.courseKey}>
                      <td style={td}>{row.courseName}</td><td style={td}>{row.passed}</td><td style={td}>{row.failed}</td><td style={td}>{row.noShow}</td>
                      <td style={{ ...td, fontWeight: 800 }}>{formatAdminPercent(row.passRate)}</td>
                      <td style={td}>{row.avgReadinessPassed ?? "—"}</td><td style={td}>{row.avgReadinessFailed ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={card}>
          <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>What learners said after their exam</h3>
          {data.feedback.recent.length === 0 ? <p style={{ margin: 0, color: "#5B6B82", fontSize: 13 }}>No after-exam feedback in this range yet.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>Date</th><th style={th}>Course</th><th style={th}>Result</th><th style={th}>Rating</th><th style={th}>Comment</th><th style={th}>Learner</th></tr></thead>
                <tbody>
                  {data.feedback.recent.map((row, index) => (
                    <tr key={`${row.date}-${index}`}>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{row.date}</td>
                      <td style={td}>{row.courseName}</td>
                      <td style={{ ...td, color: row.result === "passed" ? "#15803D" : row.result === "failed" ? "#B45309" : "#64748B", fontWeight: 700 }}>{row.result === "passed" ? "Passed" : row.result === "failed" ? "Did not pass" : "—"}</td>
                      <td style={td}>{row.rating}/5</td>
                      <td style={{ ...td, maxWidth: 480, whiteSpace: "pre-wrap" }}>{row.comment || <span style={{ color: "#5B6B82" }}>No comment</span>}</td>
                      <td style={{ ...td, color: "#475569" }}>{row.email ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>}
    </section>
  );
}
