import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { recruitmentAssignments } from "../../drizzle/schema";
import type { ResolvedEntitlements } from "../_core/access";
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
