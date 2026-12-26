/**
 * Teams Flex Licence Inventory Service
 * Handles: invite, cancel invitation, claim (operator signs in), assign, activate
 */
import { eq, and, gt, isNull } from "drizzle-orm";
import { flexAccessActive, flexOnboardingOpen, ownsFlexLicence } from "./flexEligibility";
import { flexOwnership } from "./flexOwnership";
import { getDb } from "../db";
import { organizations, teamFlexLicences } from "../../drizzle/schema";
import { TRPCError } from "@trpc/server";
import { trackEvent } from "../analytics";
import crypto from "crypto";
import { flexInvitationUrl } from "./flexInvitationUrl";
import { sendCoursePassInvitationEmail } from "../email";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { isNovaScotiaCourseSupported } from "../../shared/novaScotiaPreparation";
import { isTeamRegion, teamRegionExamFamily } from "../../shared/teamPricing";
import { ALL_PRODUCTS } from "../../shared/products";
import { getCommercialAvailability } from "../commercialAvailability";

function hashInvitationToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function addUtcCalendarMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDay));
  return result;
}

function affectedRows(result: unknown): number {
  const candidate = result as { affectedRows?: number } | [{ affectedRows?: number }];
  return Array.isArray(candidate) ? candidate[0]?.affectedRows ?? 0 : candidate?.affectedRows ?? 0;
}

// ─── Invite ───────────────────────────────────────────────────────────────────

export async function inviteOperatorToLicence(
  licenceId: number,
  operatorEmail: string,
  orgId: number,
): Promise<{ invitationSent: true }> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "unused"),
    ))
    .limit(1);

  if (!licence) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Licence not found or not in unused status" });
  }

  const invitationToken = crypto.randomBytes(32).toString("hex");
  const invitationTokenHash = hashInvitationToken(invitationToken);
  const now = new Date();
  const normalizedEmail = operatorEmail.toLowerCase().trim();

  const reserveResult = await db.update(teamFlexLicences)
    .set({
      status: "invited",
      invitedEmail: normalizedEmail,
      invitationToken: invitationTokenHash,
      invitedAt: now,
    })
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "unused"),
    ));

  if (affectedRows(reserveResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This licence was assigned by another request. Refresh and try again." });
  }

  const [org] = await db
    .select({ name: organizations.name, province: organizations.province })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);
  const course = resolveCourseKey(licence.courseKey);
  const claimUrl = flexInvitationUrl(org?.province, invitationToken);

  try {
    await sendCoursePassInvitationEmail({
      email: normalizedEmail,
      orgName: org?.name ?? "Your organization",
      courseName: course?.displayName ?? licence.courseKey,
      termMonths: licence.termMonths,
      claimUrl,
      activationDeadline: licence.activationDeadline,
    });
  } catch (error) {
    await db.update(teamFlexLicences)
      .set({
        status: "unused",
        invitedEmail: null,
        invitationToken: null,
        invitedAt: null,
      })
      .where(and(
        eq(teamFlexLicences.id, licenceId),
        eq(teamFlexLicences.status, "invited"),
        eq(teamFlexLicences.invitationToken, invitationTokenHash),
      ));
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "The invitation email could not be sent. The licence was returned to inventory.",
      cause: error,
    });
  }

  return { invitationSent: true };
}

export async function resendFlexInvitation(
  licenceId: number,
  orgId: number,
): Promise<{ invitationSent: true }> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "invited"),
    ))
    .limit(1);
  if (!licence?.invitedEmail) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Invitation not found or no longer pending." });
  }
  if (!licence.invitationToken) {
    throw new TRPCError({ code: "CONFLICT", message: "This invitation cannot be resent. Cancel it and create a new invitation." });
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashInvitationToken(rawToken);
  const previousTokenHash = licence.invitationToken;
  const previousInvitedAt = licence.invitedAt;
  const invitedAt = new Date();
  const replaceResult = await db.update(teamFlexLicences)
    .set({ invitationToken: tokenHash, invitedAt })
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "invited"),
      eq(teamFlexLicences.invitationToken, previousTokenHash),
    ));
  if (affectedRows(replaceResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This invitation changed in another request. Refresh and try again." });
  }

  const [org] = await db.select({ name: organizations.name, province: organizations.province }).from(organizations).where(eq(organizations.id, orgId)).limit(1);
  const course = resolveCourseKey(licence.courseKey);
  try {
    await sendCoursePassInvitationEmail({
      email: licence.invitedEmail,
      orgName: org?.name ?? "Your organization",
      courseName: course?.displayName ?? licence.courseKey,
      termMonths: licence.termMonths,
      claimUrl: flexInvitationUrl(org?.province, rawToken),
      activationDeadline: licence.activationDeadline,
    });
  } catch (error) {
    await db.update(teamFlexLicences)
      .set({ invitationToken: previousTokenHash, invitedAt: previousInvitedAt })
      .where(and(
        eq(teamFlexLicences.id, licenceId),
        eq(teamFlexLicences.status, "invited"),
        eq(teamFlexLicences.invitationToken, tokenHash),
      ));
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The invitation email could not be resent.", cause: error });
  }
  return { invitationSent: true };
}

