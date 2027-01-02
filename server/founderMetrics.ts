import { createHash } from "node:crypto";
import { and, eq, gt, gte, inArray, lt, lte, or, sql } from "drizzle-orm";
import { acquisitionSpend, examOutcomes, examOutcomeReviews, productAnalyticsEvents, purchaseEmailOutbox, purchases, teamFlexOrders } from "../drizzle/schema";
import { channels, regionForMarket, type Channel } from "../shared/marketingDimensions";
import { metaAdCountry, metaAdMarket, metaMarkets, usMetaMarkets } from "../shared/metaCampaigns";
import { ALL_PRODUCTS } from "../shared/products";
import { getInternalBuyerEmails, isInternalBuyerEmail, isRealRevenueRow } from "../shared/revenueReporting";
import { hashAnalyticsEmail } from "./analytics";
import type { getDb } from "./db";
import { checkoutHash, savedMetaAttribution } from "./marketingDimensions";
import { paidCourseColumns, paidCourseStarts, readPaidCourseEvidence } from "./paidCourseActivation";
import { purchaseReadCurrency } from "./purchaseCurrencySql";
import { isPersonalCoursePayment } from "./stripe/operatorReceipt";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Outcome = typeof examOutcomes.$inferSelect;
type Review = Pick<typeof examOutcomeReviews.$inferSelect, "decision" | "revision" | "id">;
type Spend = Pick<typeof acquisitionSpend.$inferSelect, "channel" | "currency" | "day" | "cents" | "version">;
type Payment = Parameters<typeof paidCourseStarts>[0][number] & {
  utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null;
  currency: "cad" | "usd"; purchaseRank: number | null; referralSource: string | null;
  receiptState: string | null; receiptSite: string | null; province: string | null;
};
type ReportEvent = Pick<typeof productAnalyticsEvents.$inferSelect, "eventName" | "productKey" | "metadata" | "emailHash" | "occurredAt">
  & { anonymousHash?: string | null };
const marketEvents = ["meta_landing", "meta_practice_started", "meta_preview_signup"];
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

