import { examDates } from "../drizzle/schema";
import { activeCheckoutForBuyer } from "./stripe/checkoutIdentity";
import type { TrpcContext } from "./_core/context";
import { isSyntheticCustomerEmail } from "../shared/revenueReporting";
import { normalizeExamDateKey, parseExamCalendarDate } from "./examDateRecords";
import type { Database } from "./stripe/eventLedger";

/**
 * Capturing the exam date at the moment of purchase.
 *
 * The reminder engine sends study emails 30, 14, 7 and 1 day before an exam,
 * but it can only reach learners who have an exam date on file. Before this,
 * the only way to set one was to find the tracker inside the dashboard, so
 * 20 of 26 recent paying learners had no date and never received a reminder.
 *
 * The session ID locates a purchase. The verified buyer identity authorizes
 * the change, including when a guest signs in with the checkout email.
 *
 * An existing date is never overwritten from here. Changing a date that is
 * already on file requires the verified sign-in path in the dashboard.
 */

/** Furthest ahead an exam date is accepted. Operators book exams months out. */
export const MAX_EXAM_DATE_DAYS_AHEAD = 730;

export type PurchaseExamDateResult =
  | { status: "saved"; examDate: string; productKey: string }
  | { status: "already_set" }
  | { status: "invalid_date"; reason: string }
  | { status: "purchase_not_found" };

/**
 * Validates a calendar date for a new exam. Today is allowed so a learner
 * sitting an exam this week is not rejected. A one day tolerance absorbs the
 * gap between the learner's local date and the server's UTC date.
 */
export function validateNewExamDate(
  value: string,
  now: Date = new Date()
): { ok: true; date: string } | { ok: false; reason: string } {
  let parsed: Date;
  try {
    parsed = parseExamCalendarDate(value);
  } catch {
    return { ok: false, reason: "Enter a valid exam date." };
  }
  const dayMs = 24 * 60 * 60 * 1000;
  // Exam dates are stored at UTC noon, so compare whole calendar days rather
  // than instants. Otherwise an Ontario learner entering today's date late in
  // the evening, when UTC is already tomorrow, could be rejected.
  const startOfTodayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const earliest = startOfTodayUtc - dayMs;
  const latest = startOfTodayUtc + MAX_EXAM_DATE_DAYS_AHEAD * dayMs + dayMs;
  const parsedDay = Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  if (parsedDay < earliest) return { ok: false, reason: "That date has already passed." };
  if (parsedDay > latest) return { ok: false, reason: "That date is too far away." };
  return { ok: true, date: value };
}

export async function savePurchaseExamDate(
  db: Database,
  input: { sessionId: string; examDate: string; identity: Pick<TrpcContext, "user" | "studentEmail"> },
  now: Date = new Date()
): Promise<PurchaseExamDateResult> {
  const checked = validateNewExamDate(input.examDate, now);
  if (!checked.ok) return { status: "invalid_date", reason: checked.reason };

  const purchase = await activeCheckoutForBuyer(db, input.identity, input.sessionId, now);
  if (!purchase || isSyntheticCustomerEmail(purchase.email)) {
    return { status: "purchase_not_found" };
  }

  let key: { email: string; productKey: string };
  try {
    key = normalizeExamDateKey(purchase.email, purchase.productKey);
  } catch {
    // A product with no exam course (for example a bundle) has nothing to remind about.
    return { status: "purchase_not_found" };
  }

  // The email/product unique index also protects an existing dashboard date
  // when a second tab submits between the purchase lookup and this insert.
  try {
    await db.insert(examDates).values({
      ...key, examDate: parseExamCalendarDate(checked.date), courseKey: key.productKey, remindersSent: "[]",
    });
  } catch (error) {
    const failure = error as { code?: string; cause?: { code?: string } } | null;
    if (failure?.code === "ER_DUP_ENTRY" || failure?.cause?.code === "ER_DUP_ENTRY") {
      return { status: "already_set" };
    }
    throw error;
  }
  return { status: "saved", examDate: checked.date, productKey: key.productKey };
}
