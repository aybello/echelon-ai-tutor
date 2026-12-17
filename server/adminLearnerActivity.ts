import { and, desc, eq, gte, inArray, isNull, like, lte, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { assessmentActivitySessions, diagnosticSessions as diagnostics, examResults as exams, learningActivitySessions as study, productAnalyticsEvents as events, questionAttempts as attempts, users } from "../drizzle/schema";
import { getDb } from "./db";
import { hashAnalyticsEmail } from "./analytics";
import { gamePlayerHashForSelection } from "./gameAnalytics";
import { adminAssessmentScope, assessmentReadPredicate } from "./assessmentActivityRead";
import type { LearnerActivityFeed, LearnerActivityItem, LearnerCohortComparison, LearnerOption, LearnerSelection } from "../shared/learnerActivity";

const LIMIT = 200;
async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  return db;
}
const normalize = (value: string) => value.trim().toLowerCase();
const prefix = (value: string) => `${value.replace(/[\\%_]/g, "\\$&")}%`;
export async function searchLearners(query: string) {
  const db = await database();
  const q = normalize(query);
  const exact = q.includes("@");
  const accounts = await db.select({ id: users.id, name: users.name, email: users.email }).from(users)
    .where(exact ? eq(users.email, q) : or(like(users.email, prefix(q)), like(users.name, prefix(q))))
    .orderBy(users.id).limit(21);
  const options: LearnerOption[] = accounts.slice(0, 20).map(row => ({ key: `user:${row.id}`, selection: { userId: row.id }, name: row.name?.trim() || null, email: row.email }));
  // Email-only records never inherit an account name merely because email matches.
  const since = new Date(Date.now() - 30 * 86400000);
  const sources = [study, exams, attempts, diagnostics] as const;
  let partial = accounts.length > 20;
  for (const table of sources) {
    const time = "startedAt" in table ? table.startedAt : "completedAt" in table ? table.completedAt : table.createdAt;
    const rows = await db.selectDistinct({ email: table.studentEmail }).from(table)
      .where(and(isNull(table.userId), exact ? eq(table.studentEmail, q) : like(table.studentEmail, prefix(q)), gte(time, since)))
      .orderBy(table.studentEmail).limit(21);
    partial ||= rows.length > 20;
    for (const row of rows.slice(0, 20)) {
      if (!row.email) continue;
      const email = normalize(row.email);
      if (!options.some(option => option.key === `email:${email}`)) options.push({ key: `email:${email}`, selection: { email }, name: null, email });
    }
  }
  // Exact email can inspect hash-only sign-ins without inventing an account association.
  if (exact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q) && !options.some(option => option.key === `email:${q}`)) {
    const found = await db.select({ id: events.id }).from(events).where(and(eq(events.emailHash, hashAnalyticsEmail(q)), isNull(events.userId), eq(events.eventName, "login"), gte(events.occurredAt, since))).limit(1);
    if (found.length) options.push({ key: `email:${q}`, selection: { email: q }, name: null, email: q });
  }
  // The ledger uses its own HMAC namespace, not analytics SHA-256. Exact email
  // only: reuse the authorized reader's observed/verified-email window and never
  // reverse hashes, prefix-match them, or borrow a matching account's identity.
  if (exact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q) && !options.some(option => option.key === `email:${q}`)) {
    const window = assessmentReadPredicate(adminAssessmentScope({ email: q }), 30);
    const found = await db.select({ id: assessmentActivitySessions.sessionId }).from(assessmentActivitySessions)
      .where(window.predicate).limit(1);
    if (found.length) options.push({ key: `email:${q}`, selection: { email: q }, name: null, email: q });
  }
  return { learners: options.slice(0, 20), partial: partial || options.length > 20 };
}

