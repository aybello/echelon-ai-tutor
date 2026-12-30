import { QUEBEC_STUDY_BANKS } from "../../shared/quebecStudyBanks";
import { isUsTeamBilling } from "../../shared/usTeamBilling";
import { getDb } from "../db";
import { purchases, subscriptions, organizations, organizationMembers, teamFlexLicences } from "../../drizzle/schema";
import type { User } from "../../drizzle/schema";
import { eq, and, gt, inArray } from "drizzle-orm";
import { getAllUnlockedExamTypes } from "../stripe/products";
import {
  getAllSubscriptionExamTypes,
  type SubscriptionTier,
  type SubscriptionProvince,
} from "../stripe/subscriptionProducts";
import { ENV } from "./env";
import { flexAccessActive, flexOnboardingOpen, ownsFlexLicence, type FlexWindow } from "../teams/flexEligibility";
import { flexAccessColumns, flexOwnership } from "../teams/flexOwnership";
import { usSeatKeys } from "../teams/usTeamAccess";
import { resolveTeamAccess } from "../teams/resolveTeamAccess";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { selectCurrentManagerOrganization } from "../teams/managerOrganization";
import { isNovaScotiaCourseSupported } from "../../shared/novaScotiaPreparation";
import { flexLicenceKeepsManagerAccess } from "../teams/flexReporting";
import { DELEGATED_MANAGER_ROLE, listCurrentDelegatedOrganizations } from "../teams/delegatedManagers";

/** Number of questions a non-entitled user may access per bank (free funnel). */
export const FREE_TRIAL_LIMIT = 15;

/**
 * Course keys with a deliberately free learner beta bypass the standard
 * 15-question preview gate. All others receive the regular free preview.
 */
export const FREE_EXAM_TYPES = new Set<string>(["electrician-309a"]);

/**
 * AI Tutor is free for ALL exam types — users hit the 15-question quiz gate
 * as the conversion funnel instead. This is intentionally separate from
 * FREE_EXAM_TYPES so the paywall still applies to quiz/mock-exam access.
 */
export const FREE_AI_TUTOR = true;

/**
 * Canonical email form for storage AND comparison.
 *
 * Google sign-in returns the mailbox's base Gmail address, whereas customers
 * sometimes enter a Gmail plus-address at checkout. Gmail delivers both forms
 * to the same mailbox, so remove only the plus tag for Gmail-owned domains.
 * Other providers retain their full local part because plus-address semantics
 * are provider-specific and must not broaden entitlement matching.
 */
export function normalizeEmail(email: string | null | undefined): string {
  const normalized = (email ?? "").trim().toLowerCase();
  const separator = normalized.lastIndexOf("@");
  if (separator <= 0 || separator === normalized.length - 1) return normalized;

  const localPart = normalized.slice(0, separator);
  const domain = normalized.slice(separator + 1);
  if (domain !== "gmail.com" && domain !== "googlemail.com") return normalized;

  const plusIndex = localPart.indexOf("+");
  if (plusIndex < 0) return normalized;

  return `${localPart.slice(0, plusIndex)}@${domain}`;
}

/**
 * Map a question bankKey to the product examType.
 * For most banks these are identical (e.g. "oit", "class1-ww").
 * Add overrides here if a bankKey differs from its product examType.
 */
const BANKKEY_EXAMTYPE_OVERRIDES: Record<string, string> = {
  "class1": "class1-water",
  "class1-wastewater": "class1-ww",
  "class2-wastewater": "class2-ww",
  "class3-wastewater": "class3-ww",
  "class4-wastewater": "class4-ww",
  "wpi-class1-wastewater-coll": "wpi-class1-water-coll",
  "wpi-class2-wastewater-coll": "wpi-class2-water-coll",
  "wpi-class3-wastewater-coll": "wpi-class3-water-coll",
  "wpi-class4-wastewater-coll": "wpi-class4-water-coll",
  ...Object.fromEntries(QUEBEC_STUDY_BANKS.map(bank => [bank.bankKey, bank.courseKey])),
};

