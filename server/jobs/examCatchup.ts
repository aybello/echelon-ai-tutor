import { createHash } from "node:crypto";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import {
  abandonedCheckouts, examDates, examOutcomes, organizationMembers, scheduledWork,
  trialEmails, userFeedback, type ExamDate,
} from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { isWaterCourse } from "../../shared/trades";
import {
  EXAM_FOLLOWUP_INTERVALS, EXAM_FOLLOWUP_MAX_DAYS_AFTER, normalizeExamDateKey, parseReminderHistory,
} from "../examDateRecords";
import { examEmailWorkKey, examFollowupWorkKeys } from "../examFollowupLedger";
import type { Database } from "../stripe/eventLedger";
import { deliverOnce, workKey } from "./durableWork";
import { renderExamCatchupEmail } from "./examCatchupEmail";
import { deliverCurrentExamReminder } from "./examReminders";
import { normalizeEmail, resolveEntitlementsByEmail } from "../_core/access";
import { canReceiveEmailOtp } from "../auth/emailOtpEligibility";

const normalize = (email: string) => email.trim().toLowerCase();
const courseFor = (key: string) => resolveCourseKey(key.trim().toLowerCase());
// Deliberately independent of today's date and the chosen course. This is one campaign.
const campaignKey = (email: string) => workKey("exam-six-month-catchup", normalize(email));
const day = 86_400_000;

export function examCatchupWindow(asOf: Date) {
  const year = asOf.getUTCFullYear(), month = asOf.getUTCMonth(), date = asOf.getUTCDate();
  const last = new Date(Date.UTC(year, month - 5, 0)).getUTCDate();
  return {
    from: new Date(Date.UTC(year, month - 6, Math.min(date, last))),
    // The daily job still owns day 21.
    until: new Date(Date.UTC(year, month, date) - EXAM_FOLLOWUP_MAX_DAYS_AFTER * day),
  };
}

type Exclusions = {
  optedOut: Set<string>;
  recorded: Set<string>;
  attempted: Set<string>;
};
const identity = (email: string, key: string) =>
  JSON.stringify([normalize(email), courseFor(key)?.courseKey ?? key]);

