import { and, eq, sql, type AnyColumn } from "drizzle-orm";
import { questions, questionAttempts } from "../drizzle/schema";
import { attemptCourseFilter, attemptIdentityFilter, courseActivityScope } from "./courseActivityScope";
import { learnerVisibleQuestionFilter } from "./questionGovernance";
import type { getDb } from "./db";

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

/** Count eligible questions, not historical misses or hidden/removed content. */
export async function readPracticeReviewCounts(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>, identity: Identity, courseKey: string,
) {
  const { course } = courseActivityScope(courseKey);
  const fields = {
    missed: sql<number>`COALESCE(SUM(CASE WHEN ${latestPracticeAttemptValue(identity, course.courseKey, "correct")} = 'no' THEN 1 ELSE 0 END), 0)`,
    lowConfidence: sql<number>`COALESCE(SUM(CASE WHEN ${latestPracticeAttemptValue(identity, course.courseKey, "confidence")} = 'low' THEN 1 ELSE 0 END), 0)`,
  };
  const [counts] = await db.select(fields).from(questions)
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