export function bankKeyToExamType(bankKey: string): string {
  return BANKKEY_EXAMTYPE_OVERRIDES[bankKey] ?? bankKey;
}

export type AccessResult = { hasAccess: boolean; isOwner: boolean };

// ---------------------------------------------------------------------------
// Entitlement source and result types
// ---------------------------------------------------------------------------

export type EntitlementSource =
  | "free"
  | "purchase"
  | "subscription"
  | "org_seat"
  | "team_flex"
  | "owner"
  | "admin"
  | "org_manager";

export type ResolvedEntitlements = {
  email: string;
  hasAnyAccess: boolean;
  unlockedExamTypes: string[];
  purchasedProductKeys: string[];
  usTeamProductKeys?: string[];
  /** Courses open through a team or subscription, whatever the learner also bought. Display only. */
  sharedExamTypes?: string[];
  activeSubscriptionRows: Array<{
    tier: string;
    province: string;
    status: string;
    currentPeriodEnd: Date;
    orgId: number | null;
  }>;
  isManager: boolean;
  sources: EntitlementSource[];
};

/**
 * Status sets for access decisions — fail closed by default.
 * Only these statuses count for access; all others (cancelled, expired, refunded, disputed) do not.
 */
const PURCHASE_ACCESS_STATUSES = new Set(["active"]);
const SUBSCRIPTION_ACCESS_STATUSES = new Set(["active", "past_due"]);
const ORG_ACCESS_STATUSES = new Set(["active", "past_due"]);

// Pass only rows owned by the verified operator. An invitation may receive
// a login code without granting any course content.
export function resolveFlexEmailState(
  rows: Array<FlexWindow & { courseKey: string; activationDeadline: Date }>,
  now: Date,
): { identityEligible: boolean; activeCourseKeys: string[] } {
  const activeCourseKeys = rows
    .filter(row => flexAccessActive(row, now))
    .flatMap(row => resolveCourseKey(row.courseKey)?.courseKey ?? []);
  const identityEligible = activeCourseKeys.length > 0 ||
    rows.some(row => row.status !== "unused" && flexOnboardingOpen(row, now));
  return { identityEligible, activeCourseKeys };
}

/**
 * Full entitlement resolver — single source of truth for who has access to what.
 *
 * Rules:
 * 1. Normalizes email; returns no-access for empty/null email.
 * 2. Active one-time purchases only (status missing/null or "active"; excludes refunded/disputed).
 * 3. Active subscriptions only (status "active" or "past_due" AND currentPeriodEnd > now).
 * 4. Unknown purchase product keys → unlock nothing (fail closed).
 * 5. Unknown subscription tier/province → unlock nothing (fail closed, caught per-row).
 * 6. Manager status alone does NOT grant course access unless backed by an active org seat/sub.
 * 7. All unlockedExamTypes are deduplicated.
 */
