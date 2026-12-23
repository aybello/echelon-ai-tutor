import { randomInt, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import {
  hiringTerms, organizationMembers, organizations, recruitmentAssessments, recruitmentAssignments, subscriptions,
  type Organization, type RecruitmentAssessmentRow, type RecruitmentAssignmentRow,
} from "../../drizzle/schema";
import {
  normalizeRecruitmentDifficulty, recruitmentCreateInput, selectRecruitmentQuestions,
  type RecruitmentCatalog, type RecruitmentDefinitionSummary, type RecruitmentDifficultyCounts, type RecruitmentResult,
} from "../../shared/recruitmentAssessment";
import { allowedCourseKeysForOrg } from "../stripe/subscriptionProducts";
import type { TrpcContext } from "../_core/context";
import {
  assertApplicantGrant, assertApplicantIssuance, assertCurrentAnnualOrganization, assertRecruitmentAssignmentShape, assertRecruitmentSeat, independentlyVerifiedRecruitmentEmail, recruitmentCourseForOrg, recruitmentManager,
  recruitmentSeatCourses, recruitmentSubscriptionCovers, verifiedRecruitmentEmail,
} from "./access";
import { normalizeEmail } from "../_core/accessService";
import { DELEGATED_MANAGER_ROLE } from "../teams/delegatedManagers";
import { assertRecruitmentSourcesVisible, loadRecruitmentPool, loadRecruitmentPools } from "./questions";
import { assignmentDeadline, finalizeRecruitmentDeadline, recruitmentResult } from "./state";
import { persistRecruitmentTransition, readRecruitmentAssessment, recruitmentDb } from "./store";
import type { RecruitmentCreate, RecruitmentReadDb, RecruitmentTransaction } from "./types";
import { clearAssessmentOnlySessionCookie, issueAssessmentOnlySession } from "../_core/assessmentOnlySession";
import { clearVerifiedEmailSessionCookie } from "../_core/emailSession";
import { resolveEntitlementsByEmail } from "../_core/access";

/** Recheck manager membership inside transactions without invoking a global resolver
 * while a pool connection is held. The existing resolver remains the preflight. */
export async function assertManagerStillAuthorized(db: RecruitmentReadDb, org: Organization, email: string): Promise<void> {
  if (normalizeEmail(org.managerEmail) === email) return;
  const [delegate] = await db.select().from(organizationMembers).where(and(
    eq(organizationMembers.orgId, org.id), eq(organizationMembers.email, email),
    eq(organizationMembers.role, DELEGATED_MANAGER_ROLE), eq(organizationMembers.status, "assigned"),
  )).limit(1).for("share");
  if (!delegate || delegate.courseKey !== null || delegate.courseKeys !== null) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You are no longer a manager of this organization." });
  }
}

/** Historical Annual reporting needs current reporting authorization, not a current term. */
async function lockReportingOrganization(tx: RecruitmentTransaction, orgId: number): Promise<Organization> {
  const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("share");
  if (!org || !["active", "past_due"].includes(org.status)
    || org.billingType === "course-pass" || org.tier === "course-pass") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Team reporting is no longer available." });
  }
  return org;
}

/** The org SHARE lock excludes invitation insertion. Identity is immutable, so
 * discover IDs only, then acquire single-row locks in one common order. SQL
 * ORDER BY alone can sort after an index scan has already acquired row locks. */
async function lockReportingAssignments(tx: RecruitmentTransaction, orgId: number,
  assessmentId?: string): Promise<RecruitmentAssignmentRow[]> {
  const scope = assessmentId === undefined ? eq(recruitmentAssignments.orgId, orgId)
    : and(eq(recruitmentAssignments.orgId, orgId), eq(recruitmentAssignments.assessmentId, assessmentId));
  const ids = await tx.select({ id: recruitmentAssignments.id }).from(recruitmentAssignments).where(scope)
    .orderBy(recruitmentAssignments.id);
  const rows: RecruitmentAssignmentRow[] = [];
  for (const { id } of ids.sort((a, b) => a.id.localeCompare(b.id))) {
    const [row] = await tx.select().from(recruitmentAssignments)
      .where(and(eq(recruitmentAssignments.id, id), scope)).limit(1).for("update");
    if (!row) throw new TRPCError({ code: "CONFLICT", message: "The invitation scope changed. Reload the report." });
    rows.push(row);
  }
  return rows;
}