function dimensions(event: ReportEvent) {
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

function checkoutMatcher(events: ReportEvent[], since: Date, now: Date) {
  const internal = new Set(getInternalBuyerEmails().map(hashAnalyticsEmail));
  const completed = new Map<string, { event: ReportEvent; meta: Record<string, unknown> }>();
  const conflicts = new Set<string>();
  for (const event of events) {
    if (event.eventName !== "checkout_completed" || event.occurredAt < since || event.occurredAt > now) continue;
    const meta = dimensions(event);
    const hash = meta.checkoutHash;
    if (typeof hash === "string") {
      if (!event.productKey || !products.has(event.productKey) || (event.emailHash && internal.has(event.emailHash))
        || meta.subscriptionType === "organization") {
        conflicts.add(hash);
        continue;
      }
      const prior = completed.get(hash);
      if (prior && (prior.event.emailHash !== event.emailHash || prior.event.productKey !== event.productKey ||
        ["channel","market","region","amountCents","currency"].some(key => prior.meta[key] !== meta[key]))) {
        conflicts.add(hash);
      }
      // All replays must agree on the ad. A missing or disputed code stays
      // missing on later replays without discarding verified channel totals.
      if (prior && prior.meta.metaAd !== meta.metaAd) delete meta.metaAd;
      completed.set(hash, {event, meta});
    }
  }
  return (order: Payment): Record<string, unknown> => {
    const hash = checkoutHash(order.stripeSessionId);
    if (conflicts.has(hash)) return {};
    const match = completed.get(hash);
    const saved = savedMetaAttribution(order);
    // Only recover missing telemetry. Never override a conflicting completion
    // or infer a purchase from an earlier visit or checkout start.
    if (!match) return saved ?? {};
    if (match.event.emailHash !== hashAnalyticsEmail(order.email) || match.event.productKey !== order.productKey ||
      match.meta.currency !== order.currency || match.meta.amountCents !== order.amountCAD) return {};
    if (saved && (match.meta.channel !== saved.channel || match.meta.market !== saved.market)) return {};
    if (saved && match.meta.metaAd !== saved.metaAd) return { ...match.meta, metaAd: undefined };
    return match.meta;
  };
}

// Keep all individual sales displays on the same qualification and payment
// identity rules. Acquisition and expiry dates affect activation separately.
function saleIdentity(order: Payment) {
  if (!order.email.trim() || !order.stripeSessionId.startsWith("cs_live_") ||
    !isPersonalCoursePayment(order) || !isRealRevenueRow(order) ||
    isInternalBuyerEmail(order.email) || !["active", "expired"].includes(order.status)) return null;
  return order.stripePaymentIntentId ?? order.stripeSessionId;
}

function trendBounds(window: ReturnType<typeof reportingWindow>) {
  const year = Date.UTC(window.end.getUTCFullYear(), 0, 1);
  const month = Date.UTC(window.end.getUTCFullYear(), window.end.getUTCMonth(), 1);
  const previous = window.start.getTime() - window.days.length * DAY;
  return { year, month, previous, from: new Date(Math.min(year, previous)) };
}

/** Gross individual receipts in native minor units. Calendar totals include
 * today. The two chart windows contain complete UTC days only. */
export function founderTrend(orders: Payment[], window: ReturnType<typeof reportingWindow>, now: Date,
  metadata: (order: Payment) => Record<string, unknown> = () => ({})) {
  const { year, month, previous, from } = trendBounds(window);
  type Region = { region: string; orders: number; previousOrders: number };
  const byRegion = { cad: new Map<string, Region>(), usd: new Map<string, Region>() };
  const series = () => ({
    today: 0, month: 0, year: 0, regions: [] as Region[],
    points: window.days.map((day, index) => ({
      day, cents: 0, orders: 0,
      previousDay: new Date(previous + index * DAY).toISOString().slice(0, 10),
      previousCents: 0, previousOrders: 0,
    })),
  });
  const trend = { asOf: now.toISOString(), cad: series(), usd: series() };
  // Match the acquisition table's deduplication within its own date range.
  // Neither the selected length nor a prior-year sale changes calendar totals.
  const yearPayments = new Set<string>();
  const currentPayments = new Set<string>();
  const previousPayments = new Set<string>();
  for (const row of orders) {
    const time = row.createdAt.getTime();
    if (!Number.isFinite(time) || time < +from || time > +now) continue;
    const payment = saleIdentity(row);
    if (!payment) continue;
    const totals = trend[row.currency];
    if (time >= year && !yearPayments.has(payment)) {
      totals.year += row.amountCAD;
      if (time >= month) totals.month += row.amountCAD;
      if (time >= +window.end) totals.today += row.amountCAD;
      yearPayments.add(payment);
    }
    if (time < previous || time >= +window.end) continue;
    const current = time >= +window.start;
    const seen = current ? currentPayments : previousPayments;
    if (seen.has(payment)) continue;
    seen.add(payment);
    const {region} = location(row, metadata(row));
    if (region !== "unknown") {
      const regions = byRegion[row.currency];
      const counts = regions.get(region) ?? {region, orders: 0, previousOrders: 0};
      if (current) counts.orders++;
      else counts.previousOrders++;
      regions.set(region, counts);
    }
    const point = totals.points[Math.floor((time - (current ? +window.start : previous)) / DAY)];
    if (current) {
      point.orders++;
      point.cents += row.amountCAD;
    } else {
      point.previousOrders++;
      point.previousCents += row.amountCAD;
    }
  }
  for (const currency of ["cad","usd"] as const) {
    trend[currency].regions = [...byRegion[currency].values()]
      .sort((a,b) => b.orders - a.orders || a.region.localeCompare(b.region));
  }
  return trend;
}

function campaignCounts({ id, name }: { id: string; name: string }) {
  return {
    id, name, visitors: new Set<string>(), practiceStarts: new Set<string>(), signups: new Set<string>(),
    orders: 0, revenueCents: 0, newCustomers: 0,
  };
}

function campaignSummary(row: ReturnType<typeof campaignCounts>) {
  return {
    id: row.id, name: row.name, visitors: row.visitors.size, practiceStarts: row.practiceStarts.size,
    signups: row.signups.size, orders: row.orders, revenueCents: row.revenueCents, newCustomers: row.newCustomers,
  };
}

export function founderSales(orders: Payment[], evidence: Parameters<typeof paidCourseStarts>[1],
  events: ReportEvent[], spend: Spend[], window: ReturnType<typeof reportingWindow>, now: Date,
  metadata = checkoutMatcher(events, window.start, now)) {
  const starts = new Set<string>(), paid = new Set<string>();
  const internal = new Set(getInternalBuyerEmails().map(hashAnalyticsEmail));
  const canada = metaMarkets.map(campaignCounts);
  const us = usMetaMarkets.map(campaignCounts);
  const markets = new Map([...canada, ...us].map(row => [row.id, row]));
  function taggedMarket(meta: Record<string, unknown>) {
    // Early Canadian browser events had no storefront. US events always require it.
    const country = metaAdCountry(meta.metaAd);
    if (meta.channel !== "meta" || !country || country !== (meta.market === undefined ? "CA" : meta.market)) return;
    if (meta.currency !== undefined && meta.currency !== (country === "US" ? "usd" : "cad")) return;
    const id = metaAdMarket(meta.metaAd);
    return id ? markets.get(id) : undefined;
  }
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
    if (marketEvents.includes(event.eventName)) {
      if (event.occurredAt >= window.end) continue;
      const row = taggedMarket(meta);
      // Each measure has its own identity. An email never substitutes for a browser.
      const identity = event.eventName === "meta_preview_signup" ? event.emailHash : event.anonymousHash;
      if (!row || !identity || !/^[a-f0-9]{64}$/.test(identity)) continue;
      if (event.eventName === "meta_preview_signup") row.signups.add(identity);
      else if (event.eventName === "meta_practice_started") row.practiceStarts.add(identity);
      else row.visitors.add(identity);
      continue;
    }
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
    // lost or the order was later refunded. A checkout start never earns credit.
    if (order.createdAt <= now && order.stripeSessionId.startsWith("cs_live_") && isPersonalCoursePayment(order)) {
      if (isInternalBuyerEmail(order.email)) starts.delete(hash);
      else paid.add(hash);
    }
    if (order.createdAt < window.start || order.createdAt >= window.end) continue;
    const payment = saleIdentity(order);
    if (!payment || payments.has(payment)) continue;
    payments.add(payment);
    const meta = metadata(order);
    const channel = meta.channel === "google" || meta.channel === "meta" ? meta.channel : "unknown";
    rows.get(channel)!.push(order);
    referrals.eligibleOrders++;
    if (["My employer","Word of mouth / colleague","Instagram","Facebook","Google Search","LinkedIn","Other"].includes(order.referralSource ?? "")) referrals.answered++;
    if (order.referralSource === "My employer") referrals.employer++;
    if (order.referralSource === "Word of mouth / colleague") referrals.colleague++;
    const {market, region} = location(order, meta);
    // Check the storefront and currency, but never infer the ad target from a state or province.
    const storefront = order.currency === "usd" ? "US" : "CA";
    if (meta.market === storefront && market === storefront &&
      (order.receiptSite == null || order.receiptSite === storefront)) {
      const row = taggedMarket(meta);
      if (row) {
        row.orders++;
        row.revenueCents += order.amountCAD;
        if (Number(order.purchaseRank) === 1) row.newCustomers++;
      }
    }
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
    metaMarkets: canada.map(campaignSummary),
    usMetaMarkets: us.map(campaignSummary).filter(row => row.visitors || row.practiceStarts || row.signups || row.orders),
    courses: [...courses.values()].sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name)),
    referrals, sales, team, subscriptions, checkout: { matured: starts.size, missingHash, unmatched: [...starts].filter(hash => !paid.has(hash)).length },
  };
}

