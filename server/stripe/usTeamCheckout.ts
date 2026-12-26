import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { stripeEventLog } from "../../drizzle/schema";
import { CATALOGUE_VERSION } from "../../shared/pricingCatalogue";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { getUsTeamTotalPriceUsdCents, type TeamStreamTier, type TeamTermMonths } from "../../shared/teamPricing";
import type { Database } from "./eventLedger";
import { buildTeamSubscriptionBillingDocumentOptions } from "./teamBillingDocuments";

export const US_TEAM_READ_OPTIONS = { timeout: 5000, maxNetworkRetries: 0 };
export const US_TEAM_POLICY = "us-annual-automatic-tax-v1";
export const US_TEAM_ORDER = "teams.us.checkout";
export { US_TEAM_BILLING } from "../../shared/usTeamBilling";
export const US_TEAM_SIX_MONTH_POLICY = "us-six-month-automatic-tax-v1";
export function usTeamPolicy(termMonths: TeamTermMonths = 12) {
  return termMonths === 6 ? US_TEAM_SIX_MONTH_POLICY : US_TEAM_POLICY;
}

export interface UsTeamOrder {
  managerEmail: string;
  orgName: string;
  tier: TeamStreamTier;
  termMonths?: TeamTermMonths;
  seats: number;
  priceId: string;
}

