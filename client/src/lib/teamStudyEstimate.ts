/**
 * The "Avg Study Estimate" tile for a manager. A dash means nobody has
 * practised. A small amount of practice on a large team can round to 0%, and
 * that is still practice, so the server says which of the two it is.
 */
export function teamStudyEstimate({ avgReadiness, practiceRecorded }: { avgReadiness: number; practiceRecorded: boolean }) {
  return {
    value: practiceRecorded ? `${avgReadiness}%` : "—",
    sub: practiceRecorded ? "across all operators" : "No practice recorded yet",
    accent: avgReadiness >= 75 ? "text-green-600" : avgReadiness >= 50 ? "text-amber-600" : avgReadiness > 0 ? "text-red-600" : "text-slate-500",
  };
}
