import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  deskCreatePlanInput,
  deskCreateTaskInput,
  deskScopeSchema,
  deskUpdatePlanInput,
  deskUpdateTaskInput,
  type DeskAccount,
  type DeskPlan,
  type DeskScope,
  type DeskTask,
} from "@shared/managedDesk";
import { DeskError, DeskField, DeskModal, deskSelect } from "./ManagedTrainingDesk";
import { deskCourseLabel, deskTaskSourceLabel } from "./managedDeskPresentation";
import {
  EMPTY_SCOPE,
  assertDeskResult,
  dateInput,
  eligibleCourses,
  inputDate,
  statusLabel,
  toggleMember,
  useDeskAction,
  type DeskAPI,
  type DeskData,
} from "./managedDeskHelpers";

const scopeSections = ["People & courses", "Contacts & delivery", "Boundaries & review"];
const planSections = ["Goal", "Schedule", "Notes"];
const taskSections = ["Action", "Source", "Notes"];
const editorForm = "min-w-0 space-y-4 [&_input]:min-w-0 [&_input]:max-w-full [&_input:not([type=checkbox])]:min-h-11 [&_textarea]:min-w-0 [&_select]:min-w-0";
const editorButton = "h-auto min-h-11 min-w-0 whitespace-normal break-words px-4 py-2.5 text-center";

