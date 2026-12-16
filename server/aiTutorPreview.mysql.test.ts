import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { hashAnalyticsEmail } from "./analytics";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
import { enforceAiTutorDailyQuota, releaseAiTutorReservation, recordAiTutorUsage } from "./_core/aiTutorPolicy";

const enabled = process.env.TUTOR_PREVIEW_MYSQL_TEST === "1";
const suite = describe.skipIf(!enabled);
const run = randomUUID();
let pool: mysql.Pool;
const emails: string[] = [];
function learner(label: string) {
  const email = `${label}-${run}@echelon.test`;
  emails.push(email);
  return { userId: null, email };
}
function preview(examType: string) {
  return { limit: 10, window: "lifetime" as const, scopeExamType: examType, usage: { examType, productKey: null } };
}
function signedSuite(examType: string) {
  return { ...preview(examType), ledger: "signed-suite-free" as const };
}
const paidUsage = { examType: "class1-water", productKey: "class1-water" };
async function seedPaid(email: string, total: number) {
  const hash = hashAnalyticsEmail(email);
  await pool.query("INSERT INTO product_analytics_events(eventName,emailHash,examType) VALUES ?", [
    Array.from({ length: total }, () => ["ai_tutor_message", hash, paidUsage.examType]),
  ]);
}

beforeAll(async () => {
  if (!enabled) return;
  // The process-level test safety guard independently restricts every connection.
  if (process.env.DATABASE_URL !== "mysql://root:root@127.0.0.1:3306/echelon_ci") throw new Error("Pinned disposable fixture required");
  pool = mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 12 });
  await pool.query(`CREATE TABLE IF NOT EXISTS product_analytics_events (
    id INT AUTO_INCREMENT PRIMARY KEY, eventName VARCHAR(64) NOT NULL,
    occurredAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, userId VARCHAR(64),
    emailHash VARCHAR(64), anonymousHash VARCHAR(64), examType VARCHAR(64),
    productKey VARCHAR(64), orgId INT, metadata TEXT)`);
  mocks.getDb.mockResolvedValue(drizzle(pool));
});
afterAll(async () => {
  if (!pool) return;
  for (const email of emails) await pool.query("DELETE FROM product_analytics_events WHERE emailHash=?", [hashAnalyticsEmail(email)]);
  await pool.end();
});