/** A later date, even a future booking, prevents falling back to a superseded attempt. */
export function chooseExamCatchups(
  dates: ExamDate[], asOf: Date, exclusions: Exclusions,
) {
  const { from, until } = examCatchupWindow(asOf);
  const latest = new Map<string, ExamDate>();
  const tied = new Set<string>();
  const invalid = new Set<string>();
  for (const row of dates) {
    if (row.examDate < from) continue;
    const email = normalize(row.email);
    if (!Number.isFinite(row.examDate.getTime()) || /[\x00-\x1f\x7f<>,;:"()\\]/.test(row.email)) {
      invalid.add(email);
      continue;
    }
    const existing = latest.get(email);
    if (existing && Math.floor(existing.examDate.getTime() / day) === Math.floor(row.examDate.getTime() / day)) {
      tied.add(email);
    } else if (!existing || row.examDate > existing.examDate) {
      latest.set(email, row);
      tied.delete(email);
    }
  }
  const selected = [];
  for (const [email, row] of latest) {
    if (invalid.has(email) || tied.has(email) || row.examDate >= until || exclusions.optedOut.has(email)) continue;
    const course = courseFor(row.productKey);
    if (!course?.isActive || !isWaterCourse(course)) continue;
    if (row.courseKey && courseFor(row.courseKey)?.courseKey !== course.courseKey) continue;
    try {
      normalizeExamDateKey(email, course.courseKey);
      if (parseReminderHistory(row.remindersSent).some(interval => interval < 0)) continue;
    } catch { continue; }
    if (exclusions.recorded.has(identity(email, course.courseKey))) continue;
    if ([campaignKey(email), ...examFollowupWorkKeys(row)].some(key => exclusions.attempted.has(key))) continue;
    selected.push({ email, row, course, message: renderExamCatchupEmail(course) });
  }
  return selected.sort((a, b) => a.email.localeCompare(b.email, "en"));
}

type Candidate = ReturnType<typeof chooseExamCatchups>[number];

/** Read-only. The private list is an upper bound, never permission to contact someone. */
export async function readExamCatchups(
  db: Database, asOf: Date, addresses?: string[], ownedAttemptKeys: ReadonlySet<string> = new Set(),
) {
  const { from } = examCatchupWindow(asOf);
  if (addresses?.length === 0) return [];
  const allowed = addresses && new Set(addresses.map(normalize));
  const matches = await db.select().from(examDates).where(and(gte(examDates.examDate, from),
    allowed && inArray(sql<string>`LOWER(TRIM(${examDates.email}))`, [...allowed])));
  // SQL collation can equate two addresses that are distinct to the mail provider.
  const rows = allowed ? matches.filter(row => allowed.has(normalize(row.email))) : matches;
  const excluded: Exclusions = {
    optedOut: new Set(["abello@echeloninstitute.ca", normalize(process.env.OWNER_EMAIL ?? ""), normalize(process.env.SMTP_USER ?? "")]),
    recorded: new Set(), attempted: new Set(),
  };
  const emails = [...new Set(rows.map(row => normalize(row.email)))];
  for (let i = 0; i < emails.length; i += 250) {
    const batch = emails.slice(i, i + 250);
    const [trials, carts, members, results, feedback] = await Promise.all([
      db.select({ email: trialEmails.email }).from(trialEmails).where(and(
        eq(trialEmails.optOut, true), inArray(sql<string>`LOWER(TRIM(${trialEmails.email}))`, batch))),
      db.select({ email: abandonedCheckouts.email }).from(abandonedCheckouts).where(and(
        eq(abandonedCheckouts.optOut, true), inArray(sql<string>`LOWER(TRIM(${abandonedCheckouts.email}))`, batch))),
      db.select({ email: organizationMembers.email }).from(organizationMembers).where(and(
        eq(organizationMembers.reminderOptOut, true), inArray(sql<string>`LOWER(TRIM(${organizationMembers.email}))`, batch))),
      db.select({ email: examOutcomes.memberEmail, key: examOutcomes.courseKey }).from(examOutcomes)
        .where(inArray(sql<string>`LOWER(TRIM(${examOutcomes.memberEmail}))`, batch)),
      db.select({ email: userFeedback.email, key: userFeedback.examType }).from(userFeedback).where(and(
        eq(userFeedback.feedbackType, "post_exam"), inArray(sql<string>`LOWER(TRIM(${userFeedback.email}))`, batch))),
    ]);
    for (const row of [...trials, ...carts, ...members]) excluded.optedOut.add(normalize(row.email));
    for (const row of [...results, ...feedback]) {
      if (row.email && row.key) excluded.recorded.add(identity(row.email, row.key));
    }
  }
  // A pending or uncertain SMTP attempt needs human review too.
  const keys = [...emails.map(campaignKey), ...rows.flatMap(examFollowupWorkKeys)];
  for (let i = 0; i < keys.length; i += 500) {
    const receipts = await db.select({ key: scheduledWork.workKey }).from(scheduledWork)
      .where(inArray(scheduledWork.workKey, keys.slice(i, i + 500)));
    for (const receipt of receipts) {
      if (!ownedAttemptKeys.has(receipt.key)) excluded.attempted.add(receipt.key);
    }
  }
  const eligible: Candidate[] = [];
  for (const candidate of chooseExamCatchups(rows, asOf, excluded)) {
    const email = normalizeEmail(candidate.email);
    const entitlements = await resolveEntitlementsByEmail(email);
    if (await canReceiveEmailOtp(db, email, entitlements)) eligible.push(candidate);
  }
  return eligible;
}

export function examCatchupDigest(candidates: Candidate[]) {
  const messages = candidates.map(({ email, row, course, message }) =>
    [email, row.id, course.courseKey, row.examDate.toISOString(), message]);
  return createHash("sha256").update(JSON.stringify(messages)).digest("hex");
}

class CatchupChangedError extends Error {}

/** Only used by the explicitly approved manual command. Never registered with cron. */
export async function deliverReviewedExamCatchups(
  db: Database, reviewed: Candidate[], digest: string,
  send: (email: string, content: Candidate["message"]) => Promise<unknown>,
) {
  if (!reviewed.length || digest !== examCatchupDigest(reviewed)) throw new Error("Review changed or missing");
  let sent = 0;
  for (const approved of reviewed) {
    const current = await readExamCatchups(db, new Date(), [approved.email]);
    if (current.length !== 1 || examCatchupDigest(current) !== examCatchupDigest([approved])) continue;
    const [{ row, email, message }] = current;
    // A cross-course lock protects one mailbox. The inner date-specific receipt
    // also participates in the normal report and handles concurrent daily jobs.
    try {
      await deliverOnce(db, campaignKey(email), async () => {
        const delivered = await deliverCurrentExamReminder(db, row, [...EXAM_FOLLOWUP_INTERVALS], async () => {
          // Ignore only this invocation's two claims, not other prior/uncertain attempts.
          // Recheck suppressions, results, bookings and real OTP admission after claim awaits.
          const ownedKeys = new Set([campaignKey(email), examEmailWorkKey(
            row.email, row.productKey, row.examDate, Math.min(...EXAM_FOLLOWUP_INTERVALS),
          )]);
          const final = await readExamCatchups(db, new Date(), [email], ownedKeys);
          if (final.length !== 1 || examCatchupDigest(final) !== examCatchupDigest([approved])) {
            // Throw instead of returning: cancellation must not complete an email receipt
            // or acknowledge reminder history. Keep conservative attempt records.
            throw new CatchupChangedError("Follow-up eligibility changed before delivery");
          }
          return send(email, message);
        });
        if (delivered) sent++;
      });
    } catch (error) {
      if (!(error instanceof CatchupChangedError)) throw error;
    }
  }
  return { sent, skipped: reviewed.length - sent };
}
