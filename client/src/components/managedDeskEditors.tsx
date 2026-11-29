import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deskScopeSchema, type DeskAccount, type DeskPlan, type DeskScope, type DeskTask } from "@shared/managedDesk";
import { DeskError, DeskField, DeskModal, deskSelect } from "./ManagedTrainingDesk";
import {
  EMPTY_SCOPE,
  assertDeskResult,
  dateInput,
  displayDate,
  eligibleCourses,
  inputDate,
  statusLabel,
  toggleMember,
  useDeskAction,
  type DeskAPI,
  type DeskData,
} from "./managedDeskHelpers";

export function ScopeEditor({
  data,
  save,
  saved,
  close,
}: {
  data: DeskData;
  save: (scope: DeskScope, expectedVersion: number, expectedActorEmail: string) => Promise<DeskAccount>;
  saved: (v: DeskAccount) => void;
  close: () => void;
}) {
  const [scope, setScope] = useState<DeskScope>(() =>
    data.account?.scope ? structuredClone(data.account.scope) : { ...EMPTY_SCOPE, coveredMemberIds: [], coveredCourseKeys: [] }
  );
  const [expectedVersion] = useState(data.account?.version ?? 0);
  const [expectedActorEmail] = useState(data.actorEmail);
  const action = useDeskAction(),
    courses = eligibleCourses(data.members, scope.coveredMemberIds);
  const staleMembers = scope.coveredMemberIds.filter(id => !data.members.some(member => member.id === id));
  const visibleCourses = [...new Set([...courses, ...scope.coveredCourseKeys])];
  function field<K extends keyof DeskScope>(key: K, value: DeskScope[K]) {
    setScope(s => ({ ...s, [key]: value }));
  }
  return (
    <DeskModal
      title="Agree service scope"
      description="Saving changes resets manager confirmation. The service remains free initially and is delivered in-app, within these explicit limits."
      pending={action.pending}
      close={close}
    >
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          const result = deskScopeSchema.safeParse(scope);
          if (!result.success) {
            action.setError(result.error.issues.map(i => `${i.path.join(" ")}: ${i.message}`).join("; "));
            return;
          }
          void action.run(
            () => save(result.data, expectedVersion, expectedActorEmail),
            v => {
              assertDeskResult(v, data.orgId, expectedVersion);
              saved(v);
              close();
            }
          );
        }}
      >
        <fieldset disabled={action.pending} className="space-y-4">
          <fieldset className="rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Covered operators ({scope.coveredMemberIds.length}/10)</legend>
            <div className="max-h-48 overflow-y-auto">
              {data.members.length ? (
                data.members.map(m => (
                  <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-blue-700"
                      checked={scope.coveredMemberIds.includes(m.id)}
                      disabled={!scope.coveredMemberIds.includes(m.id) && (!m.courseKeys.length || scope.coveredMemberIds.length >= 10)}
                      onChange={() => setScope(s => toggleMember(s, m.id, data.members))}
                    />
                    <span className="break-words">
                      {m.name || m.email}
                      {!m.courseKeys.length && " · Assign an existing course first"}
                    </span>
                  </label>
                ))
              ) : (
                <p className="text-sm text-slate-600">No eligible assigned operators. Use the existing team roster to assign operators and courses first.</p>
              )}
              {staleMembers.map(id => <label key={id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-blue-700" checked
                  onChange={() => setScope(s => toggleMember(s, id, data.members))} />
                Removed operator #{id} · No longer assigned; remove from scope
              </label>)}
            </div>
          </fieldset>
          <fieldset className="rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Covered assigned courses</legend>
            <div className="max-h-36 overflow-y-auto">
              {visibleCourses.length ? (
                visibleCourses.map(key => (
                  <label key={key} className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-blue-700"
                      checked={scope.coveredCourseKeys.includes(key)}
                      onChange={() =>
                        field(
                          "coveredCourseKeys",
                          scope.coveredCourseKeys.includes(key) ? scope.coveredCourseKeys.filter(k => k !== key) : [...scope.coveredCourseKeys, key]
                        )
                      }
                    />
                    {key}{!courses.includes(key) && " · No longer assigned; remove from scope"}
                  </label>
                ))
              ) : (
                <p className="text-sm text-slate-600">Choose an assigned operator to see eligible courses.</p>
              )}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["supervisorName", "Named supervisor", 200],
                ["escalationContact", "Escalation contact", 320],
                ["workingHours", "Working hours & time zone", 300],
                ["responseCommitment", "Agreed response commitment", 500],
              ] as const
            ).map(([key, label, max]) => (
              <DeskField key={key} label={label}>
                {id => <Input id={id} required maxLength={max} value={scope[key]} onChange={e => field(key, e.target.value)} />}
              </DeskField>
            ))}
            <DeskField label="Contact cadence">
              {id => (
                <select
                  id={id}
                  className={deskSelect}
                  value={scope.contactCadence}
                  onChange={e => field("contactCadence", e.target.value as DeskScope["contactCadence"])}
                >
                  {["weekly", "fortnightly", "monthly"].map(v => (
                    <option key={v} value={v}>
                      {statusLabel(v)}
                    </option>
                  ))}
                </select>
              )}
            </DeskField>
            <DeskField label="Maximum follow-ups (0–2)">
              {id => (
                <Input
                  id={id}
                  type="number"
                  required
                  min={0}
                  max={2}
                  value={scope.maxFollowUps}
                  onChange={e => field("maxFollowUps", Number(e.target.value))}
                />
              )}
            </DeskField>
            <DeskField label="Monthly in-app report day (1–28)">
              {id => (
                <Input id={id} type="number" required min={1} max={28} value={scope.reportDay} onChange={e => field("reportDay", Number(e.target.value))} />
              )}
            </DeskField>
          </div>
          <DeskField label="Exclusions & service boundaries">
            {id => (
              <Textarea
                id={id}
                required
                maxLength={2000}
                value={scope.exclusions}
                onChange={e => field("exclusions", e.target.value)}
                placeholder="Record the agreed limits, including work not included."
              />
            )}
          </DeskField>
        </fieldset>
        <DeskError message={action.error} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button disabled={action.pending} type="submit">
            {action.pending ? "Saving…" : "Save scope for manager confirmation"}
          </Button>
          <Button disabled={action.pending} variant="outline" type="button" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </DeskModal>
  );
}

