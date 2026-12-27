import { and, desc, eq, or, sql, type AnyColumn } from "drizzle-orm";
import { questions, questionAttempts, certificationQuestions, certificationBankVersions } from "../drizzle/schema";
import { ELECTRICIAN_309A_PROGRAM_KEY } from "../shared/certificationPrograms";
import { attemptCourseFilter, attemptIdentityFilter, courseActivityScope } from "./courseActivityScope";
import { learnerVisibleQuestionFilter } from "./questionGovernance";
import type { getDb } from "./db";
import { usStudyRows } from "./usSharedPractice";
import { buildPreviewSample } from "./practicePreview";
import { FREE_TRIAL_LIMIT } from "./_core/access";

type Identity = { userId: number | null; email: string | null };

/** Shared by delivery and plan counts: newest timestamp, then newest row ID. */
export function latestPracticeAttemptValue(
  identity: Identity, courseKey: string, field: "correct" | "confidence",
  questionNumber: AnyColumn = questions.questionNum,
) {
  const scope = and(attemptIdentityFilter(identity.userId, identity.email), attemptCourseFilter(courseKey),
    eq(questionAttempts.questionId, questionNumber));
  return sql`(SELECT ${questionAttempts[field]} FROM ${questionAttempts}
    WHERE ${scope} ORDER BY ${questionAttempts.createdAt} DESC, ${questionAttempts.id} DESC LIMIT 1)`;
}

/** Shared WPI courses use the same signed history on both sides of the border.
 * Limit actionable counts to the current draw without deleting past attempts. */
export async function sharedBankReview(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>, identity: Identity, courseKey: string,
  scope: { hasAccess: boolean; usPractice?: boolean },
) {
  const { course } = courseActivityScope(courseKey);
  const bank = course.questionBankKey;
  const latest = db.select({
    questionId: questionAttempts.questionId, correct: questionAttempts.correct,
    confidence: questionAttempts.confidence, createdAt: questionAttempts.createdAt, id: questionAttempts.id,
    ordinal: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${questionAttempts.questionId}
      ORDER BY ${questionAttempts.createdAt} DESC, ${questionAttempts.id} DESC)`.as("ordinal"),
  }).from(questionAttempts).where(and(
    attemptIdentityFilter(identity.userId, identity.email), attemptCourseFilter(course.courseKey),
  )).as("latest");
  const rows = await db.select({
    questionNum: questions.questionNum, question: questions.question, topic: questions.topic,
    options: questions.options, correctIndex: questions.correctIndex, explanation: questions.explanation,
    steps: questions.steps, tip: questions.tip, isCalc: questions.isCalc,
    correct: latest.correct, confidence: latest.confidence,
  }).from(questions).innerJoin(latest, and(eq(latest.questionId, questions.questionNum), eq(latest.ordinal, 1)))
    .where(and(eq(questions.bankKey, bank), learnerVisibleQuestionFilter(), practiceRowEligible(),
      or(eq(latest.correct, "no"), eq(latest.confidence, "low"))))
    .orderBy(desc(latest.createdAt), desc(latest.id));
  let eligible = usStudyRows(rows, bank, scope.usPractice);
  if (!scope.hasAccess && eligible.length) {
    // The shared WPI preview is sampled before region, review and validity
    // filters, exactly as in getRandomQuestions. Never refill an excluded slot.
    const candidates = await db.select({
      questionNum: questions.questionNum, module: questions.module, isCalc: questions.isCalc,
    }).from(questions).where(and(eq(questions.bankKey, bank), learnerVisibleQuestionFilter()))
      .orderBy(questions.questionNum);
    const preview = buildPreviewSample(candidates, FREE_TRIAL_LIMIT, "practice");
    const membership = new Set(preview.map(row => row.questionNum));
    eligible = eligible.filter(row => membership.has(row.questionNum));
  }
  return {
    missedIds: eligible.filter(row => row.correct === "no").map(row => row.questionNum),
    totalLowConf: eligible.filter(row => row.confidence === "low").length,
  };
}

/** Count eligible questions, not historical misses or hidden/removed content. */
export async function readPracticeReviewCounts(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>, identity: Identity, courseKey: string,
) {
  const { course } = courseActivityScope(courseKey);
  const certification = course.courseKey === "electrician-309a";
  // Certification clients receive bankItemNumber, never the database row ID.
  const questionNumber = certification ? certificationQuestions.bankItemNumber : questions.questionNum;
  const fields = {
    missed: sql<number>`COALESCE(SUM(CASE WHEN ${latestPracticeAttemptValue(identity, course.courseKey, "correct", questionNumber)} = 'no' THEN 1 ELSE 0 END), 0)`,
    lowConfidence: sql<number>`COALESCE(SUM(CASE WHEN ${latestPracticeAttemptValue(identity, course.courseKey, "confidence", questionNumber)} = 'low' THEN 1 ELSE 0 END), 0)`,
  };
  const [counts] = certification
    ? await db.select(fields).from(certificationQuestions)
      .innerJoin(certificationBankVersions, eq(certificationQuestions.bankVersionId, certificationBankVersions.id))
      // Keep the same public beta eligibility as quizRouter.logAttempt.
      .where(and(eq(certificationBankVersions.programKey, ELECTRICIAN_309A_PROGRAM_KEY),
        eq(certificationBankVersions.bankKey, course.questionBankKey),
        eq(certificationBankVersions.releaseChannel, "beta"), eq(certificationBankVersions.active, true),
        eq(certificationBankVersions.commercialEligibility, false), eq(certificationBankVersions.teamEligibility, false),
        eq(certificationQuestions.contentStatus, "beta_approved"), eq(certificationQuestions.publicEligibility, true)))
    : await db.select(fields).from(questions)
      .where(and(eq(questions.bankKey, course.questionBankKey), learnerVisibleQuestionFilter()));
  return { totalMissed: Number(counts?.missed ?? 0), totalLowConf: Number(counts?.lowConfidence ?? 0) };
}

export const MAX_OPTION_CODE_UNITS = 20_000;
/** Match practice parsing before COUNT/LIMIT; never rewrite stored choices. */
export function practiceRowEligible() {
  const doc = questions.options;
  const choices = [0, 1, 2, 3].map(i => {
    const value = sql`JSON_EXTRACT(${doc}, ${`$[${i}]`})`;
    // UTF-16 byte length matches JavaScript code units, including surrogate pairs.
    return sql`(JSON_TYPE(${value}) = 'STRING' AND
      OCTET_LENGTH(CONVERT(JSON_UNQUOTE(${value}) USING utf16)) BETWEEN 2 AND ${2 * MAX_OPTION_CODE_UNITS})`;
  });
  // CASE guards every JSON reader even when SQL reorders sibling WHERE terms.
  return sql`(
    ${questions.correctIndex} BETWEEN 0 AND 3
    AND (${questions.steps} IS NULL OR OCTET_LENGTH(${questions.steps}) = 0 OR JSON_VALID(${questions.steps}))
    AND CASE WHEN JSON_VALID(${doc}) THEN (
      JSON_TYPE(${doc}) = 'ARRAY' AND JSON_LENGTH(${doc}) = 4 AND ${and(...choices)}
    ) ELSE 0 END
  )`;
}
