import { trainingPeriod } from "@/lib/trainingPeriod";
import { Download, FileCheck2, Printer } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { PrivateTeamWorkspace } from "@/components/PrivateTeamWorkspace";
import { toast } from "sonner";
import SiteNav from "@/components/SiteNav";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";

const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const hours = (seconds: number) => `${(Math.max(0, seconds) / 3600).toFixed(2)} h`;
function saveCsv(csv: string, filename: string) { const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url); }

const initialSignature = { providerName: "Echelon Institute", instructorName: "Echelon Institute", instructorContact: "abello@echeloninstitute.ca", learningObjectives: "Build job-related operator knowledge and certification readiness through structured study, guided practice, and explanations in the assigned Echelon course.", signedByName: "", signedRole: "Manager", signerAuthority: "manager_acknowledgement" as "oro" | "oro_authorized_designate" | "oro_manager_or_supervisor" | "oro_authorized_training_coordinator" | "manager_acknowledgement" };

export default function TeamTrainingHours() {
  const ids = new URLSearchParams(useSearch()).getAll("orgId");
  const orgId = Number(ids[0]);
  if (ids.length && (ids.length !== 1 || !/^[1-9]\d*$/.test(ids[0]) || !Number.isSafeInteger(orgId))) {
    return <main className="mx-auto max-w-lg p-8"><h1>Choose your organization</h1>
      <Link className="text-blue-700 underline" href="/team">Open your team dashboard</Link></main>;
  }
  return <PrivateTeamWorkspace key={ids[0] ?? "default"}>{isCurrent =>
    <TrainingReview orgId={ids.length ? orgId : undefined} isCurrent={isCurrent} />
  }</PrivateTeamWorkspace>;
}

