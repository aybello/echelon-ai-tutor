/**
 * Admin "Exam results" report: official exam outcomes, the after-exam
 * follow-up emails and the feedback learners sent with their result.
 *
 * summarizeExamResults is pure (rows in, numbers out) so it is tested without
 * a database; readExamResultsReport loads the rows for a time window.
 */
import { and, desc, eq, gte, lt, ne } from "drizzle-orm";
import { examDates, examOutcomes, userFeedback } from "../drizzle/schema";
import { resolveCourseKey } from "../shared/courseRegistry";
import { examFollowupWorkKeys, readCompletedExamFollowupKeys } from "./examFollowupLedger";
import { READINESS_MODEL_VERSION } from "./_core/readiness";
import { getDb } from "./db";

export type ReportOutcome = {
  memberEmail: string;
  courseKey: string;
  result: "passed" | "failed" | "no_show";
  orgId: number;
  examDate: Date | null;
  readinessModelVersion: string | null;
  readinessScoreAtOutcome: number | null;
  recordedAt: Date;
};
export type ReportExamDate = Pick<typeof examDates.$inferSelect, "email" | "productKey" | "examDate">;
export type ReportFeedback = { email: string | null; examType: string; rating: number; comment: string | null; createdAt: Date };

type Counts = { passed: number; failed: number; noShow: number; passRate: number | null };
export type CourseResults = Counts & {
  courseKey: string;
  courseName: string;
  avgReadinessPassed: number | null;
  avgReadinessFailed: number | null;
};
export type FeedbackEntry = {
  date: string;
  courseKey: string;
  courseName: string;
  rating: number;
  result: "passed" | "failed" | null;
  comment: string;
  email: string | null;
};
export type ExamResultsReport = {
  totals: Counts & { recorded: number; selfReported: number; managerRecorded: number };
  byCourse: CourseResults[];
  followUp: { pastExamDates: number; firstEmailsSent: number; remindersSent: number; answered: number; responseRate: number | null };
  feedback: { count: number; averageRating: number | null; ratingCounts: Record<1 | 2 | 3 | 4 | 5, number>; recent: FeedbackEntry[] };
};

const rate = (passed: number, failed: number) => passed + failed > 0 ? Math.round((passed / (passed + failed)) * 1000) / 10 : null;
const average = (values: number[]) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
const courseName = (key: string) => resolveCourseKey(key)?.shortName ?? key;
const normalize = (email: string) => email.trim().toLowerCase();

/** "[Passed] comment" / "[Did not pass] comment", as written by reportExamOutcome. */
export function parseFeedbackComment(comment: string | null): { result: "passed" | "failed" | null; text: string } {
  const match = /^\[(Passed|Did not pass)\]\s*/.exec(comment ?? "");
  if (!match) return { result: null, text: (comment ?? "").trim() };
  return { result: match[1] === "Passed" ? "passed" : "failed", text: (comment ?? "").slice(match[0].length).trim() };
}

function latestExamResults(outcomes: ReportOutcome[]) {
  // Count each learner/course once. A late report for an earlier sitting
  // must not replace a known later result. Undated legacy reports sort last.
  const latest = new Map<string, ReportOutcome>();
  for (const outcome of outcomes) {
    const key = `${normalize(outcome.memberEmail)}|${outcome.courseKey}`;
    const current = latest.get(key);
    const day = outcome.examDate?.toISOString().slice(0, 10) ?? "";
    const currentDay = current?.examDate?.toISOString().slice(0, 10) ?? "";
    if (!current || day > currentDay || (day === currentDay && outcome.recordedAt > current.recordedAt)) latest.set(key, outcome);
  }
  return [...latest.values()];
}

function readinessValues(rows: ReportOutcome[], result: "passed" | "failed") {
  return rows.filter(row => row.result === result && row.orgId === 0 && row.examDate
    && row.readinessModelVersion === READINESS_MODEL_VERSION && row.readinessScoreAtOutcome !== null)
    .map(row => row.readinessScoreAtOutcome!);
}

/** Keep the pass-rate denominator independent of which estimates can be compared. */
export function examOutcomeKpis(outcomes: ReportOutcome[]) {
  const results = latestExamResults(outcomes);
  const passed = results.filter(row => row.result === "passed").length;
  const failed = results.filter(row => row.result === "failed").length;
  return {
    passed, failed, noShow: results.length - passed - failed, passRate: rate(passed, failed),
    averageReadinessPassed: average(readinessValues(results, "passed")),
    averageReadinessFailed: average(readinessValues(results, "failed")),
  };
}

