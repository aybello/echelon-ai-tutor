import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import {
  hiringTerms, organizations, recruitmentAssignments, recruitmentDelivery,
} from "../../drizzle/schema";
import {
  RECRUITMENT_MAIL_COOLDOWN, type RecruitmentMailAttempt, type RecruitmentSendInput,
} from "../../shared/recruitmentAssessment";
import type { TrpcContext } from "../_core/context";
import { normalizeEmail } from "../_core/accessService";
import { sendRecruitmentInvitationEmail } from "../email";
import {
  assertApplicantIssuance, assertCurrentAnnualOrganization, assertRecruitmentAssignmentShape,
  assertRecruitmentSeat, independentlyVerifiedRecruitmentEmail, recruitmentCourseForOrg, recruitmentManager,
} from "./access";
import { assertRecruitmentSourcesVisible } from "./questions";
import { assertManagerStillAuthorized } from "./service";
import { assignmentDeadline } from "./state";
import { readRecruitmentAssessment, recruitmentDb } from "./store";

const hour = 3_600_000;

export async function invitationDelivery(ctx: TrpcContext, orgId: number, assessmentId: string): Promise<RecruitmentMailAttempt[]> {
  const actor = independentlyVerifiedRecruitmentEmail(ctx);
  await recruitmentManager(ctx, orgId, false);
  const db = await recruitmentDb();
  return db.transaction(async tx => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("share");
    if (!org || !["active", "past_due"].includes(org.status) || org.billingType === "course-pass" || org.tier === "course-pass")
      throw new TRPCError({ code: "FORBIDDEN", message: "Team reporting unavailable." });
    await assertManagerStillAuthorized(tx, org, actor);
    await readRecruitmentAssessment(tx, assessmentId, org.id);
    const rows = await tx.select().from(recruitmentDelivery).where(and(
      eq(recruitmentDelivery.orgId, org.id), eq(recruitmentDelivery.assessmentId, assessmentId)
    )).orderBy(desc(recruitmentDelivery.startedAtMs));
    const latest = new Map<string, RecruitmentMailAttempt>();
    for (const { id, assignmentId, state, startedAtMs } of rows) {
      if (!latest.has(assignmentId)) latest.set(assignmentId, { id, assignmentId, state, startedAtMs });
    }
    return [...latest.values()];
  }, { isolationLevel: "read committed" });
}

function conflict(): never {
  throw new TRPCError({ code: "CONFLICT", message: "This invitation changed or expired. Refresh the results before sending." });
}

/** No grant, seat, credit or assignment writes. Serialize with invitation and
 * revocation, then release every database lock before contacting SMTP. */
export async function sendInvitation(ctx: TrpcContext, input: RecruitmentSendInput) {
  const actor = independentlyVerifiedRecruitmentEmail(ctx);
  const { orgId, assessmentId, assignmentId } = input;
  await recruitmentManager(ctx, orgId, true);
  const db = await recruitmentDb();
  const id = randomUUID();
  const mail = await db.transaction(async tx => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1).for("update");
    if (!org) throw new TRPCError({ code: "FORBIDDEN", message: "Team unavailable." });
    await assertManagerStillAuthorized(tx, org, actor);
    const assessment = await readRecruitmentAssessment(tx, assessmentId, org.id);
    const [row] = await tx.select().from(recruitmentAssignments).where(and(
      eq(recruitmentAssignments.id, assignmentId), eq(recruitmentAssignments.orgId, orgId),
      eq(recruitmentAssignments.assessmentId, assessmentId)
    )).limit(1).for("update");
    if (!row || row.revision !== input.expectedRevision || !["invited", "active"].includes(row.status)) conflict();
    assertRecruitmentAssignmentShape(row);
    const email = z.string().email().max(320).safeParse(normalizeEmail(row.candidateEmail));
    if (!email.success) conflict();
    const course = recruitmentCourseForOrg(org, assessment.courseKey);
    await assertRecruitmentSourcesVisible(tx, course.questionBankKey, assessment.questions);

    const [last] = await tx.select().from(recruitmentDelivery).where(and(
      eq(recruitmentDelivery.orgId, orgId), eq(recruitmentDelivery.assessmentId, assessmentId),
      eq(recruitmentDelivery.assignmentId, assignmentId)
    )).orderBy(desc(recruitmentDelivery.startedAtMs)).limit(1);
    if ((last?.id ?? null) !== input.previousAttemptId) conflict();

    // Include retries and failures, even on another assessment for the same inbox.
    const recent = await tx.select({
      email: recruitmentAssignments.candidateEmail, started: recruitmentDelivery.startedAtMs,
    }).from(recruitmentDelivery).innerJoin(recruitmentAssignments, and(
      eq(recruitmentAssignments.id, recruitmentDelivery.assignmentId),
      eq(recruitmentAssignments.orgId, recruitmentDelivery.orgId),
    )).where(and(eq(recruitmentDelivery.orgId, orgId), gt(recruitmentDelivery.startedAtMs, Date.now() - 24 * hour)));
    const now = Date.now();
    if ((last && last.startedAtMs + RECRUITMENT_MAIL_COOLDOWN > now)
      || recent.filter(r => normalizeEmail(r.email) === email.data).length >= 3
      || recent.filter(r => r.started > now - hour).length >= 60) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Allow five minutes between sends. Limits are three per candidate per day and 60 per team per hour." });
    }

    let deadline = Math.min(assignmentDeadline(assessment, row), org.termEnd?.getTime() ?? 0);
    if (row.accessKind === "applicant") {
      const [grant] = await tx.select().from(hiringTerms).where(and(
        eq(hiringTerms.id, row.grantId!), eq(hiringTerms.orgId, org.id)
      )).limit(1).for("share");
      deadline = assertApplicantIssuance(row, assessment, org, grant, email.data, Date.now());
    } else {
      await assertRecruitmentSeat(tx, org, row.memberId!, assessment.courseKey, email.data, true);
    }
    const startedAtMs = Date.now();
    assertCurrentAnnualOrganization(org, startedAtMs);
    if (!Number.isFinite(deadline) || deadline <= startedAtMs) conflict();
    await tx.insert(recruitmentDelivery).values({ id, orgId, assessmentId, assignmentId, startedAtMs, state: "pending" });
    return { email: email.data, assignmentId, organization: org.name, deadline };
  }, { isolationLevel: "read committed" });

  // A timeout after acceptance is ambiguous. Never retry automatically, and
  // never describe an SMTP acknowledgement as delivery to the inbox.
  let state: "accepted" | "uncertain" = "uncertain";
  try {
    if (mail.deadline > Date.now()) {
      await sendRecruitmentInvitationEmail(mail);
      state = "accepted";
    }
  } catch { /* No raw transport errors or recipient information in logs. */ }
  await db.update(recruitmentDelivery).set({ state }).where(and(
    eq(recruitmentDelivery.id, id), eq(recruitmentDelivery.orgId, orgId), eq(recruitmentDelivery.state, "pending")
  ));
  return { state };
}