type EditorIssue = { path: PropertyKey[]; message: string };
function editorErrors(issues: EditorIssue[]) {
  return issues.map(issue => `${issue.path.join(" ")}: ${issue.message}`).join("; ");
}
function invalidSection(issues: EditorIssue[], fields: readonly (readonly string[])[]) {
  const firstField = String(issues[0]?.path[0] ?? "");
  return Math.max(0, fields.findIndex(section => section.includes(firstField)));
}
// Invalid dates reach the shared schema as field-specific issues, including when
// their section is not mounted. Native required validation cannot cover all steps.
function editorDate(value: string) {
  try {
    return inputDate(value);
  } catch {
    return new Date(Number.NaN);
  }
}
function EditorSection({ sections, step, children }: { sections: string[]; step: number; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-4">
      <header className="space-y-2" aria-live="polite" aria-atomic="true">
        <p className="text-xs font-medium text-slate-500">Section {step + 1} of {sections.length}</p>
        <h3 className="break-words text-base font-semibold text-slate-900">{sections[step]}</h3>
        <div className="flex gap-1.5" aria-hidden="true">
          {sections.map((label, index) => <span key={label} className={`h-1 flex-1 rounded-full ${index <= step ? "bg-blue-700" : "bg-slate-200"}`} />)}
        </div>
      </header>
      {children}
    </div>
  );
}
function EditorActions({ sections, step, changeStep, pending, saveLabel, close }: {
  sections: string[];
  step: number;
  changeStep: (step: number) => void;
  pending: boolean;
  saveLabel: string;
  close: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:flex-wrap">
      {step > 0 && <Button className={editorButton} disabled={pending} variant="outline" type="button" onClick={() => changeStep(step - 1)}>Back</Button>}
      {step < sections.length - 1 ? (
        <Button key="next" className={editorButton} disabled={pending} type="button" onClick={() => changeStep(step + 1)}>Next: {sections[step + 1]}</Button>
      ) : (
        <Button key="save" className={editorButton} disabled={pending} type="submit">{pending ? "Saving…" : saveLabel}</Button>
      )}
      <Button className={editorButton} disabled={pending} variant="outline" type="button" onClick={close}>Cancel</Button>
    </div>
  );
}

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
  const [step, setStep] = useState(0);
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
        noValidate
        className={editorForm}
        onSubmit={e => {
          e.preventDefault();
          if (action.pending) return;
          if (step < scopeSections.length - 1) {
            setStep(step + 1);
            return;
          }
          const result = deskScopeSchema.safeParse(scope);
          if (!result.success) {
            setStep(invalidSection(result.error.issues, [
              ["coveredMemberIds", "coveredCourseKeys"],
              ["supervisorName", "escalationContact", "workingHours", "responseCommitment", "contactCadence"],
              ["maxFollowUps", "reportDay", "exclusions"],
            ]));
            action.setError(editorErrors(result.error.issues));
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
        <EditorSection sections={scopeSections} step={step}>
          <fieldset disabled={action.pending} className="min-w-0 space-y-4">
            {step === 0 && <>
              <fieldset className="min-w-0 rounded-lg border p-3">
                <legend className="max-w-full px-1 text-sm font-medium">Covered operators ({scope.coveredMemberIds.length}/10)</legend>
                <div className="max-h-48 overflow-y-auto">
                  {data.members.length ? (
                    data.members.map(m => (
                      <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm">
                        <input
                          type="checkbox"
                          className="h-5 w-5 shrink-0 accent-blue-700"
                          style={{ minHeight: "1.25rem" }}
                          checked={scope.coveredMemberIds.includes(m.id)}
                          disabled={!scope.coveredMemberIds.includes(m.id) && (!m.courseKeys.length || scope.coveredMemberIds.length >= 10)}
                          onChange={() => setScope(s => toggleMember(s, m.id, data.members))}
                        />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                          {m.name || m.email}
                          {!m.courseKeys.length && " · Assign an existing course first"}
                        </span>
                      </label>
                    ))
                  ) : (
                    <p className="text-sm text-slate-600">No eligible assigned operators. Use the existing team roster to assign operators and courses first.</p>
                  )}
                  {staleMembers.map(id => <label key={id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-blue-700" style={{ minHeight: "1.25rem" }} checked
                      onChange={() => setScope(s => toggleMember(s, id, data.members))} />
                    <span className="min-w-0 break-words">Removed operator #{id} · No longer assigned; remove from scope</span>
                  </label>)}
                </div>
              </fieldset>
              <fieldset className="min-w-0 rounded-lg border p-3">
                <legend className="max-w-full px-1 text-sm font-medium">Covered assigned courses</legend>
                <div className="max-h-36 overflow-y-auto">
                  {visibleCourses.length ? (
                    visibleCourses.map(key => (
                      <label key={key} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                        <input
                          type="checkbox"
                          className="h-5 w-5 shrink-0 accent-blue-700"
                          style={{ minHeight: "1.25rem" }}
                          checked={scope.coveredCourseKeys.includes(key)}
                          onChange={() =>
                            field(
                              "coveredCourseKeys",
                              scope.coveredCourseKeys.includes(key) ? scope.coveredCourseKeys.filter(k => k !== key) : [...scope.coveredCourseKeys, key]
                            )
                          }
                        />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">{deskCourseLabel(key)}{!courses.includes(key) && " · No longer assigned; remove from scope"}</span>
                      </label>
                    ))
                  ) : (
                    <p className="text-sm text-slate-600">Choose an assigned operator to see eligible courses.</p>
                  )}
                </div>
              </fieldset>
            </>}
            {step === 1 && <div className="grid min-w-0 gap-4 sm:grid-cols-2">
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
                      <option key={v} value={v}>{statusLabel(v)}</option>
                    ))}
                  </select>
                )}
              </DeskField>
            </div>}
            {step === 2 && <>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <DeskField label="Maximum follow-ups (0–2)">
                  {id => (
                    <Input
                      id={id}
                      type="number"
                      required
                      min={0}
                      max={2}
                      value={Number.isNaN(scope.maxFollowUps) ? "" : scope.maxFollowUps}
                      onChange={e => field("maxFollowUps", e.target.valueAsNumber)}
                    />
                  )}
                </DeskField>
                <DeskField label="Monthly in-app report day (1–28)">
                  {id => (
                    <Input id={id} type="number" required min={1} max={28} value={Number.isNaN(scope.reportDay) ? "" : scope.reportDay} onChange={e => field("reportDay", e.target.valueAsNumber)} />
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
              <p className="text-sm text-slate-600">Saving this scope requires the manager to review and confirm it again.</p>
            </>}
          </fieldset>
        </EditorSection>
        <DeskError message={action.error} />
        <EditorActions sections={scopeSections} step={step} changeStep={setStep} pending={action.pending} saveLabel="Save scope for manager confirmation" close={close} />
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
  const [step, setStep] = useState(0);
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
        noValidate
        className={editorForm}
        onSubmit={e => {
          e.preventDefault();
          if (action.pending) return;
          if (step < planSections.length - 1) {
            setStep(step + 1);
            return;
          }
          const fields = {
            goal: form.goal,
            plannedWork: form.plannedWork,
            weeklyMinutes: form.weeklyMinutes,
            targetDate: form.targetDate ? editorDate(form.targetDate) : null,
            nextReviewAt: editorDate(form.nextReviewAt),
            status: form.status,
            notes: form.notes,
          };
          const result = row
            ? deskUpdatePlanInput.safeParse({ orgId: data.orgId, expectedActorEmail, id: row.id, expectedVersion: row.version, ...fields })
            : deskCreatePlanInput.safeParse({ orgId: data.orgId, expectedActorEmail, memberId: form.memberId, courseKey: form.courseKey, ...fields });
          if (!result.success) {
            setStep(invalidSection(result.error.issues, [
              ["memberId", "courseKey", "goal", "plannedWork"],
              ["weeklyMinutes", "targetDate", "nextReviewAt", "status"],
              ["notes"],
            ]));
            action.setError(editorErrors(result.error.issues));
            return;
          }
          // Earlier sections are unmounted; validate retained create selections
          // against the latest rendered authorized options, not just their shape.
          if (!row && (!members.some(member => member.id === form.memberId) || !courses.includes(form.courseKey))) {
            setStep(0);
            action.setError(!members.some(member => member.id === form.memberId)
              ? "The selected operator is no longer covered or assigned. Choose a current covered operator and assigned covered course."
              : "The selected course is no longer assigned to this operator or covered. Choose a current assigned covered course.");
            return;
          }
          void action.run(
            () => row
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
                }),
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
        <EditorSection sections={planSections} step={step}>
          <fieldset disabled={action.pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {step === 0 && <>
              <DeskField label="Covered operator">
                {id => (
                  <select
                    id={id}
                    className={deskSelect}
                    required
                    disabled={!!row}
                    value={form.memberId || ""}
                    onChange={e => setForm(f => ({ ...f, memberId: Number(e.target.value), courseKey: "" }))}
                  >
                    <option value="">Choose operator</option>
                    {row && !members.some(m => m.id === row.memberId) && <option value={row.memberId}>Operator #{row.memberId}</option>}
                    {members.map(m => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
                  </select>
                )}
              </DeskField>
              <DeskField label="Assigned covered course">
                {id => (
                  <select id={id} className={deskSelect} required disabled={!!row} value={form.courseKey} onChange={e => field("courseKey", e.target.value)}>
                    <option value="">Choose course</option>
                    {row && !courses.includes(row.courseKey) && <option value={row.courseKey}>{deskCourseLabel(row.courseKey)}</option>}
                    {courses.map(k => <option key={k} value={k}>{deskCourseLabel(k)}</option>)}
                  </select>
                )}
              </DeskField>
              <div className="min-w-0 sm:col-span-2">
                <DeskField label="Agreed learning goal">
                  {id => <Input id={id} required maxLength={1000} value={form.goal} onChange={e => field("goal", e.target.value)} />}
                </DeskField>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <DeskField label="Planned study work">
                  {id => <Textarea id={id} required maxLength={4000} value={form.plannedWork} onChange={e => field("plannedWork", e.target.value)} />}
                </DeskField>
              </div>
            </>}
            {step === 1 && <>
              <DeskField label="Minutes per week">
                {id => (
                  <Input id={id} type="number" min={0} max={2400} required value={Number.isNaN(form.weeklyMinutes) ? "" : form.weeklyMinutes} onChange={e => field("weeklyMinutes", e.target.valueAsNumber)} />
                )}
              </DeskField>
              <DeskField label="Plan status">
                {id => (
                  <select id={id} className={deskSelect} value={form.status} onChange={e => field("status", e.target.value as DeskPlan["status"])}>
                    {["not_assessed", "active", "needs_support", "completed", "cancelled"].map(v => <option key={v} value={v}>{statusLabel(v)}</option>)}
                  </select>
                )}
              </DeskField>
              <DeskField label="Target date (optional)">
                {id => <Input id={id} type="date" value={form.targetDate} onChange={e => field("targetDate", e.target.value)} />}
              </DeskField>
              <DeskField label="Next review date">
                {id => <Input id={id} type="date" required value={form.nextReviewAt} onChange={e => field("nextReviewAt", e.target.value)} />}
              </DeskField>
            </>}
            {step === 2 && <div className="min-w-0 sm:col-span-2">
              <DeskField label="Review notes">
                {id => <Textarea id={id} maxLength={4000} value={form.notes} onChange={e => field("notes", e.target.value)} />}
              </DeskField>
            </div>}
          </fieldset>
        </EditorSection>
        <DeskError message={action.error} />
        <EditorActions sections={planSections} step={step} changeStep={setStep} pending={action.pending} saveLabel="Save plan" close={close} />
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
  const [step, setStep] = useState(0);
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
        noValidate
        className={editorForm}
        onSubmit={e => {
          e.preventDefault();
          if (action.pending) return;
          if (step < taskSections.length - 1) {
            setStep(step + 1);
            return;
          }
          const fields = {
            title: form.title,
            ownerEmail: form.ownerEmail,
            dueAt: editorDate(form.dueAt),
            status: form.status,
            notes: form.notes,
          };
          const result = row
            ? deskUpdateTaskInput.safeParse({ orgId: data.orgId, expectedActorEmail, id: row.id, expectedVersion: row.version, ...fields })
            : deskCreateTaskInput.safeParse({ orgId: data.orgId, expectedActorEmail, sourceType: form.sourceType, sourceId: form.sourceType === "general" ? null : form.sourceId, ...fields });
          if (!result.success) {
            setStep(invalidSection(result.error.issues, [
              ["title", "ownerEmail", "dueAt", "status"],
              ["sourceType", "sourceId"],
              ["notes"],
            ]));
            action.setError(editorErrors(result.error.issues));
            return;
          }
          // Editing keeps its original source even when that record vanishes.
          // Only creation must still reference an offered authorized source.
          if (!row && (
            (form.sourceType === "plan" && !data.plans.some(plan => plan.id === form.sourceId)) ||
            (form.sourceType === "certificate" && !data.certificates.some(certificate => String(certificate.id) === form.sourceId))
          )) {
            setStep(1);
            action.setError("The selected source record is no longer available. Choose a current saved record or a general task.");
            return;
          }
          void action.run(
            () => row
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
                }),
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
        <EditorSection sections={taskSections} step={step}>
          <fieldset disabled={action.pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {step === 0 && <>
              <div className="min-w-0 sm:col-span-2">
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
                    {["open", "in_progress", "blocked", "completed", "cancelled"].map(v => <option key={v} value={v}>{statusLabel(v)}</option>)}
                  </select>
                )}
              </DeskField>
            </>}
            {step === 1 && <>
              <div className="min-w-0 sm:col-span-2">
                <DeskField label="Record source (fixed after creation)">
                  {id => (
                    <select
                      id={id}
                      className={deskSelect}
                      disabled={!!row}
                      value={form.sourceType}
                      onChange={e => setForm(f => ({ ...f, sourceType: e.target.value as DeskTask["sourceType"], sourceId: "" }))}
                    >
                      {["general", "plan", "certificate"].map(v => <option key={v} value={v}>{statusLabel(v)}</option>)}
                    </select>
                  )}
                </DeskField>
              </div>
              {form.sourceType !== "general" && <div className="min-w-0 sm:col-span-2">
                <DeskField label={form.sourceType === "plan" ? "Existing study plan" : "Existing certificate register record"}>
                  {id => (
                    <select id={id} className={deskSelect} required disabled={!!row} value={form.sourceId} onChange={e => field("sourceId", e.target.value)}>
                      <option value="">Choose saved record</option>
                      {row ? (
                        <option value={row.sourceId!}>{deskTaskSourceLabel(row, data)}</option>
                      ) : form.sourceType === "plan" ? (
                        data.plans.map(p => <option key={p.id} value={p.id}>{deskTaskSourceLabel({ sourceType: "plan", sourceId: p.id }, data)}</option>)
                      ) : (
                        data.certificates.map(c => <option key={c.id} value={String(c.id)}>{deskTaskSourceLabel({ sourceType: "certificate", sourceId: String(c.id) }, data)}</option>)
                      )}
                    </select>
                  )}
                </DeskField>
                {form.sourceId && <p className="mt-2 break-words text-xs text-slate-600 [overflow-wrap:anywhere]">{deskTaskSourceLabel({ sourceType: form.sourceType, sourceId: form.sourceId }, data)}</p>}
              </div>}
            </>}
            {step === 2 && <div className="min-w-0 sm:col-span-2">
              <DeskField label="Action & follow-up notes">
                {id => <Textarea id={id} maxLength={4000} value={form.notes} onChange={e => field("notes", e.target.value)} />}
              </DeskField>
            </div>}
          </fieldset>
        </EditorSection>
        <DeskError message={action.error} />
        <EditorActions sections={taskSections} step={step} changeStep={setStep} pending={action.pending} saveLabel="Save task" close={close} />
      </form>
    </DeskModal>
  );
}
