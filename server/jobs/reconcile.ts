/**
 * Stripe purchase reconciliation helper.
 * Can be called from the admin tRPC procedure OR the scheduled cron job.
 * It reports missing paid sessions but never grants learner access.
 */
import Stripe from "stripe";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../db";
import { purchases, subscriptions, organizations, organizationMembers, teamFlexOrders, teamFlexOrderItems, teamFlexLicences } from "../../drizzle/schema";
import { normalizeEmail } from "../_core/access";
import { getSubscriptionPeriod } from "../stripe/subscriptionPeriod";
import { isSubscriptionProvince, isSubscriptionTier, subscriptionProvinceForOrg, type SubscriptionTier as ST, type SubscriptionProvince as SP } from "../stripe/subscriptionProducts";
import { isTeamRegion } from "../../shared/teamPricing";
import {
  usesTwelveMonthIndividualExamPassPolicy,
} from "../stripe/individualExamPass";
import { readPaymentState } from "../stripe/paymentState";
import { normalizePaymentIntentId, PaymentAccessBlockedError, paymentTimestampFromSuccessfulPaymentIntent } from "../stripe/paymentTimestamp";
import { reportFlexPaymentFailure } from "../teams/flexPaymentAlerts";

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return new Stripe(key, { apiVersion: "2026-07-29.dahlia" as NonNullable<ConstructorParameters<typeof Stripe>[1]>["apiVersion"] });
}

export interface ReconcileResult {
  recovered: number;
  skipped: number;
  details: { email: string; productKey: string; sessionId: string }[];
  errors: string[];
}

