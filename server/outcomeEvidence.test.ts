import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { describe, expect, it } from "vitest";
import { calculateReadinessSnapshot, readAttemptAccuracy } from "./readinessSnapshot";
import { resolveSitting, sittingDay, sittingStart } from "./outcomeEvidence";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
const day = (value: string) => new Date(value + "T12:00:00Z");

describe("sitting evidence", () => {
  it("rejects impossible and future dates and excludes the entire UTC exam day", () => {
    expect(sittingDay.safeParse("2024-02-29").success).toBe(true);
    expect(sittingDay.safeParse("2025-02-29").success).toBe(false);
    expect(sittingDay.safeParse("2099-01-01").success).toBe(false);
    expect(sittingStart(day("2024-02-29")).toISOString()).toBe("2024-02-29T00:00:00.000Z");
  });

  it("distinguishes retakes, repeat submissions and explicit corrections within an owner scope", () => {
    const rows = [{ id: 1, examDate: day("2025-01-01") }, { id: 2, examDate: day("2025-02-01") }];
    expect(resolveSitting(rows, day("2025-03-01"))).toBeUndefined();
    expect(resolveSitting(rows, day("2025-01-01"))).toBe(rows[0]);
    expect(resolveSitting(rows, day("2025-01-02"), 1)).toBe(rows[0]);
    expect(() => resolveSitting(rows, day("2025-02-01"), 1)).toThrow(/already saved/);
    expect(() => resolveSitting(rows, day("2025-01-01"), 99)).toThrow(/no longer available/);
  });

  it("isolates identity, course and time across all learner queries, with lifetime first attempts", async () => {
    const sqlite = new DatabaseSync(":memory:");
    try {
      sqlite.exec(`
        CREATE TABLE questions (bankKey TEXT, questionNum INTEGER, topic TEXT, module TEXT, reviewStatus TEXT);
        INSERT INTO questions VALUES ('oit', 1, 'Dose', 'Dose', 'approved'), ('oit', 2, 'Flow', 'Flow', 'approved'),
          ('oit', 3, 'Tank', 'Tank', 'approved'), ('oit', 4, 'Hold', 'Hold', 'in_review');
        CREATE TABLE question_attempts (id INTEGER PRIMARY KEY, userId INTEGER, studentEmail TEXT, examType TEXT,
          courseKey TEXT, bankKey TEXT, topic TEXT, questionId INTEGER, correct TEXT, createdAt TEXT, sessionId TEXT, quizMode TEXT);
        INSERT INTO question_attempts VALUES
          (1, NULL, 'a@example.test', 'oit', NULL, NULL, 'Dose', 1, 'no', '2024-10-01 00:00:00.000', 'a', 'standard'),
          (2, NULL, 'a@example.test', 'oit', NULL, NULL, 'Dose', 1, 'yes', '2025-01-30 10:00:00.000', 'b', 'standard'),
          (3, NULL, 'b@example.test', 'oit', NULL, NULL, 'Flow', 2, 'yes', '2025-01-31 10:00:00.000', 'c', 'mock'),
          (4, NULL, 'a@example.test', 'oit-ww', NULL, NULL, 'Flow', 2, 'yes', '2025-01-31 10:00:00.000', 'd', 'mock'),
          (5, NULL, 'a@example.test', 'oit', NULL, NULL, 'Flow', 2, 'no', '2025-01-31 23:59:59.000', 'e', 'mock'),
          (6, NULL, 'a@example.test', 'oit', NULL, NULL, 'Flow', 2, 'yes', '2025-01-31 23:59:59.000', 'f', 'standard'),
          (7, NULL, 'a@example.test', 'oit', NULL, NULL, 'Tank', 3, 'yes', '2025-02-01 00:00:00.000', 'g', 'mock'),
          (8, NULL, 'a@example.test', 'oit', NULL, NULL, 'Tank', 3, 'yes', '2025-03-02 13:00:00.000', 'h', 'mock');
      `);
      const db = drizzle(async (sql, params) => ({
        rows: sqlite.prepare(sql).all(...params).map(row => Object.values(row)),
      })) as unknown as Parameters<typeof calculateReadinessSnapshot>[0];
      const input = { userId: null, email: "a@example.test", examType: "oit", now: sittingStart(day("2025-02-01")) };
      const snapshot = await calculateReadinessSnapshot(db, input);
      expect(snapshot).toMatchObject({ totalAttempts: 3, correctAttempts: 2, hasBankEvidence: true,
        breakdown: { recentAccuracy: 67, mockAccuracy: 0, topicCoverage: 67, recentBonus: true } });
      expect(await readAttemptAccuracy(db, input)).toEqual({
        first: { total: 1, correct: 0, percent: 0 }, repeat: { total: 2, correct: 2, percent: 100 },
      });
      const earlier = { ...input, now: sittingStart(day("2024-09-01")) };
      expect(await calculateReadinessSnapshot(db, earlier)).toMatchObject({ hasData: false, breakdown: { recentBonus: false } });
      expect(await readAttemptAccuracy(db, earlier)).toMatchObject({ first: { percent: null }, repeat: { percent: null } });
    } finally {
      sqlite.close();
    }
  });
});
