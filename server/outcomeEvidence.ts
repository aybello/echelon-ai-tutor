import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { parseExamCalendarDate } from "./examDateRecords";

/** Bookings contain a calendar day, never the official exam start time.
 * Exclude the entire UTC day and every later record from study estimates. */
export const sittingDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(day => {
  try { parseExamCalendarDate(day); } catch { return false; }
  return day <= new Date().toISOString().slice(0, 10);
}, "Enter a valid exam date on or before today.");

export function sittingStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

type Sitting = { id: number; examDate: Date | null };

/** Call with rows locked and scoped to a single learner, reporter and course.
 * An explicit edit can change the date, but cannot overwrite another sitting. */
export function resolveSitting<T extends Sitting>(rows: T[], date: Date, editId?: number) {
  const sameDay = rows.find(row => row.examDate?.toISOString().slice(0, 10) === date.toISOString().slice(0, 10));
  if (editId === undefined) return sameDay;
  const edit = rows.find(row => row.id === editId);
  if (!edit) throw new TRPCError({ code: "NOT_FOUND", message: "This result is no longer available. Refresh your dashboard." });
  if (sameDay && sameDay.id !== editId) {
    throw new TRPCError({ code: "CONFLICT", message: "You already saved a result for that date. Choose its Update button." });
  }
  return edit;
}
