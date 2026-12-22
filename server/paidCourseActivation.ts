import { and, desc, eq, gt, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { productAnalyticsEvents as events, purchases } from "../drizzle/schema";
import { ALL_PRODUCTS } from "../shared/products";
import { isInternalBuyerEmail, isRealRevenueRow } from "../shared/revenueReporting";
import type { TrpcContext } from "./_core/context";
import { hashAnalyticsEmail } from "./analytics";
import { assessmentActivityAllowed } from "./assessmentActivity";
import { getDb } from "./db";
import { isPersonalCoursePayment } from "./stripe/operatorReceipt";
import { percentage } from "./productKpis";

const signals = ["paid_course_granted", "paid_course_denied", "paid_course_answered"] as const;
type Signal = typeof signals[number];
const individual = new Set(ALL_PRODUCTS.map(item => item.key));
type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
export const paidCourseColumns = {
  id: purchases.id, email: purchases.email, productKey: purchases.productKey, status: purchases.status,
  stripeSessionId: purchases.stripeSessionId, stripePaymentIntentId: purchases.stripePaymentIntentId,
  amountCAD: purchases.amountCAD, createdAt: purchases.createdAt, refundedAt: purchases.refundedAt,
  accessExpiresAt: purchases.accessExpiresAt,
};
type Order = Pick<typeof purchases.$inferSelect, keyof typeof paidCourseColumns>;
type Evidence = Pick<typeof events.$inferSelect, "id" | "eventName" | "emailHash" | "productKey" | "metadata" | "occurredAt">;

function eligible(order: Order, now: Date) {
  return order.status === "active" && order.stripeSessionId.startsWith("cs_live_") && isPersonalCoursePayment(order)
    && Boolean(order.email.trim()) && !isInternalBuyerEmail(order.email) && isRealRevenueRow(order)
    && order.createdAt <= now && (!order.accessExpiresAt || order.accessExpiresAt > now);
}

// Suppress repeated observations during a burst of answers without retaining
// raw addresses or request objects. A changed decision always bypasses the
// throttle. The order-level reducer remains idempotent across workers/restarts.
const recent = new Map<string, { signal: Signal; until: number; work: Promise<void> }>();

async function persistTransition(email: string, emailHash: string, course: string, signal: Signal, now: Date) {
  const db = await getDb();
  if (!db) return false;
  const [order] = await db.select(paidCourseColumns).from(purchases)
    .where(and(eq(purchases.email, email), eq(purchases.productKey, course),
      eq(purchases.status, "active"), gt(purchases.amountCAD, 0), isNull(purchases.refundedAt),
      eq(sql`LEFT(${purchases.stripeSessionId}, 8)`, "cs_live_"), lte(purchases.createdAt, now),
      or(isNull(purchases.accessExpiresAt), gt(purchases.accessExpiresAt, now))))
    .orderBy(desc(purchases.createdAt), desc(purchases.id)).limit(1);
  // MySQL comparison can fold accents. Require the exact normalized owner.
  if (!order || order.email.trim().toLowerCase() !== email || order.productKey !== course || !eligible(order, now)) return false;
  await db.insert(events).values({
    eventName: signal, emailHash, productKey: course, occurredAt: now,
    metadata: JSON.stringify({ purchaseId: order.id }),
  });
  return true;
}

/** Call with void, only after server entitlement verification or accepted paid
 * answers. Serialize changes for one actor/course, outside the learner request.
 * A failed observation is retried on the next check. No credentials or answers
 * enter the event, diagnostic log or admin response. */
export function observePaidCourse(ctx: TrpcContext, course: string, signal: Signal): Promise<void> | undefined {
  try {
    if (!ctx.req?.headers || !assessmentActivityAllowed(ctx) || ctx.user?.role === "admin" || !individual.has(course)) return;
    const email = (ctx.user ? ctx.user.email : ctx.studentEmail)?.trim().toLowerCase();
    if (!email || isInternalBuyerEmail(email)) return;
    const now = new Date();
    const emailHash = hashAnalyticsEmail(email);
    const key = emailHash + ":" + course;
    const previous = recent.get(key);
    if (previous && previous.signal === signal && previous.until > now.getTime()) return previous.work;
    if (recent.size >= 2048) recent.delete(recent.keys().next().value!);
    const work: Promise<void> = Promise.resolve(previous?.work)
      .then(() => persistTransition(email, emailHash, course, signal, now))
      .catch(() => {
        console.warn("[paid-course] Course verification could not be recorded.");
        return false;
      })
      .then(saved => {
        if (!saved && recent.get(key)?.work === work) recent.delete(key);
      });
    recent.set(key, { signal, until: now.getTime() + 90_000, work });
    return work;
  } catch {
    // Even an absent preference or malformed identity must never affect study.
    return;
  }
}

export function paidCourseStarts(orders: Order[], evidence: Evidence[], now: Date) {
  const cohort = new Map(orders.filter(order => eligible(order, now)).map(order => [
    JSON.stringify({ purchaseId: order.id }),
    { order, hash: hashAnalyticsEmail(order.email), answered: false, last: null as Evidence | null },
  ]));
  for (const event of evidence) {
    const entry = cohort.get(event.metadata ?? "");
    if (!entry || !signals.some(name => name === event.eventName)
      || event.emailHash !== entry.hash || event.productKey !== entry.order.productKey
      || event.occurredAt < entry.order.createdAt || event.occurredAt > now) continue;
    // A committed answer carries its own server-side paid access check. It
    // remains a start even if a subsequent access check needs investigation.
    if (event.eventName === "paid_course_answered") entry.answered = true;
    if (!entry.last || entry.last.occurredAt < event.occurredAt ||
      (entry.last.occurredAt.getTime() === event.occurredAt.getTime() && entry.last.id < event.id)) entry.last = event;
  }
  let converted = 0, unobserved = 0, waiting = 0, denied = 0, overdue = 0;
  const review: { purchaseId: number; productKey: string; reason: "denied" | "overdue" }[] = [];
  for (const { order, answered, last } of cohort.values()) {
    if (answered) converted++;
    if (!last) unobserved++;
    else if (last.eventName === "paid_course_denied") {
      denied++;
      review.push({ purchaseId: order.id, productKey: order.productKey, reason: "denied" });
    } else if (!answered) {
      if (now.getTime() - order.createdAt.getTime() < 86_400_000) waiting++;
      else {
        overdue++;
        review.push({ purchaseId: order.id, productKey: order.productKey, reason: "overdue" });
      }
    }
  }
  review.sort((a, b) => Number(b.reason === "denied") - Number(a.reason === "denied") || b.purchaseId - a.purchaseId);
  return {
    cohortSize: cohort.size - unobserved, converted, rate: percentage(converted, cohort.size - unobserved),
    paidOrders: cohort.size,
    unobserved, waiting, denied, overdue, review,
  };
}

export async function readPaidCourseEvidence(db: Db, since: Date) {
  return db.select({
    id: events.id, eventName: events.eventName, emailHash: events.emailHash,
    productKey: events.productKey, metadata: events.metadata, occurredAt: events.occurredAt,
  }).from(events).where(and(inArray(events.eventName, [...signals]), gte(events.occurredAt, since)));
}