function digest(fields: unknown[]) {
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

/** Keep the payment identity stable across browsers and order edits. No PII in Stripe keys. */
export function usTeamOrderId({ managerEmail, orgName }: Pick<UsTeamOrder, "managerEmail" | "orgName">) {
  return "us_team_order_" + digest([managerEmail, orgName.trim().toLowerCase().replace(/\s+/g, " ")]);
}

export function usTeamOrderFingerprint(order: UsTeamOrder, catalogueVersion: string = CATALOGUE_VERSION) {
  // Keep the exact legacy annual fingerprint for payable checkouts and
  // renewals. A separate policy binds the six-month cadence to the order.
  return digest([usTeamPolicy(order.termMonths), catalogueVersion, order.managerEmail, order.orgName, order.tier,
    order.seats, order.priceId, getUsTeamTotalPriceUsdCents(order.tier, order.seats, order.termMonths)]);
}

function orderMetadata(order: UsTeamOrder, attempt: number, catalogueVersion: string) {
  const { managerEmail, orgName, tier, seats, termMonths = 12 } = order;
  return {
    type: "org", subscription_province: "united-states", subscription_tier: tier,
    term_months: String(termMonths), org_name: orgName, manager_email: managerEmail, seats: String(seats),
    pricing_model: "graduated", catalogue_version: catalogueVersion,
    expected_total_cents: String(getUsTeamTotalPriceUsdCents(tier, seats, termMonths)),
    us_team_policy: usTeamPolicy(termMonths), us_team_order: usTeamOrderId(order), us_team_attempt: String(attempt),
  };
}

/** Bind the hosted payment page to the same order before redirect and on fulfilment. */
export function matchesUsTeamCheckout(
  session: Stripe.Checkout.Session, order: UsTeamOrder, attempt: number, catalogueVersion: string = CATALOGUE_VERSION,
) {
  const metadata = orderMetadata(order, attempt, catalogueVersion);
  return session.mode === "subscription" && session.currency === "usd" && session.automatic_tax?.enabled === true &&
    (session.customer_email ?? session.customer_details?.email)?.trim().toLowerCase() === order.managerEmail &&
    session.amount_subtotal === Number(metadata.expected_total_cents) &&
    Object.entries(metadata).every(([key, value]) => session.metadata?.[key] === value);
}

function conflict(): never {
  throw new TRPCError({ code: "CONFLICT", message:
    "An order for this team already exists. Check your dashboard or contact support before starting another payment." });
}

/**
 * As in paymentState.ts, reserve a separate ledger namespace. Commit the request
 * fingerprint BEFORE the network call. Two workers can then only ask Stripe for
 * the same session, even if one response (or its following DB write) is lost.
 * A new attempt requires Stripe to confirm the previous session expired.
 */
export async function createUsTeamCheckout(db: Database, order: UsTeamOrder, sessions: Stripe["checkout"]["sessions"]) {
  const id = usTeamOrderId(order);
  const fingerprint = usTeamOrderFingerprint(order);
  const attempt = await db.transaction(async tx => {
    const fresh = {
      status: "us_checkout", processingToken: fingerprint, processingStartedAt: new Date(),
      stripeObjectId: null, orgId: null,
    };
    await tx.insert(stripeEventLog).values({
      stripeEventId: id, eventType: US_TEAM_ORDER, attemptCount: 1, ...fresh,
    }).onDuplicateKeyUpdate({ set: { stripeEventId: id } });
    const [row] = await tx.select().from(stripeEventLog)
      .where(eq(stripeEventLog.stripeEventId, id)).limit(1).for("update");
    if (!row || row.eventType !== US_TEAM_ORDER || row.status !== "us_checkout" || row.orgId) conflict();

    if (row.stripeObjectId) {
      const session = await sessions.retrieve(row.stripeObjectId, {}, US_TEAM_READ_OPTIONS);
      if (session.id !== row.stripeObjectId || session.metadata?.us_team_order !== id ||
          session.metadata.us_team_attempt !== String(row.attemptCount) ||
          session.metadata.manager_email !== order.managerEmail) conflict();
      if (session.status === "expired" && !session.subscription && session.payment_status === "unpaid") {
        await tx.update(stripeEventLog).set({ ...fresh, attemptCount: row.attemptCount + 1 })
          .where(eq(stripeEventLog.id, row.id));
        return { number: row.attemptCount + 1 };
      }
      if (session.status !== "open" || !session.url || row.processingToken !== fingerprint ||
          session.payment_status !== "unpaid" || !matchesUsTeamCheckout(session, order, row.attemptCount)) conflict();
      return { url: session.url, number: row.attemptCount };
    }
    // Stripe can prune idempotency keys after 24 hours. Never retry an unknown
    // outcome beyond that window or issue another order to work around it.
    if (row.processingToken !== fingerprint || !row.processingStartedAt ||
      Date.now() - row.processingStartedAt.getTime() > 20 * 60 * 60 * 1000) conflict();
    return { number: row.attemptCount };
  });
  if (attempt.url) return { url: attempt.url };

  const { managerEmail, seats, priceId } = order;
  const metadata = orderMetadata(order, attempt.number, CATALOGUE_VERSION);
  const session = await sessions.create({
    mode: "subscription", customer_email: managerEmail,
    line_items: [{ price: priceId, quantity: seats }],
    ...buildTeamSubscriptionBillingDocumentOptions(),
    payment_method_types: ["card"], currency: "usd",
    adaptive_pricing: { enabled: false }, allow_promotion_codes: false,
    automatic_tax: { enabled: true }, metadata, subscription_data: { metadata },
    success_url: SITE_ORIGINS.US + "/team?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: SITE_ORIGINS.US + (order.termMonths === 6
      ? "/us/teams?plan=six-month&seats=" + seats + "#team-plans" : "/us/teams"),
  }, { idempotencyKey: id + "." + attempt.number });
  if (!session.id || !session.url || session.status !== "open" || session.payment_status !== "unpaid" ||
      !matchesUsTeamCheckout(session, order, attempt.number)) conflict();

  // A webhook or concurrent retry may win while Stripe's response is in flight.
  // A late response must never overwrite a different session or return a stale URL.
  await db.transaction(async tx => {
    const [row] = await tx.select().from(stripeEventLog)
      .where(eq(stripeEventLog.stripeEventId, id)).limit(1).for("update");
    if (!row || row.eventType !== US_TEAM_ORDER || row.status !== "us_checkout" || row.orgId ||
        row.attemptCount !== attempt.number || row.processingToken !== fingerprint ||
        (row.stripeObjectId && row.stripeObjectId !== session.id)) conflict();
    if (!row.stripeObjectId) {
      await tx.update(stripeEventLog).set({ stripeObjectId: session.id }).where(eq(stripeEventLog.id, row.id));
    }
  });
  return { url: session.url };
}
