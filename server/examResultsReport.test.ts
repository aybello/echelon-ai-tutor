import { describe, expect, it } from "vitest";
import { parseFeedbackComment, summarizeExamResults, type ReportOutcome } from "./examResultsReport";

const day = (d: number) => new Date(Date.UTC(2026, 11, d, 12));
const outcome = (email: string, courseKey: string, result: ReportOutcome["result"], recordedAt: Date, extra: Partial<ReportOutcome> = {}): ReportOutcome =>
  ({ memberEmail: email, courseKey, result, orgId: 0, readinessScoreAtOutcome: null, recordedAt, ...extra });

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

  it("measures follow-up emails sent and answered", () => {
    const report = summarizeExamResults({
      outcomes: [outcome("a@x.test", "class1-water", "passed", day(9))],
      examDates: [
        { email: "a@x.test", productKey: "class1-water", examDate: day(5), remindersSent: "[30,14,7,1,-1]" },
        { email: "b@x.test", productKey: "class1-water", examDate: day(2), remindersSent: "[1,-1,-7]" },
        { email: "c@x.test", productKey: "oit", examDate: day(1), remindersSent: "[7,1]" },
        { email: "d@x.test", productKey: "oit", examDate: day(1), remindersSent: "broken" },
      ],
      feedback: [],
    });
    expect(report.followUp).toEqual({ pastExamDates: 4, firstEmailsSent: 2, remindersSent: 1, answered: 1, responseRate: 50 });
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