export async function runReconciliation(hoursBack: number = 48, assertOwned: () => Promise<void> = async () => {}): Promise<ReconcileResult> {
  const stripe = getStripe();
  const db = await getDb();
  if (!db) throw new Error("Database unavailable while reconciling purchases");

  const since = Math.floor(Date.now() / 1000) - hoursBack * 3600;
  const recovered: { email: string; productKey: string; sessionId: string }[] = [];
  const skipped: string[] = [];
  const errors: string[] = [];

  let hasMore = true;
  let startingAfter: string | undefined;

  while (hasMore) {
    const params: Stripe.Checkout.SessionListParams = {
      limit: 100,
      created: { gte: since },
      status: "complete",
    };
    if (startingAfter) params.starting_after = startingAfter;

    const page = await stripe.checkout.sessions.list(params);

    for (const session of page.data) {
      await assertOwned();
      try {
        if (session.metadata?.type === "team_flex") {
          skipped.push(session.id);
          if (session.payment_status !== "paid") continue;
          const rawId = session.metadata.teamFlexOrderId ?? "";
          const orderId = /^\d+$/.test(rawId) ? Number(rawId) : 0;
          const [order] = await db.select().from(teamFlexOrders).where(eq(teamFlexOrders.id, orderId)).limit(1);
          let reason: string | null = null;
          if (!order) reason = "paid checkout has no matching Flex order";
          else if (["refunded", "disputed", "partially_refunded"].includes(order.status)) continue;
          else if (order.stripeCheckoutSessionId !== session.id) reason = "checkout session does not match the stored order";
          else if (order.status !== "paid" || !order.paidAt) reason = `paid checkout has order state ${order.status}`;
          else {
            const [inventory] = await db.select({ quantity: sql<number>`COUNT(*)` }).from(teamFlexLicences)
              .innerJoin(teamFlexOrderItems, eq(teamFlexOrderItems.id, teamFlexLicences.orderItemId))
              .where(eq(teamFlexOrderItems.orderId, orderId));
            if (Number(inventory?.quantity ?? 0) !== order.totalLicences) reason = "paid order licence inventory is incomplete";
            else {
              const [org] = await db.select().from(organizations).where(eq(organizations.id, order.organizationId)).limit(1);
              const [manager] = await db.select({ id: organizationMembers.id }).from(organizationMembers)
                .where(and(eq(organizationMembers.orgId, order.organizationId),
                  sql`LOWER(TRIM(${organizationMembers.email})) = ${normalizeEmail(order.managerEmail)}`,
                  eq(organizationMembers.role, "manager"), eq(organizationMembers.status, "assigned"))).limit(1);
              if (!org || org.status !== "active") reason = "paid order organization is not active";
              else if (!manager) reason = "paid order manager setup is incomplete";
              else if (org.billingType === "course-pass" && !org.onboardingEmailSentAt) reason = "paid order manager onboarding has no delivery receipt";
            }
          }
          if (reason) {
            errors.push(`${session.id}: ${reason}; owner review required`);
            await assertOwned();
            await reportFlexPaymentFailure(db, orderId, session.id, reason);
          }
          continue;
        }
        const productKey = session.metadata?.product_key;
        if (session.metadata?.type === "team_hiring_addon" || session.metadata?.hiring_type === "team_hiring_addon") {
          skipped.push(`${session.id}: Hiring checkout handled by dedicated reconciler`);
          continue;
        }
        const email =
          (session as any).customer_details?.email ??
          session.customer_email ??
          session.metadata?.customer_email;

        if (!productKey || !email || session.payment_status !== "paid") {
          skipped.push(session.id);
          continue;
        }

        // Reconciliation observes fulfillment; only the signed webhook (or
        // evidence-bound historical recovery) may create a purchase. Include
        // refunded/expired rows: replay must never restore revoked access.
        const [existing] = await db
          .select({ id: purchases.id, email: purchases.email, productKey: purchases.productKey, status: purchases.status })
          .from(purchases)
          .where(eq(purchases.stripeSessionId, session.id))
          .limit(1);
        let blocked: string | null = null;
        if (session.payment_intent) {
          const paymentIntentId = normalizePaymentIntentId(session.payment_intent);
          const state = await readPaymentState(db, paymentIntentId);
          if (state !== "clear") blocked = state;
          else {
            try {
              await paymentTimestampFromSuccessfulPaymentIntent(paymentIntentId,
                id => stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] }));
            } catch (error) {
              if (!(error instanceof PaymentAccessBlockedError)) throw error;
              blocked = error.reason;
            }
          }
        }
        if (blocked) {
          skipped.push(session.id);
          if (existing?.status === "active") {
            errors.push(`${session.id}: active access conflicts with ${blocked} payment state; signed event replay and owner review required`);
          } else if (!existing) {
            errors.push(`${session.id}: ${blocked} payment must not grant access; no recovery permitted`);
          }
          continue;
        }
        if (existing) {
          skipped.push(session.id);
          if (normalizeEmail(existing.email) !== normalizeEmail(email) || existing.productKey !== productKey) {
            errors.push(`${session.id}: recorded purchase does not match checkout identity/product; manual investigation required`);
          }
          continue;
        }

        const currentPolicy = usesTwelveMonthIndividualExamPassPolicy(
          session.metadata?.individual_access_policy,
        );
        const message = currentPolicy
          ? `${session.id}: current Individual Exam Pass requires signed webhook replay`
          : `${session.id}: historical Individual Exam Pass requires evidence-bound recovery`;
        skipped.push(session.id);
        errors.push(message);
        console.error("[reconcile] " + message);
      } catch (err: any) {
        errors.push(`${session.id}: ${err.message}`);
        console.error(`[reconcile] Error processing session ${session.id}:`, err.message);
      }
    }

    hasMore = page.has_more;
    if (page.data.length > 0) startingAfter = page.data[page.data.length - 1].id;
  }

  return { recovered: recovered.length, skipped: skipped.length, details: recovered, errors };
}

export interface SubscriptionReconcileResult {
  recovered: number;
  skipped: number;
  errors: string[];
  details: { email: string; tier: string; province: string; stripeSubscriptionId: string }[];
}

/**
 * Backfill subscriptions that were dropped due to the period-end bug
 * (Stripe API 2026-03-25.dahlia moved current_period_end onto subscription items).
 *
 * Pages through ALL Stripe subscriptions (status: "all"), skips any that already
 * exist in the DB by stripeSubscriptionId, and inserts the missing rows.
 * Safe to run multiple times — idempotent by stripeSubscriptionId.
 */
