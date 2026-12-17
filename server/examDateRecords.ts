import { and, eq, sql } from "drizzle-orm";
import { examDates } from "../drizzle/schema";
import { resolveCourseKey } from "../shared/courseRegistry";
import type { Database } from "./stripe/eventLedger";

export const EXAM_REMINDER_INTERVALS = [30, 14, 7, 1] as const;
/**
 * After-exam follow-ups, stored in the same history as negative days: -1 is
 * the day after the exam ("how did it go?"), -7 is a single reminder a week
 * later when no result has been recorded.
 */
export const EXAM_FOLLOWUP_INTERVALS = [-1, -7] as const;
/** A follow-up is only sent for an exam in the last three weeks, so old dates are never mailed. */
export const EXAM_FOLLOWUP_MAX_DAYS_AFTER = 21;
const RECORDABLE_INTERVALS: readonly number[] = [...EXAM_REMINDER_INTERVALS, ...EXAM_FOLLOWUP_INTERVALS];

export function normalizeExamDateKey(email: string, productKey: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
    throw new Error("Invalid learner email");
  const course = resolveCourseKey(productKey.trim().toLowerCase());
  if (!course) throw new Error("Unknown exam course");
  return { email: normalizedEmail, productKey: course.courseKey };
}

/** A calendar date, stored at UTC noon; reject JS's silent February-30 rollover. */
export function parseExamCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Use a YYYY-MM-DD exam date");
  const date = new Date(`${value}T12:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value ||
      date.getUTCFullYear() < 1971 || date.getUTCFullYear() > 2037)
    throw new Error("Invalid exam date");
  return date;
}

export function parseReminderHistory(value: string): number[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some(n => !RECORDABLE_INTERVALS.includes(n as any)))
    throw new Error("Invalid exam reminder history");
  return [...new Set(parsed as number[])].sort((a, b) => b - a);
}

type Writer = Pick<Database, "execute" | "delete">;
export async function upsertExamDate(db: Writer, input: {
  email: string; productKey: string; date: string;
  orgId: number | null; organizationMemberId: number | null;
}) {
  const key = normalizeExamDateKey(input.email, input.productKey);
  const examDate = parseExamCalendarDate(input.date);
  const storedDate = examDate.toISOString().slice(0, 19).replace("T", " ");
  // Drizzle orders update fields by schema declaration, not object insertion order.
  // Explicit SQL is required: inspect the OLD examDate before assigning its replacement.
  await db.execute(sql`INSERT INTO exam_dates
    (email, productKey, examDate, remindersSent, courseKey, orgId, organizationMemberId)
    VALUES (${key.email}, ${key.productKey}, ${storedDate}, '[]', ${key.productKey},
      ${input.orgId}, ${input.organizationMemberId})
    ON DUPLICATE KEY UPDATE
      remindersSent = IF(DATE(examDate) = ${input.date}, remindersSent, '[]'),
      examDate = ${storedDate}, courseKey = ${key.productKey},
      orgId = ${input.orgId}, organizationMemberId = ${input.organizationMemberId},
      updatedAt = CURRENT_TIMESTAMP`);
}

export async function removeExamDate(db: Writer, email: string, productKey: string) {
  const key = normalizeExamDateKey(email, productKey);
  await db.delete(examDates).where(and(eq(examDates.email, key.email), eq(examDates.productKey, key.productKey)));
}

/** A late email acknowledgement must not mark a replacement date as reminded. */
export async function recordExamReminder(db: Database, row: typeof examDates.$inferSelect, interval: number) {
  if (!RECORDABLE_INTERVALS.includes(interval)) throw new Error("Invalid reminder interval");
  await db.update(examDates).set({
    remindersSent: sql`IF(JSON_CONTAINS(${examDates.remindersSent}, ${String(interval)}),
      ${examDates.remindersSent}, JSON_ARRAY_APPEND(${examDates.remindersSent}, '$', ${interval}))`,
  }).where(and(eq(examDates.id, row.id), eq(examDates.examDate, row.examDate)));
}
