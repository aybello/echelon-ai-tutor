import { ScopeEditor, PlanEditor, TaskEditor } from "./managedDeskEditors";
import { deskCourseLabel, deskTaskSourceLabel } from "./managedDeskPresentation";
import { BriefSourceRecords } from "./managedDeskBriefSources";
import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardList, FileCheck2, ShieldCheck } from "lucide-react";
import { type DeskAccount, type DeskBrief, type DeskPlan, type DeskTask } from "@shared/managedDesk";
import { assertDeskResult, DeskAccessBoundary, displayDate, pageItems, patchDesk, statusLabel, useDeskAction, type DeskAPI, type DeskData } from "./managedDeskHelpers";

export const deskSelect =
  "min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600";
export function DeskField({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
    </div>
  );
}
export function DeskError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {message} Your unsaved changes have been kept. If the record changed, close and reopen it after refreshing to review the latest version.
    </p>
  ) : null;
}
export function DeskLoadState({ loading, error, retry }: { loading?: boolean; error?: string; retry: () => void }) {
  return (
    <section className="rounded-xl border bg-white p-5" aria-live="polite">
      {loading ? (
        <p role="status">Loading training desk…</p>
      ) : (
        <>
          <p role="alert" className="text-sm text-red-800">
            {error || "This desk is unavailable for your current account. No records are shown."}
          </p>
          <Button className="mt-3 min-h-11" variant="outline" onClick={retry}>
            Retry desk
          </Button>
        </>
      )}
    </section>
  );
}
export function DeskPages<T>({ rows, children, empty }: { rows: T[]; children: (row: T) => ReactNode; empty: string }) {
  const [page, setPage] = useState(1),
    view = pageItems(rows, page);
  return (
    <div className="space-y-3">
      {!rows.length ? <p className="rounded-lg border border-dashed p-5 text-sm text-slate-600">{empty}</p> : view.items.map(children)}
      {view.pages > 1 && (
        <nav aria-label="Record pages" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Button className="min-h-11" variant="outline" disabled={view.current === 1} onClick={() => setPage(view.current - 1)}>
            Previous
          </Button>
          <span aria-live="polite">
            Page {view.current} of {view.pages}
          </span>
          <Button className="min-h-11" variant="outline" disabled={view.current === view.pages} onClick={() => setPage(view.current + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
export function DeskModal({
  title,
  description,
  children,
  close,
  pending = false,
}: {
  title: string;
  description: string;
  children: ReactNode;
  close: () => void;
  pending?: boolean;
}) {
  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open && !pending) close();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="flex max-h-[calc(100dvh-1rem)] flex-col overflow-y-auto gap-3 p-4 sm:max-h-[90dvh] sm:max-w-2xl sm:p-6 [&_input:not([type=checkbox])]:min-h-11 [&_textarea]:min-h-24 [&_button]:min-h-11 [&_button]:whitespace-normal [&_button]:h-auto"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

type ManagerDeskProps = { orgId: number; identityKey: string; meaningfulUse?: boolean; onMeaningfulUse?: () => void; feedbackRequest?: number };
export function ManagedTrainingDesk(props: ManagerDeskProps) {
  // The server authorizes both session and email-OTP managers. Actor changes remount all local drafts.
  return <DeskAccessBoundary key={JSON.stringify([props.orgId, props.identityKey])}
    fallback={retry => <DeskLoadState error="Your desk authorization changed. No records are shown. Retry to verify current access." retry={retry} />}>
    <ManagerDesk {...props} />
  </DeskAccessBoundary>;
}
function ManagerDesk({ orgId, identityKey, meaningfulUse, onMeaningfulUse, feedbackRequest }: ManagerDeskProps) {
  const query = trpc.managedDesk.dashboard.useQuery(
    { orgId },
    {
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchOnMount: "always",
      queryKeyHashFn: key => JSON.stringify([identityKey, key]),
    }
  );
  const client = trpc.useUtils().client.managedDesk;
  const [overlay, setOverlay] = useState<{
    base: DeskData;
    value: DeskData;
  } | null>(null);
  const [meaningful, setMeaningful] = useState(false);
  if (query.isLoading || (!query.isFetchedAfterMount && !query.isError))
    return (
      <DeskLoadState
        loading
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (query.isError || !query.data || query.data.orgId !== orgId || query.data.actorEmail !== identityKey)
    return (
      <DeskLoadState
        error={query.error?.message}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  const base: DeskData = query.data,
    data = overlay?.base === base ? overlay.value : base;
  function markMeaningful() {
    setMeaningful(true);
    onMeaningfulUse?.();
  }
  function saved(result: DeskAccount | DeskPlan | DeskTask | DeskBrief) {
    if (result.orgId !== orgId) throw new Error("The saved response did not match this organization.");
    if ("id" in result && !("period" in result)) markMeaningful();
    setOverlay(old => ({
      base,
      value: patchDesk(old?.base === base ? old.value : base, result),
    }));
    void query.refetch();
  }
  return (
    <DeskWorkspace
      data={data}
      api={client}
      onSaved={saved}
      feedbackRequest={feedbackRequest}
      onReadReport={markMeaningful}
      feedback={<ManagerFeedback orgId={orgId} actorEmail={data.actorEmail} meaningful={Boolean(meaningfulUse || meaningful)} feedbackRequest={feedbackRequest} />}
    />
  );
}

export function DeskWorkspace({
  data,
  api,
  onSaved,
  reports,
  feedback,
  onReadReport,
  feedbackRequest,
  admin = false,
}: {
  data: DeskData;
  api: DeskAPI;
  onSaved: (result: DeskAccount | DeskPlan | DeskTask | DeskBrief) => void;
  reports?: ReactNode;
  feedback?: ReactNode;
  onReadReport?: () => void;
  feedbackRequest?: number;
  admin?: boolean;
}) {
  const [tab, setTab] = useState("overview");
  useLayoutEffect(() => {
    if (feedbackRequest) setTab("overview");
  }, [feedbackRequest]);
  const [scopeOpen, setScopeOpen] = useState(false),
    [plan, setPlan] = useState<DeskPlan | "new" | null>(null),
    [task, setTask] = useState<DeskTask | "new" | null>(null);
  const [stateVersion, setStateVersion] = useState(0),
    [stateActorEmail, setStateActorEmail] = useState(data.actorEmail);
  const [stateChange, setStateChange] = useState<"paused" | "pending_scope" | "confirm" | null>(null),
    action = useDeskAction();
  const account = data.account,
    active = account?.state === "active" && Boolean(account.scopeConfirmedAt),
    version = account?.version ?? 0;
  function openState(value: "paused" | "pending_scope" | "confirm") {
    setStateVersion(version);
    setStateActorEmail(data.actorEmail);
    action.setError("");
    setStateChange(value);
  }
  const summary = [
    ["Covered operators", account?.scope?.coveredMemberIds.length ?? 0],
    ["Saved plans", data.plans.length],
    ["Open tasks", data.tasks.filter(t => !["completed", "cancelled"].includes(t.status)).length],
    ["Published briefs", data.briefs.filter(b => b.status === "published").length],
  ];
  return (
    <section
      aria-label="Managed Training and Licence Desk"
      className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm sm:p-6 [&_button]:min-h-11"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Free initial service · In-app only</p>
          <h2 className="mt-1 flex items-center gap-2 text-xl font-bold">
            <ClipboardList aria-hidden className="h-5 w-5 text-blue-700" />
            Training & Licence Desk
          </h2>
          <p className="mt-1 break-words text-sm text-slate-600 [overflow-wrap:anywhere]">{data.organizationName} · Agreed work, named owners, reviewed updates.</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${active ? "bg-teal-50 text-teal-800" : "bg-slate-100 text-slate-700"}`}>
          {statusLabel(account?.state ?? "not_started")}
        </span>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
            <p className="text-xl font-bold tabular-nums">{value}</p>
            <p className="mt-1 text-xs text-slate-600">{label}</p>
          </div>
        ))}
      </div>
      {!active && (
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          {account?.state === "paused"
            ? "The desk is paused. Managed changes stop; existing software seats and certificate records are unchanged. Resume, then have the manager reconfirm scope."
            : "Save an explicit scope, then the manager must confirm it before plans, follow-up tasks or report publication can begin."}
        </p>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
          {["overview", "plans", "tasks", "reports"].map(tab => (
            <TabsTrigger key={tab} value={tab} className="min-h-11">
              {statusLabel(tab)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="rounded-lg border p-4">
            <h3 className="flex items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden className="h-4 w-4 text-teal-700" />
              Agreed service scope
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              1–10 existing assigned operators. Only explicitly assigned courses are eligible. This service does not add seats or course access.
            </p>
            <p className="mt-2 break-words text-sm [overflow-wrap:anywhere]">Service owner: {account?.serviceOwnerEmail ?? "Internal help pending assignment"}</p>
            {account?.scope && (
              <details className="mt-3 text-sm">
                <summary className="min-h-11 cursor-pointer py-3 font-medium">View saved scope and boundaries</summary>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["Supervisor", account.scope.supervisorName],
                    ["Escalation", account.scope.escalationContact],
                    ["Cadence / follow-ups", `${statusLabel(account.scope.contactCadence)} / ${account.scope.maxFollowUps}`],
                    ["Hours", account.scope.workingHours],
                    ["Response commitment", account.scope.responseCommitment],
                    ["Report day", `${account.scope.reportDay} each month · in-app`],
                    ["Exclusions", account.scope.exclusions],
                    [
                      "Confirmed",
                      account.scopeConfirmedAt
                        ? `${displayDate(account.scopeConfirmedAt)} · ${account.scopeConfirmedByEmail}`
                        : "Manager confirmation required",
                    ],
                    ["Operators", account.scope.coveredMemberIds.map(id => data.members.find(m => m.id === id)?.email ?? "Removed operator").join(", ")],
                    ["Courses", account.scope.coveredCourseKeys.map(deskCourseLabel).join(", ")],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0 break-words">
                      <dt className="text-xs text-slate-500">{label}</dt>
                      <dd className="mt-1 whitespace-pre-wrap">{value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button variant="outline" onClick={() => setScopeOpen(true)}>
                {account?.scope ? "Edit scope" : "Set service scope"}
              </Button>
              {!admin && account?.scope && account.state !== "paused" && !active && (
                <Button onClick={() => openState("confirm")}>Review & confirm scope</Button>
              )}
              {account && (
                <Button variant="outline" onClick={() => openState(account.state === "paused" ? "pending_scope" : "paused")}>
                  {account.state === "paused" ? "Resume desk" : "Pause desk"}
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            Monthly briefs are reviewed and published here in the app. Routine email delivery is not included. No exam-pass or regulatory-compliance guarantee;
            existing software subscriptions are unchanged.
          </p>
          {feedback}
        </TabsContent>
        <TabsContent value="plans" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Dated study plans</h3>
            <Button disabled={!active} onClick={() => setPlan("new")}>
              Create plan
            </Button>
          </div>
          <DeskPages rows={data.plans} empty="No study plans yet. Confirm scope, then agree a goal and next review date.">
            {row => (
              <article key={row.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 break-words">
                    <h4 className="font-semibold">{row.goal}</h4>
                    <p className="mt-1 text-sm text-slate-600">
                      {data.members.find(m => m.id === row.memberId)?.name ||
                        data.members.find(m => m.id === row.memberId)?.email ||
                        "Operator no longer assigned"}{" "}
                      · {deskCourseLabel(row.courseKey)}
                    </p>
                    <p className="mt-2 text-sm">
                      {statusLabel(row.status)} · Review {displayDate(row.nextReviewAt)}
                    </p>
                  </div>
                  <Button variant="outline" disabled={!active} onClick={() => setPlan(row)}>
                    Edit plan
                  </Button>
                </div>
                <details className="mt-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-3">Study work & notes</summary>
                  <p className="whitespace-pre-wrap break-words">{row.plannedWork}</p>
                  <p className="mt-2">
                    {row.weeklyMinutes} minutes/week · Target {displayDate(row.targetDate)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap break-words">{row.notes || "No review notes yet."}</p>
                </details>
              </article>
            )}
          </DeskPages>
        </TabsContent>
        <TabsContent value="tasks" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Follow-up queue</h3>
            <Button disabled={!active} onClick={() => setTask("new")}>
              Create task
            </Button>
          </div>
          <p className="text-sm text-slate-600">
            Link to a saved plan or a record in the existing certificate register. A completed task does not renew a certificate.{" "}
            <a className="inline-flex min-h-11 items-center text-blue-700 underline" href="/team?view=operators#certificates">
              Open existing certificate register
            </a>
          </p>
          <DeskPages rows={data.tasks} empty="No follow-up tasks saved. Add a named owner and a due date for agreed work.">
            {row => (
              <article key={row.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <h4 className="font-semibold">{row.title}</h4>
                    <p className="mt-1 text-sm text-slate-600">
                      {row.ownerEmail} · Due {displayDate(row.dueAt)}
                    </p>
                    <p className="mt-2 text-sm">
                      {statusLabel(row.status)} · {deskTaskSourceLabel(row, data)}
                    </p>
                  </div>
                  <Button variant="outline" disabled={!active} onClick={() => setTask(row)}>
                    Edit task
                  </Button>
                </div>
                <details className="mt-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-3">Follow-up notes</summary>
                  <p className="whitespace-pre-wrap break-words">{row.notes || "No notes yet."}</p>
                </details>
              </article>
            )}
          </DeskPages>
        </TabsContent>
        <TabsContent value="reports" className="mt-4 space-y-4">
          {reports ?? (
            <>
              <h3 className="flex items-center gap-2 font-semibold">
                <FileCheck2 aria-hidden className="h-4 w-4 text-teal-700" />
                Reviewed monthly briefs
              </h3>
              <p className="text-sm text-slate-600">Published in-app only. Each brief preserves its approved text and source snapshot.</p>
              <DeskPages
                rows={data.briefs.filter(b => b.status === "published")}
                empty="No reviewed brief published yet. Drafts remain private to the assigned service owner."
              >
                {row => <BriefView key={row.id} brief={row} onRead={onReadReport} />}
              </DeskPages>
            </>
          )}
        </TabsContent>
      </Tabs>
      {scopeOpen && (
        <ScopeEditor
          data={data}
          save={(scope, expectedVersion, expectedActorEmail) => api.saveScope.mutate({ orgId: data.orgId, expectedActorEmail, expectedVersion, scope })}
          saved={onSaved}
          close={() => setScopeOpen(false)}
        />
      )}
      {plan && <PlanEditor data={data} row={plan === "new" ? undefined : plan} api={api} saved={onSaved} close={() => setPlan(null)} />}
      {task && <TaskEditor data={data} row={task === "new" ? undefined : task} api={api} saved={onSaved} close={() => setTask(null)} />}
      {stateChange && (
        <DeskModal
          title={stateChange === "confirm" ? "Confirm saved scope" : stateChange === "paused" ? "Pause managed work?" : "Resume desk?"}
          description={
            stateChange === "confirm"
              ? "I have reviewed the saved operators, courses, contacts, working hours, reporting day and exclusions. I approve this explicit service scope."
              : "This changes only managed desk work, never software access or the official certificate register. Resuming requires fresh manager scope confirmation."
          }
          pending={action.pending}
          close={() => setStateChange(null)}
        >
          <DeskError message={action.error} />
          <Button
            disabled={action.pending}
            onClick={() => {
              void action.run(
                () =>
                  stateChange === "confirm"
                    ? api.confirmScope!.mutate({
                        orgId: data.orgId,
                        expectedActorEmail: stateActorEmail,
                        expectedVersion: stateVersion,
                      })
                    : api.setServiceState.mutate({
                        orgId: data.orgId,
                        expectedActorEmail: stateActorEmail,
                        expectedVersion: stateVersion,
                        state: stateChange,
                      }),
                result => {
                  assertDeskResult(result, data.orgId, stateVersion);
                  onSaved(result);
                  setStateChange(null);
                }
              );
            }}
          >
            {action.pending ? "Saving…" : stateChange === "confirm" ? "I approve & activate scope" : "Confirm change"}
          </Button>
        </DeskModal>
      )}
    </section>
  );
}

export function BriefView({ brief, onRead }: { brief: DeskBrief; onRead?: () => void }) {
  return (
    <article className="min-w-0 rounded-lg border p-4">
      <h4 className="font-semibold">
        {brief.period} · {statusLabel(brief.status)}
      </h4>
      <p className="mt-1 break-words text-xs text-slate-600 [overflow-wrap:anywhere]">
        {brief.status === "published"
          ? `Approved by ${brief.approvedByEmail} · ${displayDate(brief.publishedAt)} · Frozen version ${brief.version}`
          : `Draft version ${brief.version} · Not visible to managers`}
      </p>
      <details
        className="mt-2"
        onToggle={e => {
          if (e.target === e.currentTarget && e.currentTarget.open) onRead?.();
        }}
      >
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Read monthly brief</summary>
        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">{brief.body}</div>
        <BriefSourceRecords brief={brief} />
      </details>
    </article>
  );
}
function ManagerFeedback({ orgId, actorEmail, meaningful, feedbackRequest }: { orgId: number; actorEmail: string; meaningful: boolean; feedbackRequest?: number }) {
  const client = trpc.useUtils().client.managedDesk,
    action = useDeskAction();
  const [expectedActorEmail] = useState(actorEmail);
  const [rating, setRating] = useState(4),
    [comment, setComment] = useState(""),
    [sent, setSent] = useState(false);
  if (!meaningful)
    return (
      <p id="desk-feedback" className="text-xs text-slate-600">
        Optional private feedback becomes available after you save a plan or task, or open a reviewed report.
      </p>
    );
  if (sent)
    return (
      <p id="desk-feedback" role="status" className="rounded-lg bg-teal-50 p-4 text-sm text-teal-800">
        Thank you. Your private service feedback has been saved.
      </p>
    );
  return (
    <details id="desk-feedback" open={feedbackRequest ? true : undefined} ref={node => {
      if (node && feedbackRequest) node.scrollIntoView({ block: "nearest" });
    }} className="rounded-lg border p-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Tried the desk? Share optional private feedback</summary>
      <form
        className="mt-2 space-y-3"
        onSubmit={e => {
          e.preventDefault();
          void action.run(
            () => client.feedback.mutate({ orgId, expectedActorEmail, rating, comment }),
            () => setSent(true)
          );
        }}
      >
        <p className="text-xs text-slate-600">Visible to the assigned Echelon service owner, not a public review.</p>
        <DeskField label="How useful is the desk so far?">
          {id => (
            <select id={id} className={deskSelect} disabled={action.pending} value={rating} onChange={e => setRating(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map(v => (
                <option key={v} value={v}>
                  {v} — {v === 1 ? "Not useful" : v === 5 ? "Very useful" : "Somewhat useful"}
                </option>
              ))}
            </select>
          )}
        </DeskField>
        <DeskField label="What should we keep or improve? (optional)">
          {id => <Textarea id={id} disabled={action.pending} maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} />}
        </DeskField>
        <DeskError message={action.error} />
        <Button disabled={action.pending} type="submit">
          {action.pending ? "Saving…" : "Save private feedback"}
        </Button>
      </form>
    </details>
  );
}

export default ManagedTrainingDesk;
