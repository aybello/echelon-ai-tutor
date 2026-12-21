import { and, desc, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import { purchases, recruitmentAssignments } from "../../drizzle/schema";
import { normalizeEmail, type ResolvedEntitlements } from "../_core/access";
import type { Database } from "../stripe/eventLedger";
import { hasRecoverableTeamBilling } from "../teams/billingIdentity";

/** The existing OTP admission rule. This read grants neither identity nor course access. */
export async function canReceiveEmailOtp(
  db: Database | null,
  email: string,
  entitlements: Pick<ResolvedEntitlements, "hasAnyAccess" | "isManager">,
  assignmentId?: string,
) {
  const [applicantInvitation] = db
    ? await db.select({ id: recruitmentAssignments.id }).from(recruitmentAssignments).where(and(
      eq(recruitmentAssignments.candidateEmail, email),
      eq(recruitmentAssignments.accessKind, "applicant"),
      inArray(recruitmentAssignments.status, ["invited", "active"]),
      gt(recruitmentAssignments.expiresAtMs, Date.now()),
      assignmentId ? eq(recruitmentAssignments.id, assignmentId) : undefined,
    )).orderBy(desc(recruitmentAssignments.createdAtMs), desc(recruitmentAssignments.id)).limit(1)
    : [];
  return !!(entitlements.hasAnyAccess || entitlements.isManager || applicantInvitation ||
    await hasRecoverableTeamBilling(email));
}

/**
 * Personal billing recovery is separate from canReceiveEmailOtp because the
 * follow-up job also uses that function. Only a completed, paid course whose
 * access term has ended can qualify here. This check never unlocks an exam.
 */
export async function hasExpiredPersonalPayment(db: Database, email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  const now = new Date();
  const rows = await db.select({
    email: purchases.email, productKey: purchases.productKey, amountCAD: purchases.amountCAD,
    stripeSessionId: purchases.stripeSessionId, stripePaymentIntentId: purchases.stripePaymentIntentId,
    status: purchases.status, refundedAt: purchases.refundedAt, accessExpiresAt: purchases.accessExpiresAt,
  }).from(purchases).where(and(
    eq(purchases.email, normalized), eq(purchases.status, "active"),
    isNull(purchases.refundedAt), lte(purchases.accessExpiresAt, now), gt(purchases.amountCAD, 0),
  ));
  if (!rows.length) return false;
  const { isPersonalCoursePayment } = await import("../stripe/operatorReceipt");
  // SQL collation can treat distinct mailboxes as equal. Require the same
  // normalized identity as the receipt reader and fail closed on stale rows.
  return rows.some(row => normalizeEmail(row.email) === normalized && row.status === "active"
    && row.refundedAt === null && row.accessExpiresAt != null && row.accessExpiresAt <= now
    && isPersonalCoursePayment(row));
}