async function finalizeReportingAssignments(tx: RecruitmentTransaction, assessment: RecruitmentAssessmentRow,
  rows: RecruitmentAssignmentRow[], nowMs: number): Promise<RecruitmentAssignmentRow[]> {
  const finalized: RecruitmentAssignmentRow[] = [];
  for (const row of rows) {
    assertRecruitmentAssignmentShape(row);
    const next = finalizeRecruitmentDeadline(assessment, row, nowMs);
    if (next !== row) await persistRecruitmentTransition(tx, row, next);
    finalized.push(next);
  }
  return finalized;
}

export function recruitmentDefinitionSummary(assessment: RecruitmentAssessmentRow, assignments: RecruitmentAssignmentRow[]): RecruitmentDefinitionSummary {
  const rows = assignments.filter(row => row.assessmentId === assessment.id && row.orgId === assessment.orgId);
  return {
    id: assessment.id, title: assessment.title, courseKey: assessment.courseKey, courseLabel: assessment.courseLabel,
    difficultyMode: assessment.difficultyMode ?? null,
    passingScore: assessment.passingScore ?? null,
    modules: [...assessment.modules], questionCount: assessment.questionCount, timeLimitMinutes: assessment.timeLimitMinutes,
    createdAtMs: assessment.createdAtMs, expiresAtMs: assessment.expiresAtMs,
    candidates: rows.length,
    completed: rows.filter(row => row.submittedAtMs !== null).length,
  };
}

export async function recruitmentCatalog(ctx: TrpcContext, orgId: number): Promise<RecruitmentCatalog> {
  await recruitmentManager(ctx, orgId, true);
  const actorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  return db.transaction(async tx => {
    // Keep org and delegated-manager SHARE locks through the roster reads and
    // final clock check; no global resolver runs while holding this connection.
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("share");
    if (!org) throw new TRPCError({ code: "FORBIDDEN", message: "Team unavailable." });
    assertCurrentAnnualOrganization(org, Date.now());
    await assertManagerStillAuthorized(tx, org, actorEmail);
    const eligibleCourses = allowedCourseKeysForOrg(org.tier, org.province).flatMap(key => {
      try { return [recruitmentCourseForOrg(org, key)]; } catch { return []; }
    });
    const pools = await loadRecruitmentPools(tx, eligibleCourses.map(course => course.questionBankKey));
    const courses = eligibleCourses.flatMap(course => {
      const pool = pools.get(course.questionBankKey) ?? [];
      if (!pool.length) return [];
      const difficultyCounts: RecruitmentDifficultyCounts = { mixed: 0, medium: 0, hard: 0 };
      const modules = new Map<string, RecruitmentDifficultyCounts>();
      let unlabelledCount = 0;
      for (const q of pool) {
        const counts = modules.get(q.module) ?? { mixed: 0, medium: 0, hard: 0 };
        const difficulty = normalizeRecruitmentDifficulty(q.difficulty);
        counts.mixed++; difficultyCounts.mixed++;
        if (difficulty === "medium" || difficulty === "hard") { counts[difficulty]++; difficultyCounts[difficulty]++; }
        if (difficulty === null) unlabelledCount++;
        modules.set(q.module, counts);
      }
      return [{ courseKey: course.courseKey, label: course.displayName, difficultyCounts, unlabelledCount,
        modules: [...modules].map(([name, counts]) => ({ name, count: counts.mixed, difficultyCounts: counts })).sort((a, b) => a.name.localeCompare(b.name)) }];
    });
    const members = await tx.select().from(organizationMembers).where(and(eq(organizationMembers.orgId, org.id), eq(organizationMembers.status, "assigned"))).orderBy(organizationMembers.id);
    const now = new Date();
    const subs = await tx.select().from(subscriptions).where(and(eq(subscriptions.orgId, org.id),
      inArray(subscriptions.status, ["active", "past_due"]), lte(subscriptions.currentPeriodStart, now), gt(subscriptions.currentPeriodEnd, now)));
    const available = new Set(courses.map(course => course.courseKey));
    const candidates = members.flatMap(member => {
      const email = normalizeEmail(member.email);
      const courseKeys = recruitmentSeatCourses(org, member).filter(key => available.has(key)
        && subs.some(sub => recruitmentSubscriptionCovers(sub, org, email, key, Date.now())));
      return email && courseKeys.length ? [{ memberId: member.id, email, name: member.name, courseKeys }] : [];
    });
    assertCurrentAnnualOrganization(org, Date.now());
    return { orgName: org.name, courses, candidates };
  }, { isolationLevel: "read committed" });
}

