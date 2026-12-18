import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { and, eq, inArray, sql } from "drizzle-orm";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import {
  organizations,
  organizationMembers,
  teamFlexOrders,
  teamFlexOrderItems,
  teamFlexLicences,
  scheduledWork,
} from "../../drizzle/schema";
import { buildProvisionalCoursePassOrganization } from "./flexCheckoutOrganization";
const m = vi.hoisted(() => ({
  db: null as any,
  send: vi.fn(),
  reminder: vi.fn(),
  retrieve: vi.fn(),
}));
vi.mock("../db", () => ({ getDb: async () => m.db }));
vi.mock("../email", () => ({
  sendManagerOnboardingEmail: m.send,
  sendTeamEnrollmentEmail: vi.fn(),
}));
vi.mock("../abandonedTeamOrderEmail", () => ({
  sendAbandonedTeamOrderEmail: m.reminder,
}));
vi.mock("../stripe/stripe", () => ({
  stripe: { checkout: { sessions: { retrieve: m.retrieve } } },
}));
vi.mock("../_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));
import {
  fulfilFlexOrder,
  handleFlexCheckoutExpired,
  handleFlexPaymentFailed,
} from "./fulfilFlexOrder";
import {
  recoverAbandonedTeamOrders,
  recoveryRecipientKey,
  recoveryOrderKey,
} from "../jobs/abandonedTeamOrders";
import { readFlexCheckoutStatus } from "./flexCheckoutStatus";
import { reportFlexPaymentFailure } from "./flexPaymentAlerts";
import { notifyOwner } from "../_core/notification";
import { workKey } from "../jobs/durableWork";
const suite =
  process.env.AUDIT_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;
const run = randomUUID().replaceAll("-", "");
let db: any, close: () => Promise<void>, orgId: number;
const ids: number[] = [];
const keys: string[] = [];
async function fixture(
  status = "recovery_sent",
  email = `manager-${run}@echelon.test`
) {
  const [order] = await db
    .insert(teamFlexOrders)
    .values({
      organizationId: orgId,
      managerEmail: email,
      totalLicences: 7,
      subtotalCents: 79300,
      totalBeforeTaxCents: 79300,
      status,
      createdAt: new Date(Date.now() - 3 * 3600000),
    });
  const id = Number(order.insertId);
  ids.push(id);
  const sessionId = `cs_fixture_${run}_${id}`;
  await db
    .update(teamFlexOrders)
    .set({ stripeCheckoutSessionId: sessionId })
    .where(eq(teamFlexOrders.id, id));
  await db.insert(teamFlexOrderItems).values(
    [
      { courseKey: "class1-ww", quantity: 3 },
      { courseKey: "class2-ww", quantity: 3 },
      { courseKey: "class3-ww", quantity: 1 },
    ].map(item => ({
      ...item,
      orderId: id,
      examFamily: "ontario",
      pricingBand: "class1",
      termMonths: 6,
      listUnitPriceCents: 100,
      discountedUnitPriceCents: 100,
      lineTotalCents: item.quantity * 100,
    }))
  );
  return {
    id,
    session: {
      id: sessionId,
      payment_intent: `pi_fixture_${run}_${id}`,
      amount_total: 89609,
      amount_subtotal: 79300,
      amount_tax: 10309,
      currency: "cad",
      customer: `cus_${run}`,
      payment_status: "paid",
    },
  };
}
async function licences(id: number) {
  return db
    .select({
      id: teamFlexLicences.id,
      status: teamFlexLicences.status,
      term: teamFlexLicences.termMonths,
      startsAt: teamFlexLicences.startsAt,
    })
    .from(teamFlexLicences)
    .innerJoin(
      teamFlexOrderItems,
      eq(teamFlexOrderItems.id, teamFlexLicences.orderItemId)
    )
    .where(eq(teamFlexOrderItems.orderId, id));
}
suite("Flex payment recovery with real local SQL locks", () => {
  beforeAll(async () => {
    const url = assertAuditIntegrationDatabaseTarget(
      process.env.DATABASE_URL,
      u =>
        u.hostname === "127.0.0.1" &&
        u.port === "3306" &&
        /^\/exam_dates_test_[a-f0-9]{32}$/.test(u.pathname)
    );
    const pool = mysql.createPool({ uri: url.toString(), timezone: "Z" });
    db = drizzle(pool);
    m.db = db;
    close = () => pool.end();
    m.send.mockResolvedValue(undefined);
    m.reminder.mockResolvedValue(undefined);
    m.retrieve.mockResolvedValue({ status: "open", payment_status: "unpaid" });
    const [org] = await db
      .insert(organizations)
      .values(
        buildProvisionalCoursePassOrganization({
          organizationName: "Synthetic payment recovery utility",
          managerEmail: `manager-${run}@echelon.test`,
          province: "ontario",
          now: new Date(),
        })
      );
    orgId = Number(org.insertId);
  });
  beforeEach(async () => {
    m.retrieve.mockReset();
    m.retrieve.mockResolvedValue({ status: "open", payment_status: "unpaid" });
    m.reminder.mockReset();
    m.reminder.mockResolvedValue(undefined);
    if (ids.length)
      await db
        .update(teamFlexOrders)
        .set({ status: "expired" })
        .where(
          and(
            inArray(teamFlexOrders.id, ids),
            inArray(teamFlexOrders.status, ["pending", "recovery_sent"])
          )
        );
  });
  afterAll(async () => {
    if (!db) return;
    try {
      const items = await db
        .select({ id: teamFlexOrderItems.id })
        .from(teamFlexOrderItems)
        .where(inArray(teamFlexOrderItems.orderId, ids));
      if (items.length)
        await db.delete(teamFlexLicences).where(
          inArray(
            teamFlexLicences.orderItemId,
            items.map((i: any) => i.id)
          )
        );
      await db
        .delete(teamFlexOrderItems)
        .where(inArray(teamFlexOrderItems.orderId, ids));
      await db.delete(teamFlexOrders).where(inArray(teamFlexOrders.id, ids));
      await db
        .delete(organizationMembers)
        .where(eq(organizationMembers.orgId, orgId));
      await db.delete(organizations).where(eq(organizations.id, orgId));
      if (keys.length)
        await db
          .delete(scheduledWork)
          .where(inArray(scheduledWork.workKey, keys));
    } finally {
      await close();
    }
  });
  it("settles a reminded order exactly once even with concurrent paid events", async () => {
    const f = await fixture();
    await Promise.all([
      fulfilFlexOrder(f.session, f.id),
      fulfilFlexOrder(f.session, f.id),
    ]);
    const rows = await licences(f.id);
    expect(rows).toHaveLength(7);
    expect(
      rows.every(
        (l: any) => l.term === 6 && l.status === "unused" && l.startsAt === null
      )
    ).toBe(true);
    const [order] = await db
      .select()
      .from(teamFlexOrders)
      .where(eq(teamFlexOrders.id, f.id));
    expect(order).toMatchObject({
      status: "paid",
      taxCents: 10309,
      totalPaidCents: 89609,
    });
  });
  it.each(["expired", "payment_failed"])(
    "closes legacy reminders as %s without overwriting a paid order",
    async status => {
      const f = await fixture();
      const handler =
        status === "expired"
          ? handleFlexCheckoutExpired
          : handleFlexPaymentFailed;
      await handler(f.id);
      const [order] = await db
        .select()
        .from(teamFlexOrders)
        .where(eq(teamFlexOrders.id, f.id));
      expect(order.status).toBe(status);
      const paid = await fixture();
      await fulfilFlexOrder(paid.session, paid.id);
      await handler(paid.id);
      const [unchanged] = await db
        .select()
        .from(teamFlexOrders)
        .where(eq(teamFlexOrders.id, paid.id));
      expect(unchanged.status).toBe("paid");
    }
  );
  it("deduplicates equivalent reminders across concurrent workers and leaves both orders payable", async () => {
    const email = `recovery-${run}@municipality.example`;
    const a = await fixture("pending", email),
      b = await fixture("pending", email);
    keys.push(
      recoveryRecipientKey(email),
      recoveryOrderKey(a.id),
      recoveryOrderKey(b.id)
    );
    m.reminder.mockClear();
    await Promise.all([
      recoverAbandonedTeamOrders(),
      recoverAbandonedTeamOrders(),
    ]);
    expect(m.reminder).toHaveBeenCalledOnce();
    const rows = await db
      .select()
      .from(teamFlexOrders)
      .where(inArray(teamFlexOrders.id, [a.id, b.id]));
    expect(rows.every((o: any) => o.status === "pending")).toBe(true);
    await fulfilFlexOrder(b.session, b.id);
    expect(await licences(b.id)).toHaveLength(7);
  });
  it("does not chase a payment whose Stripe success arrived before the webhook", async () => {
    const email = `paid-${run}@municipality.example`;
    const f = await fixture("pending", email);
    keys.push(recoveryRecipientKey(email));
    m.retrieve.mockResolvedValueOnce({
      status: "complete",
      payment_status: "paid",
    });
    m.reminder.mockClear();
    await recoverAbandonedTeamOrders();
    expect(m.reminder).not.toHaveBeenCalled();
    expect(await licences(f.id)).toHaveLength(0);
  });
  it("never automatically retries uncertain SMTP and leaves payment available", async () => {
    const email = `uncertain-${run}@municipality.example`,
      f = await fixture("pending", email),
      key = recoveryRecipientKey(email);
    keys.push(key, recoveryOrderKey(f.id));
    m.reminder.mockClear();
    m.reminder.mockRejectedValueOnce(
      new Error("Synthetic SMTP connection lost after acceptance")
    );
    const first = await recoverAbandonedTeamOrders();
    expect(first.errors).toBe(1);
    const [record] = await db
      .select()
      .from(scheduledWork)
      .where(eq(scheduledWork.workKey, key));
    expect(record.status).toBe("uncertain");
    await recoverAbandonedTeamOrders();
    expect(m.reminder).toHaveBeenCalledOnce();
    const [order] = await db
      .select()
      .from(teamFlexOrders)
      .where(eq(teamFlexOrders.id, f.id));
    expect(order.status).toBe("pending");
    await fulfilFlexOrder(f.session, f.id);
    expect(await licences(f.id)).toHaveLength(7);
  });
  it("keeps a completed recipient cooldown across new equivalent orders and worker runs", async () => {
    const email = `cooldown-${run}@municipality.example`,
      a = await fixture("pending", email),
      key = recoveryRecipientKey(email);
    keys.push(key, recoveryOrderKey(a.id));
    m.reminder.mockClear();
    await recoverAbandonedTeamOrders();
    expect(m.reminder).toHaveBeenCalledOnce();
    const b = await fixture("pending", email);
    keys.push(recoveryOrderKey(b.id));
    await recoverAbandonedTeamOrders();
    expect(m.reminder).toHaveBeenCalledOnce();
    const [order] = await db
      .select()
      .from(teamFlexOrders)
      .where(eq(teamFlexOrders.id, b.id));
    expect(order.status).toBe("pending");
  });
  it("respects legacy recovery records without sending another reminder", async () => {
    const email = `legacy-${run}@municipality.example`;
    await fixture("recovery_sent", email);
    const f = await fixture("pending", email);
    keys.push(recoveryRecipientKey(email), recoveryOrderKey(f.id));
    m.reminder.mockClear();
    await recoverAbandonedTeamOrders();
    expect(m.reminder).not.toHaveBeenCalled();
  });
  it("rechecks another paid order's course coverage after the Stripe read", async () => {
    const email = `race-${run}@municipality.example`,
      original = await fixture("pending", email),
      other = await fixture("pending", email);
    keys.push(
      recoveryRecipientKey(email),
      recoveryOrderKey(original.id),
      recoveryOrderKey(other.id)
    );
    m.retrieve.mockImplementationOnce(async () => {
      await db
        .update(teamFlexOrders)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(teamFlexOrders.id, original.id));
      return { status: "open", payment_status: "unpaid" };
    });
    await recoverAbandonedTeamOrders();
    expect(m.reminder).not.toHaveBeenCalled();
  });
  it("deduplicates concurrent paid-setup alerts without granting access", async () => {
    const f = await fixture(),
      key = workKey("flex-paid-setup-alert", `${f.id}:${f.session.id}`);
    keys.push(key);
    vi.mocked(notifyOwner).mockClear();
    await Promise.all([
      reportFlexPaymentFailure(
        db,
        f.id,
        f.session.id,
        "Synthetic setup failure"
      ),
      reportFlexPaymentFailure(
        db,
        f.id,
        f.session.id,
        "Synthetic setup failure"
      ),
    ]);
    expect(notifyOwner).toHaveBeenCalledOnce();
    expect(await licences(f.id)).toHaveLength(0);
    const [record] = await db
      .select()
      .from(scheduledWork)
      .where(eq(scheduledWork.workKey, key));
    expect(record.status).toBe("completed");
  });
  it("verifies the exact manager and only reports ready after real inventory and membership exist", async () => {
    const email = `status-${run}@echelon.test`,
      f = await fixture("recovery_sent", email),
      context = { user: null, studentEmail: email };
    const input = { orderId: f.id, sessionId: f.session.id };
    const paidSession = {
      ...f.session,
      metadata: { type: "team_flex", teamFlexOrderId: String(f.id) },
    };
    m.retrieve.mockResolvedValue(paidSession);
    expect(await readFlexCheckoutStatus(context, input)).toEqual({
      state: "processing",
      orderId: f.id,
    });
    await expect(
      readFlexCheckoutStatus(
        { ...context, studentEmail: `other-${run}@echelon.test` },
        input
      )
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await fulfilFlexOrder(f.session, f.id);
    expect(await readFlexCheckoutStatus(context, input)).toEqual({
      state: "ready",
      orderId: f.id,
      orgId,
      totalLicences: 7,
    });
    await db
      .delete(organizationMembers)
      .where(
        and(
          eq(organizationMembers.orgId, orgId),
          eq(organizationMembers.email, email)
        )
      );
    expect(await readFlexCheckoutStatus(context, input)).toEqual({
      state: "processing",
      orderId: f.id,
    });
    await db
      .update(teamFlexOrders)
      .set({ status: "refunded" })
      .where(eq(teamFlexOrders.id, f.id));
    expect(await readFlexCheckoutStatus(context, input)).toEqual({
      state: "needs_review",
      orderId: f.id,
    });
    m.retrieve.mockResolvedValue({ status: "open", payment_status: "unpaid" });
  });
});
