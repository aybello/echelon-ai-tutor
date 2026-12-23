import { createHash } from "node:crypto";
import { and, eq, gt, gte, inArray, lt, sql } from "drizzle-orm";
import { acquisitionSpend, examOutcomes, examOutcomeReviews, productAnalyticsEvents, purchaseEmailOutbox, purchases, teamFlexOrders } from "../drizzle/schema";
import { channels, regionForMarket, type Channel } from "../shared/marketingDimensions";
import { ALL_PRODUCTS } from "../shared/products";
import { getInternalBuyerEmails, isInternalBuyerEmail, isRealRevenueRow } from "../shared/revenueReporting";
import { hashAnalyticsEmail } from "./analytics";
import type { getDb } from "./db";
import { checkoutHash } from "./marketingDimensions";
import { paidCourseColumns, paidCourseStarts, readPaidCourseEvidence } from "./paidCourseActivation";
import { purchaseReadCurrency } from "./purchaseCurrencySql";
import { isPersonalCoursePayment } from "./stripe/operatorReceipt";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Outcome = typeof examOutcomes.$inferSelect;
type Review = Pick<typeof examOutcomeReviews.$inferSelect, "decision" | "revision" | "id">;
type Spend = Pick<typeof acquisitionSpend.$inferSelect, "channel" | "currency" | "day" | "cents" | "version">;
type Payment = Parameters<typeof paidCourseStarts>[0][number] & {
  currency: "cad" | "usd"; purchaseRank: number | null; referralSource: string | null;
  receiptState: string | null; receiptSite: string | null; province: string | null;
};
type Checkout = Pick<typeof productAnalyticsEvents.$inferSelect, "eventName" | "productKey" | "metadata" | "emailHash" | "occurredAt">;
const DAY = 86_400_000;
const products = new Map(ALL_PRODUCTS.map(product => [product.key, product.shortName]));

export function reportingWindow(days: number, now: Date) {
  const end = new Date(Math.floor(now.getTime() / DAY) * DAY);
  const start = new Date(end.getTime() - days * DAY);
  return { start, end, days: Array.from({length: days}, (_, i) =>
    new Date(start.getTime() + i * DAY).toISOString().slice(0, 10)) };
}

// Attest only this exact sitting. Editing the date, result, identity or course
// invalidates the decision without changing the learner's own exam record.
export function outcomeRevision(row: Outcome) {
  return createHash("sha256").update(JSON.stringify([
    row.id, row.memberEmail, row.orgId, row.courseKey, row.examDate, row.result, row.recordedAt,
  ])).digest("hex");
}

export function verifiedOutcome(row: Outcome, review: Review | null) {
  return !!row.examDate && row.result !== "no_show" && review?.decision === "verified"
    && review.revision === outcomeRevision(row);
}

export function outcomeSources(rows: { outcome: Outcome; review: Review | null }[]) {
  const latest = new Map<string, (typeof rows)[number]>();
  for (const entry of rows) {
    const row = entry.outcome;
    if (isInternalBuyerEmail(row.memberEmail)) continue;
    const key = JSON.stringify([row.memberEmail.trim().toLowerCase(), row.courseKey]);
    const prior = latest.get(key)?.outcome;
    const day = row.examDate?.toISOString().slice(0, 10) ?? "";
    const previousDay = prior?.examDate?.toISOString().slice(0, 10) ?? "";
    if (!prior || day > previousDay || (day === previousDay &&
      (row.recordedAt > prior.recordedAt || (+row.recordedAt === +prior.recordedAt && row.id > prior.id)))) latest.set(key, entry);
  }
  const results = { verified: { passed: 0, failed: 0 }, learner: { passed: 0, failed: 0 }, manager: { passed: 0, failed: 0 }, noShows: 0 };
  for (const {outcome, review} of latest.values()) {
    if (outcome.result === "no_show") { results.noShows++; continue; }
    const group = verifiedOutcome(outcome, review) ? "verified" : outcome.orgId ? "manager" : "learner";
    results[group][outcome.result]++;
  }
  return results;
}