export async function createRecruitmentAssessment(ctx: TrpcContext, rawInput: RecruitmentCreate): Promise<{ assessmentId: string }> {
  const parsed = recruitmentCreateInput.safeParse(rawInput);
  if (!parsed.success) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose valid assessment settings, difficulty mode, topics and question count." });
  const input = parsed.data;
  await recruitmentManager(ctx, input.orgId, true);
  const creatorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  return db.transaction(async tx => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, input.orgId)).limit(1).for("update");
    if (!org) throw new TRPCError({ code: "FORBIDDEN", message: "Team unavailable." });
    await assertManagerStillAuthorized(tx, org, creatorEmail);
    assertCurrentAnnualOrganization(org, Date.now());
    const course = recruitmentCourseForOrg(org, input.courseKey);
    const pool = await loadRecruitmentPool(tx, course.questionBankKey);
    let selected;
    try {
      selected = selectRecruitmentQuestions(pool, input.modules, input.questionCount, () => randomInt(0, 0x100000000) / 0x100000000, input.difficultyMode);
    } catch (error) {
      throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message : "Choose valid assessment topics and question count." });
    }
    // Pool sampling is unlocked. Revalidate the exact selected IDs with current
    // bank/governance SHARE locks AND unchanged valid payloads before freezing
    // them; never resample silently. Historical delivery remains visibility-only.
    await assertRecruitmentSourcesVisible(tx, course.questionBankKey, selected, { requireUnchangedPayload: true });
    const nowMs = Date.now();
    assertCurrentAnnualOrganization(org, nowMs);
      const assessmentId = randomUUID();
    await tx.insert(recruitmentAssessments).values({
      id: assessmentId, orgId: org.id, title: input.title, courseKey: course.courseKey, courseLabel: course.displayName,
      difficultyMode: input.difficultyMode, passingScore: input.passingScore, modules: [...new Set(selected.map(q => q.module))], questionCount: selected.length, timeLimitMinutes: input.timeLimitMinutes,
      questions: selected, creatorEmail, createdAtMs: nowMs, expiresAtMs: nowMs + input.expiresInDays * 86_400_000,
    });
    return { assessmentId };
  }, { isolationLevel: "read committed" });
}

export async function listRecruitmentAssessments(ctx: TrpcContext, orgId: number): Promise<RecruitmentDefinitionSummary[]> {
  const org = await recruitmentManager(ctx, orgId, false);
  const actorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  return db.transaction(async tx => {
    const currentOrg = await lockReportingOrganization(tx, org.id);
    await assertManagerStillAuthorized(tx, currentOrg, actorEmail);
    const definitions = await tx.select().from(recruitmentAssessments).where(eq(recruitmentAssessments.orgId, org.id))
      .orderBy(desc(recruitmentAssessments.createdAtMs), recruitmentAssessments.id);
    // Common reporting order: org SHARE -> manager SHARE -> assignments by ID UPDATE.
    // Authority precedes all private reads, including missing/nonowned branches.
    const assignments = definitions.length ? await lockReportingAssignments(tx, org.id) : [];
    const nowMs = Date.now(); // Only after every lock and authorization wait.
    const summaries: RecruitmentDefinitionSummary[] = [];
    for (const definition of definitions) {
      const rows = assignments.filter(row => row.assessmentId === definition.id);
      const finalized = await finalizeReportingAssignments(tx, definition, rows, nowMs);
      summaries.push(recruitmentDefinitionSummary(definition, finalized));
    }
    return summaries;
  }, { isolationLevel: "read committed" });
}

