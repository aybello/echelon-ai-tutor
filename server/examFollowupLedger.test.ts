import { drizzle } from "drizzle-orm/mysql-proxy";
import { describe, expect, it, vi } from "vitest";
import { examEmailWorkKey, readCompletedExamFollowupKeys } from "./examFollowupLedger";
import { workKey } from "./jobs/durableWork";
import type { Database } from "./stripe/eventLedger";

const examDate = new Date("2026-02-28T22:30:00-05:00");
const exam = { email: "learner@example.test", productKey: "class1-water", examDate };

describe("exam follow-up delivery receipts", () => {
  it.each([-7, -1, 1, 7, 14, 30])("uses the existing canonical delivery key for interval %i", interval => {
    expect(examEmailWorkKey(" Learner@Example.Test ", " CLASS1 ", examDate, interval))
      .toBe(workKey("exam-email", `learner@example.test:class1-water:2026-03-01:${interval}`));
  });

  it("rejects invalid identities for delivery and skips them in a report", async () => {
    const select = vi.fn();
    const db = { select } as unknown as Database;
    const invalid = [
      { ...exam, email: "bad" },
      { ...exam, productKey: "unknown-course" },
      { ...exam, examDate: new Date(NaN) },
    ];
    for (const row of invalid) {
      expect(() => examEmailWorkKey(row.email, row.productKey, row.examDate, -1)).toThrow();
    }
    expect(await readCompletedExamFollowupKeys(db, invalid)).toEqual(new Set());
    expect(select).not.toHaveBeenCalled();
  });

  it("queries both receipt keys once per normalized exam in bounded batches", async () => {
    const batches: string[][] = [];
    const db = drizzle(async (_sql, params) => {
      batches.push(params.filter(param => String(param).startsWith("exam-email:")));
      return { rows: [] };
    });
    const dates = Array.from({ length: 501 }, (_, i) => ({ ...exam, email: `learner${i}@example.test` }));
    await readCompletedExamFollowupKeys(db as unknown as Database, [
      ...dates, { ...dates[0], email: " LEARNER0@example.test ", productKey: "class1" },
    ]);
    expect(batches.map(batch => batch.length)).toEqual([500, 500, 2]);
    expect(new Set(batches.flat()).size).toBe(1002);
  });
});
