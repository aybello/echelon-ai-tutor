import { useId } from "react";
import type { DeskBrief } from "@shared/managedDesk";
import { displayDate, statusLabel } from "./managedDeskHelpers";
import { deskCourseLabel } from "./managedDeskPresentation";

/** A compact identity check, not an ordinal, raw database ID, or privacy boundary. */
function recordReference(kind: string, id: string | number): string {
  let hash = 14695981039346656037n;
  for (const character of String(id)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(character.codePointAt(0)!)) * 1099511628211n);
  }
  const code = hash.toString(36).toUpperCase().padStart(13, "0");
  return `${kind}-${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
}

/** Only frozen snapshot values are used here, never today's mutable workspace records. */
export function BriefSourceRecords({ brief }: { brief: DeskBrief }) {
  const snapshot = brief.sourceSnapshot;
  const disclosureId = useId();
  const planLabel = (index: number) => `Plan ${index + 1} (reference ${recordReference("P", snapshot.plans[index].id)})`;
  const certificateLabel = (index: number) => `Licence record ${index + 1} (reference ${recordReference("L", snapshot.certificates[index].id)})`;
  const targetId = (kind: "plan" | "certificate", index: number) => `${disclosureId}-${kind}-${index}`;

  function taskSource(task: DeskBrief["sourceSnapshot"]["tasks"][number]) {
    if (task.sourceType === "general") return "General work · No linked source";
    if (task.sourceType === "plan") {
      if (!task.sourceId) return "Saved study plan unavailable · Source reference not captured";
      const index = snapshot.plans.findIndex(plan => plan.id === task.sourceId);
      if (index === -1) return `Saved study plan unavailable · Target not captured in this snapshot (reference ${recordReference("P", task.sourceId)})`;
      const plan = snapshot.plans[index];
      return <><span>Saved study plan: </span><a className="text-blue-800 underline" href={`#${targetId("plan", index)}`}>{planLabel(index)}</a> · Operator {plan.memberId} · {deskCourseLabel(plan.courseKey)} · Saved version {plan.version}</>;
    }
    if (task.sourceType === "certificate") {
      if (!task.sourceId) return "Saved licence record unavailable · Source reference not captured";
      const index = snapshot.certificates.findIndex(certificate => String(certificate.id) === task.sourceId);
      if (index === -1) return `Saved licence record unavailable · Target not captured in this snapshot (reference ${recordReference("L", task.sourceId)})`;
      const certificate = snapshot.certificates[index];
      return <><span>Saved licence record: </span><a className="text-blue-800 underline" href={`#${targetId("certificate", index)}`}>{certificateLabel(index)}</a> · {certificate.certificateType} · Saved version {certificate.version}</>;
    }
    return <>Source unavailable · Unrecognised captured source type: {task.sourceType || "Not captured"}{task.sourceId ? ` (reference ${recordReference("S", task.sourceId)})` : " · Source reference not captured"}</>;
  }

  return (
    <details className="mt-4 rounded-lg border border-slate-200 bg-slate-50">
      <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-medium text-blue-800">
        View supporting records
      </summary>
      <div className="space-y-4 px-3 pb-4 text-sm">
        <p className="text-xs leading-relaxed text-slate-600">
          Source snapshot captured <time dateTime={snapshot.generatedAt}>{displayDate(snapshot.generatedAt)}</time>. These are saved records, not a regulatory readiness determination.
          The record versions below are the ones saved with this brief, not live updates.
          Operator names were not captured; operator numbers and record references identify the saved evidence only.
        </p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[["Study plans", snapshot.plans.length], ["Tasks", snapshot.tasks.length], ["Licence records", snapshot.certificates.length]].map(([label, count]) => (
            <div key={label} className="min-w-0 rounded-md border border-slate-200 bg-white p-2">
              <p className="text-lg font-semibold tabular-nums">{count}</p>
              <p className="text-xs text-slate-600">{label}</p>
            </div>
          ))}
        </div>
        <section aria-label="Saved study plan evidence" className="space-y-2">
          <h5 className="font-semibold">Study plans at the time of review</h5>
          {!snapshot.plans.length && <p className="text-slate-600">No study plans captured.</p>}
          {snapshot.plans.map((plan, index) => (
            <div id={targetId("plan", index)} key={plan.id} className="break-words rounded-md border border-slate-200 bg-white p-3 [overflow-wrap:anywhere]">
              <p className="font-medium">{planLabel(index)} · {deskCourseLabel(plan.courseKey)}</p>
              <p className="mt-1 text-slate-600">Operator {plan.memberId}</p>
              <p className="mt-1 text-slate-600">{statusLabel(plan.status)} · Next review {displayDate(plan.nextReviewAt)} · Saved version {plan.version}</p>
            </div>
          ))}
        </section>
        <section aria-label="Saved follow-up evidence" className="space-y-2">
          <h5 className="font-semibold">Follow-up tasks</h5>
          {!snapshot.tasks.length && <p className="text-slate-600">No tasks captured for this reporting period.</p>}
          {snapshot.tasks.map((task, index) => (
            <div key={task.id} className="break-words rounded-md border border-slate-200 bg-white p-3 [overflow-wrap:anywhere]">
              <p className="font-medium">{task.title}</p>
              <p className="mt-1 text-xs text-slate-500">Task {index + 1} (reference {recordReference("T", task.id)})</p>
              <p className="mt-1 text-slate-600">{statusLabel(task.status)} · Due {displayDate(task.dueAt)} · Saved version {task.version}</p>
              <p className="mt-1 text-slate-600">Owner: {task.ownerEmail}</p>
              <p className="mt-1 text-xs text-slate-500">Source: {taskSource(task)}</p>
            </div>
          ))}
        </section>
        <section aria-label="Saved licence evidence" className="space-y-2">
          <h5 className="font-semibold">Licence register records</h5>
          {!snapshot.certificates.length && <p className="text-slate-600">No licence records captured.</p>}
          {snapshot.certificates.map((certificate, index) => (
            <div id={targetId("certificate", index)} key={certificate.id} className="break-words rounded-md border border-slate-200 bg-white p-3 [overflow-wrap:anywhere]">
              <p className="font-medium">{certificateLabel(index)} · {certificate.certificateType}</p>
              <p className="mt-1 text-slate-600">Expires {displayDate(certificate.expiresAt)} · {statusLabel(certificate.followUpStatus)} · Saved version {certificate.version}</p>
            </div>
          ))}
        </section>
      </div>
    </details>
  );
}