export async function recruitmentResults(ctx: TrpcContext, orgId: number, assessmentId: string): Promise<{ assessment: RecruitmentDefinitionSummary; results: RecruitmentResult[] }> {
  const org = await recruitmentManager(ctx, orgId, false);
  const actorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  return db.transaction(async tx => {
    const currentOrg = await lockReportingOrganization(tx, org.id);
    await assertManagerStillAuthorized(tx, currentOrg, actorEmail);
    const assessment = await readRecruitmentAssessment(tx, assessmentId, org.id);
    const rows = await lockReportingAssignments(tx, org.id, assessment.id);
    const nowMs = Date.now();
    const finalized = await finalizeReportingAssignments(tx, assessment, rows, nowMs);
    // Preserve the existing display order independently of deterministic lock order.
    finalized.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
    return { assessment: recruitmentDefinitionSummary(assessment, finalized), results: finalized.map(row => recruitmentResult(assessment, row, nowMs)) };
  }, { isolationLevel: "read committed" });
}

export type RecruitmentInviteRequest = { memberId: number } | { candidateEmail: string; candidateName: string };
export type RecruitmentInviteResponse = { assignmentId: string; accessKind?: "training-seat" | "applicant"; inviteUrl?: string; status?: "created" | "recovered" };

export async function inviteRecruitmentCandidate(ctx: TrpcContext, orgId: number, assessmentId: string, request: RecruitmentInviteRequest | number): Promise<RecruitmentInviteResponse> {
  await recruitmentManager(ctx, orgId, true);
  const creatorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  const invite = typeof request === "number" ? { memberId: request } : request;
  const result = await db.transaction<RecruitmentInviteResponse>(async tx => {
    // Existing Annual seat writers lock this org too; no seat/billing writes here.
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("update");
    if (!org) throw new TRPCError({ code: "FORBIDDEN", message: "Team unavailable." });
    await assertManagerStillAuthorized(tx, org, creatorEmail);
    const assessment = await readRecruitmentAssessment(tx, assessmentId, org.id);
    if ("candidateEmail" in invite) {
      assertCurrentAnnualOrganization(org, Date.now());
      const course = recruitmentCourseForOrg(org, assessment.courseKey);
      await assertRecruitmentSourcesVisible(tx, course.questionBankKey, assessment.questions);
      const candidateEmail = normalizeEmail(invite.candidateEmail);
      if (!candidateEmail || !invite.candidateName.trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "A valid applicant email and name are required." });
      const [existing] = await tx.select().from(recruitmentAssignments).where(and(
        eq(recruitmentAssignments.assessmentId, assessment.id), eq(recruitmentAssignments.orgId, org.id),
        eq(recruitmentAssignments.candidateEmail, candidateEmail), eq(recruitmentAssignments.accessKind, "applicant"),
      )).limit(1).for("update");
      const nowMs = Date.now();
      if (existing) {
        assertRecruitmentAssignmentShape(existing);
        if (["invited", "active"].includes(existing.status) && nowMs < assignmentDeadline(assessment, existing) && existing.grantId) {
          const [grant] = await tx.select().from(hiringTerms).where(and(
            eq(hiringTerms.id, existing.grantId), eq(hiringTerms.orgId, org.id),
          )).limit(1).for("share");
          assertApplicantIssuance(existing, assessment, org, grant, candidateEmail, Date.now());
          return { assignmentId: existing.id, accessKind: "applicant", inviteUrl: `/recruitment/${existing.id}`, status: "recovered" };
        }
        throw new TRPCError({ code: "CONFLICT", message: "This applicant invitation is no longer usable. Create a new assessment form to invite this candidate again." });
      }
      if (nowMs >= assessment.expiresAtMs) throw new TRPCError({ code: "CONFLICT", message: "This assessment has expired. Create a new form instead." });
      const [term] = await tx.select().from(hiringTerms).where(and(
        eq(hiringTerms.orgId, org.id), inArray(hiringTerms.state, ["active", "cancel_at_period_end"]), eq(hiringTerms.paymentState, "active"),
        lte(hiringTerms.startsAtMs, nowMs), gt(hiringTerms.endsAtMs, nowMs),
        sql`${hiringTerms.used} < ${hiringTerms.quota}`,
      )).orderBy(hiringTerms.endsAtMs).limit(1).for("update");
      if (!term) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No active Hiring invitation allowance is available." });
      // The SELECT can wait until the contract, form or grant expires. Never use
      // its pre-wait clock for eligibility or the durable invitation timestamp.
      const lockedNowMs = Date.now();
      assertApplicantGrant(org, term, lockedNowMs);
      if (lockedNowMs >= assessment.expiresAtMs) throw new TRPCError({ code: "CONFLICT", message: "This assessment has expired. Create a new form instead." });
      if (term.used >= term.quota) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No active Hiring invitation allowance is available." });
      const [increment] = await tx.update(hiringTerms).set({ used: sql`${hiringTerms.used} + 1` }).where(and(
        eq(hiringTerms.id, term.id), eq(hiringTerms.orgId, org.id),
        inArray(hiringTerms.state, ["active", "cancel_at_period_end"]), eq(hiringTerms.paymentState, "active"),
        lte(hiringTerms.startsAtMs, lockedNowMs), gt(hiringTerms.endsAtMs, lockedNowMs),
        sql`${hiringTerms.used} < ${hiringTerms.quota}`,
      ));
      if (increment.affectedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: "The Hiring invitation allowance changed. Please retry." });
      const insertNowMs = Date.now();
      assertApplicantGrant(org, term, insertNowMs);
      if (insertNowMs >= assessment.expiresAtMs) throw new TRPCError({ code: "CONFLICT", message: "This assessment has expired. Create a new form instead." });
      const assignmentId = randomUUID();
      await tx.insert(recruitmentAssignments).values({
        id: assignmentId, assessmentId: assessment.id, orgId: org.id, memberId: null,
        accessKind: "applicant", grantId: term.id, candidateEmail, candidateName: invite.candidateName.trim(), creatorEmail,
        createdAtMs: insertNowMs, updatedAtMs: insertNowMs, expiresAtMs: assessment.expiresAtMs,
        status: "invited", answers: {}, revision: 0,
      });
      return { assignmentId, accessKind: "applicant", inviteUrl: `/recruitment/${assignmentId}`, status: "created" };
    }
    assertCurrentAnnualOrganization(org, Date.now());
    const member = await assertRecruitmentSeat(tx, org, invite.memberId, assessment.courseKey, undefined, true);
    const [existing] = await tx.select().from(recruitmentAssignments)
      .where(and(eq(recruitmentAssignments.assessmentId, assessment.id), eq(recruitmentAssignments.memberId, member.id), eq(recruitmentAssignments.orgId, org.id))).limit(1);
    if (existing) {
      assertRecruitmentAssignmentShape(existing);
      if (existing.accessKind !== "training-seat") throw new TRPCError({ code: "FORBIDDEN", message: "This invitation is not bound to a training seat." });
    }
    // Terminal duplicates retain their ordinary lifecycle conflict; every usable
    // link and every fresh INSERT needs the immutable original sources locked.
    if (existing && !["invited", "active"].includes(existing.status)) {
      throw new TRPCError({ code: "CONFLICT", message: "This invitation is no longer usable. Create a new assessment form to invite this candidate again." });
    }
    const assertOriginalBinding = (currentEmail: string) => {
      if (existing && normalizeEmail(currentEmail) !== existing.candidateEmail) {
        throw new TRPCError({ code: "CONFLICT", message: "This seat's email no longer matches the original invitation. Create a new assessment form to invite this candidate again." });
      }
    };
    assertOriginalBinding(member.email);
    const course = recruitmentCourseForOrg(org, assessment.courseKey);
    await assertRecruitmentSourcesVisible(tx, course.questionBankKey, assessment.questions);
    // Seat and subscription time predicates can lapse during governance waits.
    const currentMember = await assertRecruitmentSeat(tx, org, invite.memberId, assessment.courseKey, undefined, true);
    assertOriginalBinding(currentMember.email);
    const nowMs = Date.now();
    assertCurrentAnnualOrganization(org, nowMs);
    if (existing) {
      if (["invited", "active"].includes(existing.status) && nowMs < assignmentDeadline(assessment, existing)) {
        return { assignmentId: existing.id }; // Preserve the original usable invitation and timer.
      }
      throw new TRPCError({ code: "CONFLICT", message: "This invitation is no longer usable. Create a new assessment form to invite this candidate again." });
    }
    if (nowMs >= assessment.expiresAtMs) throw new TRPCError({ code: "CONFLICT", message: "This assessment has expired. Create a new form instead." });
    const assignmentId = randomUUID();
    await tx.insert(recruitmentAssignments).values({
      id: assignmentId, assessmentId: assessment.id, orgId: org.id, memberId: member.id,
      accessKind: "training-seat", grantId: null,
      candidateEmail: normalizeEmail(member.email), candidateName: member.name, creatorEmail,
      createdAtMs: nowMs, updatedAtMs: nowMs, expiresAtMs: assessment.expiresAtMs,
      status: "invited", answers: {}, revision: 0,
    });
    return { assignmentId, accessKind: "training-seat", status: "created" };
  }, { isolationLevel: "read committed" });
  return result;
}

