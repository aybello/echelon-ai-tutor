import { useMemo, useRef, useState } from "react";
import { Download, Plus, RotateCw, Trash2, Upload, UsersRound } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { flexDisplayStatus } from "@/lib/flexProgressMetrics";
import { prepareSingleInvitePreview, type SingleInvitePreview } from "@/lib/singleInvitePreview";
import { courseKeyToLabel, resolveCourseKey } from "@shared/courseRegistry";
import { toast } from "sonner";
import { safeSupervisorCsvCell } from "@shared/supervisorActionPlan";

interface FlexLicencePanelProps {
  orgId: number;
  usFlex?: boolean;
}

interface BulkRow {
  clientRowId: string;
  operatorEmail: string;
  courseKey: string;
}

const STATUS_COLORS: Record<string, string> = {
  unused: "bg-gray-100 text-gray-700",
  invited: "bg-blue-100 text-blue-700",
  assigned: "bg-yellow-100 text-yellow-700",
  active: "bg-green-100 text-green-700",
  expired: "bg-red-100 text-red-700",
  revoked: "bg-red-200 text-red-800",
  suspended: "bg-orange-100 text-orange-700",
};

let rowSequence = 0;
function createRowId(): string {
  rowSequence += 1;
  return `bulk-${Date.now()}-${rowSequence}`;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if ((character === "," || character === "\t") && !quoted) {
      fields.push(field.trim());
      field = "";
    } else {
      field += character;
    }
  }
  fields.push(field.trim());
  return fields;
}

function parseBulkRows(text: string, defaultCourseKey: string): BulkRow[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  // Match the complete column label. Real addresses can contain "email" on either side of @.
  if (lines.length && /^(?:operator[ _-]*)?(?:work[ _-]*)?e-?mail(?:[ _-]*address)?$/i.test(parseCsvLine(lines[0])[0])) {
    lines.shift();
  } else if (lines.length === 1) {
    const singleLineFields = parseCsvLine(lines[0]);
    const emailList = singleLineFields.length > 1 && singleLineFields.every((field) => field.includes("@"))
      ? singleLineFields
      : (!lines[0].includes(",") && !lines[0].includes("\t") ? lines[0].split(/[;\s]+/).filter(Boolean) : null);
    if (emailList) return emailList.map((operatorEmail) => ({
      clientRowId: createRowId(), operatorEmail, courseKey: defaultCourseKey,
    }));
  }
  return lines.flatMap(line => {
    const fields = parseCsvLine(line);
    const operatorEmail = fields[0] ?? "";
    const importedCourse = fields[1] ?? defaultCourseKey;
    const courseKey = resolveCourseKey(importedCourse)?.courseKey ?? importedCourse;
    return operatorEmail ? [{ clientRowId: createRowId(), operatorEmail, courseKey }] : [];
  });
}

function csvCell(value: unknown): string {
  return safeSupervisorCsvCell(value == null ? "" : String(value));
}