export async function resolveEntitlementsByEmail(
  email: string | null | undefined,
  verifiedUserId: number | null = null,
): Promise<ResolvedEntitlements> {
  const normalised = normalizeEmail(email);

  const empty: ResolvedEntitlements = {
    email: normalised,
    hasAnyAccess: false,
    unlockedExamTypes: [],
    purchasedProductKeys: [],
    activeSubscriptionRows: [],
    isManager: false,
    sources: [],
  };

  if (!normalised) return empty;

  const db = await getDb();
  if (!db) return empty;

  const sources: EntitlementSource[] = [];
  const now = new Date();

  // -------------------------------------------------------------------------
  // 1. One-time purchases
  // -------------------------------------------------------------------------
  const purchaseRows = await db
    .select({
      productKey: purchases.productKey,
      status: purchases.status,
      refundedAt: purchases.refundedAt,
      accessExpiresAt: purchases.accessExpiresAt,
    })
    .from(purchases)
    .where(eq(purchases.email, normalised));

  // Preserve historic behaviour: missing status counts as active
  const activePurchaseKeys = purchaseRows
    .filter((r) =>
      !r.refundedAt && (!r.status || PURCHASE_ACCESS_STATUSES.has(r.status)) &&
      (r.accessExpiresAt == null || r.accessExpiresAt > now),
    )
    .map((r) => r.productKey);

  let purchaseExamTypes: string[] = [];
  if (activePurchaseKeys.length > 0) {
    try {
      purchaseExamTypes = getAllUnlockedExamTypes(activePurchaseKeys);
      if (purchaseExamTypes.length > 0) sources.push("purchase");
    } catch (err) {
      console.warn("[resolveEntitlements] Purchase mapping error:", err);
      // fail closed — no access from this row
    }
  }

  // -------------------------------------------------------------------------
  // 2. Subscriptions (direct + org-managed seats)
  // -------------------------------------------------------------------------
  const subRows = await db
    .select({
      tier: subscriptions.tier,
      province: subscriptions.province,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      orgId: subscriptions.orgId,
    })
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.email, normalised),
        gt(subscriptions.currentPeriodEnd, now),
      ),
    );

  const eligibleSubRows = subRows.filter((r) =>
    SUBSCRIPTION_ACCESS_STATUSES.has(r.status ?? ""),
  );

  let subscriptionExamTypes: string[] = [];
  const activeSubscriptionRows: ResolvedEntitlements["activeSubscriptionRows"] = [];

  for (const row of eligibleSubRows) {
    // Annual seat rows are not personal subscriptions: class-tier expansion would
    // grant unassigned courses and streams. Resolve them only via active, exact
    // organization assignments below (including organization term/status checks).
    if (row.orgId != null) continue;
    try {
      const examTypes = getAllSubscriptionExamTypes([
        {
          tier: row.tier as SubscriptionTier,
          province: row.province as SubscriptionProvince,
        },
      ]);
      if (examTypes.length > 0) {
        subscriptionExamTypes = subscriptionExamTypes.concat(examTypes);
        activeSubscriptionRows.push({
          tier: row.tier,
          province: row.province,
          status: row.status ?? "active",
          currentPeriodEnd: row.currentPeriodEnd,
          orgId: row.orgId ?? null,
        });
      }
    } catch (err) {
      console.warn("[resolveEntitlements] Subscription mapping error for row:", row, err);
      // fail closed — skip this row
    }
  }

  if (subscriptionExamTypes.length > 0) sources.push("subscription");

  // -------------------------------------------------------------------------
  // 3. Org seat entitlements — operator is a member of an active org
  // -------------------------------------------------------------------------
  let orgSeatExamTypes: string[] = [];
  const usTeamProductKeys = new Set<string>();
  // A Nova Scotia organization keeps region "nova-scotia", but its seat rows are
  // written into the subscriptions table as "western" because the subscriptions
  // enum has no nova-scotia value. The western Class IV tier unlocks four exam
  // banks, two of which are Class IV water distribution and wastewater
  // collection. Nova Scotia certifies distribution and collection to Class III
  // only, so those two banks must never be served to a Nova Scotia operator.
  let belongsToNovaScotiaOrg = false;
  try {
    const seatRows = await db
      .select({
        courseKey: organizationMembers.courseKey,
        courseKeys: organizationMembers.courseKeys,
        memberRole: organizationMembers.role,
        memberEmail: organizationMembers.email,
        memberStatus: organizationMembers.status,
        revokedAt: organizationMembers.revokedAt,
        termStart: organizations.termStart,
        billingType: organizations.billingType,
        stripeCustomerId: organizations.stripeCustomerId,
        stripeSubscriptionId: organizations.stripeSubscriptionId,
        seatsTotal: organizations.seatsTotal,
        orgProvince: organizations.province,
        orgTier: organizations.tier,
        orgTermEnd: organizations.termEnd,
        orgStatus: organizations.status,
      })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.orgId, organizations.id))
      .where(
        and(
          eq(organizationMembers.email, normalised),
          eq(organizationMembers.status, "assigned"),
          gt(organizations.termEnd, now),
        ),
      );
    for (const seat of seatRows) {
      // Even malformed manager-only rows must never provide learner entitlements.
      if (seat.memberRole === DELEGATED_MANAGER_ROLE) continue;
      if (!ORG_ACCESS_STATUSES.has(seat.orgStatus ?? "active")) continue;
      if (seat.orgProvince === "united-states" || isUsTeamBilling(seat.billingType)) {
        const keys = await usSeatKeys(db, {
          ...seat, province: seat.orgProvince, tier: seat.orgTier, termEnd: seat.orgTermEnd, status: seat.orgStatus,
        }, {
          ...seat, email: seat.memberEmail, role: seat.memberRole, status: seat.memberStatus,
        }, normalised, now);
        for (const key of keys) usTeamProductKeys.add(key);
        orgSeatExamTypes.push(...keys);
        continue;
      }
      if (seat.orgProvince === "nova-scotia") belongsToNovaScotiaOrg = true;
      // Multi-course seat: courseKeys JSON array takes precedence
      if (seat.courseKeys) {
        try {
          const keys: string[] = JSON.parse(seat.courseKeys);
          orgSeatExamTypes = orgSeatExamTypes.concat(getAllUnlockedExamTypes(keys));
          continue;
        } catch { /* fall through to single courseKey */ }
      }
      // Single-course seat
      if (seat.courseKey) {
        orgSeatExamTypes = orgSeatExamTypes.concat(getAllUnlockedExamTypes([seat.courseKey]));
      } else {
        // No specific course assigned — skip this seat (do not grant all-access)
        // Managers must always assign a specific course key to an operator seat.
        console.warn("[resolveEntitlements] Org seat has no courseKey — skipping (orgId implied)");
      }
    }
    if (orgSeatExamTypes.length > 0) sources.push("org_seat");
  } catch (err) {
    console.warn("[resolveEntitlements] Org seat check error:", err);
    // fail closed
  }

  // -------------------------------------------------------------------------
  // 4. Teams Flex / Course Pass entitlements
  // -------------------------------------------------------------------------
  // invitedEmail remains the verified operator identity for OTP-based users.
  // A pending invitation or assigned pass may receive a login code, but only an
  // explicitly activated, unexpired pass unlocks its purchased course.
  let flexExamTypes: string[] = [];
  let hasFlexIdentity = false;
  try {
    const operator = { email: normalised, userId: verifiedUserId };
    const flexRows = await db
      .select({
        ...flexAccessColumns(),
        activationDeadline: teamFlexLicences.activationDeadline,
      })
      .from(teamFlexLicences)
      .where(flexOwnership(operator));

    const flexState = resolveFlexEmailState(
      flexRows.filter(row => ownsFlexLicence(row, operator)), now,
    );
    hasFlexIdentity = flexState.identityEligible;
    flexExamTypes = getAllUnlockedExamTypes(flexState.activeCourseKeys);
    // Dedicated wastewater chapters also check the purchased product itself.
    for (const key of flexState.activeCourseKeys)
      if (key === "us-ww-treatment" || key === "us-ww-collection") usTeamProductKeys.add(key);
    if (flexExamTypes.length > 0) sources.push("team_flex");
  } catch (err) {
    console.warn("[resolveEntitlements] Team Flex check error:", err);
  }

  // -------------------------------------------------------------------------
  // 5. Manager check — does NOT grant course access by itself
  // -------------------------------------------------------------------------
  let isManager = false;
  try {
    const orgRows = await db
      .select({
        id: organizations.id,
        status: organizations.status,
        termEnd: organizations.termEnd,
        createdAt: organizations.createdAt,
      })
      .from(organizations)
      .where(eq(organizations.managerEmail, normalised));

    const orgRow = selectCurrentManagerOrganization(orgRows, now);
    const recoverableOrgIds = orgRows
      .filter(row => ORG_ACCESS_STATUSES.has(row.status ?? ""))
      .map(row => row.id);
    let hasPaidFlexWindow = false;
    if (!orgRow && recoverableOrgIds.length > 0) {
      const paidInventory = await db.select({
        status: teamFlexLicences.status,
        activationDeadline: teamFlexLicences.activationDeadline,
        accessEndsAt: teamFlexLicences.accessEndsAt,
        reportingEndsAt: teamFlexLicences.reportingEndsAt,
      }).from(teamFlexLicences)
        .where(inArray(teamFlexLicences.organizationId, recoverableOrgIds));
      hasPaidFlexWindow = paidInventory.some(licence => flexLicenceKeepsManagerAccess(licence, now));
    }

    if (orgRow || hasPaidFlexWindow) {
      isManager = true;
      sources.push("org_manager");
    }
    if (!isManager && (await listCurrentDelegatedOrganizations(db, normalised, now)).length > 0) {
      isManager = true;
      sources.push("org_manager");
    }
  } catch (err) {
    console.warn("[resolveEntitlements] Manager check error:", err);
    // fail closed
  }

  // -------------------------------------------------------------------------
  // 6. Combine and deduplicate
  // -------------------------------------------------------------------------
  const allExamTypes = Array.from(
    new Set([...purchaseExamTypes, ...subscriptionExamTypes, ...orgSeatExamTypes, ...flexExamTypes]),
  );

  // Apply the provincial certification ceiling after every source is combined,
  // so no current or future entitlement source can route around it.
  const entitledExamTypes = belongsToNovaScotiaOrg
    ? allExamTypes.filter(
        examType => !examType.startsWith("wpi-") || isNovaScotiaCourseSupported(examType),
      )
    : allExamTypes;
  const shared = new Set([...subscriptionExamTypes, ...orgSeatExamTypes, ...flexExamTypes]);
  const sharedExamTypes = entitledExamTypes.filter(examType => shared.has(examType));

  return {
    email: normalised,
    hasAnyAccess: entitledExamTypes.length > 0 || isManager || hasFlexIdentity,
    unlockedExamTypes: entitledExamTypes,
    purchasedProductKeys: activePurchaseKeys,
    ...(usTeamProductKeys.size ? { usTeamProductKeys: [...usTeamProductKeys] } : {}),
    ...(sharedExamTypes.length ? { sharedExamTypes } : {}),
    activeSubscriptionRows,
    isManager,
    sources,
  };
}