// ─── Cancel Invitation ────────────────────────────────────────────────────────

export async function cancelFlexInvitation(
  licenceId: number,
  orgId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "invited"),
    ))
    .limit(1);

  if (!licence) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Licence not found or not in invited status" });
  }

  // Return to unused — NOT revocation
  const cancelResult = await db.update(teamFlexLicences)
    .set({
      status: "unused",
      invitedEmail: null,
      invitationToken: null,
      invitedAt: null,
    })
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, "invited"),
    ));
  if (affectedRows(cancelResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This invitation was already claimed or changed. Refresh and try again." });
  }
}

// ─── Claim (operator signs in and claims invitation) ──────────────────────────

export async function claimFlexLicence(
  invitationToken: string,
  operatorEmail: string,
  operatorUserId: number | null,
): Promise<{ licenceId: number; courseKey: string }> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const normalizedEmail = operatorEmail.toLowerCase().trim();
  const invitationTokenHash = hashInvitationToken(invitationToken);
  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.invitationToken, invitationTokenHash),
      eq(teamFlexLicences.status, "invited"),
    ))
    .limit(1);

  if (!licence) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Invalid or expired invitation" });
  }

  if (licence.operatorUserId !== null || !ownsFlexLicence(licence, { email: normalizedEmail, userId: null })) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Sign in with the email address that received this invitation." });
  }

  const claimedAt = new Date();
  if (!flexOnboardingOpen(licence, claimedAt)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This licence has expired. Contact your manager." });
  }

  const claimResult = await db.update(teamFlexLicences)
    .set({
      status: "assigned",
      operatorUserId,
      invitationToken: null, // consumed
      assignedAt: claimedAt,
    })
    .where(and(
      eq(teamFlexLicences.id, licence.id),
      eq(teamFlexLicences.status, "invited"),
      eq(teamFlexLicences.invitationToken, invitationTokenHash),
      flexOwnership({ email: normalizedEmail, userId: null }),
      isNull(teamFlexLicences.suspendedAt),
      isNull(teamFlexLicences.revokedAt),
      gt(teamFlexLicences.activationDeadline, claimedAt),
    ));

  if (affectedRows(claimResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This invitation was already claimed or changed. Refresh and try again." });
  }

  await trackEvent("team_seat_assigned", {
    userId: operatorUserId?.toString() ?? null,
    email: normalizedEmail,
    examType: licence.courseKey,
    productKey: "teams-flex",
    orgId: licence.organizationId,
    extra: { licenceId: licence.id, assignmentMethod: "invitation_claim" },
  });

  return { licenceId: licence.id, courseKey: licence.courseKey };
}

// ─── Assign (manager directly assigns to a known user) ────────────────────────

