import { getCourseByKey } from "@shared/courseRegistry";
import type { DeskData } from "./managedDeskHelpers";
import type { DeskTask } from "@shared/managedDesk";

/** Display only. Unknown keys never gain eligibility or a guessed course name. */
export function deskCourseLabel(key: string): string {
  return getCourseByKey(key)?.displayName.replace(/\s*[—–]\s*/g, " · ") ?? "Course no longer in catalogue";
}

/** Keep visually identical choices distinct, using a repeatable authorized-list reference. */
function distinctLabel<T extends { id: string | number }>(row: T, rows: T[], label: (row: T) => string): string {
  const text = label(row);
  const matches = rows.filter(candidate => label(candidate) === text)
    .sort((a, b) => String(a.id).localeCompare(String(b.id), "en"));
  return matches.length > 1 ? `${text} · Matching record ${matches.findIndex(candidate => candidate.id === row.id) + 1} of ${matches.length}` : text;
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
