import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "../db";
import {
  organizations,
  teamFlexOrderItems,
  teamFlexOrders,
} from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { sendAbandonedTeamOrderEmail } from "../abandonedTeamOrderEmail";
import { stripe } from "../stripe/stripe";
import { claimWork, DeliveryUncertainError, workKey } from "./durableWork";

export const RECOVERY_DELAY_HOURS = 2;
export const RECOVERY_WINDOW_DAYS = 14;
/** Read compatibility only. New reminders never write a financial status. */
export const RECOVERY_STATUS = "recovery_sent";
export const recoveryRecipientKey = (email: string) =>
  workKey("team-recovery", email.toLowerCase().trim());
export const recoveryOrderKey = (orderId: number) =>
  `team-recovery-order:${orderId}`;

export interface RecoverableOrder {
  orderId: number;
  organizationId: number;
  organizationName: string;
  managerEmail: string;
  totalLicences: number;
  subtotalCents: number;
  courseKeys: string[];
  createdAt: Date;
}
const EXCLUDED_PATTERNS = [
  "@example.com",
  "@echelon.test",
  "@echeloninstitute.ca",
  "test@",
];
export function isContactableManager(email: string): boolean {
  const normalized = email.toLowerCase().trim();
  return (
    normalized.includes("@") &&
    !EXCLUDED_PATTERNS.some(pattern => normalized.includes(pattern))
  );
}
export function shouldRecover(input: {
  managerEmail: string;
  paidOrderCourseKeys: readonly string[];
  orderCourseKeys: readonly string[];
}): boolean {
  if (!isContactableManager(input.managerEmail)) return false;
  const paid = new Set(input.paidOrderCourseKeys);
  return input.orderCourseKeys.some(key => !paid.has(key));
}
export interface RecoveryResult {
  considered: number;
  contacted: number;
  skipped: number;
  errors: number;
}