async function readFounderEvents(db: Db, window: ReturnType<typeof reportingWindow>, comparisonStart: Date, now: Date) {
  const events = productAnalyticsEvents;
  const period = or(
    // A delayed completion can still verify a purchase or close an observed checkout.
    and(eq(events.eventName, "checkout_completed"), gte(events.occurredAt, comparisonStart), lte(events.occurredAt, now)),
    and(gte(events.occurredAt, window.start), lt(events.occurredAt, window.end), or(
      inArray(events.eventName, ["checkout_started", "subscription_renewed", "subscription_cancelled"]),
      // The parsed tag is validated again in founderSales.
      inArray(events.eventName, marketEvents),
    )),
  );
  const result: ReportEvent[] = [];
  const batch = 25_000;
  let after = 0;
  while (true) {
    const page = await db.select({
      id: events.id, eventName: events.eventName, emailHash: events.emailHash, anonymousHash: events.anonymousHash,
      occurredAt: events.occurredAt, productKey: events.productKey, metadata: events.metadata,
    }).from(events).where(and(gt(events.id, after), period)).orderBy(events.id).limit(batch);
    result.push(...page);
    if (page.length < batch) return result;
    after = page[page.length - 1].id;
  }
}

export async function readFounderReport(db: Db, days: number, now = new Date()) {
  const window = reportingWindow(days, now);
  const { from, previous } = trendBounds(window);
  const comparisonStart = new Date(previous);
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
      utmSource: purchases.utmSource, utmMedium: purchases.utmMedium, utmCampaign: purchases.utmCampaign,
      referralSource: purchases.referralSource, province: purchases.province,
      receiptState: sql<string | null>`CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload}) THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.checkoutState')) END`,
      receiptSite: sql<string | null>`CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload}) THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.checkoutSite')) END`,
    }).from(purchases).innerJoin(ranked, eq(ranked.id, purchases.id))
      .leftJoin(purchaseEmailOutbox, and(gte(purchases.createdAt, comparisonStart),
        eq(purchases.stripeSessionId, purchaseEmailOutbox.stripeSessionId)))
      // One ledger read serves both trend ranges and calendar totals. Other
      // report data stays scoped to the original acquisition window.
      .where(and(gte(purchases.createdAt, from), lte(purchases.createdAt, now))).orderBy(purchases.id),
    readPaidCourseEvidence(db, window.start),
    readFounderEvents(db, window, comparisonStart, now),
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
  // Keep older telemetry out of current attribution even if it contains a
  // malformed replay of the same identifier. Both periods share one DB read.
  const metadata = checkoutMatcher(events, window.start, now);
  const priorMetadata = checkoutMatcher(events, comparisonStart, new Date(+window.start - 1));
  return {
    ...founderSales(orders.filter(row => row.createdAt >= window.start && row.createdAt < now), evidence, events, spend, window, now, metadata),
    trend: founderTrend(orders, window, now, row => row.createdAt < window.start ? priorMetadata(row) : metadata(row)),
    days: window.days, spend, outcomes: outcomeSources(outcomes),
    teamOrders: { created: teams.length, paid: teams.filter(row => row.status === "paid").length },
  };
}
