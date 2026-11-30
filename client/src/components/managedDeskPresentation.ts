import { getCourseByKey } from "@shared/courseRegistry";
import type { DeskData } from "./managedDeskHelpers";
import type { DeskTask } from "@shared/managedDesk";

/** Display only. Unknown keys never gain eligibility or a guessed course name. */
export function deskCourseLabel(key: string): string {
  return getCourseByKey(key)?.displayName.replace(/\s*[—–]\s*/g, " · ") ?? "Course no longer in catalogue";
}

/** Keep visually identical choices distinct, using a repeatable authorized-list reference. */
function distinctLabel<T extends { id: string | number }>(row: T, rows: T[], label: (row: T) => string): string {
  const ordered = [...rows].sort((a, b) => String(a.id).localeCompare(String(b.id), "en"));
  const entries = ordered.map(candidate => ({ row: candidate, text: label(candidate) }));
  // Reserve every original label first, including user-written text that happens
  // to look like one of our suffixes. Then allocate unique final labels.
  const used = new Set(entries.map(entry => entry.text));
  const counts = new Map<string, number>();
  const positions = new Map<string, number>();
  for (const entry of entries) counts.set(entry.text, (counts.get(entry.text) ?? 0) + 1);
  const labels = new Map<T["id"], string>();
  for (const [index, entry] of entries.entries()) {
    const count = counts.get(entry.text)!;
    const position = (positions.get(entry.text) ?? 0) + 1;
    positions.set(entry.text, position);
    let text = entry.text;
    if (count > 1) {
      text += ` · Matching record ${position} of ${count}`;
      while (used.has(text)) text += ` · Saved option ${index + 1}`;
      used.add(text);
    }
    labels.set(entry.row.id, text);
  }
  return labels.get(row.id)!;
}

/** Resolve only within this already-authorized workspace. Never expose raw IDs as labels. */
export function deskTaskSourceLabel(task: Pick<DeskTask, "sourceType" | "sourceId">, data: DeskData): string {
  if (task.sourceType === "general") return "General work";
  if (task.sourceType === "plan") {
    const plan = data.plans.find(row => row.id === task.sourceId);
    if (!plan) return "Linked study plan no longer available";
    return distinctLabel(plan, data.plans, row => {
      const member = data.members.find(member => member.id === row.memberId);
      return `Study plan: ${member?.name || member?.email || "Operator no longer assigned"} · ${deskCourseLabel(row.courseKey)} · ${row.goal}`;
    });
  }
  const certificate = data.certificates.find(row => String(row.id) === task.sourceId);
  if (!certificate) return "Linked licence record no longer available";
  return distinctLabel(certificate, data.certificates, row => `${row.certificateType} · expiry ${new Date(row.expiresAt).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`);
}
