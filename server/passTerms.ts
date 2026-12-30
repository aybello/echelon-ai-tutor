import { eq } from "drizzle-orm";
import { purchases } from "../drizzle/schema";
import { getProductByKey } from "../shared/products";
import { getEntitlementsForIdentity, identityEmail, type VerifiedIdentity } from "./_core/accessService";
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

/**
 * One learner's own passes together with everything they can open today.
 *
 * `learner` names whose answer this is. A browser shared by two people can hold
 * one person's answer after the other has signed in, so the page compares it
 * with the account on screen before showing anything.
 */
export type PassTermsAnswer = {
  learner: string | null;
  passes: PassTerm[];
  /** Every course that opens for this learner, from any source. */
  openCourses: string[];
  /** Those a team or subscription opens, so a personal end date is not the whole story. */
  sharedCourses: string[];
};

/** The account a page sees: a full sign-in outranks an emailed code, as access does. */
export function learnerKey(identity: VerifiedIdentity): string | null {
  if (identity.type === "oauth") return `user:${identity.userId}`;
  return identity.type === "otp" && identity.email ? `email:${identity.email}` : null;
}

/** Pass terms for one verified learner. A visitor has none, and nothing is read. */
export async function listPassTerms(identity: VerifiedIdentity): Promise<PassTermsAnswer> {
  const learner = learnerKey(identity);
  const email = identityEmail(identity);
  const none: PassTermsAnswer = { learner, passes: [], openCourses: [], sharedCourses: [] };
  if (!email) return none;
  const db = await getDb();
  if (!db) return none;
  const rows = await db
    .select({
      productKey: purchases.productKey,
      status: purchases.status,
      refundedAt: purchases.refundedAt,
      accessExpiresAt: purchases.accessExpiresAt,
    })
    .from(purchases)
    .where(eq(purchases.email, email));
  const passes = summarizePassTerms(rows);
  if (!passes.length) return none;
  // The same resolver that opens the courses decides what counts as open here.
  const access = await getEntitlementsForIdentity(identity);
  return { learner, passes, openCourses: access.unlockedExamTypes, sharedCourses: access.sharedExamTypes ?? [] };
}