function dimensions(event: Checkout) {
  try {
    const parsed: unknown = JSON.parse(event.metadata ?? "{}");
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}

function location(order: Payment, meta: Record<string, unknown>) {
  const state = regionForMarket("US", "US-" + order.receiptState);
  const province = regionForMarket("CA", "CA-" + order.province?.toUpperCase());
  const market = order.receiptSite === "US" || state !== "unknown" ? "US"
    : meta.market === "CA" || meta.market === "US" ? meta.market : province !== "unknown" ? "CA" : "unknown";
  const known = market === "US" ? state : province;
  const region = known !== "unknown" ? known : market === "unknown" ? "unknown"
    : regionForMarket(market, typeof meta.region === "string" ? meta.region : null);
  return { market, region };
}

export function founderSales(orders: Payment[], evidence: Parameters<typeof paidCourseStarts>[1],
  events: Checkout[], spend: Spend[], window: ReturnType<typeof reportingWindow>, now: Date) {
  const starts = new Set<string>(), paid = new Set<string>();
  const internal = new Set(getInternalBuyerEmails().map(hashAnalyticsEmail));
  const completed = new Map<string, { event: Checkout; meta: Record<string, unknown> }>();
  const conflicts = new Set<string>();
  const subscriptions = { renewals: 0, cancellations: 0 };
  const team = { invoices: 0, cad: 0, usd: 0, amountUnavailable: 0 };
  let missingHash = 0;
  for (const event of events) {
    if (event.occurredAt < window.start || event.occurredAt > now || (event.emailHash && internal.has(event.emailHash))) continue;
    if (event.eventName === "subscription_renewed" || event.eventName === "subscription_cancelled") {
      if (event.occurredAt < window.end) {
        if (event.eventName === "subscription_renewed") subscriptions.renewals++;
        else subscriptions.cancellations++;
      }
      continue;
    }
    const meta = dimensions(event);
    if (event.eventName === "checkout_completed" && meta.subscriptionType === "organization" &&
      meta.paymentStatus === "paid" && event.occurredAt < window.end) {
      team.invoices++;
      if ((meta.currency === "cad" || meta.currency === "usd") && typeof meta.amountCents === "number" &&
        Number.isSafeInteger(meta.amountCents) && meta.amountCents > 0) team[meta.currency] += meta.amountCents;
      else team.amountUnavailable++;
      continue;
    }
    if (!event.productKey || !products.has(event.productKey)) continue;
    const hash = meta.checkoutHash;
    if (event.eventName === "checkout_started" && event.occurredAt < window.end) {
      if (typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) { missingHash++; continue; }
      if (+now - +event.occurredAt >= DAY) starts.add(hash);
    } else if (event.eventName === "checkout_completed" && typeof hash === "string") {
      paid.add(hash);
      const prior = completed.get(hash);
      if (prior && (prior.event.emailHash !== event.emailHash || prior.event.productKey !== event.productKey ||
        ["channel","market","region","amountCents","currency"].some(key => prior.meta[key] !== meta[key]))) {
        conflicts.add(hash);
      }
      completed.set(hash, {event, meta});
    }
  }
  const referrals = { employer: 0, colleague: 0, answered: 0, eligibleOrders: 0 };
  const courses = new Map<string, {
    name: string; product: string; market: string; region: string; currency: string; orders: number; cents: number;
  }>();
  const rows = new Map<Channel, Payment[]>(channels.map(channel => [channel, []]));
  const payments = new Set<string>();
  for (const order of orders) {
    const hash = checkoutHash(order.stripeSessionId);
    // A recorded paid order closes an observed checkout even if telemetry was
    // lost or the order was later refunded. Neither event creates attribution.
    if (order.createdAt <= now && order.stripeSessionId.startsWith("cs_live_") && isPersonalCoursePayment(order)) {
      if (isInternalBuyerEmail(order.email)) starts.delete(hash);
      else paid.add(hash);
    }
    if (order.createdAt < window.start || order.createdAt >= window.end || !order.email.trim() ||
      !order.stripeSessionId.startsWith("cs_live_") || !isPersonalCoursePayment(order) ||
      !isRealRevenueRow(order) || isInternalBuyerEmail(order.email) ||
      !["active", "expired"].includes(order.status)) continue;
    const payment = order.stripePaymentIntentId ?? order.stripeSessionId;
    if (payments.has(payment)) continue;
    payments.add(payment);
    const match = conflicts.has(hash) ? undefined : completed.get(hash);
    const meta = match && match.event.emailHash === hashAnalyticsEmail(order.email)
      && match.event.productKey === order.productKey && match.meta.currency === order.currency
      && match.meta.amountCents === order.amountCAD ? match.meta : {};
    const channel = meta.channel === "google" || meta.channel === "meta" ? meta.channel : "unknown";
    rows.get(channel)!.push(order);
    referrals.eligibleOrders++;
    if (["My employer","Word of mouth / colleague","Instagram","Facebook","Google Search","LinkedIn","Other"].includes(order.referralSource ?? "")) referrals.answered++;
    if (order.referralSource === "My employer") referrals.employer++;
    if (order.referralSource === "Word of mouth / colleague") referrals.colleague++;
    const {market, region} = location(order, meta);
    const key = [order.productKey, order.currency, market, region].join("/");
    const course = courses.get(key) ?? { name: products.get(order.productKey)!, product: order.productKey,
      currency: order.currency, market, region, orders: 0, cents: 0 };
    course.orders++;
    course.cents += order.amountCAD;
    courses.set(key, course);
  }
  const sales = (["cad", "usd"] as const).flatMap(currency => channels.map(channel => {
    const orders = rows.get(channel)!.filter(row => row.currency === currency);
    const first = orders.filter(row => Number(row.purchaseRank) === 1);
    const activation = paidCourseStarts(first, evidence, now);
    const costs = spend.filter(row => row.currency === currency && row.channel === channel &&
      row.cents !== null && window.days.includes(row.day));
    return {
      channel, currency, orders: orders.length, sales: orders.reduce((sum, row) => sum + row.amountCAD, 0),
      newCustomers: first.length, firstAnswers: activation.converted, observed: activation.cohortSize,
      spend: costs.reduce((sum, row) => sum + row.cents!, 0), daysEntered: costs.length,
    };
  }));
  return {
    courses: [...courses.values()].sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name)),
    referrals, sales, team, subscriptions, checkout: { matured: starts.size, missingHash, unmatched: [...starts].filter(hash => !paid.has(hash)).length },
  };
}