export function FlexLicencePanel({ orgId, usFlex = false }: FlexLicencePanelProps) {
  const [inviteEmail, setInviteEmail] = useState<Record<number, string>>({});
  const [invitingId, setInvitingId] = useState<number | null>(null);
  const [singleInvitePreview, setSingleInvitePreview] = useState<SingleInvitePreview | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkRows, setBulkRows] = useState<BulkRow[]>([]);
  const [sentRows, setSentRows] = useState<BulkRow[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadRevision = useRef(0);
  const sendingRows = useRef(false);

  const licencesQuery = trpc.teamFlex.listLicences.useQuery({ orgId });
  const inviteMutation = trpc.teamFlex.inviteLicence.useMutation({
    onSuccess: () => {
      toast.success("Invitation sent");
      licencesQuery.refetch();
      setInvitingId(null);
      setSingleInvitePreview(null);
    },
    onError: (err) => toast.error(err.message),
  });
  const resendMutation = trpc.teamFlex.resendInvitation.useMutation({
    onSuccess: () => toast.success("Invitation resent"),
    onError: (err) => toast.error(err.message),
  });
  const cancelMutation = trpc.teamFlex.cancelInvitation.useMutation({
    onSuccess: () => {
      toast.success("Invitation cancelled");
      licencesQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
  });
  const previewMutation = trpc.teamFlex.previewBulkOnboarding.useMutation({
    onError: (err) => toast.error(err.message),
  });
  const sendBulkMutation = trpc.teamFlex.bulkInviteLicences.useMutation({
    onSuccess: (data) => {
      sendingRows.current = false;
      if (!data.preview.valid) {
        toast.error("Fix the highlighted rows before sending invitations.");
        return;
      }
      // A retry returns only its own rows. Keep confirmed recipients visible,
      // separate from the editable rows used for validation and future sends.
      const sent = data.results.filter(result => result.invitationSent);
      if (sent.length) {
        const confirmed = new Set(sent.map(row => row.clientRowId));
        setSentRows(previous => [...previous, ...sent]);
        setBulkRows(rows => rows.filter(row => !confirmed.has(row.clientRowId)));
      }
      const failed = data.results.length - sent.length;
      const message = `${sent.length} invitation${sent.length === 1 ? "" : "s"} sent.`;
      if (failed) toast.warning(`${message} ${failed} failed and can be retried.`);
      else toast.success(message);
      licencesQuery.refetch();
    },
    onError: (err) => {
      sendingRows.current = false;
      toast.error(err.message);
      // A lost reply does not establish whether the invitations went out.
      licencesQuery.refetch();
    },
  });

  const licences = licencesQuery.data ?? [];
  const now = Date.now();
  const roster = licences.map(licence => ({ licence, status: flexDisplayStatus(licence, now) }));
  const active = roster.filter(row => row.status === "active");
  const withinDays = (value: Date | string | null, days: number) => {
    if (!value) return false;
    const remaining = new Date(value).getTime() - now;
    return Number.isFinite(remaining) && remaining >= 0 && remaining <= days * 86_400_000;
  };
  const isOverdue = (value: Date | string | null) => {
    if (!value) return false;
    const remaining = new Date(value).getTime() - now;
    return Number.isFinite(remaining) && remaining < 0;
  };
  const unusedCount = licences.filter(licence => licence.status === "unused" && !isOverdue(licence.activationDeadline)).length;
  const expiringAccessCount = active.filter(({ licence }) =>
    withinDays(licence.accessEndsAt, 30)
  ).length;
  const invitedNearDeadline = licences.filter(licence =>
    licence.status === "invited" && withinDays(licence.activationDeadline, 14)
  ).length;
  // An invitation already past its activation deadline previously matched
  // neither card, so the most urgent seats disappeared from the panel.
  const invitedOverdue = licences.filter(licence =>
    licence.status === "invited" && isOverdue(licence.activationDeadline)
  ).length;
  // Each card must count a different seat. Urgent and overdue invitations are
  // subsets of all invitations, so showing both totals made one invitation look
  // like two and overstated how much work was outstanding.
  const pendingCount =
    licences.filter(licence => licence.status === "invited").length -
    invitedNearDeadline -
    invitedOverdue;
  const courseOptions = useMemo(() => {
    const options = new Map<string, string>();
    for (const licence of licences) {
      const course = resolveCourseKey(licence.courseKey);
      const key = course?.courseKey ?? licence.courseKey;
      options.set(key, course?.displayName ?? courseKeyToLabel(key));
    }
    return Array.from(options.entries()).map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [licences]);

  if (licencesQuery.isError) return <p role="alert" className="mt-4 text-sm text-amber-900">
    Could not load Course Passes. <button type="button" className="workspace-text-link" onClick={() => { void licencesQuery.refetch(); }}>Retry inventory</button>
  </p>;
  if (licences.length === 0) return usFlex ? (
    <p role="status" className="mt-4 text-sm text-slate-600">
      {licencesQuery.isLoading ? "Loading Course Passes…" : "No Course Passes are visible for this organization. If you’ve paid, contact team support with your order reference before buying again."}
    </p>
  ) : null;
  const exampleRows = [0, 1].map(i => `operator${i + 1}@example.org,${courseOptions[i]?.key ?? courseOptions[0]?.key ?? ""}`).join("\n");

  const resetValidation = () => {
    uploadRevision.current += 1;
    previewMutation.reset();
    sendBulkMutation.reset();
  };
  const updateBulkRow = (clientRowId: string, patch: Partial<BulkRow>) => {
    setBulkRows((rows) => rows.map((row) => row.clientRowId === clientRowId ? { ...row, ...patch } : row));
    resetValidation();
  };
  const addBulkRow = () => {
    setBulkRows((rows) => [...rows, { clientRowId: createRowId(), operatorEmail: "", courseKey: courseOptions[0]?.key ?? "" }]);
    resetValidation();
  };
  const importText = (text: string) => {
    const parsed = parseBulkRows(text, courseOptions[0]?.key ?? "");
    resetValidation();
    setSentRows([]);
    setBulkRows(parsed);
    setBulkText("");
    if (parsed.length === 0) toast.error("No operator rows were found.");
  };
  const uploadCsv = async (file: File) => {
    resetValidation();
    setSentRows([]);
    setBulkRows([]);
    setBulkText("");
    const revision = uploadRevision.current;
    try {
      const source = await file.text();
      if (revision === uploadRevision.current) importText(source);
    } catch {
      if (revision === uploadRevision.current) toast.error("Could not read the file. Choose a CSV or paste your rows.");
    }
  };
  const openBulk = () => {
    setBulkOpen(true);
    if (bulkRows.length === 0 && sentRows.length === 0) setBulkRows([{ clientRowId: createRowId(), operatorEmail: "", courseKey: courseOptions[0]?.key ?? "" }]);
  };
  const exportReport = () => {
    const exportedAt = Date.now();
    const headers = ["licence_id", "operator_email", "course", "term_months", "status", "invited_at", "activated_at", "access_ends_at", "activation_deadline"];
    const rows = licences.map((licence) => [
      licence.id, licence.invitedEmail, resolveCourseKey(licence.courseKey)?.courseKey ?? licence.courseKey,
      licence.termMonths, flexDisplayStatus(licence, exportedAt), licence.invitedAt ? new Date(licence.invitedAt).toISOString() : "",
      licence.activatedAt ? new Date(licence.activatedAt).toISOString() : "",
      licence.accessEndsAt ? new Date(licence.accessEndsAt).toISOString() : "",
      new Date(licence.activationDeadline).toISOString(),
    ]);
    const blob = new Blob([[headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `echelon-course-pass-onboarding-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const failedRows = sendBulkMutation.data?.results.filter((result) => !result.invitationSent) ?? [];
  // Only the exact rows reviewed by the manager can enable invitations.
  // An older response may arrive after a file upload or an inline edit.
  const hasDraft = !!bulkText.trim();
  const allSent = sentRows.length > 0 && bulkRows.length === 0 && !sendBulkMutation.isPending;
  const previewMatches = !hasDraft && previewMutation.variables?.orgId === orgId &&
    previewMutation.variables.rows === bulkRows;
  const rejectedPreview = sendBulkMutation.data?.preview;
  const activePreview = rejectedPreview && !rejectedPreview.valid
    ? rejectedPreview : previewMatches ? previewMutation.data : undefined;
  const validateCohort = () => {
    sendBulkMutation.reset();
    previewMutation.mutate({ orgId, rows: bulkRows });
  };
  const sendRows = (rows: BulkRow[]) => {
    // The pending render can lag a second click in the same event turn.
    if (sendingRows.current) return;
    sendingRows.current = true;
    // Consume the review even if the response is lost. In that case, require
    // an inventory check before the manager can attempt another send.
    previewMutation.reset();
    sendBulkMutation.mutate({ orgId, rows });
  };
  const retryFailed = () => {
    const failedIds = new Set(failedRows.map((row) => row.clientRowId));
    sendRows(bulkRows.filter((row) => failedIds.has(row.clientRowId)));
  };
  const reviewSingleInvitation = (licenceId: number, courseName: string, termMonths: number) => {
    const preview = prepareSingleInvitePreview({
      licenceId,
      operatorEmail: inviteEmail[licenceId] ?? "",
      courseName,
      termMonths,
    });
    if (!preview) {
      toast.error("Enter an operator email before reviewing the invitation.");
      return;
    }
    setSingleInvitePreview(preview);
  };

  return (
    <>
      <Card className="teams-flex-licence-panel mt-6">
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex flex-wrap items-center gap-2">
            <span>Course Passes</span>
            <Badge variant="outline" className="text-xs">
              {active.length} active / {licences.length} total
            </Badge>
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={exportReport}><Download className="mr-1.5 h-4 w-4" />Export report</Button>
            <Button size="sm" onClick={openBulk}><UsersRound className="mr-1.5 h-4 w-4" />Bulk onboard</Button>
          </div>
        </CardHeader>
        <CardContent>
          {(unusedCount > 0 || pendingCount > 0 || invitedNearDeadline > 0 || invitedOverdue > 0 || expiringAccessCount > 0) && (
            <div className="mb-4 grid gap-2 sm:grid-cols-2" role="status" aria-label="Course Pass attention items">
              {unusedCount > 0 && <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900"><strong>{unusedCount} unused pass{unusedCount === 1 ? "" : "es"}</strong> ready for eligible operator invitations.</p>}
              {pendingCount > 0 && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"><strong>{pendingCount} pending invitation{pendingCount === 1 ? "" : "s"}</strong>. Follow up before activation deadlines.</p>}
              {invitedNearDeadline > 0 && <p className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900"><strong>{invitedNearDeadline} invitation{invitedNearDeadline === 1 ? "" : "s"}</strong> with activation deadlines within 14 days.</p>}
              {invitedOverdue > 0 && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900"><strong>{invitedOverdue} invitation{invitedOverdue === 1 ? "" : "s"}</strong>: the activation deadline has passed. Contact support to review available options.</p>}
              {expiringAccessCount > 0 && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"><strong>{expiringAccessCount} active pass{expiringAccessCount === 1 ? "" : "es"}</strong> reaching access end within 30 days. Review renewal or retake options.</p>}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 pr-4">Course</th><th className="pb-2 pr-4">Term</th><th className="pb-2 pr-4">Status</th>
                <th className="pb-2 pr-4">Operator</th><th className="pb-2 pr-4">Licence dates</th><th className="pb-2">Actions</th>
              </tr></thead>
              <tbody>{roster.map(({ licence, status }) => (
                <tr key={licence.id} className="border-b last:border-0">
                  <td className="py-2 pr-4 font-medium">{courseKeyToLabel(licence.courseKey)}</td>
                  <td className="py-2 pr-4">{licence.termMonths}mo</td>
                  <td className="py-2 pr-4"><span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? "bg-gray-100"}`}>{status}</span></td>
                  <td className="py-2 pr-4 text-muted-foreground">{licence.invitedEmail ?? (licence.operatorUserId ? `User #${licence.operatorUserId}` : "—")}</td>
                  <td className="py-2 pr-4 text-xs text-muted-foreground">
                    {!licence.activatedAt && <div>Activate by {new Date(licence.activationDeadline).toLocaleDateString()}</div>}
                    {licence.activatedAt && <div>Activated {new Date(licence.activatedAt).toLocaleDateString()}</div>}
                    <div>Access ends {licence.accessEndsAt ? new Date(licence.accessEndsAt).toLocaleDateString() : "—"}</div>
                    {licence.reportingEndsAt && <div>Reporting ends {new Date(licence.reportingEndsAt).toLocaleDateString()}</div>}
                  </td>
                  <td className="py-2">
                    {licence.status === "unused" && isOverdue(licence.activationDeadline) && <span className="text-xs text-amber-800">Activation deadline passed</span>}
                    {licence.status === "unused" && !isOverdue(licence.activationDeadline) && (invitingId === licence.id ? (
                      <div className="flex items-center gap-1">
                        <Input type="email" placeholder="Operator work email" className="h-7 w-44 text-xs" value={inviteEmail[licence.id] ?? ""} onChange={(event) => setInviteEmail((current) => ({ ...current, [licence.id]: event.target.value }))} />
                        <Button size="sm" className="h-7 text-xs" disabled={!inviteEmail[licence.id] || inviteMutation.isPending} onClick={() => reviewSingleInvitation(licence.id, courseKeyToLabel(licence.courseKey), licence.termMonths)}>Review</Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setInvitingId(null)}>Cancel</Button>
                      </div>
                    ) : <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setInvitingId(licence.id)}>Invite</Button>)}
                    {licence.status === "invited" && <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={resendMutation.isPending || isOverdue(licence.activationDeadline)} onClick={() => resendMutation.mutate({ licenceId: licence.id, orgId })}><RotateCw className="mr-1 h-3 w-3" />Resend</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-red-600" onClick={() => cancelMutation.mutate({ licenceId: licence.id, orgId })}>Cancel</Button>
                    </div>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!singleInvitePreview} onOpenChange={(open) => { if (!open && !inviteMutation.isPending) setSingleInvitePreview(null); }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>Review Course Pass invitation</DialogTitle>
            <DialogDescription>One invitation will be emailed only after you confirm this recipient and licence assignment.</DialogDescription>
          </DialogHeader>
          {singleInvitePreview && <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex items-center justify-between gap-4"><span className="text-slate-500">Recipient count</span><span className="font-semibold text-slate-950">1 operator</span></div>
            <div className="flex items-center justify-between gap-4"><span className="text-slate-500">Recipient</span><span className="break-all text-right font-semibold text-slate-950">{singleInvitePreview.operatorEmail}</span></div>
            <div className="flex items-center justify-between gap-4"><span className="text-slate-500">Course Pass</span><span className="text-right font-semibold text-slate-950">{singleInvitePreview.courseName}</span></div>
            <div className="flex items-center justify-between gap-4"><span className="text-slate-500">Access term</span><span className="font-semibold text-slate-950">{singleInvitePreview.termMonths} months</span></div>
          </div>}
          <DialogFooter>
            <Button variant="outline" disabled={inviteMutation.isPending} onClick={() => setSingleInvitePreview(null)}>Back</Button>
            <Button disabled={!singleInvitePreview || inviteMutation.isPending} onClick={() => singleInvitePreview && inviteMutation.mutate({ licenceId: singleInvitePreview.licenceId, operatorEmail: singleInvitePreview.operatorEmail, orgId })}>{inviteMutation.isPending ? "Sending…" : "Send 1 invitation"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto overflow-x-hidden bg-white">
          <DialogHeader>
            <DialogTitle>Bulk onboard Course Pass operators</DialogTitle>
            <DialogDescription>Paste or upload the cohort, map every operator to a paid course licence, validate inventory, then send invitations as one controlled batch.</DialogDescription>
          </DialogHeader>

          <fieldset disabled={sendBulkMutation.isPending} aria-label="Cohort details" className="min-w-0 space-y-5 py-2">
            <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
              <div>
                <Textarea value={bulkText} onChange={(event) => {
                  setBulkText(event.target.value);
                  resetValidation();
                }} placeholder={exampleRows} rows={4} className="min-w-0 resize-none" />
                {hasDraft && <p className="mt-1 text-sm">Import pasted rows or clear the text before validating.</p>}
              </div>
              <div className="flex flex-wrap content-start gap-2 lg:w-52 lg:flex-col">
                <Button variant="outline" onClick={() => importText(bulkText)} disabled={!bulkText.trim()}><Plus className="mr-1.5 h-4 w-4" />Import pasted rows</Button>
                <Button variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="mr-1.5 h-4 w-4" />Upload CSV</Button>
                <input ref={fileInputRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) await uploadCsv(file);
                }} />
                <Button variant="ghost" onClick={addBulkRow}><Plus className="mr-1.5 h-4 w-4" />Add blank row</Button>
              </div>
            </div>

            {(sentRows.length > 0 || failedRows.length > 0) && <div className="rounded-lg border border-slate-200 p-3 text-sm">
              <p role="status" className="font-semibold">
                {sentRows.length} invitation{sentRows.length === 1 ? "" : "s"} sent{failedRows.length > 0 && ` · ${failedRows.length} failed`}
              </p>
              {sentRows.length > 0 && <details className="mt-2">
                <summary className="cursor-pointer">View sent invitations</summary>
                <ul className="mt-2 space-y-1 break-words">
                  {sentRows.map(row => <li key={row.clientRowId}>{row.operatorEmail} · {courseKeyToLabel(row.courseKey)}</li>)}
                </ul>
              </details>}
            </div>}
            {sendBulkMutation.isError && <p role="alert" className="text-sm text-amber-900">
              Delivery unconfirmed. Validate the remaining rows to check for existing invitations before sending again.
            </p>}
            {bulkRows.length > 0 && <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-[760px] w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-500"><tr><th className="p-3">#</th><th className="p-3">Operator email</th><th className="p-3">Course Pass</th><th className="p-3">Validation</th><th className="p-3"><span className="sr-only">Remove</span></th></tr></thead>
                <tbody>{bulkRows.map((row, index) => {
                  const validation = activePreview?.rows.find((result) => result.clientRowId === row.clientRowId);
                  const sendResult = sendBulkMutation.data?.results.find((result) => result.clientRowId === row.clientRowId);
                  return <tr key={row.clientRowId} className="border-t border-slate-100 align-top">
                    <td className="p-3 text-slate-500">{index + 1}</td>
                    <td className="p-3"><Input type="email" value={row.operatorEmail} onChange={(event) => updateBulkRow(row.clientRowId, { operatorEmail: event.target.value })} placeholder="Operator work email" className="min-w-56" /></td>
                    <td className="p-3"><select value={row.courseKey} onChange={(event) => updateBulkRow(row.clientRowId, { courseKey: event.target.value })} className="h-9 min-w-64 rounded-md border border-input bg-transparent px-3 text-sm">
                      <option value="">Select course</option>{courseOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
                    </select></td>
                    <td className="p-3 text-xs">{sendResult ? <span className={sendResult.invitationSent ? "text-green-700" : "text-red-600"}>{sendResult.invitationSent ? "Invitation sent" : sendResult.error}</span> : validation ? <span className={validation.valid ? "text-green-700" : "text-red-600"}>{validation.valid ? `Ready · licence #${validation.licenceId}` : validation.error}</span> : <span className="text-slate-500">Not validated</span>}</td>
                    <td className="p-3"><Button size="icon" variant="ghost" aria-label={`Remove row ${index + 1}`} onClick={() => { setBulkRows((rows) => rows.filter((item) => item.clientRowId !== row.clientRowId)); resetValidation(); }}><Trash2 className="h-4 w-4 text-slate-500" /></Button></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>}

            {activePreview && <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-slate-800">Inventory check</span><span className={activePreview.valid ? "text-green-700" : "text-red-600"}>{activePreview.valid ? `${activePreview.requested} rows ready` : "Cohort needs corrections"}</span></div>
              <div className="flex max-w-full gap-2 overflow-x-auto pb-1">{activePreview.inventory.map((item) => <Badge key={item.courseKey} variant="outline" className="shrink-0 bg-white">{item.courseName}: {item.unused} unused / {item.total}</Badge>)}</div>
            </div>}
          </fieldset>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div>{failedRows.length > 0 && <Button variant="outline" onClick={retryFailed} disabled={sendBulkMutation.isPending}><RotateCw className="mr-1.5 h-4 w-4" />Retry {failedRows.length} failed</Button>}</div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => setBulkOpen(false)}>Close</Button>
              {!allSent && <>
                <Button variant="outline" disabled={hasDraft || bulkRows.length === 0 || previewMutation.isPending || sendBulkMutation.isPending} onClick={validateCohort}>{previewMutation.isPending ? "Validating…" : "Validate cohort"}</Button>
                <Button disabled={!activePreview?.valid || sendBulkMutation.isPending || !!sendBulkMutation.data} onClick={() => sendRows(bulkRows)}>{sendBulkMutation.isPending ? "Sending…" : `Send ${bulkRows.length} invitations`}</Button>
              </>}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