export function signInMethod(metadata: string | null): string | null {
  try {
    const parsed = JSON.parse(metadata ?? "null");
    if (parsed?.activityVersion !== 1) return null;
    const methods: Record<string, string> = { oauth: "OAuth", email_otp: "Email OTP", dashboard_otp: "Dashboard OTP", legacy_magic_link: "Legacy magic link" };
    return typeof parsed.method === "string" && Object.hasOwn(methods, parsed.method) ? methods[parsed.method] : null;
  } catch { return null; }
}
export function finalizeLearnerFeed(items: LearnerActivityItem[], partial: boolean, since: Date, until: Date): LearnerActivityFeed {
  const sorted = items.filter(item => item.at >= since && item.at <= until)
    .sort((a, b) => b.at.getTime() - a.at.getTime() || a.key.localeCompare(b.key));
  const visible = sorted.slice(0, LIMIT);
  const courses = [...new Set(visible.map(item => item.course).filter((course): course is string => Boolean(course)))].sort();
  return { items: visible, lastObservedAt: sorted[0]?.at ?? null,
    recordedStudySeconds: visible.reduce((sum, item) => sum + (item.activeSeconds ?? 0), 0),
    partial: partial || sorted.length > LIMIT, since, until,
    metrics: {
      signIns: visible.filter(item => item.kind === "signin").length,
      studySessions: visible.filter(item => item.kind === "study").length,
      practiceRuns: visible.filter(item => item.kind === "practice").length,
      mockExams: visible.filter(item => item.kind === "mock").length,
      diagnostics: visible.filter(item => item.kind === "diagnostic").length,
      tutorSessions: visible.filter(item => item.kind === "tutor").length,
      gameAnswers: visible.filter(item => item.kind === "game" && item.label === "Interactive game answer").length,
      gameRoundsCompleted: visible.filter(item => item.kind === "game" && item.label === "Interactive game round completed").length,
      courses,
    },
  };
}
export async function readLearnerActivity(selection: LearnerSelection, days: 7 | 30): Promise<LearnerActivityFeed> {
  const db = await database();
  const until = new Date();
  const since = new Date(until.getTime() - days * 86400000);
  const identity = (table: typeof study | typeof exams | typeof attempts | typeof diagnostics) => "userId" in selection
    ? eq(table.userId, selection.userId)
    : and(isNull(table.userId), eq(table.studentEmail, normalize(selection.email)));
  const window = (time: typeof study.startedAt | typeof exams.createdAt | typeof diagnostics.completedAt | typeof events.occurredAt | typeof attempts.createdAt) => and(gte(time, since), lte(time, until));
  const eventIdentity = "userId" in selection ? eq(events.userId, String(selection.userId))
    : and(isNull(events.userId), eq(events.emailHash, hashAnalyticsEmail(selection.email)));
  const gameIdentity = eq(events.anonymousHash, gamePlayerHashForSelection(selection));
  const [log, sessions, results, baselines, practice, games] = await Promise.all([
    db.select({ id: events.id, at: events.occurredAt, event: events.eventName, metadata: events.metadata, course: events.examType }).from(events)
      .where(and(eventIdentity, inArray(events.eventName, ["login", "ai_tutor_session_saved"]), window(events.occurredAt)))
      .orderBy(desc(events.occurredAt), desc(events.id)).limit(LIMIT + 1),
    db.select({ id: study.id, at: study.lastHeartbeatAt, startedAt: study.startedAt, course: study.courseKey, type: study.activityType, seconds: study.activeSeconds, status: study.status }).from(study)
      .where(and(identity(study), window(study.startedAt))).orderBy(desc(study.lastHeartbeatAt), desc(study.id)).limit(LIMIT + 1),
    db.select({ id: exams.id, at: exams.createdAt, course: exams.examType, correct: exams.score, total: exams.total, calc: exams.calcOnly }).from(exams)
      .where(and(identity(exams), window(exams.createdAt))).orderBy(desc(exams.createdAt), desc(exams.id)).limit(LIMIT + 1),
    db.select({ id: diagnostics.id, at: diagnostics.completedAt, course: diagnostics.courseKey, correct: diagnostics.correct, total: diagnostics.total }).from(diagnostics)
      .where(and(identity(diagnostics), window(diagnostics.completedAt))).orderBy(desc(diagnostics.completedAt), desc(diagnostics.id)).limit(LIMIT + 1),
    db.select({ group: sql<string>`coalesce(${attempts.sessionId}, concat('legacy:', ${attempts.id}))`.as("run_key"), at: sql<Date>`max(${attempts.createdAt})`.as("observed_at"), course: attempts.examType, mode: attempts.quizMode, total: sql<number>`count(*)`, correct: sql<number>`sum(case when ${attempts.correct} = 'yes' then 1 else 0 end)` }).from(attempts)
      .where(and(identity(attempts), window(attempts.createdAt), or(isNull(attempts.quizMode), sql`${attempts.quizMode} <> 'mock'`)))
      .groupBy(sql`coalesce(${attempts.sessionId}, concat('legacy:', ${attempts.id}))`, attempts.examType, attempts.quizMode)
      .orderBy(sql`observed_at desc`, sql`run_key asc`, attempts.examType, attempts.quizMode).limit(LIMIT + 1),
    db.select({ id: events.id, at: events.occurredAt, event: events.eventName, course: events.productKey, metadata: events.metadata }).from(events)
      .where(and(gameIdentity, inArray(events.eventName, ["game_answered", "game_round_completed"]), window(events.occurredAt)))
      .orderBy(desc(events.occurredAt), desc(events.id)).limit(LIMIT + 1),
  ]);
  const items: LearnerActivityItem[] = [];
  for (const row of log.slice(0, LIMIT)) {
    const method = row.event === "login" ? signInMethod(row.metadata) : null;
    if (row.event === "login" && !method) continue;
    items.push({ key: `event:${row.id}`, at: row.at, kind: method ? "signin" : "tutor", label: method ? "Signed in" : "AI tutor session saved", course: method ? null : row.course, detail: method ?? "Saved session only; conversation content is not shown" });
  }
  for (const row of sessions.slice(0, LIMIT)) items.push({ key: `study:${row.id}`, at: row.at, kind: "study", label: "Recorded study activity", course: row.course,
    activeSeconds: Math.max(0, Math.min(row.seconds, Math.floor((Math.min(row.at.getTime(), until.getTime()) - row.startedAt.getTime()) / 1000))),
    detail: `${row.type.replaceAll("_", " ")} · study recorder (non-assessment) ${row.status}; not course completion` });
  for (const row of results.slice(0, LIMIT)) items.push({ key: `result:${row.id}`, at: row.at, kind: row.calc === "yes" ? "math" : "mock", label: row.calc === "yes" ? "Math practice" : "Mock exam", course: row.course, correct: row.correct, total: row.total, detail: "Canonical saved result; timing status unavailable in historical result rows. Not a certification exam. Timestamp is when saved; historical interaction detail is unavailable." });
  for (const row of baselines.slice(0, LIMIT)) items.push({ key: `diagnostic:${row.id}`, at: row.at, kind: "diagnostic", label: "Diagnostic completed", course: row.course, correct: row.correct, total: row.total, detail: "Server-scored baseline" });
  for (const [index, row] of practice.slice(0, LIMIT).entries()) items.push({ key: `practice:${index}`, at: new Date(row.at), kind: "practice", label: "Practice activity", course: row.course, correct: Number(row.correct), total: Number(row.total), detail: `${["standard", "quick10", "missed", "qotd", "adaptive"].includes(row.mode ?? "") ? row.mode : "practice"} · recorded answers, not necessarily a completed quiz` });
  for (const row of games.slice(0, LIMIT)) {
    let mode: string | null = null;
    try { const metadata = JSON.parse(row.metadata ?? "null"); mode = typeof metadata?.mode === "string" ? metadata.mode : null; } catch { /* malformed metadata stays undisclosed */ }
    const completed = row.event === "game_round_completed";
    items.push({ key: `game:${row.id}`, at: row.at, kind: "game", label: completed ? "Interactive game round completed" : "Interactive game answer", course: row.course, detail: `${mode ?? "interactive game"} · server-verified activity; correctness is not stored` });
  }
  return finalizeLearnerFeed(items, [log, sessions, results, baselines, practice, games].some(rows => rows.length > LIMIT), since, until);
}