export function PlanEditor({
  data,
  row,
  api,
  saved,
  close,
}: {
  data: DeskData;
  row?: DeskPlan;
  api: DeskAPI;
  saved: (v: DeskPlan) => void;
  close: () => void;
}) {
  const members = data.members.filter(m => data.account?.scope?.coveredMemberIds.includes(m.id));
  const [expectedActorEmail] = useState(data.actorEmail);
  const [form, setForm] = useState(() => ({
    memberId: row?.memberId ?? 0,
    courseKey: row?.courseKey ?? "",
    goal: row?.goal ?? "",
    plannedWork: row?.plannedWork ?? "",
    weeklyMinutes: row?.weeklyMinutes ?? 60,
    targetDate: dateInput(row?.targetDate ?? null),
    nextReviewAt: dateInput(row?.nextReviewAt ?? null),
    status: row?.status ?? ("not_assessed" as DeskPlan["status"]),
    notes: row?.notes ?? "",
  }));
  const action = useDeskAction(),
    courses = (members.find(m => m.id === form.memberId)?.courseKeys ?? []).filter(k => data.account?.scope?.coveredCourseKeys.includes(k));
  function field<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(f => ({ ...f, [key]: value }));
  }
  return (
    <DeskModal
      title={row ? "Edit study plan" : "Create study plan"}
      description="Use agreed study work and explicit dates. Not yet assessed means no starting assessment has been recorded; it is not a readiness judgment."
      close={close}
      pending={action.pending}
    >
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          void action.run(
            () => {
              const fields = {
                goal: form.goal,
                plannedWork: form.plannedWork,
                weeklyMinutes: form.weeklyMinutes,
                targetDate: form.targetDate ? inputDate(form.targetDate) : null,
                nextReviewAt: inputDate(form.nextReviewAt),
                status: form.status,
                notes: form.notes,
              };
              return row
                ? api.updatePlan.mutate({
                    orgId: data.orgId,
                    expectedActorEmail,
                    id: row.id,
                    expectedVersion: row.version,
                    ...fields,
                  })
                : api.createPlan.mutate({
                    orgId: data.orgId,
                    expectedActorEmail,
                    memberId: form.memberId,
                    courseKey: form.courseKey,
                    ...fields,
                  });
            },
            v => {
              assertDeskResult(v, data.orgId, row?.version ?? 0, row?.id);
              if (v.memberId !== (row?.memberId ?? form.memberId) || v.courseKey !== (row?.courseKey ?? form.courseKey)) {
                throw new Error("The saved plan did not match this operator and course.");
              }
              saved(v);
              close();
            }
          );
        }}
      >
        <fieldset disabled={action.pending} className="grid gap-4 sm:grid-cols-2">
          <DeskField label="Covered operator">
            {id => (
              <select
                id={id}
                className={deskSelect}
                required
                disabled={!!row}
                value={form.memberId || ""}
                onChange={e =>
                  setForm(f => ({
                    ...f,
                    memberId: Number(e.target.value),
                    courseKey: "",
                  }))
                }
              >
                <option value="">Choose operator</option>
                {row && !members.some(m => m.id === row.memberId) && <option value={row.memberId}>Operator #{row.memberId}</option>}
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
          <DeskField label="Assigned covered course">
            {id => (
              <select id={id} className={deskSelect} required disabled={!!row} value={form.courseKey} onChange={e => field("courseKey", e.target.value)}>
                <option value="">Choose course</option>
                {row && !courses.includes(row.courseKey) && <option value={row.courseKey}>{row.courseKey}</option>}
                {courses.map(k => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
          <div className="sm:col-span-2">
            <DeskField label="Agreed learning goal">
              {id => <Input id={id} required maxLength={1000} value={form.goal} onChange={e => field("goal", e.target.value)} />}
            </DeskField>
          </div>
          <div className="sm:col-span-2">
            <DeskField label="Planned study work">
              {id => <Textarea id={id} required maxLength={4000} value={form.plannedWork} onChange={e => field("plannedWork", e.target.value)} />}
            </DeskField>
          </div>
          <DeskField label="Minutes per week">
            {id => (
              <Input
                id={id}
                type="number"
                min={0}
                max={2400}
                required
                value={form.weeklyMinutes}
                onChange={e => field("weeklyMinutes", Number(e.target.value))}
              />
            )}
          </DeskField>
          <DeskField label="Plan status">
            {id => (
              <select id={id} className={deskSelect} value={form.status} onChange={e => field("status", e.target.value as DeskPlan["status"])}>
                {["not_assessed", "active", "needs_support", "completed", "cancelled"].map(v => (
                  <option key={v} value={v}>
                    {statusLabel(v)}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
          <DeskField label="Target date (optional)">
            {id => <Input id={id} type="date" value={form.targetDate} onChange={e => field("targetDate", e.target.value)} />}
          </DeskField>
          <DeskField label="Next review date">
            {id => <Input id={id} type="date" required value={form.nextReviewAt} onChange={e => field("nextReviewAt", e.target.value)} />}
          </DeskField>
          <div className="sm:col-span-2">
            <DeskField label="Review notes">
              {id => <Textarea id={id} maxLength={4000} value={form.notes} onChange={e => field("notes", e.target.value)} />}
            </DeskField>
          </div>
        </fieldset>
        <DeskError message={action.error} />
        <Button disabled={action.pending} type="submit">
          {action.pending ? "Saving…" : "Save plan"}
        </Button>
      </form>
    </DeskModal>
  );
}

export function TaskEditor({
  data,
  row,
  api,
  saved,
  close,
}: {
  data: DeskData;
  row?: DeskTask;
  api: DeskAPI;
  saved: (v: DeskTask) => void;
  close: () => void;
}) {
  const [expectedActorEmail] = useState(data.actorEmail);
  const [form, setForm] = useState(() => ({
      title: row?.title ?? "",
      ownerEmail: row?.ownerEmail ?? "",
      dueAt: dateInput(row?.dueAt ?? null),
      status: row?.status ?? ("open" as DeskTask["status"]),
      notes: row?.notes ?? "",
      sourceType: row?.sourceType ?? ("general" as DeskTask["sourceType"]),
      sourceId: row?.sourceId ?? "",
    })),
    action = useDeskAction();
  function field<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(f => ({ ...f, [key]: value }));
  }
  return (
    <DeskModal
      title={row ? "Edit follow-up task" : "Create follow-up task"}
      description="Owners and dates are explicit. Source links reference existing saved records; no certificate or learning result is changed by this task."
      close={close}
      pending={action.pending}
    >
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          void action.run(
            () => {
              const fields = {
                title: form.title,
                ownerEmail: form.ownerEmail,
                dueAt: inputDate(form.dueAt),
                status: form.status,
                notes: form.notes,
              };
              return row
                ? api.updateTask.mutate({
                    orgId: data.orgId,
                    expectedActorEmail,
                    id: row.id,
                    expectedVersion: row.version,
                    ...fields,
                  })
                : api.createTask.mutate({
                    orgId: data.orgId,
                    expectedActorEmail,
                    sourceType: form.sourceType,
                    sourceId: form.sourceType === "general" ? null : form.sourceId,
                    ...fields,
                  });
            },
            v => {
              assertDeskResult(v, data.orgId, row?.version ?? 0, row?.id);
              if (v.sourceType !== (row?.sourceType ?? form.sourceType) || v.sourceId !== (row ? row.sourceId : form.sourceType === "general" ? null : form.sourceId)) {
                throw new Error("The saved task did not match this source record.");
              }
              saved(v);
              close();
            }
          );
        }}
      >
        <fieldset disabled={action.pending} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <DeskField label="Task title">
              {id => <Input id={id} required maxLength={500} value={form.title} onChange={e => field("title", e.target.value)} />}
            </DeskField>
          </div>
          <DeskField label="Responsible owner email">
            {id => <Input id={id} type="email" required maxLength={320} value={form.ownerEmail} onChange={e => field("ownerEmail", e.target.value)} />}
          </DeskField>
          <DeskField label="Due date">
            {id => <Input id={id} type="date" required value={form.dueAt} onChange={e => field("dueAt", e.target.value)} />}
          </DeskField>
          <DeskField label="Task status">
            {id => (
              <select id={id} className={deskSelect} value={form.status} onChange={e => field("status", e.target.value as DeskTask["status"])}>
                {["open", "in_progress", "blocked", "completed", "cancelled"].map(v => (
                  <option key={v} value={v}>
                    {statusLabel(v)}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
          <DeskField label="Record source (fixed after creation)">
            {id => (
              <select
                id={id}
                className={deskSelect}
                disabled={!!row}
                value={form.sourceType}
                onChange={e =>
                  setForm(f => ({
                    ...f,
                    sourceType: e.target.value as DeskTask["sourceType"],
                    sourceId: "",
                  }))
                }
              >
                {["general", "plan", "certificate"].map(v => (
                  <option key={v} value={v}>
                    {statusLabel(v)}
                  </option>
                ))}
              </select>
            )}
          </DeskField>
          {form.sourceType !== "general" && (
            <div className="sm:col-span-2">
              <DeskField label={form.sourceType === "plan" ? "Existing study plan" : "Existing certificate register record"}>
                {id => (
                  <select id={id} className={deskSelect} required disabled={!!row} value={form.sourceId} onChange={e => field("sourceId", e.target.value)}>
                    <option value="">Choose saved record</option>
                    {row ? (
                      <option value={row.sourceId!}>
                        {statusLabel(row.sourceType)} #{row.sourceId}
                      </option>
                    ) : form.sourceType === "plan" ? (
                      data.plans.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.goal} · {p.courseKey}
                        </option>
                      ))
                    ) : (
                      data.certificates.map(c => (
                        <option key={c.id} value={String(c.id)}>
                          #{c.id} · {c.certificateType} · Expires {displayDate(c.expiresAt)}
                        </option>
                      ))
                    )}
                  </select>
                )}
              </DeskField>
            </div>
          )}
          <div className="sm:col-span-2">
            <DeskField label="Action & follow-up notes">
              {id => <Textarea id={id} maxLength={4000} value={form.notes} onChange={e => field("notes", e.target.value)} />}
            </DeskField>
          </div>
        </fieldset>
        <DeskError message={action.error} />
        <Button disabled={action.pending} type="submit">
          {action.pending ? "Saving…" : "Save task"}
        </Button>
      </form>
    </DeskModal>
  );
}
