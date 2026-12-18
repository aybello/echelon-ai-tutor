import { and, eq, inArray } from "drizzle-orm";
import { scheduledWork, type ExamDate } from "../drizzle/schema";
import { EXAM_FOLLOWUP_INTERVALS, normalizeExamDateKey } from "./examDateRecords";
import { workKey } from "./jobs/durableWork";
import type { Database } from "./stripe/eventLedger";

type ExamIdentity = Pick<ExamDate, "email" | "productKey" | "examDate">;

/** Keep the original delivery identity so previous sends remain idempotent. */
export function examEmailWorkKey(email: string, productKey: string, examDate: Date, interval: number): string {
  const key = normalizeExamDateKey(email, productKey);
  return workKey("exam-email", `${key.email}:${key.productKey}:${examDate.toISOString().slice(0, 10)}:${interval}`);
}

export function examFollowupWorkKeys({ email, productKey, examDate }: ExamIdentity): string[] {
  try {
    return EXAM_FOLLOWUP_INTERVALS.map(interval => examEmailWorkKey(email, productKey, examDate, interval));
  } catch {
    // An invalid historical identity cannot be matched to a delivery receipt.
    return [];
  }
}

/** Look up both windows even when delivery completed before history was saved. */
export async function readCompletedExamFollowupKeys(
  db: Pick<Database, "select">,
  dates: readonly ExamIdentity[],
): Promise<ReadonlySet<string>> {
  const keys = [...new Set(dates.flatMap(examFollowupWorkKeys))];
  const completed = new Set<string>();
  const batchSize = 500;
  for (let i = 0; i < keys.length; i += batchSize) {
    const receipts = await db.select({ workKey: scheduledWork.workKey }).from(scheduledWork)
      .where(and(eq(scheduledWork.status, "completed"), inArray(scheduledWork.workKey, keys.slice(i, i + batchSize))));
    for (const receipt of receipts) completed.add(receipt.workKey);
  }
  return completed;
}