type CohortBucket = { practiceRuns: number; mockExams: number; tutorSessions: number };
const emptyCohortBucket = (): CohortBucket => ({ practiceRuns: 0, mockExams: 0, tutorSessions: 0 });
function identityKey(row: { userId?: number | null; studentEmail?: string | null }): string | null {
  if (row.userId !== null && row.userId !== undefined) return `user:${row.userId}`;
  if (row.studentEmail?.trim()) return `email:${normalize(row.studentEmail)}`;
  return null;
}
function selectedIdentityKey(selection: LearnerSelection): string { return "userId" in selection ? `user:${selection.userId}` : `email:${normalize(selection.email)}`; }

export async function readLearnerCohortComparison(selection: LearnerSelection, days: 7 | 30): Promise<LearnerCohortComparison> {
  const db = await database();
  const until = new Date();
  const since = new Date(until.getTime() - days * 86400000);
  const window = (column: typeof study.startedAt | typeof exams.createdAt | typeof attempts.createdAt | typeof events.occurredAt) => and(gte(column, since), lte(column, until));
  const [practice, saved, sessions, tutor] = await Promise.all([
    db.select({ userId: attempts.userId, studentEmail: attempts.studentEmail, sessionId: attempts.sessionId }).from(attempts)
      .where(and(window(attempts.createdAt), or(isNull(attempts.quizMode), sql`${attempts.quizMode} <> 'mock'`))).limit(10001),
    db.select({ userId: exams.userId, studentEmail: exams.studentEmail, calcOnly: exams.calcOnly }).from(exams)
      .where(window(exams.createdAt)).limit(10001),
    db.select({ userId: study.userId, studentEmail: study.studentEmail }).from(study)
      .where(window(study.startedAt)).limit(10001),
    db.select({ userId: events.userId }).from(events)
      .where(and(window(events.occurredAt), eq(events.eventName, "ai_tutor_session_saved"))).limit(10001),
  ]);
  const buckets = new Map<string, CohortBucket>();
  const practiceRuns = new Map<string, Set<string>>();
  const bucket = (key: string) => { const existing = buckets.get(key); if (existing) return existing; const created = emptyCohortBucket(); buckets.set(key, created); return created; };
  for (const row of practice) {
    const key = identityKey(row); if (!key) continue;
    const runs = practiceRuns.get(key) ?? new Set<string>();
    runs.add(row.sessionId ?? `legacy:${row.userId ?? row.studentEmail}:${runs.size}`);
    practiceRuns.set(key, runs); bucket(key).practiceRuns = runs.size;
  }
  for (const row of saved) { const key = identityKey(row); if (key && row.calcOnly !== "yes") bucket(key).mockExams += 1; }
  for (const row of sessions) { const key = identityKey(row); if (key) bucket(key); }
  for (const row of tutor) { if (row.userId !== null) bucket(`user:${row.userId}`).tutorSessions += 1; }
  const selectedKey = selectedIdentityKey(selection);
  const comparison = [...buckets.entries()].filter(([key]) => key !== selectedKey).map(([, value]) => value);
  const cohortSize = comparison.length;
  const average = (field: keyof CohortBucket) => cohortSize ? Math.round(comparison.reduce((sum, item) => sum + item[field], 0) / cohortSize * 10) / 10 : 0;
  return { cohortSize, excludedSelectedLearner: buckets.has(selectedKey), scope: "identified learners with supported activity records", average: { practiceRuns: average("practiceRuns"), mockExams: average("mockExams"), tutorSessions: average("tutorSessions"), gameAnswers: null, gameRoundsCompleted: null } };
}

