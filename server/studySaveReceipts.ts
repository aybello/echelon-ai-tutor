import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { studySaveReceipts } from "../drizzle/schema";
import type { getDb } from "./db";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Receipt = Pick<typeof studySaveReceipts.$inferInsert, "operationId" | "payloadHash">;

// Include the operation itself as a salt. The owner must come from the verified
// request, never from a browser-supplied account ID.
export function studyReceipt(
  operationId: string,
  kind: "command" | "tutor" | "game",
  owner: string,
  payload: unknown
): Receipt {
  const payloadHash = createHash("sha256")
    .update(JSON.stringify([operationId, kind, owner, payload]))
    .digest("hex");
  return { operationId, payloadHash };
}

export async function readStudyReceipt(db: Database, receipt: Receipt) {
  const [row] = await db.select().from(studySaveReceipts)
    .where(eq(studySaveReceipts.operationId, receipt.operationId)).limit(1);
  if (row && row.payloadHash !== receipt.payloadHash) {
    throw new TRPCError({ code: "CONFLICT", message: "This save belongs to another session or a different submission." });
  }
  return row;
}

// Claim first in the same transaction. A racing insert waits for the winning
// commit or rollback. Re-read outside the failed transaction so we can also
// recover a lost commit acknowledgment without relying on driver error codes.
export async function commitStudySave(
  db: Database,
  receipt: Receipt,
  write: (tx: Transaction) => Promise<void>,
  resultJson: string | null = null
) {
  try {
    await db.transaction(async tx => {
      await tx.insert(studySaveReceipts).values({ ...receipt, resultJson });
      await write(tx);
    });
    return { replay: false as const, resultJson };
  } catch (error) {
    const previous = await readStudyReceipt(db, receipt);
    if (!previous) throw error;
    return { replay: true as const, resultJson: previous.resultJson };
  }
}
