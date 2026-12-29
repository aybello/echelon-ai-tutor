import { eq } from "drizzle-orm";
import { purchases } from "../drizzle/schema";
import { getProductByKey } from "../shared/products";
import { getDb } from "./db";

export type PassTerm = {
  productKey: string;
  /** Null for an older pass that was sold without an end date. */
  endsAt: Date | null;
  state: "active" | "ended";
};

type PurchaseTermRow = {
  productKey: string;
  status: string | null;
  refundedAt: Date | null;
  accessExpiresAt: Date | null;
};

/**
 * The current term of each one-time pass a learner paid for: the date it ends
 * or ended. Refunded and disputed orders never appear, unknown products are
 * dropped, and a later purchase of the same course replaces an earlier term.
 *
 * Display only. Whether a course opens is decided by the entitlement resolver.
 */
export function summarizePassTerms(rows: readonly PurchaseTermRow[], now = new Date()): PassTerm[] {
  const terms = new Map<string, PassTerm>();
  for (const row of rows) {
    if (row.refundedAt || (row.status && row.status !== "active")) continue;
    if (!getProductByKey(row.productKey)) continue;
    const current = terms.get(row.productKey);
    if (current?.endsAt === null) continue;
    if (row.accessExpiresAt === null) {
      terms.set(row.productKey, { productKey: row.productKey, endsAt: null, state: "active" });
    } else if (!current || row.accessExpiresAt > current.endsAt!) {
      terms.set(row.productKey, {
        productKey: row.productKey,
        endsAt: row.accessExpiresAt,
        state: row.accessExpiresAt > now ? "active" : "ended",
      });
    }
  }
  return Array.from(terms.values());
}

/** Pass terms for one verified learner email. An unverified caller has none. */
export async function listPassTerms(email: string | null | undefined): Promise<PassTerm[]> {
  if (!email) return [];
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      productKey: purchases.productKey,
      status: purchases.status,
      refundedAt: purchases.refundedAt,
      accessExpiresAt: purchases.accessExpiresAt,
    })
    .from(purchases)
    .where(eq(purchases.email, email));
  return summarizePassTerms(rows);
}
