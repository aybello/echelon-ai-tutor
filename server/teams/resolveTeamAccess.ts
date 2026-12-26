import { isUsTeamOrganization } from "../../shared/usTeamBilling";
/**
 * Federated Team Access Resolution
 * Checks both Flex licences and Annual memberships to determine if an operator
 * has access to a given course. Returns ALL grants — neither source can revoke the other.
 */
import { eq, and } from "drizzle-orm";
import { flexAccessActive, ownsFlexLicence, validFlexEmail, validFlexUserId } from "./flexEligibility";
import { flexAccessColumns, flexOwnership } from "./flexOwnership";
import { usSeatKeys } from "./usTeamAccess";
import { getDb } from "../db";
import { teamFlexLicences, organizationMembers, organizations } from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { assignedAnnualCourseKeys } from "../trainingRecords";
import { DELEGATED_MANAGER_ROLE } from "./delegatedManagers";

export interface FlexAccessGrant {
  source: "flex";
  orgId: number;
  orgName: string;
  courseKey: string;
  licenceId: number;
  accessEndsAt: Date;
  reportingEndsAt: Date | null;
}

export interface AnnualAccessGrant {
  source: "annual";
  orgId: number;
  orgName: string;
  courseKey: string;
  accessEndsAt: Date | null; // null = renews
}

export type TeamAccessGrant = FlexAccessGrant | AnnualAccessGrant;

export interface TeamAccessResult {
  hasAccess: boolean;
  grants: TeamAccessGrant[];
  effectiveAccessEndsAt: Date | null; // latest expiry (null = ongoing Annual)
}

export async function resolveTeamAccess(
  operatorUserId: number | null,
  operatorEmail: string,
  courseKey: string,
): Promise<TeamAccessResult> {
  const db = await getDb();
  if (!db) return { hasAccess: false, grants: [], effectiveAccessEndsAt: null };

  const grants: TeamAccessGrant[] = [];
  const now = new Date();
  const requestedCourseKey = resolveCourseKey(courseKey)?.courseKey ?? courseKey;

  // 1. Use only the authenticated session's ID and/or verified email.
  const operator = { userId: operatorUserId, email: operatorEmail };
  if (validFlexUserId(operatorUserId) || validFlexEmail(operatorEmail)) {
    const flexLicences = await db
      .select({
        ...flexAccessColumns(),
        id: teamFlexLicences.id,
        organizationId: teamFlexLicences.organizationId,
        reportingEndsAt: teamFlexLicences.reportingEndsAt,
      })
      .from(teamFlexLicences)
      .where(and(flexOwnership(operator), eq(teamFlexLicences.status, "active")));

    for (const lic of flexLicences) {
      if (!ownsFlexLicence(lic, operator) || !flexAccessActive(lic, now)) continue;
      const licenceCourseKey = resolveCourseKey(lic.courseKey)?.courseKey;
      if (!licenceCourseKey || licenceCourseKey !== requestedCourseKey) continue;
      // Look up org name
      const [org] = await db
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, lic.organizationId))
        .limit(1);

      grants.push({
        source: "flex",
        orgId: lic.organizationId,
        orgName: org?.name ?? "Unknown",
        courseKey: licenceCourseKey,
        licenceId: lic.id,
        accessEndsAt: lic.accessEndsAt!,
        reportingEndsAt: lic.reportingEndsAt ?? null,
      });
    }
  }

  // 2. Check Annual access (existing logic via organizationMembers)
  // An Annual member has access to all courses in their assigned stream
  const emailNormalized = operatorEmail.toLowerCase().trim();
  const annualMembers = await db
    .select({
      orgId: organizationMembers.orgId,
      courseKey: organizationMembers.courseKey,
      courseKeys: organizationMembers.courseKeys,
      status: organizationMembers.status,
      role: organizationMembers.role,
      email: organizationMembers.email,
      revokedAt: organizationMembers.revokedAt,
    })
    .from(organizationMembers)
    .where(and(
      eq(organizationMembers.email, emailNormalized),
      eq(organizationMembers.status, "assigned"),
    ));

  for (const member of annualMembers) {
    if (member.role === DELEGATED_MANAGER_ROLE) continue;
    // Missing assignment is never all-access. Reuse the same canonical assignment
    // resolution as training records, including multi-course and legacy seats.
    if (member.status === "assigned" && assignedAnnualCourseKeys(member.courseKey, member.courseKeys).includes(requestedCourseKey)) {
      const [org] = await db
        .select({
          name: organizations.name, termStart: organizations.termStart, termEnd: organizations.termEnd,
          status: organizations.status, province: organizations.province, tier: organizations.tier,
          billingType: organizations.billingType, stripeCustomerId: organizations.stripeCustomerId,
          stripeSubscriptionId: organizations.stripeSubscriptionId, seatsTotal: organizations.seatsTotal,
        })
        .from(organizations)
        .where(and(
          eq(organizations.id, member.orgId),
        ))
        .limit(1);

      if (org && ["active", "past_due"].includes(org.status) && org.termEnd && org.termEnd > now) {
        if (isUsTeamOrganization(org)) {
          const keys = await usSeatKeys(db, org, member, emailNormalized, now);
          if (!keys.includes(requestedCourseKey)) continue;
        }
        grants.push({
          source: "annual",
          orgId: member.orgId,
          orgName: org.name,
          courseKey: requestedCourseKey,
          accessEndsAt: org.termEnd,
        });
      }
    }
  }

  // 3. Determine effective access
  const hasAccess = grants.length > 0;
  let effectiveAccessEndsAt: Date | null = null;

  if (hasAccess) {
    // null means ongoing (Annual auto-renew) — that's the "longest"
    const hasOngoing = grants.some(g => g.accessEndsAt === null);
    if (hasOngoing) {
      effectiveAccessEndsAt = null;
    } else {
      // Latest expiry across all grants
      effectiveAccessEndsAt = grants.reduce<Date | null>((latest, g) => {
        if (!g.accessEndsAt) return latest;
        if (!latest || g.accessEndsAt > latest) return g.accessEndsAt;
        return latest;
      }, null);
    }
  }

  return { hasAccess, grants, effectiveAccessEndsAt };
}
