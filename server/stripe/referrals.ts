import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import { purchases } from "../../drizzle/schema";
import { referralLinks, referralClaims } from "../../drizzle/referralsSchema";
import { REFERRAL_BONUS_DAYS } from "../../shared/referral";
import { normalizeEmail } from "../_core/access";
import { ENV } from "../_core/env";
import { buyerHash, referralMailbox } from "./referralIdentity";
import type { Database } from "./eventLedger";
import type { PaymentTransaction } from "./paymentState";
import { isPersonalCoursePayment } from "./operatorReceipt";

export function referralsEnabled() {
  return process.env.INDIVIDUAL_REFERRALS_ENABLED === "true" && !!ENV.cookieSecret &&
    !!process.env.REFERRAL_COUPON_CAD?.trim() && !!process.env.REFERRAL_COUPON_USD?.trim();
}

export function unavailable(): never {
  throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This offer is unavailable. Remove the offer to continue at the standard price." });
}

const fields = {
  id: purchases.id, userId: purchases.userId, email: purchases.email, productKey: purchases.productKey,
  productName: purchases.productName, amountCAD: purchases.amountCAD, stripeSessionId: purchases.stripeSessionId,
  stripePaymentIntentId: purchases.stripePaymentIntentId, accessExpiresAt: purchases.accessExpiresAt,
};
const active = (now: Date) => and(eq(purchases.status, "active"), gt(purchases.amountCAD, 0),
  gt(purchases.accessExpiresAt, now), isNull(purchases.refundedAt));

async function mostRecent(db: Database, email: string) {
  const rows = await db.select({ ...fields, code: referralLinks.code }).from(purchases)
    .leftJoin(referralLinks, eq(referralLinks.purchaseId, purchases.id))
    .where(and(eq(purchases.email, email), active(new Date())))
    .orderBy(desc(purchases.createdAt), desc(purchases.id));
  return rows.find(row => row.stripePaymentIntentId && isPersonalCoursePayment(row) && normalizeEmail(row.email) === email);
}

export async function myReferral(db: Database, email: string) {
  const pass = await mostRecent(db, email);
  const [summary] = await db.select({ n: count() }).from(referralClaims)
    .innerJoin(referralLinks, eq(referralLinks.code, referralClaims.code))
    .innerJoin(purchases, eq(purchases.id, referralLinks.purchaseId))
    .where(and(eq(referralClaims.status, "awarded"), sql`BINARY LOWER(TRIM(${purchases.email})) = BINARY ${email}`));
  const referrals = summary?.n ?? 0;
  return {
    enabled: true, eligible: !!pass, course: pass?.productName ?? null, code: pass?.code ?? null,
    referrals, daysEarned: referrals * REFERRAL_BONUS_DAYS, expiresAt: pass?.accessExpiresAt?.toISOString() ?? null,
  };
}

export async function createReferral(db: Database, email: string) {
  const pass = await mostRecent(db, email);
  if (!pass) return unavailable();
  if (pass.code) return { code: pass.code };
  await db.insert(referralLinks).values({ code: randomBytes(16).toString("hex"), purchaseId: pass.id })
    .onDuplicateKeyUpdate({ set: { code: sql`${referralLinks.code}` } });
  const [link] = await db.select().from(referralLinks).where(eq(referralLinks.purchaseId, pass.id));
  if (!link) return unavailable();
  return { code: link.code };
}

type Reader = Database | PaymentTransaction;
export async function activeReferrer(db: Reader, code: string, now = new Date(), lock = false) {
  const query = db.select(fields).from(referralLinks).innerJoin(purchases, eq(referralLinks.purchaseId, purchases.id))
    .where(and(eq(referralLinks.code, code), active(now))).limit(1);
  const [row] = await (lock ? query.for("update") : query);
  return row?.stripePaymentIntentId && isPersonalCoursePayment(row) ? row : null;
}

// An expired, disputed or refunded order still counts as a prior purchase.
// Match plus aliases and Gmail dot variants even if the earlier purchase
// predates the referral tables. Never use this comparison to grant access.
export async function priorOrder(db: Reader, email: string, userId?: number | null, excludeSession?: string) {
  const address = sql`LOWER(TRIM(${purchases.email}))`;
  const domain = sql`SUBSTRING_INDEX(${address}, '@', -1)`;
  const local = sql`SUBSTRING_INDEX(SUBSTRING_INDEX(${address}, '@', 1), '+', 1)`;
  const canonical = sql`CASE WHEN ${domain} IN ('gmail.com', 'googlemail.com')
    THEN CONCAT(REPLACE(${local}, '.', ''), '@gmail.com') ELSE CONCAT(${local}, '@', ${domain}) END`;
  const [prior] = await db.select({ id: purchases.id }).from(purchases).where(and(
    gt(purchases.amountCAD, 0), excludeSession ? ne(purchases.stripeSessionId, excludeSession) : undefined,
    or(sql`${canonical} = ${referralMailbox(email)}`, userId ? eq(purchases.userId, userId) : undefined),
  )).limit(1);
  return !!prior;
}

export async function qualifies(db: Reader, code: string, email: string, userId?: number) {
  const sender = await activeReferrer(db, code);
  return !!sender && referralMailbox(sender.email) !== referralMailbox(email)
    && (!userId || sender.userId !== userId)
    && !(await priorOrder(db, email, userId));
}

export async function mayClaim(db: Database, code: string, email: string, userId?: number) {
  const [claim] = await db.select({ status: referralClaims.status }).from(referralClaims)
    .where(eq(referralClaims.buyerHash, buyerHash(email)));
  return (!claim || claim.status === "pending") && await qualifies(db, code, email, userId);
}