function TrainingReview({ orgId, isCurrent }: { orgId?: number; isCurrent: () => boolean }) {
  usePageMeta({ title: "Team Training Hours — Echelon Institute", description: "Review and attest operator study activity." });
  const [from, setFrom] = useState(() => isoDate(new Date(Date.now() - 365 * 24 * 60 * 60 * 1000))); const [to, setTo] = useState(() => isoDate(new Date()));
  const period = useMemo(() => trainingPeriod(from, to), [from, to]);
  const summaryInput = { orgId, ...period.input };
  const summary = trpc.training.managerSummary.useQuery(summaryInput, { enabled: !!period.input, retry: false });
  const usTeam = summary.data?.usTeam;
  const lastOrg = useRef<number | undefined>(undefined);
  const resolvedOrg = summary.data?.orgId;
  const orgChanged = resolvedOrg !== undefined && lastOrg.current !== undefined && lastOrg.current !== resolvedOrg;
  const actionScope = useRef<AbortSignal | undefined>(undefined);
  useLayoutEffect(() => {
    const lifetime = new AbortController();
    actionScope.current = lifetime.signal;
    return () => lifetime.abort();
  }, [orgId, resolvedOrg, isCurrent]);
  const beginAction = () => actionScope.current;
  const canComplete = (scope?: AbortSignal) => !!scope && !scope.aborted && isCurrent();

  const [selected, setSelected] = useState<{ operatorEmail: string; courseKey: string } | null>(null); useEffect(() => { if (!selected && summary.data?.operators[0]) setSelected(summary.data.operators[0]); }, [selected, summary.data]);
  const reportInput = useMemo(() => !orgChanged && selected && summary.data && !summary.isError && period.input ? {
    orgId: summary.data.orgId,
    operatorEmail: selected.operatorEmail,
    courseKey: selected.courseKey,
    ...period.input,
  } : null, [orgChanged, selected, summary.data, summary.isError, period.input]);
  const report = trpc.training.managerOperatorReport.useQuery(reportInput!, { enabled: !!reportInput, retry: false }); const csv = trpc.training.managerCsv.useQuery(reportInput!, { enabled: false });
  const [form, setForm] = useState(initialSignature);
  const [confirmation, setConfirmation] = useState<{
    version: string; requestId: string; seconds: number;
  } | null>(null);
  // The mutation state is rendered on the next tick. Block a second click
  // synchronously, and keep the reviewed ID until the result is known.
  const signing = useRef<string | null>(null);
  const [uncertain, setUncertain] = useState<string | null>(null);
  const [rejection, setRejection] = useState<string | null>(null);
  const limits = [
    [form.providerName, "Training provider", 2, 200],
    [form.instructorName, "Instructor name", 2, 200],
    [form.instructorContact, "Instructor contact", 3, 320],
    [form.learningObjectives, "Learning objectives", 10, 2000],
    [form.signedByName, "Your full name", 2, 200],
    [form.signedRole, "Your job title", 2, 100],
  ] as const;
  const invalid = limits.find(([value, , min, max]) => value.trim().length < min || value.trim().length > max);
  const retrySignature = !!confirmation && uncertain === confirmation.requestId;
  const confirmed = !!confirmation && confirmation.version === report.data?.reviewVersion;
  const [changed, setChanged] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (orgChanged) {
      setSelected(null);
      setForm(initialSignature);
      setConfirmation(null);
      setChanged(null);
    }
    if (resolvedOrg !== undefined) lastOrg.current = resolvedOrg;
  }, [resolvedOrg, orgChanged]);
  const version = report.data?.reviewVersion;
  useEffect(() => {
    if (confirmation && confirmation.version !== version) {
      setChanged(confirmation.seconds);
      setConfirmation(null);
    }
  }, [version, confirmation]);
  const attest = trpc.training.attest.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSettled: (_data, _error, input) => {
      if (signing.current === input.requestId) signing.current = null;
    },
    onSuccess: (result, _input, scope) => {
      if (!canComplete(scope)) return;
      setConfirmation(null);
      setChanged(null);
      setUncertain(null);
      toast.success(`Record attested: ${result.reportId}`);
      void report.refetch();
    },
    onError: (error, input, scope) => {
      if (!canComplete(scope)) return;
      if (error.data?.code === "CONFLICT") {
        setChanged(confirmation?.seconds ?? null);
        setConfirmation(null);
        void report.refetch();
      } else if (error.data && error.data.httpStatus >= 400 && error.data.httpStatus < 500 &&
        error.data.httpStatus !== 408) {
        setUncertain(null);
        setConfirmation(null);
        setRejection(error.data.httpStatus === 401 || error.data.httpStatus === 403
          ? "Check your team access before signing this report."
          : "Review the signing details and confirm again before submitting.");
      } else {
        setUncertain(input.requestId);
      }
      toast.error(error.message);
    },
  });
  const downloadCsv = async () => {
    const scope = beginAction();
    if (!canComplete(scope)) return;
    try {
      const result = await csv.refetch();
      if (!canComplete(scope)) return;
      if (result.data && !result.error) saveCsv(result.data.csv, result.data.filename);
      else if (result.error) toast.error(result.error.message);
    } catch (error) {
      if (canComplete(scope)) toast.error(error instanceof Error ? error.message : "Could not download this CSV.");
    }
  };
  useEffect(() => { setConfirmation(null); setChanged(null); setRejection(null); }, [selected, from, to, form]);
  const next = "/team/training-hours" + (orgId ? "?orgId=" + orgId : "");
  if (summary.isError && (summary.error.data?.code === "CONFLICT" || summary.error.data?.code === "FORBIDDEN")) {
    return <main className="mx-auto max-w-lg p-8"><h1>Choose a team you manage</h1>
      <p className="my-4">Open Training Hours from the dashboard of an organization you currently manage.</p>
      <Link className="text-blue-700 underline" href="/team">Open your team dashboard</Link></main>;
  }
  if (summary.isError && summary.error.data?.code === "UNAUTHORIZED") return <div className="teams-redesign teams-redesign--training min-h-screen bg-slate-50"><SiteNav currentPath="/team/training-hours" /><main className="mx-auto max-w-xl px-5 py-20 text-center"><h1 className="text-2xl font-black">Manager verification required</h1><p className="mt-3 text-slate-600">Sign in with the active team manager email.</p><Link href={"/account?next=" + encodeURIComponent(next)} className="mt-6 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">Manager sign in</Link></main></div>;
  return <div className="teams-redesign teams-redesign--training min-h-screen bg-slate-50 text-slate-900"><SiteNav currentPath="/team/training-hours" /><style>{`@media print { nav,.manager-actions,.operator-list,.attest-form {display:none!important}.report-card{box-shadow:none!important;border:0!important}body{background:#fff!important} }`}</style><main className="teams-training mx-auto max-w-7xl px-4 py-9 sm:px-6"><div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><Link href="/team" className="text-sm font-bold text-blue-700">← Team dashboard</Link><h1 className="mt-2 text-3xl font-black">Training Hours</h1>{summary.data?.orgName && <p className="font-semibold text-slate-700">{summary.data.orgName}</p>}<p className="mt-2 max-w-2xl text-sm text-slate-600">Review the course already assigned to each operator. No second training assignment is required.</p></div><div className="manager-actions flex gap-2"><label className="text-xs font-bold">From<input type="date" disabled={attest.isPending} value={from} onChange={(event) => setFrom(event.target.value)} className="ml-2 rounded-lg border p-2" /></label><label className="text-xs font-bold">To<input type="date" disabled={attest.isPending} value={to} onChange={(event) => setTo(event.target.value)} className="ml-2 rounded-lg border p-2" /></label></div></div>
    {period.error || summary.isError ? <div role="alert" className="rounded-xl bg-amber-50 p-4">
      {period.error ?? "Could not load training hours. Check the period and try again."}
      {!period.error && <button className="ml-2 underline" onClick={() => void summary.refetch()}>Retry</button>}
    </div> : <>    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] [overflow-wrap:anywhere]"><aside className="operator-list rounded-2xl border bg-white p-4 shadow-sm"><h2 className="font-extrabold">Operators and assigned courses</h2><div className="mt-3 space-y-2">{summary.isLoading && <p className="text-sm text-slate-500">Loading…</p>}{summary.data?.operators.length === 0 && <p className="text-sm text-slate-500">No assigned operators are available.</p>}{summary.data?.operators.map((operator) => { const active = selected?.operatorEmail === operator.operatorEmail && selected?.courseKey === operator.courseKey; return <button key={`${operator.operatorEmail}-${operator.courseKey}`} disabled={attest.isPending} onClick={() => setSelected(operator)} className={`w-full rounded-xl border p-3 text-left ${active ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white"}`}><div className="truncate text-sm font-bold">{operator.operatorEmail}</div><div className="mt-1 text-xs text-slate-600">{operator.courseName}</div><div className={`mt-2 text-sm font-black ${operator.hasActivity ? "text-blue-800" : "text-slate-500"}`}>{operator.hasActivity ? `${hours(operator.activeSeconds)} · ${operator.sessionCount} sessions` : "No study activity in this period"}</div></button>; })}</div></aside>
      <section className="report-card min-w-0 rounded-2xl border bg-white p-6 shadow-sm">{report.isError ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{report.error.message}</div> : !report.data ? <p className="text-slate-500">Select an operator to review their record.</p> : <><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="text-xs font-extrabold uppercase tracking-wider text-blue-700">Platform-recorded study activity</div><h2 className="mt-1 text-2xl font-black">{report.data.operatorName || report.data.operatorEmail}</h2><p className="text-sm text-slate-600">{report.data.courseKey} · {new Date(report.data.from).toLocaleDateString()} – {new Date(report.data.to).toLocaleDateString()}</p></div><div className="manager-actions flex gap-2"><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold"><Printer className="h-4 w-4" />Print</button><button onClick={downloadCsv} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white"><Download className="h-4 w-4" />CSV detail</button></div></div><div className={usTeam ? "mt-6 grid gap-3 sm:grid-cols-3" : "mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"}><Card label="Platform-recorded time" value={hours(report.data.activeSeconds)} />{!usTeam && report.data.supervisorReview && <Card label="Supervisor-review duration" value={hours(report.data.supervisorReview.supervisorReviewSeconds)} />}<Card label="Sessions" value={String(report.data.sessionCount)} /><Card label="Activities" value={report.data.byActivity.map((activity) => activity.label).join(", ") || "—"} /></div>
        {report.data.attestations.length > 0 && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm"><div className="font-extrabold text-emerald-900">Previously signed records</div><div className="mt-2 flex flex-wrap gap-2">{report.data.attestations.map((record) => <Link key={record.reportId} href={`/training-hours/records/${record.reportId}`} className="rounded-lg border border-emerald-300 bg-white px-3 py-2 font-bold text-emerald-800">Open record signed {new Date(record.signedAt).toLocaleDateString()}</Link>)}</div><p className="mt-2 text-xs text-emerald-900">Each link opens the exact frozen snapshot. Later activity never appears under an earlier signature.</p></div>}
        <details className="mt-6 rounded-xl border p-4"><summary className="cursor-pointer font-extrabold">Optional session appendix ({report.data.sessions.length})</summary><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead><tr className="border-b text-left text-xs uppercase text-slate-500"><th className="py-2">Date</th><th>Activity</th><th>Topic</th><th className="text-right">Duration</th></tr></thead><tbody>{report.data.sessions.map((session) => <tr key={session.sessionKey} className="border-b border-slate-100"><td className="py-2">{new Date(session.startedAt).toLocaleString()}</td><td>{session.activityType.replaceAll("_", " ")}</td><td>{session.topic || "—"}</td><td className="text-right font-bold">{Math.round(session.activeSeconds / 60)} min</td></tr>)}</tbody></table></div></details>
        <fieldset disabled={attest.isPending} className="attest-form mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><h3 className="flex items-center gap-2 font-extrabold"><FileCheck2 className="h-5 w-5 text-emerald-700" />Sign and freeze a reviewed record</h3><p className="mt-2 text-xs leading-relaxed text-emerald-900">{usTeam ? "A manager can acknowledge the activity recorded here. Check with your state before claiming training credit." : "The supervisor-review duration applies Ontario’s normal daily cap and quarter-hour floor without automatically declaring the time eligible."}</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{([ ["providerName", "Training provider"], ["instructorName", "Instructor / qualified trainer"], ["instructorContact", "Instructor email or phone"], ["signedByName", "Your full name"], ["signedRole", "Your job title"] ] as const).map(([key, label]) => <label key={key} className="text-xs font-bold">{label}<input value={form[key]} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-1 w-full rounded-lg border border-emerald-200 bg-white p-2.5 text-sm" /></label>)}{!usTeam && <label className="text-xs font-bold sm:col-span-2">Signing authority<select value={form.signerAuthority} onChange={(event) => setForm((old) => ({ ...old, signerAuthority: event.target.value as typeof old.signerAuthority }))} className="mt-1 w-full rounded-lg border border-emerald-200 bg-white p-2.5 text-sm"><option value="manager_acknowledgement">Manager acknowledgement only</option><option value="oro">Overall Responsible Operator (ORO)</option><option value="oro_authorized_designate">ORO-authorized designate</option><option value="oro_manager_or_supervisor">Manager or supervisor of the ORO</option><option value="oro_authorized_training_coordinator">Training coordinator authorized by the ORO</option></select></label>}<label className="text-xs font-bold sm:col-span-2">Learning objectives<textarea rows={3} value={form.learningObjectives} onChange={(event) => setForm((old) => ({ ...old, learningObjectives: event.target.value }))} className="mt-1 w-full rounded-lg border border-emerald-200 bg-white p-2.5 text-sm" /></label></div><label className="mt-4 flex items-start gap-2 text-xs text-emerald-950"><input type="checkbox" checked={confirmed} disabled={attest.isPending || !version || report.isFetching}
          onChange={(event) => {
            setChanged(null);
            setRejection(null);
            setConfirmation(event.target.checked && version && report.data
              ? { version, seconds: report.data.activeSeconds, requestId: crypto.randomUUID() } : null);
          }} className="mt-0.5" /><span>I reviewed this activity and confirm it was structured and job-related. {usTeam ? "This acknowledgment records a review of study activity. Only the relevant authority can grant credit." : "I understand that a manager acknowledgement does not create an Ontario OJT attestation."}</span></label>
          {changed !== null && <p role="alert" className="mt-2 text-sm text-amber-900">
            Review the updated activity before signing again. {changed === report.data.activeSeconds
              ? "Check the session details even if the total is unchanged."
              : `Previously ${changed} seconds, now ${report.data.activeSeconds} seconds.`}
          </p>}
          {confirmed && invalid && <p role="alert" className="mt-2 text-sm text-amber-900">
            {invalid[1]} must be between {invalid[2]} and {invalid[3]} characters.
          </p>}
          {rejection && <p role="alert" className="mt-2 text-sm text-amber-900">{rejection}</p>}
          {retrySignature && <p role="alert" className="mt-2 text-sm text-amber-900">
            We could not confirm the signature. Retry with the same details to check or complete this record.
          </p>}
          <button disabled={attest.isPending || report.isFetching || !confirmed || !!invalid || report.data.sessionCount === 0} onClick={() => {
            if (invalid || !reportInput || !confirmed || !confirmation || signing.current || !isCurrent()) return;
            signing.current = confirmation.requestId;
            attest.mutate({ ...reportInput, ...form, requestId: confirmation.requestId, reviewVersion: confirmation.version,
              signerAuthority: usTeam ? "manager_acknowledgement" : form.signerAuthority,
              structuredAndJobRelatedConfirmed: true, confirmed: true });
          }} className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-extrabold text-white disabled:opacity-40">{attest.isPending ? "Signing…" : retrySignature ? "Retry signature" : "Sign and freeze this record"}</button></fieldset></>}</section></div></>}<p className="mt-5 text-xs text-slate-500">Echelon reports platform-recorded study time. The employer and applicable regulator determine whether it qualifies as OJT or continuing-education credit.</p></main></div>;
}
function Card({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs font-bold uppercase text-slate-500">{label}</div><div className="mt-1 text-xl font-black">{value}</div></div>; }
