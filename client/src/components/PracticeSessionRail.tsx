/**
 * Desktop side panel for the practice page: how this session is going, topic by topic.
 * Shown only on wide screens (CSS) and only while the AI tutor panel is closed.
 */
import { useStudyText } from "@/lib/studyLocale";
import { railMissedKey } from "@/lib/missedRetry";

type Answered = { module?: string; correct?: boolean };

export function summariseByModule(history: readonly Answered[]): Array<{ module: string; total: number; correct: number }> {
  const byModule = new Map<string, { total: number; correct: number }>();
  for (const item of history) {
    const name = item.module?.trim();
    if (!name) continue;
    const entry = byModule.get(name) ?? { total: 0, correct: 0 };
    entry.total += 1;
    if (item.correct) entry.correct += 1;
    byModule.set(name, entry);
  }
  return Array.from(byModule, ([module, v]) => ({ module, ...v })).sort((a, b) => b.total - a.total);
}

export default function PracticeSessionRail({ history, missedCount }: { history: readonly Answered[]; missedCount: number }) {
  const rows = summariseByModule(history);
  const t = useStudyText();
  return (
    <aside className="practice-session-rail" aria-label={t("rail.title")}>
      <h2>{t("rail.title")}</h2>
      {rows.length === 0 ? (
        <p className="practice-rail-empty">{t("rail.empty")}</p>
      ) : (
        <ul>
          {rows.map(row => {
            const pct = Math.round((row.correct / row.total) * 100);
            return (
              <li key={row.module}>
                <div className="practice-rail-row"><span>{row.module}</span><strong>{row.correct}/{row.total}</strong></div>
                <div className="practice-rail-bar" role="img" aria-label={t("rail.barAria", { pct, module: row.module })}><span style={{ width: `${pct}%` }} /></div>
              </li>
            );
          })}
        </ul>
      )}
      {missedCount > 0 && <p className="practice-rail-missed">{t(railMissedKey(missedCount), { count: missedCount })}</p>}
    </aside>
  );
}