export async function assignFlexLicence(
  licenceId: number,
  operatorUserId: number,
  orgId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
    ))
    .limit(1);

  if (!licence) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Licence not found" });
  }

  if (licence.status !== "unused" && licence.status !== "invited") {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot assign licence in '${licence.status}' status` });
  }

  const assignConditions = [
    eq(teamFlexLicences.id, licenceId),
    eq(teamFlexLicences.organizationId, orgId),
    eq(teamFlexLicences.status, licence.status),
  ];
  if (licence.status === "invited" && licence.invitationToken) {
    assignConditions.push(eq(teamFlexLicences.invitationToken, licence.invitationToken));
  }

  const assignResult = await db.update(teamFlexLicences)
    .set({
      status: "assigned",
      operatorUserId,
      invitedEmail: null,
      invitationToken: null,
    })
    .where(and(...assignConditions));

  if (affectedRows(assignResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This licence was assigned or changed by another request. Refresh and try again." });
  }

  await trackEvent("team_seat_assigned", {
    userId: operatorUserId.toString(),
    examType: licence.courseKey,
    productKey: "teams-flex",
    orgId,
    extra: { licenceId, assignmentMethod: "manager_direct" },
  });
}

// ─── Activate (explicit, first-write-wins) ────────────────────────────────────

// ─── Change Course (same-band only, before activation) ────────────────────────

export async function changeFlexLicenceCourse(
  licenceId: number,
  newCourseKey: string,
  orgId: number,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
    ))
    .limit(1);

  if (!licence) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Licence not found" });
  }

  // Only allowed before activation
  if (licence.activatedAt) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot change course after activation" });
  }

  // Only allowed in pre-activation states
  if (!["unused", "invited", "assigned"].includes(licence.status)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot change course in '${licence.status}' status` });
  }

  // A shared exam key can also exist in Canada. Check the actual buyer's
  // region before using the Canadian course exchange policy.
  const [org] = await db.select({ province: organizations.province })
    .from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found" });
  }
  if (org.province === "united-states") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Contact team support for US Flex course changes." });
  }

  // Same-band validation: import pricing helper
  const canonicalCurrentCourse = resolveCourseKey(licence.courseKey)?.courseKey;
  const newCourse = resolveCourseKey(newCourseKey);
  const canonicalNewCourse = newCourse?.courseKey;
  if (!canonicalCurrentCourse || !canonicalNewCourse) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown course selection." });
  }
  const { getCourseKeyPricingBand } = await import("./teamFlexPricing");
  const currentBand = getCourseKeyPricingBand(canonicalCurrentCourse);
  const newBand = getCourseKeyPricingBand(canonicalNewCourse);

  if (currentBand.examFamily !== newBand.examFamily || currentBand.pricingBand !== newBand.pricingBand) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cross-band course changes require manual support. Contact abello@echeloninstitute.ca for assistance.",
    });
  }

  // Use the checkout region boundary, not the Annual stream tier: Flex is
  // separately purchased, but NS still excludes Class IV distribution/collection.
  if (!isTeamRegion(org.province)
    || newBand.examFamily !== teamRegionExamFamily(org.province)
    || (org.province === "nova-scotia" && !isNovaScotiaCourseSupported(canonicalNewCourse))) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Course ${canonicalNewCourse} is not available in this organization's region.` });
  }
  const releasedCourseKeys = new Set(
    (await getCommercialAvailability(db, ALL_PRODUCTS)).map(product => product.key),
  );
  if (!newCourse?.isActive || !newCourse.teamAssignable || !releasedCourseKeys.has(canonicalNewCourse)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Unknown or unavailable course: ${canonicalNewCourse}` });
  }

  const changeResult = await db.update(teamFlexLicences)
    .set({ courseKey: canonicalNewCourse })
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.organizationId, orgId),
      eq(teamFlexLicences.status, licence.status),
      isNull(teamFlexLicences.activatedAt),
      eq(teamFlexLicences.courseKey, licence.courseKey),
    ));
  if (affectedRows(changeResult) !== 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This licence was activated or changed by another request. Refresh and try again." });
  }
}

export async function activateFlexLicence(
  licenceId: number,
  operatorEmail: string,
  operatorUserId: number | null,
): Promise<{ licenceId: number; courseKey: string; startsAt: Date; accessEndsAt: Date; reportingEndsAt: Date }> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const normalizedEmail = operatorEmail.toLowerCase().trim();
  const operator = { userId: operatorUserId, email: normalizedEmail };
  const identityMatch = flexOwnership(operator);

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      identityMatch,
    ))
    .limit(1);

  if (!licence || !ownsFlexLicence(licence, operator)) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Course Pass not found or not assigned to you" });
  }

  // First-write-wins: if already activated, return existing dates
  if (flexAccessActive(licence, new Date()) && licence.activatedAt && licence.startsAt && licence.accessEndsAt && licence.reportingEndsAt) {
    return {
      licenceId: licence.id,
      courseKey: licence.courseKey,
      startsAt: licence.startsAt,
      accessEndsAt: licence.accessEndsAt,
      reportingEndsAt: licence.reportingEndsAt,
    };
  }

  if (licence.status !== "assigned") {
    throw new TRPCError({ code: "BAD_REQUEST", message: `This Course Pass cannot be activated while it is ${licence.status}.` });
  }

  if (!flexOnboardingOpen(licence, new Date())) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This Course Pass is unavailable for activation. Contact your manager." });
  }

  // TIMESTAMP(0) rounds fractional seconds. Floor before writing so an
  // immediate access check cannot see a future start and cache a denial.
  const now = new Date(Math.floor(Date.now() / 1000) * 1000);
  const accessEndsAt = addUtcCalendarMonths(now, licence.termMonths);

  const reportingEndsAt = new Date(accessEndsAt);
  reportingEndsAt.setDate(reportingEndsAt.getDate() + 30);

  await db.update(teamFlexLicences)
    .set({
      status: "active",
      activatedAt: now,
      startsAt: now,
      accessEndsAt,
      originalAccessEndsAt: accessEndsAt,
      reportingEndsAt,
      operatorUserId: operatorUserId ?? licence.operatorUserId,
    })
    .where(and(
      eq(teamFlexLicences.id, licenceId),
      eq(teamFlexLicences.status, "assigned"), // CAS guard: first-write-wins
      identityMatch,
      isNull(teamFlexLicences.suspendedAt),
      isNull(teamFlexLicences.revokedAt),
      gt(teamFlexLicences.activationDeadline, now),
    ));

  const [activated] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(eq(teamFlexLicences.id, licenceId), identityMatch))
    .limit(1);
  if (!activated?.startsAt || !activated.accessEndsAt || !activated.reportingEndsAt ||
      !ownsFlexLicence(activated, operator) || !flexAccessActive(activated, new Date())) {
    throw new TRPCError({ code: "CONFLICT", message: "Course activation did not complete. Please try again." });
  }

  await trackEvent("access_activated", {
    userId: operatorUserId?.toString() ?? null,
    email: normalizedEmail,
    examType: activated.courseKey,
    productKey: "teams-flex",
    orgId: activated.organizationId,
    extra: { termMonths: activated.termMonths },
  });

  return {
    licenceId: activated.id,
    courseKey: activated.courseKey,
    startsAt: activated.startsAt,
    accessEndsAt: activated.accessEndsAt,
    reportingEndsAt: activated.reportingEndsAt,
  };
}

export async function getFlexInvitation(invitationToken: string) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

  const [licence] = await db
    .select()
    .from(teamFlexLicences)
    .where(and(
      eq(teamFlexLicences.invitationToken, hashInvitationToken(invitationToken)),
      eq(teamFlexLicences.status, "invited"),
    ))
    .limit(1);

  if (!licence || new Date() > licence.activationDeadline) {
    throw new TRPCError({ code: "NOT_FOUND", message: "This invitation is invalid or has expired." });
  }

  const course = resolveCourseKey(licence.courseKey);
  const email = licence.invitedEmail ?? "";
  const [local, domain] = email.split("@");
  const maskedEmail = domain ? `${local.slice(0, 2)}***@${domain}` : "the invited email";

  return {
    licenceId: licence.id,
    courseKey: licence.courseKey,
    courseName: course?.displayName ?? licence.courseKey,
    quizPath: course?.quizPath ?? "/quiz",
    mockExamPath: course?.mockExamPath ?? "/quiz",
    termMonths: licence.termMonths,
    activationDeadline: licence.activationDeadline,
    maskedEmail,
  };
}

export async function listOperatorFlexLicences(operatorEmail: string, operatorUserId: number | null) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  const normalizedEmail = operatorEmail.toLowerCase().trim();
  const operator = { userId: operatorUserId, email: normalizedEmail };
  const identityMatch = flexOwnership(operator);

  const rows = await db.select().from(teamFlexLicences).where(identityMatch);
  return rows.filter(licence => ownsFlexLicence(licence, operator)).map((licence) => {
    const course = resolveCourseKey(licence.courseKey);
    return {
      ...licence,
      courseName: course?.displayName ?? licence.courseKey,
      quizPath: course?.quizPath ?? "/quiz",
      mockExamPath: course?.mockExamPath ?? "/quiz",
    };
  });
}
