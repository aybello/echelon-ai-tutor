import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DeskAccount, DeskBrief, DeskPlan, DeskTask } from "@shared/managedDesk";
import { BriefView, DeskError, DeskField, DeskLoadState, DeskModal, DeskPages, DeskWorkspace, deskSelect } from "./ManagedTrainingDesk";
import { assertDeskResult, DeskAccessBoundary, deskSnapshotKey, displayDate, patchDesk, statusLabel, useDeskAction, type DeskData } from "./managedDeskHelpers";

export function ManagedDeskAdmin() {
  const auth = useAuth();
  if (auth.loading)
    return (
      <DeskLoadState
        loading
        retry={() => {
          void auth.refresh();
        }}
      />
    );
  if (!auth.user || auth.user.role !== "admin" || auth.error)
    return (
      <DeskLoadState
        error="Current administrator access is required. No customer records are shown."
        retry={() => {
          void auth.refresh();
        }}
      />
    );
  return <DeskAccessBoundary key={JSON.stringify([auth.user.id, auth.user.role, auth.user.email])}
    fallback={retry => <DeskLoadState error="Your desk authorization changed. No customer records are shown. Retry to verify current access." retry={retry} />}>
    <AdminChooser userId={auth.user.id} actorEmail={(auth.user.email ?? "").trim().toLowerCase()} />
  </DeskAccessBoundary>;
}
function AdminChooser({ userId, actorEmail }: { userId: number; actorEmail: string }) {
  const query = trpc.managedDesk.admin.accounts.useQuery(
    {},
    {
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchOnMount: "always",
      queryKeyHashFn: key => JSON.stringify([userId, actorEmail, key]),
    }
  );
  const client = trpc.useUtils().client.managedDesk.admin;
  const [selected, setSelected] = useState<number | null>(null),
    [claimed, setClaimed] = useState<DeskAccount | null>(null),
    [search, setSearch] = useState("");
  const action = useDeskAction();
  if (query.isLoading || (!query.isFetchedAfterMount && !query.isError))
    return (
      <DeskLoadState
        loading
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (query.isError || !query.data)
    return (
      <DeskLoadState
        error={query.error?.message}
        retry={() => {
          void query.refetch();
        }}
      />
    );
  const accounts = query.data.filter(a => a.organizationName.toLowerCase().includes(search.toLowerCase()));
  const account = query.data.find(a => a.orgId === selected);
  // Selection never grants access. Only this admin's saved or just-claimed assignment does.
  const owned = Boolean(account && claimed?.orgId === account.orgId && claimed.serviceOwnerUserId === userId);
  const assignedElsewhere = Boolean(account?.serviceOwnerUserId && account.serviceOwnerUserId !== userId);
  return (
    <div className="space-y-5 [&_button]:min-h-11">
      <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Internal service workspace</p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">Training delivery</h2>
          <p className="mt-2 text-sm text-slate-600">
            Choose an organization, then explicitly claim an unassigned account. Only the assigned service owner may open its plans, tasks and private feedback.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <DeskField label="Find organization">
            {id => <Input className="min-h-11" id={id} value={search} onChange={e => setSearch(e.target.value)} placeholder="Organization name" />}
          </DeskField>
          <DeskField label="Service account">
            {id => (
              <select
                id={id}
                className={deskSelect}
                value={selected ?? ""}
                disabled={action.pending}
                onChange={e => {
                  setSelected(e.target.value ? Number(e.target.value) : null);
                  setClaimed(null);
                  action.setError("");
                }}
              >
                <option value="">Choose organization</option>
                {accounts.map(a => (
                  <option key={a.orgId} value={a.orgId}>
                    {a.organizationName} · {statusLabel(a.state)}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
        </div>
        {!accounts.length && <p className="text-sm text-slate-600">No organizations match this search.</p>}
        {account && (
          <div className="rounded-lg bg-slate-50 p-4 text-sm">
            <p>
              Organization: {account.organizationName} · {account.organizationStatus}
            </p>
            <p className="mt-1">Service owner: {account.serviceOwnerEmail ?? claimed?.serviceOwnerEmail ?? "Unassigned"}</p>
            {assignedElsewhere ? (
              <p role="status" className="mt-2 text-amber-900">
                Assigned to another administrator. Learner records cannot be opened or claimed here.
              </p>
            ) : (
              !owned && (
                <Button
                  className="mt-3"
                  disabled={action.pending}
                  onClick={() => {
                    const orgId = account.orgId;
                    void action.run(
                      () =>
                        client.claimAccount.mutate({
                          orgId,
                          expectedActorEmail: actorEmail,
                          expectedVersion: account.version,
                        }),
                      result => {
                        assertDeskResult(result, orgId, account.version);
                        if (result.serviceOwnerUserId !== userId || result.serviceOwnerEmail !== actorEmail) throw new Error("The claimed account did not match this administrator.");
                        setClaimed(result);
                        void query.refetch();
                      }
                    );
                  }}
                >
                  {action.pending ? "Claiming…" : "Claim account & open workspace"}
                </Button>
              )
            )}
          </div>
        )}
        <DeskError message={action.error} />
      </section>
      {owned && account && !assignedElsewhere && <AdminAccount key={JSON.stringify([account.orgId, userId, actorEmail])} orgId={account.orgId} userId={userId} actorEmail={actorEmail} />}
    </div>
  );
}
function AdminAccount({ orgId, userId, actorEmail }: { orgId: number; userId: number; actorEmail: string }) {
  const query = trpc.managedDesk.admin.getAccount.useQuery(
    { orgId },
    {
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchOnMount: "always",
      queryKeyHashFn: key => JSON.stringify([userId, actorEmail, key]),
    }
  );
  const client = trpc.useUtils().client.managedDesk.admin;
  const [overlay, setOverlay] = useState<{
    base: DeskData;
    value: DeskData;
  } | null>(null);
  if (query.isLoading || (!query.isFetchedAfterMount && !query.isError))
    return (
      <DeskLoadState
        loading
        retry={() => {
          void query.refetch();
        }}
      />
    );
  if (query.isError || !query.data || query.data.orgId !== orgId || query.data.actorEmail !== actorEmail)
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
  function saved(result: DeskAccount | DeskPlan | DeskTask | DeskBrief) {
    if (result.orgId !== orgId) throw new Error("The saved response did not match this organization.");
    setOverlay(old => ({
      base,
      value: patchDesk(old?.base === base ? old.value : base, result),
    }));
    void query.refetch();
  }
  return (
    <DeskWorkspace
      admin
      data={data}
      api={client}
      onSaved={saved}
      reports={<AdminReports data={data} saved={saved} />}
      feedback={
        <section className="space-y-3">
          <h3 className="font-semibold">Private manager feedback</h3>
          <DeskPages rows={data.feedback ?? []} empty="No private manager feedback yet.">
            {row => (
              <article className="rounded-lg border p-4 text-sm" key={row.id}>
                <p className="break-words font-medium">
                  {row.rating}/5 · {row.actorEmail}
                </p>
                <p className="mt-1 text-xs text-slate-500">{displayDate(row.createdAt)}</p>
                <p className="mt-2 whitespace-pre-wrap break-words">{row.comment || "No written comment."}</p>
              </article>
            )}
          </DeskPages>
        </section>
      }
    />
  );
}
function AdminReports({ data, saved }: { data: DeskData; saved: (brief: DeskBrief) => void }) {
  const client = trpc.useUtils().client.managedDesk.admin;
  const [expectedActorEmail] = useState(data.actorEmail);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7)),
    [editing, setEditing] = useState<DeskBrief | null>(null),
    action = useDeskAction();
  const active = data.account?.state === "active" && Boolean(data.account.scopeConfirmedAt);
  return (
    <section className="space-y-4">
      <h3 className="font-semibold">Monthly brief review</h3>
      <p className="text-sm text-slate-600">
        Prepare a factual draft from saved records. A person must review, save corrections, and explicitly approve publication here. No email is sent; published
        text and source versions are frozen.
      </p>
      <form
        className="flex flex-col items-stretch gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-end"
        onSubmit={e => {
          e.preventDefault();
          void action.run(
            () => client.draftBrief.mutate({ orgId: data.orgId, expectedActorEmail, period }),
            brief => {
              assertDeskResult(brief, data.orgId, 0);
              if (brief.period !== period || brief.status !== "draft") throw new Error("The draft did not match this reporting month.");
              saved(brief);
              setEditing(brief);
            }
          );
        }}
      >
        <DeskField label="Reporting month">
          {id => (
            <Input id={id} className="min-h-11" type="month" required value={period} disabled={action.pending} onChange={e => setPeriod(e.target.value)} />
          )}
        </DeskField>
        <Button disabled={!active || action.pending} type="submit">
          {action.pending ? "Preparing…" : "Prepare draft"}
        </Button>
      </form>
      {!active && <p className="text-sm text-amber-900">Manager-confirmed active scope is required to prepare or publish a brief.</p>}
      <DeskError message={action.error} />
      <DeskPages rows={data.briefs} empty="No briefs yet. Prepare one for a reporting month after the manager confirms scope.">
        {row => (
          <div key={row.id} className="space-y-2">
            <BriefView brief={row} />
            {row.status === "draft" && (
              <Button variant="outline" disabled={!active} onClick={() => setEditing(row)}>
                Review & edit {row.period}
              </Button>
            )}
          </div>
        )}
      </DeskPages>
      {editing && <BriefEditor key={editing.id} initial={editing} actorEmail={expectedActorEmail} active={active} close={() => setEditing(null)} saved={saved} />}
    </section>
  );
}
function BriefEditor({ initial, actorEmail, active, close, saved }: { initial: DeskBrief; actorEmail: string; active: boolean; close: () => void; saved: (brief: DeskBrief) => void }) {
  const client = trpc.useUtils().client.managedDesk.admin;
  const [expectedActorEmail] = useState(actorEmail);
  const [brief, setBrief] = useState(initial),
    [body, setBody] = useState(initial.body),
    [approved, setApproved] = useState(false),
    action = useDeskAction();
  const dirty = body !== brief.body;
  return (
    <DeskModal
      title={`Review ${brief.period} brief`}
      description="Check the text against its saved source snapshot. Save edits first. Publication freezes this exact reviewed version in-app; there is no routine email delivery."
      pending={action.pending}
      close={close}
    >
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          void action.run(
            () =>
              client.updateBrief.mutate({
                orgId: brief.orgId,
                expectedActorEmail,
                id: brief.id,
                expectedVersion: brief.version,
                body,
              }),
            value => {
              assertDeskResult(value, initial.orgId, brief.version, initial.id);
              if (value.period !== initial.period || value.status !== "draft") throw new Error("The saved brief did not match this reporting month and state.");
              if (deskSnapshotKey(value.sourceSnapshot) !== deskSnapshotKey(brief.sourceSnapshot)) throw new Error("The saved brief did not match its frozen sources.");
              saved(value);
              setBrief(value);
              setBody(value.body);
              setApproved(false);
            }
          );
        }}
      >
        <DeskField label="Reviewed report text">
          {id => (
            <Textarea
              id={id}
              className="min-h-64"
              required
              maxLength={20000}
              value={body}
              disabled={action.pending || !active}
              onChange={e => {
                setBody(e.target.value);
                setApproved(false);
              }}
            />
          )}
        </DeskField>
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Inspect frozen source snapshot · draft version {brief.version}</summary>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-3 text-xs">
            {JSON.stringify(brief.sourceSnapshot, null, 2)}
          </pre>
        </details>
        <DeskError message={action.error} />
        <Button variant="outline" type="submit" disabled={!active || action.pending || !dirty}>
          {action.pending ? "Saving…" : "Save reviewed draft"}
        </Button>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5 shrink-0 accent-teal-700"
            checked={approved}
            disabled={!active || action.pending || dirty}
            onChange={e => setApproved(e.target.checked)}
          />
          <span>
            I am the human reviewer. I have checked this saved version and its sources, and approve publication in-app. Published reports cannot be edited.
          </span>
        </label>
        {dirty && <p className="text-sm text-amber-900">Save your edits before approving this version.</p>}
        <Button
          type="button"
          disabled={!active || action.pending || dirty || !approved}
          onClick={() => {
            void action.run(
              () =>
                client.publishBrief.mutate({
                  orgId: brief.orgId,
                  expectedActorEmail,
                  id: brief.id,
                  expectedVersion: brief.version,
                  approved: true,
                }),
              value => {
                assertDeskResult(value, initial.orgId, brief.version, initial.id);
                if (value.period !== initial.period || value.status !== "published" || value.body !== brief.body) throw new Error("The published brief did not match this reviewed version.");
                if (deskSnapshotKey(value.sourceSnapshot) !== deskSnapshotKey(brief.sourceSnapshot)) throw new Error("The published brief did not match its frozen sources.");
                saved(value);
                close();
              }
            );
          }}
        >
          {action.pending ? "Publishing…" : "Approve & publish in-app"}
        </Button>
      </form>
    </DeskModal>
  );
}
export default ManagedDeskAdmin;
