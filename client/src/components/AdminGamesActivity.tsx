import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { getCourseByKey } from "@shared/courseRegistry";
import { DRILL_MODES } from "./InteractiveDrill";

/** Games activity on the founder overview, with the list of who played. */
export default function AdminGamesActivity() {
  const [days, setDays] = useState<7 | 30>(30);
  const [returningOnly, setReturningOnly] = useState(true);
  const query = trpc.admin.gameActivity.useQuery({ days }, { retry: false });
  const playersQ = trpc.admin.gamePlayers.useQuery({ days }, { retry: false });
  const allPlayers = playersQ.data?.players ?? [];
  const shownPlayers = returningOnly ? allPlayers.filter(player => player.returning) : allPlayers;
  const data = query.data;
  return <section className="admin-priority-card admin-games-activity" aria-labelledby="games-activity-title">
    <div className="admin-panel-heading">
      <div><h2 id="games-activity-title">Games activity</h2><p>Course games only · Separate from quizzes and readiness</p></div>
      <label>Period <select value={days} onChange={event => setDays(Number(event.target.value) as 7 | 30)}>
        <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option>
      </select></label>
    </div>
    {query.isError ? <div className="admin-games-message" role="alert"><p>Games activity couldn’t be loaded. Counts are unavailable.</p><button type="button" className="admin-text-action" onClick={() => void query.refetch()}>Try again</button></div>
      : query.isPending ? <p className="admin-games-message" role="status">Loading games activity…</p>
      : data && <>
        {data.roundsStarted === 0 ? <p className="admin-games-message" role="status">No tracked course-game answers in this period. Opening a game does not count as playing.</p> : <>
          <dl className="admin-games-metrics">
            {[["Players (estimate)", data.players], ["Rounds started", data.roundsStarted], ["Rounds completed", data.roundsCompleted], ["Questions answered", data.questionsAnswered], ["Returning players", data.returningPlayers]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{Number(value).toLocaleString()}</dd></div>)}
          </dl>
          <section className="admin-games-players" aria-labelledby="games-players-title" style={{ padding: "14px 0", borderTop: "1px solid #E2E8F0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <h3 id="games-players-title" style={{ margin: 0, fontSize: 15 }}>Who played</h3>
              <div role="group" aria-label="Players shown" style={{ display: "flex", gap: 6 }}>
                <button type="button" className="admin-text-action" aria-pressed={returningOnly} onClick={() => setReturningOnly(true)}>Returning players ({allPlayers.filter(player => player.returning).length})</button>
                <button type="button" className="admin-text-action" aria-pressed={!returningOnly} onClick={() => setReturningOnly(false)}>Everyone ({allPlayers.length})</button>
              </div>
            </div>
            {playersQ.isPending && <p role="status">Loading players…</p>}
            {playersQ.isError && <p role="alert">The player list could not load. <button type="button" className="admin-text-action" onClick={() => void playersQ.refetch()}>Try again</button></p>}
            {playersQ.data && (!shownPlayers.length ? <p>{returningOnly ? "No one has played on two or more days in this period yet." : "No players in this period."}</p> : <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto", marginTop: 10 }}>
              <table aria-label="Game players" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr>{["Player", "Days played", "Questions", "Rounds", "Last played", "Courses"].map(label => <th key={label} style={{ textAlign: "left", padding: "7px 10px", borderBottom: "1px solid #E2E8F0", whiteSpace: "nowrap" }}>{label}</th>)}</tr></thead>
                <tbody>{shownPlayers.map(player => <tr key={player.key}>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5" }}>{player.kind === "anonymous" ? <span style={{ color: "#5B6B82" }}>Not signed in (one browser)</span> : player.selection ? <><strong>{player.name ?? player.email}</strong>{player.name && player.email && <div style={{ fontSize: 12, color: "#5B6B82" }}>{player.email}</div>}</> : <span style={{ color: "#5B6B82" }}>Signed-in learner (not matched)</span>}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5" }}>{player.daysPlayed}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5" }}>{player.questionsAnswered.toLocaleString()}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5" }}>{player.roundsStarted}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5", whiteSpace: "nowrap" }}>{new Date(player.lastPlayedAt).toLocaleString()}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #EEF2F5" }}>{player.courses.map(course => getCourseByKey(course)?.shortName ?? course).join(", ")}</td>
                </tr>)}</tbody>
              </table>
            </div>)}
            <p style={{ fontSize: 12, color: "#5B6B82", margin: "8px 0 0" }}>Signed-in players are matched to their account or verified email. Players who were not signed in can only be counted per browser, so they cannot be named. Returning means playing on two or more different days in this period.</p>
          </section>
          <div className="admin-games-popular">
            <p><strong>Popular courses</strong><br />{data.popularCourses.map(item => `${getCourseByKey(item.key)?.displayName ?? item.key} (${item.rounds})`).join(" · ")}</p>
            <p><strong>Popular modes</strong><br />{data.popularModes.map(item => `${DRILL_MODES.find(mode => mode.id === item.key)?.label ?? item.key} (${item.rounds})`).join(" · ")}</p>
          </div>
        </>}
        <details className="admin-games-message admin-metric-definition"><summary>How these counts work</summary>
          <p>A round starts at its first answered activity—not a page visit. Untimed completion means every delivered activity was answered; timed completion means the timer expired or End round was chosen after at least one answer. Skips do not count as answers. Timed repeats count as separate answers.</p>
          <p>{data.identifiedPlayers.toLocaleString()} identified account/verified-email identities and {data.anonymousBrowsers.toLocaleString()} anonymous browsers in this period. Anonymous counts are browser estimates, not unique people; clearing storage, changing browsers or signing in can count again. No names or emails are stored in game events; the player list above matches signed-in players back to their account for admins only.</p>
          <p>Returning players answered on at least two distinct UTC days within this period. Popularity counts rounds started. Completion counts finishes in this period, including rounds started earlier. Internal/admin and known test identities are excluded; signed-out internal browsers cannot be recognized. Privacy opt-outs and reporting failures are not counted.</p>
          <p>{data.firstTrackedAt ? `Tracking since ${new Date(data.firstTrackedAt).toLocaleDateString()}.` : "Tracking starts with the first eligible answer after release."} No historical backfill. Public introductory demos are excluded.</p>
          <button type="button" className="admin-text-action" disabled={query.isFetching} onClick={() => void query.refetch()}>{query.isFetching ? "Refreshing…" : "Refresh games activity"}</button>
        </details>
      </>}
  </section>;
}