export function summarizeExamResults(input: {
  outcomes: ReportOutcome[];
  examDates: ReportExamDate[];
  completedFollowupKeys?: ReadonlySet<string>;
  feedback: ReportFeedback[];
  recentLimit?: number;
}): ExamResultsReport {
  const results = latestExamResults(input.outcomes);
  const count = (rows: ReportOutcome[], result: ReportOutcome["result"]) => rows.filter(row => row.result === result).length;

  const byCourseMap = new Map<string, ReportOutcome[]>();
  for (const row of results) byCourseMap.set(row.courseKey, [...(byCourseMap.get(row.courseKey) ?? []), row]);
  const byCourse: CourseResults[] = [...byCourseMap.entries()].map(([courseKey, rows]) => {
    const passed = count(rows, "passed"), failed = count(rows, "failed");
    const readiness = (result: "passed" | "failed") => average(readinessValues(rows, result));
    return { courseKey, courseName: courseName(courseKey), passed, failed, noShow: count(rows, "no_show"), passRate: rate(passed, failed), avgReadinessPassed: readiness("passed"), avgReadinessFailed: readiness("failed") };
  }).sort((a, b) => (b.passed + b.failed + b.noShow) - (a.passed + a.failed + a.noShow) || a.courseName.localeCompare(b.courseName));

  const passed = count(results, "passed"), failed = count(results, "failed");
  const answeredKeys = new Set(input.outcomes.filter(row => row.examDate)
    .map(row => `${normalize(row.memberEmail)}|${row.courseKey}|${row.examDate!.toISOString().slice(0, 10)}`));
  const counted = new Set<string>();
  let firstEmailsSent = 0, remindersSent = 0, answered = 0;
  for (const row of input.examDates) {
    // A single catch-up email can retire both -1 and -7 reminder windows.
    // Count the first completed send once, even for aliases of the same exam.
    const sent = examFollowupWorkKeys(row).filter(key => input.completedFollowupKeys?.has(key));
    if (!sent.length || counted.has(sent[0])) continue;
    counted.add(sent[0]);
    firstEmailsSent++;
    remindersSent += sent.length - 1;
    const course = resolveCourseKey(row.productKey.trim().toLowerCase())?.courseKey ?? row.productKey;
    if (answeredKeys.has(`${normalize(row.email)}|${course}|${row.examDate.toISOString().slice(0, 10)}`)) answered++;
  }

  const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<1 | 2 | 3 | 4 | 5, number>;
  const valid = input.feedback.filter(row => row.rating >= 1 && row.rating <= 5);
  for (const row of valid) ratingCounts[row.rating as 1 | 2 | 3 | 4 | 5]++;
  const recent = [...input.feedback]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, input.recentLimit ?? 100)
    .map(row => {
      const parsed = parseFeedbackComment(row.comment);
      return { date: row.createdAt.toISOString().slice(0, 10), courseKey: row.examType, courseName: courseName(row.examType), rating: row.rating, result: parsed.result, comment: parsed.text, email: row.email };
    });

  return {
    totals: {
      passed, failed, noShow: count(results, "no_show"), passRate: rate(passed, failed), recorded: results.length,
      selfReported: results.filter(row => row.orgId === 0).length,
      managerRecorded: results.filter(row => row.orgId !== 0).length,
    },
    byCourse,
    followUp: { pastExamDates: input.examDates.length, firstEmailsSent, remindersSent, answered, responseRate: firstEmailsSent ? Math.round((answered / firstEmailsSent) * 1000) / 10 : null },
    feedback: {
      count: input.feedback.length,
      averageRating: valid.length ? Math.round((valid.reduce((sum, row) => sum + row.rating, 0) / valid.length) * 10) / 10 : null,
      ratingCounts,
      recent,
    },
  };
}

export function readExamOutcomeRows(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, since: Date, owner: string) {
  return db.select({
      memberEmail: examOutcomes.memberEmail, courseKey: examOutcomes.courseKey, result: examOutcomes.result,
      examDate: examOutcomes.examDate, readinessModelVersion: examOutcomes.readinessModelVersion,
      orgId: examOutcomes.orgId, readinessScoreAtOutcome: examOutcomes.readinessScoreAtOutcome, recordedAt: examOutcomes.recordedAt,
    }).from(examOutcomes).where(and(gte(examOutcomes.recordedAt, since), ne(examOutcomes.memberEmail, owner || "\u0000")));
}

/** days = 0 means all time. ownerEmail rows (test purchases) are left out. */
export async function readExamResultsReport(days: number, ownerEmail: string): Promise<ExamResultsReport> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const since = days > 0 ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : new Date(0);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const owner = ownerEmail || "\u0000";
  const [outcomes, dates, feedback] = await Promise.all([
    readExamOutcomeRows(db, since, owner),
    db.select({ email: examDates.email, productKey: examDates.productKey, examDate: examDates.examDate })
      .from(examDates).where(and(gte(examDates.examDate, since), lt(examDates.examDate, today), ne(examDates.email, owner))),
    db.select({ email: userFeedback.email, examType: userFeedback.examType, rating: userFeedback.rating, comment: userFeedback.comment, createdAt: userFeedback.createdAt })
      .from(userFeedback).where(and(eq(userFeedback.feedbackType, "post_exam"), gte(userFeedback.createdAt, since)))
      .orderBy(desc(userFeedback.createdAt)).limit(1000),
  ]);
  const completedFollowupKeys = await readCompletedExamFollowupKeys(db, dates);
  return summarizeExamResults({ outcomes, examDates: dates, completedFollowupKeys, feedback });
}