/** OTP proves the inbox independently. Unbound login prefers the newest usable
 * invitation, not merely the newest row. Discovery is only a rejection filter:
 * the common issuer must still authorize under locks, and ANY issuer/commit
 * failure aborts login rather than falling back after a possibly queued cookie. */
export async function issueApplicantCapabilityForOtp(ctx: TrpcContext, assignmentId?: string): Promise<void> {
  const email = independentlyVerifiedRecruitmentEmail(ctx);
  if (assignmentId) {
    await issueApplicantCapability(ctx, assignmentId);
    return;
  }
  const db = await recruitmentDb();
  const candidates = await db.select().from(recruitmentAssignments).where(and(
    eq(recruitmentAssignments.candidateEmail, email), eq(recruitmentAssignments.accessKind, "applicant"),
    inArray(recruitmentAssignments.status, ["invited", "active"]), gt(recruitmentAssignments.expiresAtMs, Date.now()),
  )).orderBy(desc(recruitmentAssignments.createdAtMs), desc(recruitmentAssignments.id));
  for (const candidate of candidates) {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, candidate.orgId)).limit(1);
    const [assessment] = await db.select().from(recruitmentAssessments).where(and(
      eq(recruitmentAssessments.id, candidate.assessmentId), eq(recruitmentAssessments.orgId, candidate.orgId),
    )).limit(1);
    const [grant] = candidate.grantId ? await db.select().from(hiringTerms).where(and(
      eq(hiringTerms.id, candidate.grantId), eq(hiringTerms.orgId, candidate.orgId),
    )).limit(1) : [];
    if (!org || !assessment) continue;
    try { assertApplicantIssuance(candidate, assessment, org, grant, email, Date.now()); }
    catch (error) {
      if (error instanceof TRPCError && error.code === "FORBIDDEN") continue;
      throw error;
    }
    await issueApplicantCapability(ctx, candidate.id);
    return;
  }
  throw new TRPCError({ code: "FORBIDDEN", message: "This invitation is no longer available." });
}