export async function recoverAbandonedTeamOrders(
  options: { dryRun?: boolean } = {}
): Promise<RecoveryResult> {
  const result: RecoveryResult = {
    considered: 0,
    contacted: 0,
    skipped: 0,
    errors: 0,
  };
  const db = await getDb();
  if (!db) throw new Error("Database unavailable for team recovery");
  const now = Date.now();
  const notBefore = new Date(now - RECOVERY_WINDOW_DAYS * 86400000);
  const notAfter = new Date(now - RECOVERY_DELAY_HOURS * 3600000);
  const rows = await db
    .select({
      orderId: teamFlexOrders.id,
      organizationId: teamFlexOrders.organizationId,
      organizationName: organizations.name,
      managerEmail: teamFlexOrders.managerEmail,
      totalLicences: teamFlexOrders.totalLicences,
      subtotalCents: teamFlexOrders.subtotalCents,
      sessionId: teamFlexOrders.stripeCheckoutSessionId,
      createdAt: teamFlexOrders.createdAt,
    })
    .from(teamFlexOrders)
    .innerJoin(
      organizations,
      eq(organizations.id, teamFlexOrders.organizationId)
    )
    .where(
      and(
        eq(teamFlexOrders.status, "pending"),
        eq(teamFlexOrders.currency, "cad"), // Canadian recovery prices and links only.
        isNull(teamFlexOrders.paidAt),
        gte(teamFlexOrders.createdAt, notBefore),
        lte(teamFlexOrders.createdAt, notAfter)
      )
    )
    .orderBy(desc(teamFlexOrders.createdAt), desc(teamFlexOrders.id));
  result.considered = rows.length;
  const seen = new Set<string>();
  for (const row of rows) {
    const email = row.managerEmail.toLowerCase().trim();
    if (seen.has(email) || !isContactableManager(email) || !row.sessionId) {
      result.skipped++;
      continue;
    }
    seen.add(email);
    let claim: Awaited<ReturnType<typeof claimWork>> = null;
    let deliveryStarted = false;
    try {
      const key = recoveryRecipientKey(email);
      // A delivered reminder may be considered again only after a full cooldown.
      // Processing/uncertain claims are NEVER automatically reclaimed for SMTP.
      if (!options.dryRun) {
        await db.execute(sql`UPDATE scheduled_work SET status = 'pending', completedAt = NULL
          WHERE workKey = ${key} AND status = 'completed'
          AND completedAt < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 14 DAY)`);
        claim = await claimWork(db, key, false);
        if (!claim) {
          result.skipped++;
          continue;
        }
      }
      const [current] = await db
        .select()
        .from(teamFlexOrders)
        .where(eq(teamFlexOrders.id, row.orderId))
        .limit(1);
      const legacy = await db
        .select({ id: teamFlexOrders.id })
        .from(teamFlexOrders)
        .where(
          and(
            sql`LOWER(TRIM(${teamFlexOrders.managerEmail})) = ${email}`,
            eq(teamFlexOrders.status, RECOVERY_STATUS),
            gte(teamFlexOrders.createdAt, notBefore)
          )
        )
        .limit(1);
      const items = await db
        .select({ courseKey: teamFlexOrderItems.courseKey })
        .from(teamFlexOrderItems)
        .where(eq(teamFlexOrderItems.orderId, row.orderId));
      const paid = await db
        .select({ courseKey: teamFlexOrderItems.courseKey })
        .from(teamFlexOrders)
        .innerJoin(
          teamFlexOrderItems,
          eq(teamFlexOrderItems.orderId, teamFlexOrders.id)
        )
        .where(
          and(
            sql`LOWER(TRIM(${teamFlexOrders.managerEmail})) = ${email}`,
            eq(teamFlexOrders.status, "paid")
          )
        );
      const courseKeys = items.map(item => item.courseKey);
      if (
        !current ||
        current.status !== "pending" ||
        current.paidAt ||
        legacy.length ||
        !shouldRecover({
          managerEmail: email,
          paidOrderCourseKeys: paid.map(item => item.courseKey),
          orderCourseKeys: courseKeys,
        })
      ) {
        await claim?.finish("pending");
        result.skipped++;
        continue;
      }
      // Stripe can already be paid while its webhook is delayed. Do not chase it.
      const session = await stripe.checkout.sessions.retrieve(row.sessionId);
      if (session.status !== "open" || session.payment_status !== "unpaid") {
        await claim?.finish("pending");
        result.skipped++;
        continue;
      }
      if (options.dryRun) {
        result.contacted++;
        continue;
      }
      await claim!.assertOwned();
      // Last local payment recheck immediately before SMTP. No entitlement writes.
      const [beforeSend] = await db
        .select()
        .from(teamFlexOrders)
        .where(eq(teamFlexOrders.id, row.orderId))
        .limit(1);
      const paidBeforeSend = await db
        .select({ courseKey: teamFlexOrderItems.courseKey })
        .from(teamFlexOrders)
        .innerJoin(
          teamFlexOrderItems,
          eq(teamFlexOrderItems.orderId, teamFlexOrders.id)
        )
        .where(
          and(
            sql`LOWER(TRIM(${teamFlexOrders.managerEmail})) = ${email}`,
            eq(teamFlexOrders.status, "paid")
          )
        );
      if (
        beforeSend?.status !== "pending" ||
        beforeSend.paidAt ||
        !shouldRecover({
          managerEmail: email,
          paidOrderCourseKeys: paidBeforeSend.map(item => item.courseKey),
          orderCourseKeys: courseKeys,
        })
      ) {
        await claim!.finish("pending");
        result.skipped++;
        continue;
      }
      deliveryStarted = true;
      await sendAbandonedTeamOrderEmail({
        managerEmail: email,
        organizationName: row.organizationName,
        totalLicences: row.totalLicences,
        subtotalCents: row.subtotalCents,
        courseNames: courseKeys.map(
          key => resolveCourseKey(key)?.displayName ?? key
        ),
      });
      await db.execute(sql`INSERT IGNORE INTO scheduled_work (workKey, status, completedAt)
        VALUES (${recoveryOrderKey(row.orderId)}, 'completed', CURRENT_TIMESTAMP)`);
      await claim!.finish("completed");
      result.contacted++;
    } catch (error) {
      if (claim)
        await claim
          .finish(deliveryStarted ? "uncertain" : "pending", error)
          .catch(() => {});
      if (error instanceof DeliveryUncertainError) {
        result.skipped++;
        continue;
      }
      result.errors++;
      console.error(`[team-recovery] order ${row.orderId} failed:`, error);
    }
  }
  return result;
}

export async function countProvisionalOrganizations(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(organizations)
    .where(
      and(
        eq(organizations.billingType, "course-pass"),
        eq(organizations.status, "pending")
      )
    );
  return Number(rows[0]?.n ?? 0);
}
