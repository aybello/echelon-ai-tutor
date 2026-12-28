type ProgressRow = { status: string; operatorKey?: string | null; operatorEmail: string | null; totalAttempts: number; correctAttempts: number; readinessScore: number; readinessAvailable: boolean; activityAvailable: boolean; daysActive30: number; accessEndsAt: Date | string | null };

// The expiry job can lag behind the end of study access. This is a display
// label only. Reporting grace and eligibility are separate server decisions.
export function flexDisplayStatus(row: Pick<ProgressRow, "status" | "accessEndsAt">, now: number) {
  return row.status === "active" && row.accessEndsAt != null && new Date(row.accessEndsAt).getTime() <= now
    ? "expired" : row.status;
}

export function flexRowIsStudying(row: Pick<ProgressRow, 'status' | 'daysActive30' | 'accessEndsAt'>, now = new Date()) {
  return row.status === 'active' && !!row.accessEndsAt && new Date(row.accessEndsAt) > now && row.daysActive30 > 0;
}
export function summarizeFlexProgress(rows: ProgressRow[], now = new Date()) {
  const active = rows.filter(row => row.status === "active" && !!row.accessEndsAt && new Date(row.accessEndsAt) > now);
  const lifetimeActivityComplete = rows.every(row => row.activityAvailable);
  const activeCohortComplete = rows.every(row => row.status !== "active" || (row.accessEndsAt != null && Number.isFinite(new Date(row.accessEndsAt).getTime())));
  // An active row is outside the current cohort only when its end is known
  // and elapsed. A missing or invalid end makes cohort membership uncertain.
  const activeActivityComplete = rows.every(row => {
    if (row.status !== "active") return true;
    const end = row.accessEndsAt == null ? NaN : new Date(row.accessEndsAt).getTime();
    return Number.isFinite(end) && (end <= now.getTime() || row.activityAvailable);
  });
  const key = (row: ProgressRow) => row.operatorEmail?.trim().toLowerCase() || row.operatorKey?.trim() || null;
  const assignedKeys = rows.filter(row => row.status !== "invited").map(key);
  const studyingKeys = active.filter(row => flexRowIsStudying(row, now)).map(key);
  const assigned = assignedKeys.every(Boolean) ? new Set(assignedKeys).size : null;
  const studying = studyingKeys.every(Boolean) ? new Set(studyingKeys).size : null;
  const totalAttempts = rows.reduce((sum, row) => sum + row.totalAttempts, 0);
  const correctAttempts = rows.reduce((sum, row) => sum + row.correctAttempts, 0);
  const recorded = active.filter(row => row.totalAttempts > 0 && row.readinessAvailable);
  return { activatedLicences: active.length, assignedLearners: assigned, studyingLearners: studying, lifetimeActivityComplete, activeActivityComplete, activeCohortComplete,
    totalAttempts, avgAccuracy: totalAttempts ? Math.round(correctAttempts / totalAttempts * 100) : null,
    avgReadiness: recorded.length ? Math.round(recorded.reduce((sum, row) => sum + row.readinessScore, 0) / recorded.length) : null };
}

/**
 * Count every licence the organization has paid for, from the full licence
 * list rather than the progress rows. Progress rows exclude unused licences
 * and expired ones past their reporting grace, so using them as the
 * denominator showed "2 activated / 2 licences" to a manager who had paid for
 * eight. Revoked (refunded) and cancelled licences are not purchased capacity;
 * a suspended licence under an open dispute still is until the dispute closes.
 */
export function countPurchasedFlexLicences(licences: ReadonlyArray<{ status: string }>) {
  return licences.filter(licence => !["cancelled", "revoked"].includes(licence.status)).length;
}