export async function issueApplicantCapability(ctx: TrpcContext, assignmentId: string): Promise<{ assignmentId: string; candidateEmail: string; courseKey: string }> {
  // Issuance is a new authority grant, not capability renewal. Existing exact
  // capabilities can still deliver/finalize their own attempt through access.ts.
  const email = independentlyVerifiedRecruitmentEmail(ctx);
  // Global entitlement resolution must finish before reserving a connection.
  const hasLearnerAccess = (await resolveEntitlementsByEmail(email)).hasAnyAccess;
  const db = await recruitmentDb();
  const [discovered] = await db.select().from(recruitmentAssignments)
    .where(and(eq(recruitmentAssignments.id, assignmentId), eq(recruitmentAssignments.candidateEmail, email))).limit(1);
  if (!discovered) throw new TRPCError({ code: "FORBIDDEN", message: "This applicant invitation is not available." });
  try { return await db.transaction(async tx => {
    // Common order with duplicate invitation and reporting writers: discover
    // immutable scope first, then org -> assignment -> grant. Never sign after
    // releasing those locks or awaiting an out-of-transaction entitlement read.
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, discovered.orgId)).limit(1).for("share");
    if (!org) throw new TRPCError({ code: "FORBIDDEN", message: "This team is unavailable." });
    const [assignment] = await tx.select().from(recruitmentAssignments)
      .where(and(eq(recruitmentAssignments.id, assignmentId), eq(recruitmentAssignments.candidateEmail, email),
        eq(recruitmentAssignments.orgId, discovered.orgId))).limit(1).for("update");
    if (assignment) assertRecruitmentAssignmentShape(assignment);
    if (!assignment || assignment.accessKind !== "applicant" || assignment.memberId !== null || !assignment.grantId) {
      throw new TRPCError({ code: "FORBIDDEN", message: "This applicant invitation is not available." });
    }
    if (assignment.orgId !== discovered.orgId || assignment.assessmentId !== discovered.assessmentId
      || assignment.grantId !== discovered.grantId || assignment.candidateEmail !== discovered.candidateEmail) {
      throw new TRPCError({ code: "CONFLICT", message: "The invitation scope changed. Reload the assessment." });
    }
    const assessment = await readRecruitmentAssessment(tx, assignment.assessmentId, assignment.orgId);
    const [grant] = await tx.select().from(hiringTerms).where(and(
      eq(hiringTerms.id, assignment.grantId), eq(hiringTerms.orgId, assignment.orgId),
    )).limit(1).for("share");
    const expiresAtMs = assertApplicantIssuance(assignment, assessment, org, grant, email, Date.now());
    const capability = await issueAssessmentOnlySession(ctx.res, {
      assignmentId: assignment.id, candidateEmail: assignment.candidateEmail, courseKey: assessment.courseKey, expiresAtMs,
      ttlMs: Math.max(30 * 60 * 1000, (assessment.timeLimitMinutes ?? 0) * 60 * 1000 + 10 * 60 * 1000),
    });
    if (!hasLearnerAccess) clearVerifiedEmailSessionCookie(ctx.res);
    ctx.assessmentOnlySession = capability;
    return capability;
  }, { isolationLevel: "read committed" }); }
  catch (error) {
    clearAssessmentOnlySessionCookie(ctx.res);
    ctx.assessmentOnlySession = null;
    throw error;
  }
}

