import type { RevisionConcept } from "./revisionConcepts";

/** One record per eligible question in one course. Times are epoch milliseconds.
 * An unseen item is a possible check, never evidence of success or failure. */
export type RevisionEvidence = {
  topic: string;
  concept: RevisionConcept;
  firstAt: number | null;
  firstRight: boolean;
  lastMissAt: number | null;
  unresolvedMockMiss: boolean;
};

const delay = 3 * 24 * 60 * 60 * 1000;

/** A repeat, even a perfect one, cannot establish transfer. Require a correct
 * first attempt on a different item at least 72 hours after the latest error.
 * A new error starts a new interval. This is study guidance, not a pass score. */
export function revisionTopics(rows: RevisionEvidence[], now: number) {
  const topics = new Map<string, {
    topic: string; concept: RevisionConcept; first: number; right: number; unseen: number;
    lastMiss: number | null; lastFreshSuccess: number | null; mockMisses: number;
  }>();
  for (const row of rows) {
    if (!row.topic.trim()) continue;
    const key = JSON.stringify([row.topic, row.concept]);
    const entry = topics.get(key) ?? {
      topic: row.topic, concept: row.concept, first: 0, right: 0, unseen: 0, lastMiss: null, lastFreshSuccess: null, mockMisses: 0,
    };
    if (row.firstAt == null) entry.unseen++;
    else {
      entry.first++;
      if (row.firstRight) {
        entry.right++;
        entry.lastFreshSuccess = Math.max(entry.lastFreshSuccess ?? 0, row.firstAt);
      }
      if (row.lastMissAt != null) entry.lastMiss = Math.max(entry.lastMiss ?? 0, row.lastMissAt);
      if (row.unresolvedMockMiss) entry.mockMisses++;
    }
    topics.set(key, entry);
  }
  return [...topics.values()].filter(row => row.first > 0).map(row => {
    const checkAt = row.lastMiss == null ? null : row.lastMiss + delay;
    const retained = checkAt != null && row.lastFreshSuccess != null && row.lastFreshSuccess >= checkAt;
    const due = checkAt != null && !retained && checkAt <= now && row.unseen > 0;
    const strong = row.first >= 5 && row.right / row.first >= 0.8 && (checkAt == null || retained);
    return {
      topic: row.topic, concept: row.concept, first: row.first, right: row.right, mockMisses: row.mockMisses,
      strong, retained, due, checkAt: !retained && row.unseen > 0 ? checkAt : null,
    };
  }).sort((a, b) => Number(b.due) - Number(a.due) || b.mockMisses - a.mockMisses ||
    Number(a.strong) - Number(b.strong) || a.right / a.first - b.right / b.first || a.topic.localeCompare(b.topic));
}
export type RevisionTopic = ReturnType<typeof revisionTopics>[number];

/** Calendar arithmetic avoids a one-day jump at daylight saving transitions. */
export function localStudyDay(now: Date) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export function examPreparation(days: number, misses: number) {
  if (days <= 1) return { phase: "final", count: Math.min(misses, 3) } as const;
  // Leave the last day free and keep an achievable daily block on busy shifts.
  return { phase: days <= 7 ? "revision" : "practice", count: Math.min(15, Math.ceil(misses / (days - 1))) } as const;
}
