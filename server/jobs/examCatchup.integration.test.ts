import { randomUUID } from "node:crypto";
import mysql, { type Pool } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { eq, type SQL } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  abandonedCheckouts, emailOtpCodes, examDates, examOutcomes, organizationMembers,
  organizations, purchases, scheduledWork, subscriptions, trialEmails, userFeedback,
} from "../../drizzle/schema";
import type { Database } from "../stripe/eventLedger";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import { resolveEntitlementsByEmail } from "../_core/access";
import { examEmailWorkKey } from "../examFollowupLedger";
import { upsertExamDate } from "../examDateRecords";
import { workKey } from "./durableWork";
import { deliverReviewedExamCatchups, examCatchupDigest, readExamCatchups } from "./examCatchup";

const state = vi.hoisted(() => ({ db: null as Database | null, sendOtpEmail: vi.fn() }));
vi.mock("../db", () => ({ getDb: async () => state.db }));
vi.mock("../email", () => ({ sendOtpEmail: state.sendOtpEmail }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
const { emailOtpRouter } = await import("../routers/emailOtpRouter");

const suite = process.env.ECHELON_RUN_ISOLATED_INTEGRATION_TESTS === "true" ? describe : describe.skip;
const course = "class3-ww";
const day = 86_400_000;
const future = () => new Date(Date.now() + 90 * day);
const expired = () => new Date(Date.now() - 3 * day);
const examDate = () => new Date(new Date(Date.now() - 45 * day).toISOString().slice(0, 10));
const syntheticEmail = () => `followup-${randomUUID()}@echelon.test`;
let pool: Pool;
let db: Database;

async function seed(email: string, accessExpiresAt = future()) {
  await upsertExamDate(db, { email, productKey: course, date: examDate().toISOString().slice(0, 10),
    orgId: null, organizationMemberId: null });
  await db.insert(purchases).values({ email, productKey: course, productName: "Synthetic practice pass",
    amountCAD: 1, stripeSessionId: `cs_fixture_${randomUUID()}`, status: "active", accessExpiresAt });
  const [row] = await db.select().from(examDates).where(eq(examDates.email, email));
  return row;
}

/** Only intercept the await boundary. Queries, leases and state changes use real SQL. */
function changeAfterClaim(number: number, change: () => Promise<unknown>) {
  let claims = 0;
  const dialect = new MySqlDialect();
  const intercepted = new Proxy(db, {
    get(target, property) {
      if (property === "execute") return async (query: SQL) => {
        const result = await target.execute(query);
        if (dialect.sqlToQuery(query).sql.includes("leaseVersion = leaseVersion + 1") && ++claims === number) {
          await change();
        }
        return result;
      };
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return { db: intercepted, claimCount: () => claims };
}

suite("reviewed catch-up delivery with a real disposable MySQL database", () => {
  beforeAll(async () => {
    const url = assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL, target =>
      target.hostname === "127.0.0.1" && target.port === "3306" &&
      /^\/exam_dates_test_[0-9a-f]{32}$/.test(target.pathname) && target.username === "echelon_390392");
    pool = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
    db = drizzle(pool) as Database;
    state.db = db;
  });
  afterAll(async () => { state.db = null; await pool?.end(); });

  it("ignores its own two claims, sends once and acknowledges both windows only after acceptance", async () => {
    const email = syntheticEmail();
    const row = await seed(email);
    const reviewed = await readExamCatchups(db, new Date(), [email]);
    expect(reviewed).toHaveLength(1);
    const send = vi.fn().mockResolvedValue(undefined);
    expect(await deliverReviewedExamCatchups(db, reviewed, examCatchupDigest(reviewed), send))
      .toEqual({ sent: 1, skipped: 0 });
    expect(send).toHaveBeenCalledOnce();
    const keys = [workKey("exam-six-month-catchup", email), examEmailWorkKey(email, course, row.examDate, -7)];
    for (const key of keys) {
      expect((await db.select().from(scheduledWork).where(eq(scheduledWork.workKey, key)))[0].status).toBe("completed");
    }
    const [saved] = await db.select().from(examDates).where(eq(examDates.id, row.id));
    expect(JSON.parse(saved.remindersSent)).toEqual(expect.arrayContaining([-1, -7]));
    expect(await deliverReviewedExamCatchups(db, reviewed, examCatchupDigest(reviewed), send))
      .toEqual({ sent: 0, skipped: 1 });
    expect(send).toHaveBeenCalledOnce();
  });

  const changes = ["trial opt-out", "checkout opt-out", "team opt-out", "saved result", "post-exam feedback",
    "new booking", "expired access", "other follow-up receipt"] as const;
  for (const boundary of [1, 2]) {
    it.each(changes)(`stops %s committed during claim ${boundary} before SMTP`, async change => {
      const email = syntheticEmail();
      const row = await seed(email);
      const reviewed = await readExamCatchups(db, new Date(), [email]);
      expect(reviewed).toHaveLength(1);
      const intercepted = changeAfterClaim(boundary, async () => {
        if (change === "trial opt-out") return db.insert(trialEmails).values({ email, optOut: true });
        if (change === "checkout opt-out") return db.insert(abandonedCheckouts).values({ email, optOut: true,
          stripeSessionId: `cs_fixture_${randomUUID()}`, productKey: course });
        if (change === "team opt-out") return db.insert(organizationMembers).values({ orgId: 999999,
          email, role: "operator", status: "revoked", reminderOptOut: true });
        if (change === "saved result") return db.insert(examOutcomes).values({ orgId: 0, memberEmail: email,
          courseKey: course, examDate: row.examDate, result: "passed", recordedBy: "learner-self-report" });
        if (change === "post-exam feedback") return db.insert(userFeedback).values({ email, examType: course,
          feedbackType: "post_exam", rating: 5, comment: "Synthetic recorded feedback" });
        if (change === "new booking") return upsertExamDate(db, { email, productKey: "wqa",
          date: future().toISOString().slice(0, 10), orgId: null, organizationMemberId: null });
        if (change === "expired access") return db.update(purchases).set({ accessExpiresAt: expired() })
          .where(eq(purchases.email, email));
        return db.insert(scheduledWork).values({ workKey: examEmailWorkKey(email, course, row.examDate, -1), status: "completed" });
      });
      const send = vi.fn().mockResolvedValue(undefined);
      expect(await deliverReviewedExamCatchups(intercepted.db, reviewed, examCatchupDigest(reviewed), send))
        .toEqual({ sent: 0, skipped: 1 });
      expect(intercepted.claimCount()).toBeGreaterThanOrEqual(boundary);
      expect(send).not.toHaveBeenCalled();
      const [saved] = await db.select().from(examDates).where(eq(examDates.id, row.id));
      expect(JSON.parse(saved.remindersSent)).not.toContain(-1);
      expect(JSON.parse(saved.remindersSent)).not.toContain(-7);
      const [attempt] = await db.select().from(scheduledWork)
        .where(eq(scheduledWork.workKey, workKey("exam-six-month-catchup", email)));
      expect(attempt.status).toBe("uncertain");
      expect(attempt.completedAt).toBeNull();
    });
  }

  it.each(["individual pass", "personal subscription", "ordinary team seat"] as const)(
    "excludes an expired %s using the actual OTP admission rule, without granting access", async kind => {
      const email = syntheticEmail();
      await seed(email, expired());
      if (kind === "personal subscription") {
        await db.insert(subscriptions).values({ email, tier: "all-access", province: "ontario", status: "active",
          stripeSubscriptionId: `sub_fixture_${randomUUID()}`, stripeCustomerId: "cus_fixture",
          currentPeriodStart: examDate(), currentPeriodEnd: expired() });
      }
      if (kind === "ordinary team seat") {
        const [org] = await db.insert(organizations).values({ name: "Synthetic expired team", managerEmail: syntheticEmail(),
          province: "ontario", tier: "all-access", status: "expired", seatsTotal: 5, termStart: examDate(), termEnd: expired() });
        await db.insert(organizationMembers).values({ orgId: Number(org.insertId), email, role: "operator",
          status: "assigned", courseKey: course });
      }
      expect((await resolveEntitlementsByEmail(email)).hasAnyAccess).toBe(false);
      expect(await readExamCatchups(db, new Date(), [email])).toEqual([]);
      state.sendOtpEmail.mockClear();
      expect(await emailOtpRouter.createCaller({ user: null, studentEmail: null, req: {}, res: {} } as any)
        .requestOtp({ email })).toEqual({ sent: true });
      expect(state.sendOtpEmail).not.toHaveBeenCalled();
      expect(await db.select().from(emailOtpCodes).where(eq(emailOtpCodes.email, email))).toEqual([]);
      expect((await resolveEntitlementsByEmail(email)).hasAnyAccess).toBe(false);
    },
  );

  it("leaves failed SMTP conservative and does not write reminder acknowledgment", async () => {
    const email = syntheticEmail();
    const row = await seed(email);
    const reviewed = await readExamCatchups(db, new Date(), [email]);
    const send = vi.fn().mockRejectedValue(new Error("Synthetic SMTP rejection"));
    await expect(deliverReviewedExamCatchups(db, reviewed, examCatchupDigest(reviewed), send))
      .rejects.toThrow("Synthetic SMTP rejection");
    expect(send).toHaveBeenCalledOnce();
    expect((await db.select().from(examDates).where(eq(examDates.id, row.id)))[0].remindersSent).toBe("[]");
    expect(await readExamCatchups(db, new Date(), [email])).toEqual([]);
  });
});
