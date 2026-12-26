import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type Stripe from "stripe";
import { organizations, stripeEventLog, teamFlexOrderItems, teamFlexOrders } from "../../drizzle/schema";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { getCourseByKey } from "../../shared/courseRegistry";
import { US_FLEX_MONTHS, US_FLEX_POLICY, quoteUsFlex, usFlexPrice, type UsFlexLine } from "../../shared/usFlex";
import { buildProvisionalCoursePassOrganization } from "../teams/flexCheckoutOrganization";
import { currentUsTeamKeys } from "../commercialAvailability";
import { buildTeamFlexBillingDocumentOptions } from "./teamBillingDocuments";
import { US_TEAM_READ_OPTIONS } from "./usTeamCheckout";
import type { Database } from "./eventLedger";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
type Order = { manager: string; name: string; requestId: string; items: UsFlexLine[]; expectedTotalBeforeTaxCents: number };
const conflict = (): never => { throw new TRPCError({ code: "CONFLICT", message: "Check your existing order before paying again." }); };
export function flexProof(manager: string, orgId: number, orderId: number, items: {
  courseKey: string; quantity: number; termMonths: number; discountedUnitPriceCents: number; listUnitPriceCents: number;
}[]) {
  return hash([US_FLEX_POLICY, manager, orgId, orderId, items.map(i =>
    [i.courseKey, i.quantity, i.termMonths, i.discountedUnitPriceCents, i.listUnitPriceCents]).sort()]);
}

export async function openUsFlex(db: Database, order: Order, sessions: Stripe["checkout"]["sessions"]) {
  const { manager, name, items } = order;
  const keys = new Set(await currentUsTeamKeys("all-access", db));
  const quote = quoteUsFlex(items, items.flatMap(({ courseKey }) => {
    const price = keys.has(courseKey) && usFlexPrice(courseKey);
    return price ? [price] : [];
  }));
  if (!quote || quote.count < 2 || quote.total !== order.expectedTotalBeforeTaxCents) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Review available courses, quantities and US pricing." });
  }
  const lines = quote.lines.map(({ courseKey, quantity, unitCents, listCents }) => ({
    courseKey, quantity, termMonths: US_FLEX_MONTHS, examFamily: "us-state", pricingBand: US_FLEX_POLICY,
    courseLevel: null, listUnitPriceCents: listCents, discountedUnitPriceCents: unitCents,
    discountRate: "0.2000", lineTotalCents: quantity * unitCents,
  }));
  // The checkout-only proof identifies a manager. It cannot select an
  // arbitrary organization, mint a login or create a learner membership.
  const id = "us_flex_" + hash([manager, order.requestId]);
  const token = hash([manager, name, lines]);
  const { orderId, orgId, priorSession } = await db.transaction(async tx => {
    await tx.insert(stripeEventLog).values({ stripeEventId: id, eventType: "teams.us.flex",
      status: "us_flex_checkout", processingStartedAt: new Date(), processingToken: token })
      .onDuplicateKeyUpdate({ set: { stripeEventId: id } });
    const [lock] = await tx.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, id)).limit(1).for("update");
    if (!lock || lock.eventType !== "teams.us.flex" || lock.processingToken !== token ||
        !lock.processingStartedAt || Date.now() - lock.processingStartedAt.getTime() > 20 * 3600000) return conflict();
    if (lock.stripeObjectId) {
      const [saved] = await tx.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, Number(lock.stripeObjectId))).limit(1);
      if (!saved || saved.status !== "pending" || saved.managerEmail !== manager ||
          saved.currency !== "usd" || saved.organizationId !== lock.orgId || saved.totalBeforeTaxCents !== quote.total) return conflict();
      return { orderId: saved.id, orgId: saved.organizationId, priorSession: saved.stripeCheckoutSessionId };
    }
    // Keep pass inventory independent of any recurring term or cancellation.
    const matches = await tx.select().from(organizations).where(and(eq(organizations.managerEmail, manager),
      eq(organizations.name, name), eq(organizations.province, "united-states"),
      eq(organizations.billingType, "course-pass"))).for("update");
    if (matches.length > 1 || matches.some(o => o.managerEmail !== manager || o.name !== name ||
        o.tier !== "course-pass" || o.seatsTotal !== 0 || !["active","pending"].includes(o.status))) return conflict();
    const orgId = matches[0]?.id ?? Number((await tx.insert(organizations).values(
      buildProvisionalCoursePassOrganization({ organizationName: name, managerEmail: manager, province: "united-states" })
    ))[0].insertId);
    const [result] = await tx.insert(teamFlexOrders).values({
      organizationId: orgId, purchaserUserId: null, managerEmail: manager, totalLicences: quote.count,
      subtotalCents: quote.total, discountRate: "0.2000", discountCents: quote.regular - quote.total,
      totalBeforeTaxCents: quote.total, currency: "usd", status: "pending", overlapAcknowledged: false,
    });
    const orderId = Number(result.insertId);
    if (!orgId || !orderId) return conflict();
    await tx.insert(teamFlexOrderItems).values(lines.map(line => ({ ...line, orderId })));
    await tx.update(stripeEventLog).set({ orgId, stripeObjectId: String(orderId) }).where(eq(stripeEventLog.id, lock.id));
    return { orderId, orgId, priorSession: null };
  });
  const proof = flexProof(manager, orgId, orderId, lines);
  const metadata = { type: "team_flex", teamFlexOrderId: String(orderId), us_flex_policy: US_FLEX_POLICY, us_flex_cart: proof };
  const session = priorSession ? await sessions.retrieve(priorSession, {}, US_TEAM_READ_OPTIONS) : await sessions.create({
    mode: "payment", currency: "usd", payment_method_types: ["card"], customer_creation: "always",
    adaptive_pricing: { enabled: false }, automatic_tax: { enabled: true }, allow_promotion_codes: false,
    ...buildTeamFlexBillingDocumentOptions({ organizationName: name, billingEmail: manager, orderId }),
    metadata, line_items: lines.map(line => ({
      quantity: line.quantity, price_data: {
        currency: "usd", unit_amount: line.discountedUnitPriceCents, tax_behavior: "exclusive",
        product_data: { name: getCourseByKey(line.courseKey)!.displayName,
          description: "Echelon Teams Flex · 6 months from activation · one-time payment" },
      },
    })),
    success_url: SITE_ORIGINS.US + "/team?flex_order_id=" + orderId + "&session_id={CHECKOUT_SESSION_ID}",
    cancel_url: SITE_ORIGINS.US + "/us/teams?plan=flex#team-plans",
  }, { idempotencyKey: id });
  if (!session.id || (priorSession && session.id !== priorSession) || !session.url || session.status !== "open" ||
      session.mode !== "payment" || session.payment_status !== "unpaid" || session.currency !== "usd" ||
      session.amount_subtotal !== quote.total || !session.automatic_tax?.enabled ||
      !Object.entries(metadata).every(([k, v]) => session.metadata?.[k] === v)) return conflict();
  await db.transaction(async tx => {
    const [row] = await tx.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, orderId)).limit(1).for("update");
    if (!row || row.status !== "pending" || (row.stripeCheckoutSessionId && row.stripeCheckoutSessionId !== session.id)) return conflict();
    await tx.update(teamFlexOrders).set({ stripeCheckoutSessionId: session.id }).where(eq(teamFlexOrders.id, orderId));
  });
  return { url: session.url, orderId };
}
