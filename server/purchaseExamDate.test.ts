import type { InsertExamDate } from "../drizzle/schema";
import { describe, expect, it, vi } from "vitest";
import { MAX_EXAM_DATE_DAYS_AHEAD, savePurchaseExamDate, validateNewExamDate } from "./purchaseExamDate";

const identity = { user: null, studentEmail: "learner@example.com" };
const NOW = new Date("2026-10-10T15:00:00.000Z");

function dateOffset(days: number): string {
  return new Date(NOW.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

describe("validateNewExamDate", () => {
  it("accepts a date a few weeks ahead", () => {
    expect(validateNewExamDate(dateOffset(30), NOW)).toEqual({ ok: true, date: dateOffset(30) });
  });

  it("accepts today so a learner sitting an exam this week is not rejected", () => {
    expect(validateNewExamDate(dateOffset(0), NOW).ok).toBe(true);
  });

  it("accepts yesterday to absorb the local versus UTC date gap", () => {
    expect(validateNewExamDate(dateOffset(-1), NOW).ok).toBe(true);
  });

  it("rejects a date that has clearly passed", () => {
    const result = validateNewExamDate(dateOffset(-5), NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/passed/i);
  });

  it("rejects a date beyond the two year window", () => {
    const result = validateNewExamDate(dateOffset(MAX_EXAM_DATE_DAYS_AHEAD + 5), NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/far/i);
  });

  it("rejects an impossible calendar date instead of rolling it forward", () => {
    expect(validateNewExamDate("2026-02-30", NOW).ok).toBe(false);
  });

  it("rejects text that is not a date", () => {
    expect(validateNewExamDate("next week", NOW).ok).toBe(false);
  });
});

/** Model the unique email/product index. No duplicate write may replace a date. */
function fakeDb(opts: { purchase?: Record<string, unknown> | null; existingDate?: Date | null }) {
  let date = opts.existingDate;
  const insertDate = vi.fn(async (value: InsertExamDate) => {
    if (date) throw { cause: { code: "ER_DUP_ENTRY" } };
    date = value.examDate;
  });
  const db = {
    transaction: async (work: (tx: any) => Promise<unknown>) => work(db),
    select: () => ({ from: () => ({ where: () => ({ limit: () => {
      const rows = opts.purchase ? [opts.purchase] : [];
      return Object.assign(Promise.resolve(rows), { for: () => Promise.resolve(rows) });
    } }) }) }),
    insert: () => ({ values: insertDate }),
  };
  return { db: db as any, insertDate, savedDate: () => date };
}

const activePurchase = {
  email: "Learner@Example.com",
  productKey: "oit",
  status: "active",
  refundedAt: null,
};

describe("savePurchaseExamDate", () => {
  it("saves a new date for an active purchase and keys it to the normalised email", async () => {
    const { db, insertDate } = fakeDb({ purchase: activePurchase });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("saved");
    expect(insertDate).toHaveBeenCalledWith({
      email: "learner@example.com", productKey: "oit", courseKey: "oit",
      examDate: new Date(dateOffset(40) + "T12:00:00Z"), remindersSent: "[]",
    });
  });

  it("returns the productKey it saved against so analytics can attribute it", async () => {
    const { db } = fakeDb({ purchase: activePurchase });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result).toMatchObject({ status: "saved", productKey: "oit" });
  });

  it("never overwrites a date already on file", async () => {
    const existingDate = new Date("2026-12-01T12:00:00.000Z");
    const { db, savedDate } = fakeDb({ purchase: activePurchase, existingDate });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result).toEqual({ status: "already_set" });
    expect(savedDate()).toBe(existingDate);
  });

  it("creates at most one date when two tabs submit together", async () => {
    const { db, savedDate } = fakeDb({ purchase: activePurchase });
    const results = await Promise.all([30, 40].map(days =>
      savePurchaseExamDate(db, { identity, sessionId: "cs_test_concurrent", examDate: dateOffset(days) }, NOW)));
    expect(results.map(result => result.status).sort()).toEqual(["already_set", "saved"]);
    const saved = results.find(result => result.status === "saved");
    expect(savedDate()?.toISOString().slice(0, 10)).toBe(saved?.examDate);
  });

  it("does not mistake a storage failure for an existing date", async () => {
    const { db, insertDate } = fakeDb({ purchase: activePurchase });
    insertDate.mockRejectedValueOnce(new Error("write unavailable"));
    await expect(savePurchaseExamDate(db, { identity, sessionId: "cs_test_failed", examDate: dateOffset(40) }, NOW))
      .rejects.toThrow("write unavailable");
  });

  it("rejects an invalid date before touching the database", async () => {
    const { db, insertDate } = fakeDb({ purchase: activePurchase });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(-30) }, NOW);
    expect(result.status).toBe("invalid_date");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("does nothing when the session id matches no purchase", async () => {
    const { db, insertDate } = fakeDb({ purchase: null });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_unknown1", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it.each([null, "other@example.com"])("hides existing dates from a non-owner (%s)", async studentEmail => {
    const { db, insertDate } = fakeDb({ purchase: activePurchase, existingDate: NOW });
    const result = await savePurchaseExamDate(db, {
      identity: { user: null, studentEmail }, sessionId: "cs_test_purchase", examDate: dateOffset(5),
    }, NOW);
    expect(result).toEqual({ status: "purchase_not_found" });
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("refuses an elapsed purchase even while the status still says active", async () => {
    const { db, insertDate } = fakeDb({ purchase: { ...activePurchase, accessExpiresAt: NOW } });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_test_purchase", examDate: dateOffset(5) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("refuses a refunded purchase", async () => {
    const { db, insertDate } = fakeDb({ purchase: { ...activePurchase, refundedAt: new Date("2026-10-09T00:00:00Z") } });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("refuses a purchase that is not active", async () => {
    const { db, insertDate } = fakeDb({ purchase: { ...activePurchase, status: "disputed" } });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("refuses automated test purchases so synthetic rows never create reminders", async () => {
    const { db, insertDate } = fakeDb({ purchase: { ...activePurchase, email: "reliability-1@echelon.test" } });
    const result = await savePurchaseExamDate(db, { identity: { user: null, studentEmail: "reliability-1@echelon.test" }, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });

  it("does nothing for a product with no exam course", async () => {
    const { db, insertDate } = fakeDb({ purchase: { ...activePurchase, productKey: "not-a-real-course" } });
    const result = await savePurchaseExamDate(db, { identity, sessionId: "cs_live_abc12345", examDate: dateOffset(40) }, NOW);
    expect(result.status).toBe("purchase_not_found");
    expect(insertDate).not.toHaveBeenCalled();
  });
});
