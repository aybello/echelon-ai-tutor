import { examDates } from "../drizzle/schema";
import { activeCheckoutForBuyer } from "./stripe/checkoutIdentity";
import type { TrpcContext } from "./_core/context";
import { isSyntheticCustomerEmail } from "../shared/revenueReporting";
import { normalizeExamDateKey, parseExamCalendarDate } from "./examDateRecords";
import type { Database } from "./stripe/eventLedger";

/**
 * A checkout session locates a purchase; verified buyer identity authorizes it.
 * This first-date capture never overwrites a date already set in the dashboard.
 */
export const MAX_EXAM_DATE_DAYS_AHEAD = 730;

export type PurchaseExamDateResult =
  | { status: "saved"; examDate: string; productKey: string }
  | { status: "already_set" }
  | { status: "invalid_date"; reason: string }
  | { status: "purchase_not_found" };

/** Accept today and a one-day local/UTC tolerance, up to two years ahead. */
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
  now: Date | (() => Date) = () => new Date()
): Promise<PurchaseExamDateResult> {
  const clock = typeof now === "function" ? now : () => now;
  const checked = validateNewExamDate(input.examDate, clock());
  if (!checked.ok) return { status: "invalid_date", reason: checked.reason };

  return db.transaction(async tx => {
    // Reversals also lock this purchase row. Keep it locked until the insert
    // commits, and check expiry after waiting for that lock. Do not acquire a
    // payment-state guard later: reversal's guard -> purchase lock order stays intact.
    const purchase = await activeCheckoutForBuyer(tx, input.identity, input.sessionId, clock, true);
    if (!purchase || isSyntheticCustomerEmail(purchase.email)) {
      return { status: "purchase_not_found" };
    }

    let key: { email: string; productKey: string };
    try {
      key = normalizeExamDateKey(purchase.email, purchase.productKey);
    } catch {
      return { status: "purchase_not_found" };
    }

    // A second tab or dashboard submission cannot replace an existing date.
    try {
      await tx.insert(examDates).values({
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
  });
}