export async function readFounderReport(db: Db, days: number, now = new Date()) {
  const window = reportingWindow(days, now);
  // Rank before applying the date window so a repeat buyer never becomes a new
  // customer after the first payment rolls out of view.
  const ranked = db.select({
    id: purchases.id,
    purchaseRank: sql<number>`ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(${purchases.email}))
      ORDER BY ${purchases.createdAt}, ${purchases.id})`.as("purchaseRank"),
  }).from(purchases).where(and(gt(purchases.amountCAD, 0), sql`LEFT(${purchases.stripeSessionId}, 8) = 'cs_live_'`,
    inArray(purchases.productKey, [...products.keys()]))).as("ranked");
  const latestReviews = db.select({ outcomeId: examOutcomeReviews.outcomeId,
    latestId: sql<number>`max(${examOutcomeReviews.id})`.as("latestId"),
  }).from(examOutcomeReviews).groupBy(examOutcomeReviews.outcomeId).as("mostRecentReview");
  const [orders, evidence, events, spend, outcomes, flex] = await Promise.all([
    db.select({ ...paidCourseColumns, currency: purchaseReadCurrency, purchaseRank: ranked.purchaseRank,
      referralSource: purchases.referralSource, province: purchases.province,
      receiptState: sql<string | null>`CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload}) THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.checkoutState')) END`,
      receiptSite: sql<string | null>`CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload}) THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.checkoutSite')) END`,
    }).from(purchases).innerJoin(ranked, eq(ranked.id, purchases.id))
      .leftJoin(purchaseEmailOutbox, eq(purchases.stripeSessionId, purchaseEmailOutbox.stripeSessionId))
      // Include today's late completions for the abandonment check only.
      .where(and(gte(purchases.createdAt, window.start), lt(purchases.createdAt, now))).orderBy(purchases.id),
    readPaidCourseEvidence(db, window.start),
    db.select({ eventName: productAnalyticsEvents.eventName, emailHash: productAnalyticsEvents.emailHash,
      occurredAt: productAnalyticsEvents.occurredAt, productKey: productAnalyticsEvents.productKey,
      metadata: productAnalyticsEvents.metadata,
    }).from(productAnalyticsEvents).where(and(gte(productAnalyticsEvents.occurredAt, window.start),
      inArray(productAnalyticsEvents.eventName, ["checkout_started", "checkout_completed", "subscription_renewed", "subscription_cancelled"]))),
    db.select({ day: acquisitionSpend.day, channel: acquisitionSpend.channel, currency: acquisitionSpend.currency,
      version: acquisitionSpend.version, cents: acquisitionSpend.cents,
    }).from(acquisitionSpend).where(and(gte(acquisitionSpend.day, window.days[0]), lt(acquisitionSpend.day, window.end.toISOString().slice(0, 10)))),
    db.select({ outcome: examOutcomes, review: examOutcomeReviews }).from(examOutcomes)
      .leftJoin(latestReviews, eq(latestReviews.outcomeId, examOutcomes.id))
      .leftJoin(examOutcomeReviews, eq(examOutcomeReviews.id, latestReviews.latestId))
      .where(and(gte(examOutcomes.recordedAt, window.start), lt(examOutcomes.recordedAt, window.end))),
    db.select({ status: teamFlexOrders.status, manager: teamFlexOrders.managerEmail })
      .from(teamFlexOrders).where(and(gte(teamFlexOrders.createdAt, window.start), lt(teamFlexOrders.createdAt, window.end))),
  ]);
  const teams = flex.filter(row => !isInternalBuyerEmail(row.manager));
  return {
    ...founderSales(orders, evidence, events, spend, window, now),
    days: window.days, spend, outcomes: outcomeSources(outcomes),
    teamOrders: { created: teams.length, paid: teams.filter(row => row.status === "paid").length },
  };
}