export type RecentLearnerRow = LearnerOption & {
  lastActiveAt: Date;
  questionsAnswered: number;
  mockExams: number;
  studySeconds: number;
  courses: string[];
};

type ActivityPart = { userId: number | null; email: string | null; at: Date; answers?: number; mocks?: number; seconds?: number; courses?: string | null };

/** Merge per-source rows into one row per learner (account first, else verified email). Pure for testing. */
export function mergeRecentLearners(rows: ActivityPart[], accounts: Map<number, { name: string | null; email: string | null }>, limit: number): { learners: RecentLearnerRow[]; total: number } {
  const merged = new Map<string, RecentLearnerRow>();
  for (const row of rows) {
    const email = row.email ? normalize(row.email) : null;
    const key = row.userId ? `user:${row.userId}` : email ? `email:${email}` : null;
    if (!key) continue;
    let entry = merged.get(key);
    if (!entry) {
      const account = row.userId ? accounts.get(row.userId) : undefined;
      entry = {
        key, selection: row.userId ? { userId: row.userId } : { email: email! },
        name: account?.name?.trim() || null, email: account?.email ?? email,
        lastActiveAt: row.at, questionsAnswered: 0, mockExams: 0, studySeconds: 0, courses: [],
      };
      merged.set(key, entry);
    }
    if (row.at > entry.lastActiveAt) entry.lastActiveAt = row.at;
    entry.questionsAnswered += Number(row.answers ?? 0);
    entry.mockExams += Number(row.mocks ?? 0);
    entry.studySeconds += Number(row.seconds ?? 0);
    for (const course of (row.courses ?? "").split(",").map(value => value.trim()).filter(Boolean))
      if (!entry.courses.includes(course)) entry.courses.push(course);
  }
  const sorted = [...merged.values()].sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime() || a.key.localeCompare(b.key));
  for (const entry of sorted) entry.courses.sort();
  return { learners: sorted.slice(0, limit), total: sorted.length };
}

