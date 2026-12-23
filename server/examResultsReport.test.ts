import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { describe, expect, it, vi } from "vitest";
import { READINESS_MODEL_VERSION } from "./_core/readiness";
import { getDb } from "./db";
import { examEmailWorkKey } from "./examFollowupLedger";
import { examOutcomeKpis, parseFeedbackComment, readExamResultsReport, summarizeExamResults, type ReportOutcome } from "./examResultsReport";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const day = (d: number) => new Date(Date.UTC(2026, 11, d, 12));
const outcome = (email: string, courseKey: string, result: ReportOutcome["result"], recordedAt: Date, extra: Partial<ReportOutcome> = {}): ReportOutcome =>
  ({ memberEmail: email, courseKey, result, orgId: 0, readinessScoreAtOutcome: null, recordedAt, examDate: recordedAt, readinessModelVersion: READINESS_MODEL_VERSION, ...extra });

describe("exam results report", () => {
  it("counts each learner once per course by their latest result and leaves no-shows out of the rate", () => {
    const report = summarizeExamResults({
      outcomes: [
        outcome("a@x.test", "class1-water", "failed", day(1), { readinessScoreAtOutcome: 55 }),
        outcome("A@x.test", "class1-water", "passed", day(5), { readinessScoreAtOutcome: 82 }),
        outcome("b@x.test", "class1-water", "failed", day(3), { readinessScoreAtOutcome: 60 }),
        outcome("c@x.test", "class1-water", "no_show", day(3)),
        outcome("d@x.test", "oit", "passed", day(4), { orgId: 7 }),
      ],
      examDates: [],
      feedback: [],
    });
    expect(report.totals).toMatchObject({ passed: 2, failed: 1, noShow: 1, recorded: 4, selfReported: 3, managerRecorded: 1 });
    expect(report.totals.passRate).toBe(66.7);
    const class1 = report.byCourse.find(row => row.courseKey === "class1-water")!;
    expect(class1).toMatchObject({ passed: 1, failed: 1, noShow: 1, passRate: 50, avgReadinessPassed: 82, avgReadinessFailed: 60 });
  });

  it("keeps retakes by sitting date and separates old scores, manager models and dates without replies", () => {
    const report = summarizeExamResults({
      outcomes: [
        outcome("a@x.test", "oit", "passed", day(5), { readinessScoreAtOutcome: 80 }),
        outcome("a@x.test", "oit", "failed", day(7), { examDate: day(1), readinessScoreAtOutcome: 40 }),
        outcome("b@x.test", "oit", "passed", day(4), { readinessScoreAtOutcome: 90, readinessModelVersion: "estimated-readiness-v1" }),
        outcome("c@x.test", "oit", "passed", day(5), { readinessScoreAtOutcome: 10, orgId: 7 }),
      ],
      examDates: [{ email: "a@x.test", productKey: "oit", examDate: day(2) }],
      completedFollowupKeys: new Set([examEmailWorkKey("a@x.test", "oit", day(2), -1)]),
      feedback: [],
    });
    expect(report.byCourse[0]).toMatchObject({ passed: 3, failed: 0, avgReadinessPassed: 80 });
    expect(report.followUp.answered).toBe(0);
  });

  it("keeps the headline pass rate independent of model version and missing estimates", () => {
    const rows = [
      outcome("a@x.test", "oit", "passed", day(5), { readinessScoreAtOutcome: 81 }),
      outcome("a@x.test", "oit", "failed", day(6), { examDate: day(1), readinessScoreAtOutcome: 36 }),
      outcome("b@x.test", "oit", "failed", day(5), { readinessScoreAtOutcome: 75, readinessModelVersion: "legacy" }),
      outcome("c@x.test", "oit", "failed", day(5), { orgId: 7, readinessScoreAtOutcome: 60 }),
      outcome("d@x.test", "oit", "no_show", day(5)),
    ];
    expect(examOutcomeKpis(rows)).toEqual({
      passed: 1, failed: 2, noShow: 1, passRate: 33.3, averageReadinessPassed: 81, averageReadinessFailed: null,
    });
  });

  it("measures follow-up emails sent and answered", () => {
    const report = summarizeExamResults({
      outcomes: [outcome("a@x.test", "class1-water", "passed", day(9), { examDate: day(5) })],
      examDates: [
        { email: "a@x.test", productKey: "class1-water", examDate: day(5) },
        { email: "b@x.test", productKey: "class1-water", examDate: day(2) },
        { email: "c@x.test", productKey: "oit", examDate: day(1) },
        { email: "d@x.test", productKey: "oit", examDate: day(1) },
      ],
      completedFollowupKeys: new Set([
        examEmailWorkKey("a@x.test", "class1-water", day(5), -1),
        examEmailWorkKey("b@x.test", "class1-water", day(2), -1),
        examEmailWorkKey("b@x.test", "class1-water", day(2), -7),
      ]),
      feedback: [],
    });
    expect(report.followUp).toEqual({ pastExamDates: 4, firstEmailsSent: 2, remindersSent: 1, answered: 1, responseRate: 50 });
  });

  it("counts a single catch-up request once across course aliases and ignores other dates and courses", () => {
    const report = summarizeExamResults({
      outcomes: [outcome("a@x.test", "class1-water", "passed", day(9), { examDate: day(1) })],
      examDates: [
        { email: " A@x.test ", productKey: " CLASS1 ", examDate: day(1) },
        { email: "a@x.test", productKey: "class1-water", examDate: day(1) },
      ],
      completedFollowupKeys: new Set([
        examEmailWorkKey("a@x.test", "class1-water", day(1), -7),
        examEmailWorkKey("a@x.test", "class1-water", day(2), -1),
        examEmailWorkKey("a@x.test", "class1-ww", day(1), -1),
      ]),
      feedback: [],
    });
    expect(report.followUp).toMatchObject({ firstEmailsSent: 1, remindersSent: 0, answered: 1, responseRate: 100 });
  });

  it("reads only completed sends even when both missed windows were retired or a history write was interrupted", async () => {
    // Execute the real Drizzle predicates against an isolated, in-memory database.
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
    const sqlite = new DatabaseSync(":memory:");
    try {
      sqlite.exec(`
        CREATE TABLE exam_dates (email TEXT, productKey TEXT, examDate TEXT, remindersSent TEXT);
        CREATE TABLE exam_outcomes (memberEmail TEXT, courseKey TEXT, result TEXT, orgId INTEGER, readinessScoreAtOutcome INTEGER, recordedAt TEXT, examDate TEXT, readinessModelVersion TEXT);
        CREATE TABLE user_feedback (email TEXT, examType TEXT, rating INTEGER, comment TEXT, createdAt TEXT, feedbackType TEXT);
        CREATE TABLE scheduled_work (workKey TEXT PRIMARY KEY, status TEXT);
        INSERT INTO exam_outcomes VALUES ('catchup@x.test', 'oit', 'passed', 0, NULL, '2020-02-02 12:00:00', '2020-01-01 12:00:00', NULL),
                                         ('uncertain@x.test', 'oit', 'failed', 0, NULL, '2020-02-02 12:00:00', '2020-01-01 12:00:00', NULL);
      `);
      const date = new Date("2020-01-01T12:00:00Z");
      const add = (email: string, history: string, first?: string, week?: string) => {
        sqlite.prepare("INSERT INTO exam_dates VALUES (?, 'oit', '2020-01-01 12:00:00', ?)").run(email, history);
        const receipt = sqlite.prepare("INSERT INTO scheduled_work VALUES (?, ?)");
        if (first) receipt.run(examEmailWorkKey(email, "oit", date, -1), first);
        if (week) receipt.run(examEmailWorkKey(email, "oit", date, -7), week);
      };
      add("catchup@x.test", "[-1,-7]", undefined, "completed");
      add("both@x.test", "[-1,-7]", "completed", "completed");
      add("interrupted@x.test", "[]", "completed", "failed");
      add("uncertain@x.test", "[-1,-7]", "uncertain", "pending");
      add("missing@x.test", "[-1,-7]");
      add("owner@x.test", "[-1,-7]", "completed", "completed");
      const db = drizzle(async (sql, params) => ({
        rows: sqlite.prepare(sql).all(...params).map(row => Object.values(row)),
      }));
      vi.mocked(getDb).mockResolvedValueOnce(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
      const report = await readExamResultsReport(0, "owner@x.test");
      expect(report.followUp).toEqual({ pastExamDates: 5, firstEmailsSent: 3, remindersSent: 1, answered: 1, responseRate: 33.3 });
    } finally {
      sqlite.close();
    }
  });

  it("summarizes ratings and splits the result tag from the comment", () => {
    const report = summarizeExamResults({
      outcomes: [], examDates: [],
      feedback: [
        { email: "a@x.test", examType: "class1-water", rating: 5, comment: "[Passed] Math section was spot on", createdAt: day(6) },
        { email: "b@x.test", examType: "oit", rating: 2, comment: "[Did not pass]", createdAt: day(7) },
      ],
    });
    expect(report.feedback.averageRating).toBe(3.5);
    expect(report.feedback.ratingCounts).toEqual({ 1: 0, 2: 1, 3: 0, 4: 0, 5: 1 });
    expect(report.feedback.recent[0]).toMatchObject({ date: "2026-12-07", result: "failed", comment: "" });
    expect(report.feedback.recent[1]).toMatchObject({ result: "passed", comment: "Math section was spot on" });
  });

  it("reads comments without a result tag", () => {
    expect(parseFeedbackComment("plain")).toEqual({ result: null, text: "plain" });
    expect(parseFeedbackComment(null)).toEqual({ result: null, text: "" });
  });
});