export async function revokeRecruitmentAssignment(ctx: TrpcContext, orgId: number, assignmentId: string, expectedRevision: number): Promise<{ success: true }> {
  if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "A nonnegative integer expectedRevision is required." });
  }
  const revisionConflict = () => new TRPCError({ code: "CONFLICT", message: "This assessment invitation has changed. Reload the results and review it again before revoking." });
  const org = await recruitmentManager(ctx, orgId, false);
  const actorEmail = verifiedRecruitmentEmail(ctx);
  const db = await recruitmentDb();
  const outcome = await db.transaction<{ success: true } | { conflict: true }>(async tx => {
    const currentOrg = await lockReportingOrganization(tx, org.id);
    await assertManagerStillAuthorized(tx, currentOrg, actorEmail);
    const [assignment] = await tx.select().from(recruitmentAssignments)
      .where(and(eq(recruitmentAssignments.id, assignmentId), eq(recruitmentAssignments.orgId, org.id))).limit(1).for("update");
    if (!assignment) throw new TRPCError({ code: "NOT_FOUND", message: "Assessment invitation not found." });
    assertRecruitmentAssignmentShape(assignment);
    if (assignment.status === "revoked") return { success: true };
    const assessment = await readRecruitmentAssessment(tx, assignment.assessmentId, org.id);
    const nowMs = Date.now();
    const finalized = finalizeRecruitmentDeadline(assessment, assignment, nowMs);
    if (finalized !== assignment) {
      // Commit the deadline's original scoring evidence, then require a fresh
      // review. Throwing inside this callback would roll that finalization back.
      await persistRecruitmentTransition(tx, assignment, finalized);
      return { conflict: true };
    }
    if (assignment.revision !== expectedRevision) throw revisionConflict();
    const next: RecruitmentAssignmentRow = { ...finalized, status: "revoked", revokedAtMs: nowMs,
      revokedByEmail: actorEmail, updatedAtMs: nowMs, revision: finalized.revision + 1 };
    await persistRecruitmentTransition(tx, assignment, next);
    return { success: true };
  }, { isolationLevel: "read committed" });
  if ("conflict" in outcome) throw revisionConflict();
  return outcome;
}
