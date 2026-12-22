import { and, eq, isNull, or, sql } from "drizzle-orm";
import { teamFlexLicences as licences } from "../../drizzle/schema";
import { type FlexOperatorIdentity, validFlexEmail, validFlexUserId } from "./flexEligibility";

// Restrict the candidate set in SQL (including compare-and-set updates).
// Also check ownsFlexLicence after reads because DB collations can be looser.
export function flexOwnership(verified: FlexOperatorIdentity) {
  const email = validFlexEmail(verified.email);
  return or(
    validFlexUserId(verified.userId) ? eq(licences.operatorUserId, verified.userId) : undefined,
    email ? and(isNull(licences.operatorUserId), eq(licences.invitedEmail, email)) : undefined,
  ) ?? sql`FALSE`;
}

export function flexAccessColumns() {
  return {
    operatorUserId: licences.operatorUserId,
    invitedEmail: licences.invitedEmail,
    courseKey: licences.courseKey,
    status: licences.status,
    startsAt: licences.startsAt,
    accessEndsAt: licences.accessEndsAt,
    revokedAt: licences.revokedAt,
    suspendedAt: licences.suspendedAt,
  };
}