export async function runSubscriptionReconciliation(): Promise<SubscriptionReconcileResult> {
  const stripe = getStripe();
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const recovered: SubscriptionReconcileResult["details"] = [];
  const skipped: string[] = [];
  const errors: string[] = [];

  let hasMore = true;
  let startingAfter: string | undefined;

  while (hasMore) {
    const params: Stripe.SubscriptionListParams = { status: "all", limit: 100 };
    if (startingAfter) params.starting_after = startingAfter;
    const page = await stripe.subscriptions.list(params);

    for (const sub of page.data) {
      try {
        if (sub.metadata?.type === "team_hiring_addon" || sub.metadata?.hiring_type === "team_hiring_addon") {
          skipped.push(`${sub.id}: Hiring subscription handled by dedicated reconciler`);
          continue;
        }
        const [organization] = await db.select({ id: organizations.id }).from(organizations)
          .where(eq(organizations.stripeSubscriptionId, sub.id)).limit(1);
        if (sub.metadata?.type === "org" || sub.metadata?.term_months === "6" || organization) {
          skipped.push(`${sub.id}: organization subscription requires organization fulfilment`);
          continue;
        }
        const tierMetadata = sub.metadata?.subscription_tier;
        const provinceMetadata = sub.metadata?.subscription_province;
        const tier = isSubscriptionTier(tierMetadata) ? tierMetadata : undefined;
        // Team checkout writes the buying region straight into this metadata and
        // accepts nova-scotia, while the subscriptions enum stores only
        // ontario and western. Validating with isSubscriptionProvince alone
        // would silently skip every Nova Scotia team subscription, so a paid
        // organization could never be recovered by this safety net.
        const province = isTeamRegion(provinceMetadata)
          ? subscriptionProvinceForOrg(provinceMetadata)
          : isSubscriptionProvince(provinceMetadata)
            ? provinceMetadata
            : undefined;
        if (!tier || !province) {
          skipped.push(`${sub.id}: missing tier/province metadata`);
          continue;
        }

        // Resolve email from Stripe customer
        const stripeCustomerId = typeof sub.customer === "string" ? sub.customer : (sub.customer as any)?.id;
        let email: string | null = null;
        if (stripeCustomerId) {
          try {
            const customer = await stripe.customers.retrieve(stripeCustomerId) as any;
            email = normalizeEmail(customer.email);
          } catch (e) { /* ignore */ }
        }
        if (!email) {
          skipped.push(`${sub.id}: could not resolve email for customer ${stripeCustomerId}`);
          continue;
        }

        const { currentPeriodStart, currentPeriodEnd } = getSubscriptionPeriod(sub);
        if (!currentPeriodStart || !currentPeriodEnd) {
          skipped.push(`${sub.id}: could not resolve subscription period`);
          continue;
        }

        // Skip if already in DB (idempotent)
        const existing = await db
          .select({ id: subscriptions.id })
          .from(subscriptions)
          .where(eq(subscriptions.stripeSubscriptionId, sub.id))
          .limit(1);
        if (existing.length > 0) {
          skipped.push(`${sub.id}: already in DB`);
          continue;
        }

        const status = sub.status === "active" ? "active" : sub.status === "past_due" ? "past_due" : "cancelled";

        await db.insert(subscriptions).values({
          email,
          tier,
          province,
          stripeSubscriptionId: sub.id,
          stripeCustomerId,
          status,
          currentPeriodStart,
          currentPeriodEnd,
        });

        recovered.push({ email, tier, province, stripeSubscriptionId: sub.id });
        console.log(`[reconcile-sub] Recovered: ${email.replace(/(^.{3}).+@/, '$1***@')} → ${tier} (${province}) expires ${currentPeriodEnd.toISOString()}`);
      } catch (err: any) {
        errors.push(`${sub.id}: ${err.message}`);
        console.error(`[reconcile-sub] Error processing subscription ${sub.id}:`, err.message);
      }
    }

    hasMore = page.has_more;
    if (page.data.length > 0) startingAfter = page.data[page.data.length - 1].id;
  }

  return { recovered: recovered.length, skipped: skipped.length, errors, details: recovered };
}
