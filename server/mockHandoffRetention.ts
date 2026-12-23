import { lt } from "drizzle-orm";
import { mockHandoffs } from "../drizzle/schema";
import type { getDb } from "./db";
import { MOCK_SUBMISSION_GRACE_MS } from "./mockExamSession";

let nextSweep = 0;

// Both drivers share the same expiry index. Sweep on ordinary mock starts too,
// so expiry does not depend on anyone explicitly switching devices.
export async function sweepExpiredHandoffs(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>
) {
  const now = Date.now();
  if (now < nextSweep) return;
  nextSweep = now + 60_000;
  try {
    await db
      .delete(mockHandoffs)
      .where(lt(mockHandoffs.expiresAt, now - MOCK_SUBMISSION_GRACE_MS))
      .limit(100);
  } catch {
    // A cleanup problem should not block a valid submission or start.
    console.warn(
      "[mock] Expired handoff cleanup will retry on subsequent activity."
    );
  }
}
