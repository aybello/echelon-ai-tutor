import { and, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { organizationMembers, organizations, purchases, subscriptions, teamFlexLicences } from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { usSeatKeys } from "./usTeamAccess";
import { normalizeEmail } from "../_core/access";
import { flexAccessActive, ownsFlexLicence } from "./flexEligibility";
import { flexOwnership } from "./flexOwnership";
import { getDb } from "../db";
import { getAllUnlockedExamTypes } from "../stripe/products";
import { getAllSubscriptionExamTypes } from "../stripe/subscriptionProducts";
import { assignedAnnualCourseKeys } from "../trainingRecords";

export type AttemptAttribution = { orgId: number | null; organizationMemberId: number | null; flexLicenceId: number | null };
export const PERSONAL_ATTRIBUTION: AttemptAttribution = { orgId: null, organizationMemberId: null, flexLicenceId: null };
type Identity = { userId: number | null; studentEmail: string | null };
type AttributionReadDb = Pick<NonNullable<Awaited<ReturnType<typeof getDb>>>, "select">;

/** Read-only: a licence is Flex membership. Never create an Annual membership to
 * attribute study, and never guess between employers, overlapping passes or a
 * personal entitlement. The signed issuance receipt carries this decision. */
export async function resolveAttemptAttribution(identity: Identity, key: string, now = new Date(), readDb?: AttributionReadDb): Promise<AttemptAttribution> {
  const course = resolveCourseKey(key);
  // US-only courses are deliberately absent from the Canadian assignment and
  // Flex catalogue. Only the explicit, released US library can attribute them.
  if (!course || (!course.teamAssignable && !US_TEAM_LIBRARY["all-access"].includes(course.courseKey)) ||
      (!identity.userId && !identity.studentEmail)) return { ...PERSONAL_ATTRIBUTION };
  const db = readDb ?? await getDb();
  if (!db) return { ...PERSONAL_ATTRIBUTION };
  const email = normalizeEmail(identity.studentEmail);
  const identityWhere = or(identity.userId ? eq(purchases.userId, identity.userId) : undefined, email ? eq(purchases.email, email) : undefined)!;
  const personalPurchases = await db.select().from(purchases).where(identityWhere);
  if (personalPurchases.some(row => (!row.status || row.status === "active") && (!row.accessExpiresAt || row.accessExpiresAt > now) && getAllUnlockedExamTypes([row.productKey]).includes(course.courseKey))) return { ...PERSONAL_ATTRIBUTION };
  if (email) {
    const personalSubscriptions = await db.select().from(subscriptions).where(and(eq(subscriptions.email, email), isNull(subscriptions.orgId), inArray(subscriptions.status, ["active", "past_due"]), gt(subscriptions.currentPeriodEnd, now)));
    if (personalSubscriptions.some(row => getAllSubscriptionExamTypes([{ tier: row.tier, province: row.province }]).includes(course.courseKey))) return { ...PERSONAL_ATTRIBUTION };
  }
  const candidates: AttemptAttribution[] = [];
  if (email) {
    const annual = await db.select({ member: organizationMembers, organization: organizations }).from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.orgId, organizations.id))
      .where(and(eq(organizationMembers.email, email), eq(organizationMembers.role, "operator"), eq(organizationMembers.status, "assigned"), inArray(organizations.status, ["active", "past_due"]), gt(organizations.termEnd, now)));
    for (const { member, organization } of annual) {
      const us = organization.province === "united-states" || organization.billingType === "stripe-us-12m";
      if (!us && !course.teamAssignable) continue;
      const keys = us
        ? await usSeatKeys(db, organization, member, email, now)
        : assignedAnnualCourseKeys(member.courseKey, member.courseKeys);
      if (keys.includes(course.courseKey)) candidates.push({ orgId: organization.id, organizationMemberId: member.id, flexLicenceId: null });
    }
  }
  const operator = { email, userId: identity.userId };
  const flex = course.teamAssignable
    ? await db.select().from(teamFlexLicences).where(and(eq(teamFlexLicences.status, "active"), flexOwnership(operator)))
    : [];
  for (const licence of flex) {
    if (resolveCourseKey(licence.courseKey)?.courseKey !== course.courseKey || !licence.activatedAt ||
        !ownsFlexLicence(licence, operator) || !flexAccessActive(licence, now)) continue;
    candidates.push({ orgId: licence.organizationId, organizationMemberId: null, flexLicenceId: licence.id });
  }
  return candidates.length === 1 ? candidates[0] : { ...PERSONAL_ATTRIBUTION };
}

/** Prevent a later membership change from silently reassigning a issued attempt.
 * Legacy receipts without attribution remain learner-owned but unreported. */
export async function validateIssuedAttribution(identity: Identity, key: string, issued?: AttemptAttribution | null, readDb?: AttributionReadDb) {
  if (!issued?.orgId) return { ...PERSONAL_ATTRIBUTION };
  const current = await resolveAttemptAttribution(identity, key, new Date(), readDb);
  return current.orgId === issued.orgId && current.organizationMemberId === issued.organizationMemberId && current.flexLicenceId === issued.flexLicenceId ? current : { ...PERSONAL_ATTRIBUTION };
}
