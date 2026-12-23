import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getDb } from "./db";
import { dashboardRouter } from "./routers/dashboardRouter";
import { orgRouter } from "./routers/orgRouter";
import { MANAGER_READINESS_MODEL_VERSION, READINESS_MODEL_VERSION } from "./_core/readiness";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./teams/resolveManagerOrganization", () => ({
  resolveManagedOrganization: async () => ({ id: 7 }),
  managerEmailForContext: () => "manager@example.test",
}));

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
let sqlite: InstanceType<typeof DatabaseSync>;
const learner = "learner@example.test";
const context = { studentEmail: learner, user: null } as TrpcContext;

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
    CREATE TABLE organizations(id INTEGER, tier TEXT, province TEXT);
    INSERT INTO organizations VALUES (7, 'all-access', 'ontario');
    CREATE TABLE organization_members(id INTEGER, orgId INTEGER, email TEXT, courseKeys TEXT);
    INSERT INTO organization_members VALUES (12, 7, 'learner@example.test', '["oit"]');
    CREATE TABLE exam_dates (email TEXT, productKey TEXT, examDate TEXT);
    CREATE TABLE exam_outcomes (id INTEGER PRIMARY KEY, orgId INTEGER, memberEmail TEXT, courseKey TEXT,
      result TEXT, examDate TEXT, recordedBy TEXT, readinessScoreAtOutcome INTEGER, readinessModelVersion TEXT, recordedAt TEXT);
    CREATE TABLE questions (bankKey TEXT, questionNum INTEGER, topic TEXT, module TEXT, reviewStatus TEXT);
    INSERT INTO questions VALUES ('oit', 1, 'Flow', 'Flow', 'approved');
    CREATE TABLE question_attempts (id INTEGER PRIMARY KEY, userId INTEGER, studentEmail TEXT, examType TEXT,
      courseKey TEXT, bankKey TEXT, topic TEXT, questionId INTEGER, correct TEXT, createdAt TEXT, sessionId TEXT,
      quizMode TEXT, orgId INTEGER, organizationMemberId INTEGER);
    INSERT INTO question_attempts VALUES
      (1, NULL, 'learner@example.test', 'oit', NULL, NULL, 'Flow', 1, 'no', '2025-01-31 23:59:59.000', 'a', 'standard', 7, 12),
      (2, NULL, 'learner@example.test', 'oit', NULL, NULL, 'Flow', 1, 'yes', '2025-02-01 00:00:00.000', 'b', 'mock', 7, 12);
    CREATE TABLE exam_results(orgId INTEGER, organizationMemberId INTEGER, courseKey TEXT, calcOnly TEXT,
      score INTEGER, total INTEGER, createdAt TEXT);
    INSERT INTO exam_results VALUES
      (7, 12, 'oit', 'no', 100, 100, '2025-02-01 00:00:00.000'),
      (7, 13, 'oit', 'no', 100, 100, '2025-01-31 13:59:59.000');
  `);
  // Execute the routers' real Drizzle SQL. Use SQLite's local transaction
  // and supply defaults SQLite cannot parse in a MySQL VALUES list.
  const db = drizzle(async (statement, params) => {
    const sql = statement.replace(/ for update$/i, "").replace(/default(?=\))/gi, "CURRENT_TIMESTAMP").replace(/\bdefault\b/gi, "NULL");
    if (/^(insert|update)/i.test(sql)) {
      const result = sqlite.prepare(sql).run(...params);
      return { rows: [{ affectedRows: result.changes, insertId: result.lastInsertRowid }] };
    }
    return { rows: sqlite.prepare(sql).all(...params).map(row => Object.values(row)) };
  });
  const tx = async <T>(work: (session: typeof db) => Promise<T>) => {
    sqlite.exec("BEGIN");
    try {
      const value = await work(db);
      sqlite.exec("COMMIT");
      return value;
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
  };
  vi.mocked(getDb).mockResolvedValue(Object.assign(db, { transaction: tx }) as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
});
afterEach(() => { sqlite.close(); });

it("keeps reports separate by exam day and owner, and freezes the original evidence on correction", async () => {
  const dashboard = dashboardRouter.createCaller(context);
  const first = { courseKey: "oit", result: "failed" as const, examDate: "2025-02-01" };
  await dashboard.reportExamOutcome(first);
  const snapshot = sqlite.prepare("SELECT * FROM exam_outcomes").get();
  expect(snapshot).toMatchObject({ readinessModelVersion: READINESS_MODEL_VERSION, readinessScoreAtOutcome: 26 });
  await dashboard.reportExamOutcome({ ...first, result: "passed", examDate: "2025-03-15" });
  sqlite.exec("DELETE FROM question_attempts");
  await dashboard.reportExamOutcome({ ...first, result: "passed", editId: 1 });
  const results = await dashboard.myExamOutcome({ courseKey: "oit" });
  expect(results?.sittings).toMatchObject([
    { id: 2, result: "passed", readinessScoreAtOutcome: null },
    { id: 1, result: "passed", readinessScoreAtOutcome: 26 },
  ]);
  await expect(dashboard.reportExamOutcome({ ...first, editId: 2 })).rejects.toMatchObject({ code: "CONFLICT" });
  const other = dashboardRouter.createCaller({ ...context, studentEmail: "other@example.test" });
  await expect(other.reportExamOutcome({ ...first, editId: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
  await dashboard.reportExamOutcome({ ...first, editId: 1, examDate: "2025-01-01" });
  expect(sqlite.prepare("SELECT * FROM exam_outcomes WHERE id=1").get()).toMatchObject({ readinessScoreAtOutcome: null, readinessModelVersion: null });
});

it("bounds org-specific attempts and completed mock scores and omits unknown or no-show evidence", async () => {
  const org = orgRouter.createCaller({ ...context, studentEmail: "manager@example.test" });
  const first = { orgId: 7, courseKey: "oit", memberEmail: learner, result: "failed" as const };
  await org.recordExamOutcome({ ...first, examDate: "2025-02-01" });
  await org.recordExamOutcome(first);
  await org.recordExamOutcome({ ...first, result: "no_show", examDate: "2025-02-02" });
  expect(sqlite.prepare("SELECT * FROM exam_outcomes ORDER BY id").all()).toMatchObject([
    { readinessModelVersion: MANAGER_READINESS_MODEL_VERSION, readinessScoreAtOutcome: 10 },
    { readinessModelVersion: null, readinessScoreAtOutcome: null },
    { readinessModelVersion: null, readinessScoreAtOutcome: null },
  ]);
});

it("does not let an older sitting suppress the current dashboard prompt", async () => {
  const dashboard = dashboardRouter.createCaller(context);
  const booking = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const older = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  sqlite.prepare("INSERT INTO exam_dates VALUES (?, 'oit', ?)").run(learner, booking + " 12:00:00.000");
  await dashboard.reportExamOutcome({ courseKey: "oit", result: "failed", examDate: older });
  expect(await dashboard.pendingExamResult()).toMatchObject({ courseKey: "oit", examDate: booking });
  await dashboard.reportExamOutcome({ courseKey: "oit", result: "passed", examDate: booking });
  expect(await dashboard.pendingExamResult()).toBeNull();
});