// ---------------------------------------------------------------------------
// Existing per-exam checks — now delegate to the shared resolver
// ---------------------------------------------------------------------------

/**
 * Lightweight email-only entitlement check for unauthenticated subscription customers.
 * Delegates to resolveEntitlementsByEmail for consistent logic.
 */
export async function resolveAccessByEmail(
  email: string | null | undefined,
  examType: string,
): Promise<{ hasAccess: boolean }> {
  // Free exam types are always accessible — no purchase required
  if (FREE_EXAM_TYPES.has(examType)) return { hasAccess: true };

  const entitlements = await resolveEntitlementsByEmail(email);
  return { hasAccess: entitlements.unlockedExamTypes.includes(resolveCourseKey(examType)?.courseKey ?? examType) };
}

export async function resolveAccess(
  user: (Pick<User, "id" | "email"> & Partial<Pick<User, "role" | "openId">>) | null,
  examType: string,
): Promise<AccessResult> {
  // Free exam types are always accessible — no purchase required
  if (FREE_EXAM_TYPES.has(examType)) return { hasAccess: true, isOwner: false };
  if (!user) return { hasAccess: false, isOwner: false };

  // Owner always has full access
  if (user.openId && user.openId === ENV.ownerOpenId) {
    return { hasAccess: true, isOwner: true };
  }
  // Admin role has full access
  if (user.role === "admin") return { hasAccess: true, isOwner: false };

  const entitlements = await resolveEntitlementsByEmail(user.email, user.id);
  if (entitlements.unlockedExamTypes.includes(resolveCourseKey(examType)?.courseKey ?? examType)) {
    return { hasAccess: true, isOwner: false };
  }
  // Check federated grants, including direct assignments without an email
  try {
    const flexGrant = await resolveTeamAccess(user.id, user.email ?? "", examType);
    if (flexGrant.hasAccess) return { hasAccess: true, isOwner: false };
  } catch (e) {
    // Flex check failure should not block Annual/individual access
  }
  return { hasAccess: false, isOwner: false };
}
