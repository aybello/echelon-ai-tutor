import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { stripeEventLog } from "../../drizzle/schema";
import { CATALOGUE_VERSION } from "../../shared/pricingCatalogue";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { getUsTeamTotalPriceUsdCents, type TeamStreamTier } from "../../shared/teamPricing";
import type { Database } from "./eventLedger";
import { buildTeamSubscriptionBillingDocumentOptions } from "./teamBillingDocuments";

export const US_TEAM_READ_OPTIONS = { timeout: 5000, maxNetworkRetries: 0 };
export const US_TEAM_POLICY = "us-annual-automatic-tax-v1";
export const US_TEAM_ORDER = "teams.us.checkout";
export const US_TEAM_BILLING = "stripe-us-12m";
export interface UsTeamOrder {
  managerEmail: string;
  orgName: string;
  tier: TeamStreamTier;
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
  return digest([US_TEAM_POLICY, catalogueVersion, order.managerEmail, order.orgName, order.tier,
    order.seats, order.priceId, getUsTeamTotalPriceUsdCents(order.tier, order.seats)]);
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
          session.metadata.us_team_attempt !== String(row.attemptCount)) conflict();
      if (session.status === "expired" && !session.subscription && session.payment_status === "unpaid") {
        await tx.update(stripeEventLog).set({ ...fresh, attemptCount: row.attemptCount + 1 })
          .where(eq(stripeEventLog.id, row.id));
        return { number: row.attemptCount + 1 };
      }
      if (session.status !== "open" || !session.url || row.processingToken !== fingerprint ||
          session.mode !== "subscription" || session.currency !== "usd" ||
          session.amount_subtotal !== getUsTeamTotalPriceUsdCents(order.tier, order.seats)) conflict();
      return { url: session.url, number: row.attemptCount };
    }
    // Stripe can prune idempotency keys after 24 hours. Never retry an unknown
    // outcome beyond that window or issue another order to work around it.
    if (row.processingToken !== fingerprint || !row.processingStartedAt ||
      Date.now() - row.processingStartedAt.getTime() > 20 * 60 * 60 * 1000) conflict();
    return { number: row.attemptCount };
  });
  if (attempt.url) return { url: attempt.url };

  const { managerEmail, orgName, tier, seats, priceId } = order;
  const metadata = {
    type: "org", subscription_province: "united-states", subscription_tier: tier,
    term_months: "12", org_name: orgName, manager_email: managerEmail, seats: String(seats),
    pricing_model: "graduated", catalogue_version: CATALOGUE_VERSION,
    expected_total_cents: String(getUsTeamTotalPriceUsdCents(tier, seats)),
    us_team_policy: US_TEAM_POLICY, us_team_order: id, us_team_attempt: String(attempt.number),
  };
  const session = await sessions.create({
    mode: "subscription", customer_email: managerEmail,
    line_items: [{ price: priceId, quantity: seats }],
    ...buildTeamSubscriptionBillingDocumentOptions(),
    payment_method_types: ["card"], currency: "usd",
    adaptive_pricing: { enabled: false }, allow_promotion_codes: false,
    automatic_tax: { enabled: true }, metadata, subscription_data: { metadata },
    success_url: SITE_ORIGINS.US + "/team?session_id={CHECKOUT_SESSION_ID}",
    cancel_url: SITE_ORIGINS.US + "/us/teams",
  }, { idempotencyKey: id + "." + attempt.number });
  if (!session.id || !session.url || session.status !== "open" || session.mode !== "subscription" ||
      session.currency !== "usd" || session.metadata?.us_team_order !== id ||
      session.metadata.us_team_attempt !== String(attempt.number) ||
      session.amount_subtotal !== Number(metadata.expected_total_cents)) conflict();

  await db.update(stripeEventLog).set({ stripeObjectId: session.id }).where(and(
    eq(stripeEventLog.stripeEventId, id), eq(stripeEventLog.processingToken, fingerprint),
    eq(stripeEventLog.status, "us_checkout"), eq(stripeEventLog.attemptCount, attempt.number),
  ));
  return { url: session.url };
}