/**
 * Everyone with recorded learning activity in the window, most recent first,
 * with simple totals, so the admin can browse without searching.
 */
export async function listRecentLearners(days: 7 | 30 | 90, limit = 300) {
  const db = await database();
  const since = new Date(Date.now() - days * 86400000);
  const email = (column: typeof attempts.studentEmail | typeof study.studentEmail | typeof exams.studentEmail) => sql<string | null>`lower(${column})`;
  const [answerRows, studyRows, mockRows] = await Promise.all([
    db.select({ userId: attempts.userId, email: email(attempts.studentEmail), at: sql<Date>`max(${attempts.createdAt})`, answers: sql<number>`count(*)`, courses: sql<string>`group_concat(distinct ${attempts.examType})` })
      .from(attempts).where(gte(attempts.createdAt, since)).groupBy(attempts.userId, sql`lower(${attempts.studentEmail})`).limit(20000),
    db.select({ userId: study.userId, email: email(study.studentEmail), at: sql<Date>`max(${study.lastHeartbeatAt})`, seconds: sql<number>`sum(${study.activeSeconds})`, courses: sql<string>`group_concat(distinct ${study.courseKey})` })
      .from(study).where(gte(study.startedAt, since)).groupBy(study.userId, sql`lower(${study.studentEmail})`).limit(20000),
    db.select({ userId: exams.userId, email: email(exams.studentEmail), at: sql<Date>`max(${exams.createdAt})`, mocks: sql<number>`count(*)`, courses: sql<string>`group_concat(distinct ${exams.examType})` })
      .from(exams).where(gte(exams.createdAt, since)).groupBy(exams.userId, sql`lower(${exams.studentEmail})`).limit(20000),
  ]);
  const rows: ActivityPart[] = [...answerRows, ...studyRows, ...mockRows].map(row => ({ ...row, at: new Date(row.at) }));
  const ids = [...new Set(rows.map(row => row.userId).filter((id): id is number => typeof id === "number"))];
  const accounts = new Map<number, { name: string | null; email: string | null }>();
  for (let index = 0; index < ids.length; index += 500) {
    const found = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, ids.slice(index, index + 500)));
    for (const account of found) accounts.set(account.id, { name: account.name, email: account.email });
  }
  return { ...mergeRecentLearners(rows, accounts, limit), since };
}
