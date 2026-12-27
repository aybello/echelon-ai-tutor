import { and, desc, eq, or, sql } from "drizzle-orm";
import { examResults, questionAttempts, questions } from "../drizzle/schema";
import { revisionConcepts, type RevisionConcept } from "../shared/revisionConcepts";
import { revisionTopics } from "../shared/revisionPlan";
import { attemptCourseFilter, attemptIdentityFilter, courseActivityScope, examCourseFilter } from "./courseActivityScope";
import type { getDb } from "./db";
import { isSharedUSBank, usStudyRows } from "./usSharedPractice";
import { practiceRowEligible } from "./practiceReviewEligibility";
import { learnerVisibleQuestionFilter } from "./questionGovernance";

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Identity = { userId: number | null; email: string | null };

// Only label calculations with a recognized concept. The same expression
// drives the dashboard and the quiz, including the residual topic group.
export function bankRevisionConcept() {
  const rules = revisionConcepts.map(concept => sql`WHEN ${or(
    ...concept.terms.map(term => sql`INSTR(LOWER(${questions.question}), ${term}) > 0`),
  )} THEN ${concept.id}`);
  return sql<RevisionConcept>`CASE WHEN ${questions.isCalc} = 'yes' THEN
    (CASE ${sql.join(rules, sql` `)} ELSE 'topic' END) ELSE 'topic' END`;
}

export async function latestStudyMock(db: Database, identity: Identity, key: string) {
  if (!identity.userId && !identity.email) return undefined;
  const [exam] = await db.select({
    sessionId: examResults.sessionId, score: examResults.score, total: examResults.total,
  }).from(examResults).where(and(
    or(identity.userId ? eq(examResults.userId, identity.userId) : undefined,
      identity.email ? eq(examResults.studentEmail, identity.email) : undefined),
    examCourseFilter(key), eq(examResults.calcOnly, "no"),
  )).orderBy(desc(examResults.createdAt), desc(examResults.id)).limit(1);
  return exam?.sessionId && exam.score < exam.total ? exam : undefined;
}

function mockError(sessionId: string) {
  return and(eq(questionAttempts.quizMode, "mock"), eq(questionAttempts.sessionId, sessionId), eq(questionAttempts.correct, "no"));
}

// The standard missed filter is applied as well, so a corrected item disappears.
// Never accept a submitted session ID or return the ID with the study plan.
export async function latestMockFilter(db: Database, identity: Identity, key: string) {
  const exam = await latestStudyMock(db, identity, key);
  if (!exam) return sql`0 = 1`;
  return sql`EXISTS (SELECT 1 FROM ${questionAttempts} WHERE ${and(
    attemptIdentityFilter(identity.userId, identity.email), attemptCourseFilter(key),
    eq(questionAttempts.questionId, questions.questionNum), mockError(exam.sessionId),
  )})`;
}

export async function readRevisionPlan(db: Database, identity: Identity, key: string, usPractice = false) {
  const { course } = courseActivityScope(key, { requireActive: true });
  const exam = await latestStudyMock(db, identity, key);
  const group = sql`PARTITION BY ${questionAttempts.questionId}`;
  const order = sql`${questionAttempts.createdAt}, ${questionAttempts.id}`;
  const ranked = db.select({
    questionId: questionAttempts.questionId,
    firstAt: questionAttempts.createdAt,
    firstRight: questionAttempts.correct,
    ordinal: sql<number>`ROW_NUMBER() OVER (${group} ORDER BY ${order})`.as("ordinal"),
    latestRight: sql<string>`FIRST_VALUE(${questionAttempts.correct}) OVER (${group} ORDER BY ${questionAttempts.createdAt} DESC, ${questionAttempts.id} DESC)`.as("latestRight"),
    lastMiss: sql<number>`MAX(CASE WHEN ${questionAttempts.correct} = 'no' THEN UNIX_TIMESTAMP(${questionAttempts.createdAt}) END) OVER (${group})`.as("lastMiss"),
    inMock: sql<number>`MAX(CASE WHEN ${exam ? mockError(exam.sessionId) : sql`0 = 1`} THEN 1 ELSE 0 END) OVER (${group})`.as("inMock"),
  }).from(questionAttempts).where(and(
    attemptIdentityFilter(identity.userId, identity.email), attemptCourseFilter(key),
  )).as("ranked");
  // Resolve historic labels against the current visible bank. Never send its
  // unattempted topics, item numbers, prompts or answers to the dashboard.
  const evidence = {
    concept: bankRevisionConcept(),
    label: sql<string>`COALESCE(${questions.topic}, ${questions.module})`,
    firstAt: ranked.firstAt, firstRight: ranked.firstRight, lastMiss: ranked.lastMiss,
    inMock: ranked.inMock, latestRight: ranked.latestRight,
  };
  const bank = course.questionBankKey;
  const join = and(eq(ranked.questionId, questions.questionNum), eq(ranked.ordinal, 1));
  const visible = and(eq(questions.bankKey, bank), learnerVisibleQuestionFilter(), practiceRowEligible());
  // Match the quiz's reviewed US pool before counting unseen items or
  // unresolved misses. Other markets need only the small evidence projection.
  const rows = usPractice && isSharedUSBank(bank)
    ? usStudyRows(await db.select({
        ...evidence, questionNum: questions.questionNum, question: questions.question,
        options: questions.options, correctIndex: questions.correctIndex, explanation: questions.explanation,
        steps: questions.steps, tip: questions.tip, isCalc: questions.isCalc, topic: questions.topic,
      }).from(questions).leftJoin(ranked, join).where(visible), bank, true)
    : await db.select(evidence).from(questions).leftJoin(ranked, join).where(visible);
  return revisionTopics(rows.map(row => ({
    topic: row.label, concept: row.concept, firstAt: row.firstAt?.getTime() ?? null, firstRight: row.firstRight === "yes",
    lastMissAt: row.lastMiss == null ? null : Number(row.lastMiss) * 1000,
    unresolvedMockMiss: Number(row.inMock) === 1 && row.latestRight === "no",
  })), Date.now());
}