suite("free tutor preview uses real committed MySQL reservations", () => {
  it("admits exactly ten concurrent replies for a course, with independent allowance on another course", async () => {
    const identity = learner("concurrent");
    const results = await Promise.allSettled(Array.from({ length: 16 }, () => enforceAiTutorDailyQuota(identity, preview("class1-water"))));
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(10);
    for (const result of results.filter(r => r.status === "rejected")) expect((result as PromiseRejectedResult).reason).toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(enforceAiTutorDailyQuota(identity, preview("us-class1-water"))).resolves.toHaveProperty("eventId");
    // Midnight cannot renew the one-time allowance.
    await pool.query("UPDATE product_analytics_events SET occurredAt=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY) WHERE emailHash=?", [hashAnalyticsEmail(identity.email)]);
    await expect(enforceAiTutorDailyQuota(identity, preview("class1-water"))).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("keeps paid usage daily and global across courses, with exactly 100 replies", async () => {
    const identity = learner("paid");
    const hash = hashAnalyticsEmail(identity.email);
    for (let i = 0; i < 99; i++) await pool.query("INSERT INTO product_analytics_events(eventName,emailHash,examType) VALUES ('ai_tutor_message',?,?)", [hash, i % 2 ? "class1-water" : "us-class1-water"]);
    // Previous-day messages do not count against the paid daily quota.
    await pool.query("INSERT INTO product_analytics_events(eventName,emailHash,examType,occurredAt) VALUES ('ai_tutor_message',?,'class1-water',DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY))", [hash]);
    await expect(enforceAiTutorDailyQuota(identity, { usage: { examType: "oit", productKey: null } })).resolves.toHaveProperty("eventId");
    await expect(enforceAiTutorDailyQuota(identity, { usage: { examType: "class1-water", productKey: null } })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  for (const completed of [false, true]) {
    it(`admits paid turn 100 after a ${completed ? "completed" : "pending"} signed-suite turn`, async () => {
      const identity = learner(completed ? "suite-completed" : "suite-pending");
      const options = signedSuite("machinist-429a");
      const usage = { ...options.usage, extra: { quotaLedger: "other", freePreview: false, questionRef: "fixture" } };
      await seedPaid(identity.email, 99);
      const free = await enforceAiTutorDailyQuota(identity, { ...options, usage });
      if (completed) await recordAiTutorUsage(free, usage);
      // Exercise the blocked paid turn before inspecting the row's representation.
      await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).resolves.toHaveProperty("eventId");
      await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT eventName,metadata FROM product_analytics_events WHERE id=?", [free.eventId]);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.eventName).toBe("ai_tutor_message");
      expect(JSON.parse(rows[0]!.metadata)).toMatchObject({ quotaLedger: "signed-suite-free", freePreview: true, reserved: !completed, questionRef: "fixture" });
    });
  }

  it("keeps the ten lifetime slots per signed course available after paid turn 100", async () => {
    const identity = learner("paid-before-suite");
    const options = signedSuite("machinist-429a");
    await seedPaid(identity.email, 99);
    // Extra metadata cannot move the paid turn into the suite at either write.
    const usage = { ...paidUsage, extra: { quotaLedger: "signed-suite-free" } };
    const paid = await enforceAiTutorDailyQuota(identity, { usage });
    await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await recordAiTutorUsage(paid, usage);
    await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    const completedIds: number[] = [];
    for (let i = 0; i < 9; i++) {
      const free = await enforceAiTutorDailyQuota(identity, options);
      await recordAiTutorUsage(free, options.usage);
      completedIds.push(free.eventId);
    }
    await pool.query("UPDATE product_analytics_events SET occurredAt=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY) WHERE emailHash=? AND id IN (?)", [hashAnalyticsEmail(identity.email), completedIds]);
    const pending = await enforceAiTutorDailyQuota(identity, options);
    await expect(enforceAiTutorDailyQuota(identity, options)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(enforceAiTutorDailyQuota(identity, signedSuite("second-suite"))).resolves.toHaveProperty("eventId");
    await releaseAiTutorReservation(pending);
    await expect(enforceAiTutorDailyQuota(identity, options)).resolves.toHaveProperty("eventId");
    await expect(enforceAiTutorDailyQuota(identity, options)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("still counts stored legacy preview rows toward both the legacy preview and paid quotas", async () => {
    const identity = learner("historical-preview");
    const hash = hashAnalyticsEmail(identity.email);
    const options = preview("us-class1-water");
    // 99 daily rows, but only nine legacy previews. Malformed text, SQL NULL
    // and JSON null all count today without consuming a lifetime preview.
    await seedPaid(identity.email, 87);
    const historicMetadata = [
      "{broken", null, "null",
      ...Array.from({ length: 9 }, () => JSON.stringify({ freePreview: true, reserved: false })),
    ];
    await pool.query("INSERT INTO product_analytics_events(eventName,emailHash,examType,metadata) VALUES ?", [
      historicMetadata.map(metadata => ["ai_tutor_message", hash, options.scopeExamType, metadata]),
    ]);
    const usage = { ...options.usage, extra: { quotaLedger: "signed-suite-free" } };
    const last = await enforceAiTutorDailyQuota(identity, { ...options, usage });
    await expect(enforceAiTutorDailyQuota(identity, options)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });

    const signed = signedSuite(options.scopeExamType);
    const completed = await enforceAiTutorDailyQuota(identity, signed);
    await recordAiTutorUsage(completed, signed.usage);
    for (let i = 1; i < 10; i++) await enforceAiTutorDailyQuota(identity, signed);
    // Refunding the pending legacy turn reopens its slot despite both pending
    // and completed suite turns for this identity in this very same course.
    await releaseAiTutorReservation(last);
    await expect(enforceAiTutorDailyQuota(identity, signed)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    const replacement = await enforceAiTutorDailyQuota(identity, { ...options, usage });
    await recordAiTutorUsage(replacement, usage);
    await expect(enforceAiTutorDailyQuota(identity, options)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(enforceAiTutorDailyQuota(identity, { usage: paidUsage })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });

  it("returns a failed reply's slot and finalizes the successful reservation without adding a second charge", async () => {
    const identity = learner("refund");
    const options = preview("us-class1-water");
    const reservation = await enforceAiTutorDailyQuota(identity, options);
    await recordAiTutorUsage(reservation, options.usage);
    let [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM product_analytics_events WHERE emailHash=?", [hashAnalyticsEmail(identity.email)]);
    expect(rows).toHaveLength(1);
    expect(JSON.parse(rows[0].metadata).reserved).toBe(false);
    await releaseAiTutorReservation(reservation);
    [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM product_analytics_events WHERE emailHash=?", [hashAnalyticsEmail(identity.email)]);
    expect(rows).toHaveLength(0);
    await expect(enforceAiTutorDailyQuota(identity, options)).resolves.toHaveProperty("eventId");
  });

  it("never charges paid messages to the lifetime free allowance, and preserves the free marker at completion", async () => {
    const identity = learner("paid-then-free");
    const usage = { examType: "us-class1-water", productKey: "us-class1-water" };
    for (let i = 0; i < 10; i++) {
      const paid = await enforceAiTutorDailyQuota(identity, { usage });
      await recordAiTutorUsage(paid, usage);
    }
    for (let i = 0; i < 10; i++) {
      const free = await enforceAiTutorDailyQuota(identity, preview(usage.examType));
      await recordAiTutorUsage(free, { ...usage, extra: { freePreview: false } });
    }
    await expect(enforceAiTutorDailyQuota(identity, preview(usage.examType))).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT eventName,metadata FROM product_analytics_events WHERE emailHash=?", [hashAnalyticsEmail(identity.email)]);
    expect(rows).toHaveLength(20);
    for (const row of rows) {
      expect(row.eventName).toBe("ai_tutor_message");
      expect(JSON.parse(row.metadata)).not.toHaveProperty("quotaLedger");
    }
    expect(rows.filter(row => JSON.parse(row.metadata).freePreview === true)).toHaveLength(10);
  });

  it("retries one failed reservation deletion so a provider error does not permanently consume message ten", async () => {
    const identity = learner("transient-delete");
    const options = preview("class1-water");
    for (let i = 0; i < 9; i++) {
      const reply = await enforceAiTutorDailyQuota(identity, options);
      await recordAiTutorUsage(reply, options.usage);
    }
    const failed = await enforceAiTutorDailyQuota(identity, options);
    const where = vi.fn().mockRejectedValue(new Error("synthetic transient DELETE failure"));
    mocks.getDb.mockResolvedValueOnce({ delete: () => ({ where }) });
    await releaseAiTutorReservation(failed);
    expect(where).toHaveBeenCalledOnce();
    // Crossing midnight must not be needed to recover a failed message.
    await pool.query("UPDATE product_analytics_events SET occurredAt=DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY) WHERE emailHash=?", [hashAnalyticsEmail(identity.email)]);
    await expect(enforceAiTutorDailyQuota(identity, options)).resolves.toHaveProperty("eventId");
    await expect(enforceAiTutorDailyQuota(identity, options)).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });
});
