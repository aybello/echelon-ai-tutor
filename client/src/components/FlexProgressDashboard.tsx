import { summarizeFlexProgress, flexRowIsStudying, countPurchasedFlexLicences } from "@/lib/flexProgressMetrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Activity, Clock, Target, TrendingUp, UserCheck, Mail } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { courseKeyToLabel } from "@shared/courseRegistry";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Activity }> = {
  active: { label: "Activated", color: "bg-emerald-100 text-emerald-800", icon: Activity },
  assigned: { label: "Awaiting Activation", color: "bg-amber-100 text-amber-800", icon: Clock },
  invited: { label: "Invited", color: "bg-blue-100 text-blue-800", icon: Mail },
  expired: { label: "Study expired · reporting only", color: "bg-slate-100 text-slate-800", icon: Clock },
};

function readinessLabel(score: number): string {
  if (score >= 80) return "Estimated Ready";
  if (score >= 60) return "Progressing";
  return "Needs Focus";
}

function readinessColor(score: number): string {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-blue-600";
  if (score >= 30) return "text-amber-600";
  return "text-slate-500";
}

function daysRemaining(accessEndsAt: string | Date | null, now: Date): string | null {
  if (!accessEndsAt) return null;
  const end = new Date(accessEndsAt);
  if (!Number.isFinite(end.getTime())) return null;
  if (end.getTime() <= now.getTime()) return "Expired";
  const days = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return "Expires today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

function formatCourseKey(key: string): string {
  return key
    .replace(/^wpi-/, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace("Oit", "OIT")
    .replace("Ww", "WW");
}

export function FlexProgressDashboard({ orgId, usFlex = false }: { orgId: number; usFlex?: boolean }) {
  const progressQuery = trpc.teamFlex.getFlexProgress.useQuery({ orgId }, {
    retry: false,
    refetchInterval: 60_000, // Refresh every minute
  });

  // The full licence list includes paid-but-unused licences, which progress
  // rows deliberately omit. The badge denominator must be what was purchased.
  const licencesQuery = trpc.teamFlex.listLicences.useQuery({ orgId }, { retry: false, refetchInterval: 60_000 });
  const data = progressQuery.data ?? [];
  const purchasedLicences = licencesQuery.data ? countPurchasedFlexLicences(licencesQuery.data) : null;

  if (progressQuery.isError) {
    return <p role="alert" className="mt-6 text-sm text-amber-800">Course Pass progress could not load. <button type="button" className="workspace-text-link" onClick={() => { void progressQuery.refetch(); }}>Retry progress</button></p>;
  }

  if (data.length === 0) {
    return usFlex ? <p role="status" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
      {progressQuery.isLoading ? "Loading Course Pass progress…" :
        "No Course Pass activity is available to report. Check invitations and reporting dates under Operators and access."}
    </p> : null;
  }

  const now = new Date();
  const { activatedLicences, assignedLearners, studyingLearners, totalAttempts, avgAccuracy, avgReadiness, lifetimeActivityComplete, activeActivityComplete, activeCohortComplete } = summarizeFlexProgress(data, now);

  return (
    <Card className="teams-flex-progress mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-blue-600" />
          <span>Course Pass Progress</span>
          <Badge
            variant="outline"
            className="text-xs ml-2"
            title={licencesQuery.isError ? "Licence count could not be loaded. It will retry within a minute." : undefined}
          >
            {activeCohortComplete ? activatedLicences : "Not available"} activated / {purchasedLicences ?? (licencesQuery.isError ? "?" : "…")} licences
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="rounded-lg border border-slate-200 p-3 text-center">
            <p className="text-2xl font-bold text-slate-900">{lifetimeActivityComplete ? totalAttempts.toLocaleString() : "Not available"}</p>
            <p className="text-xs text-slate-500">Questions Answered</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3 text-center">
            <p className="text-2xl font-bold text-slate-900">{lifetimeActivityComplete && avgAccuracy !== null ? `${avgAccuracy}%` : "Not available"}</p>
            <p className="text-xs text-slate-500">Avg Accuracy</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3 text-center">
            <p className={`text-2xl font-bold ${!activeActivityComplete || avgReadiness === null ? "text-slate-500" : readinessColor(avgReadiness)}`}>{!activeActivityComplete || avgReadiness === null ? "Not available" : avgReadiness}</p>
            <p className="text-xs text-slate-500">Avg readiness: active licences with recent data</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3 text-center">
            <p className="text-2xl font-bold text-slate-900">{activeActivityComplete ? studyingLearners ?? "Not available" : "Not available"}</p>
            <p className="text-xs text-slate-500">Actively Studying</p>
          </div>
        </div>

        <p className="mb-4 text-xs text-slate-500">{assignedLearners ?? "Not available"} unique assigned learners. Actively studying means recorded licence-attributed answers in the last 30 days. Personal study and unattributed historical attempts are excluded.</p>
        {/* Per-operator progress table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm" aria-label="Course Pass study progress">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 pr-4">Operator</th>
                <th className="pb-2 pr-4">Course</th>
                <th className="pb-2 pr-4">Status</th>
                <th className="pb-2 pr-4">Questions</th>
                <th className="pb-2 pr-4">Accuracy</th>
                <th className="pb-2 pr-4">Readiness</th>
                <th className="pb-2">Time Left</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => {
                const endTime = row.accessEndsAt == null ? NaN : new Date(row.accessEndsAt).getTime();
                const studyExpired = row.status === "expired" || (row.status === "active" && Number.isFinite(endTime) && endTime <= now.getTime());
                const config = studyExpired ? STATUS_CONFIG.expired : flexRowIsStudying(row, now)
                  ? { ...STATUS_CONFIG.active, label: "Studying" }
                  : row.status === "active" && !Number.isFinite(endTime)
                  ? { ...STATUS_CONFIG.active, label: "Not available" }
                  : STATUS_CONFIG[row.status] ?? STATUS_CONFIG.invited;
                const remaining = daysRemaining(row.accessEndsAt, now);
                const operatorEmail = row.operatorEmail?.trim();
                const operator = operatorEmail || (row.operatorKey?.startsWith("user:") ? "Assigned operator" : "Unknown");
                const Icon = config.icon;
                return (
                  <tr key={row.licenceId} className="border-b last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                          <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                        </div>
                        <span className="text-slate-700 truncate max-w-[160px]" title={operatorEmail ?? ""}>
                          {operator}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-800">
                      {usFlex ? courseKeyToLabel(row.courseKey) : formatCourseKey(row.courseKey)}
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${config.color}`}>
                        <Icon className="w-3 h-3" />
                        {config.label}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-700 tabular-nums">
                      {!row.activityAvailable ? "Not available" : row.totalAttempts > 0 ? row.totalAttempts.toLocaleString() : "—"}
                    </td>
                    <td className="py-3 pr-4">
                      {!row.activityAvailable ? (
                        <span className="text-slate-500 text-xs">Not available</span>
                      ) : row.totalAttempts > 0 ? (
                        <div className="flex items-center gap-2">
                          <Progress aria-label="Accuracy" value={row.accuracy} className="h-1.5 w-16" />
                          <span className="text-xs tabular-nums text-slate-600">{row.accuracy}%</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {!row.activityAvailable ? (
                        <span className="text-slate-500 text-xs">Not available</span>
                      ) : row.totalAttempts === 0 ? (
                        <span className="text-slate-500 text-xs">Not started</span>
                      ) : row.readinessAvailable ? (
                        <div className="flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-slate-500" />
                          <span className={`text-xs font-semibold ${readinessColor(row.readinessScore)}`}>
                            {row.readinessScore}% — {readinessLabel(row.readinessScore)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 text-xs">Not enough recent data</span>
                      )}
                    </td>
                    <td className="py-3">
                      {remaining ? (
                        <span className={`text-xs ${remaining === "Expired" ? "text-red-600 font-medium" : "text-slate-500"}`}>
                          {remaining}
                        </span>
                      ) : (
                        <span className="text-slate-500 text-xs">{row.status === "active" ? "Not available" : "—"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
