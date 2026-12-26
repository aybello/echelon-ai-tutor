import type Stripe from "stripe";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { organizationMembers, organizations, stripeEventLog } from "../../drizzle/schema";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { sendManagerOnboardingEmail, sendOrgPaymentConfirmationEmail } from "../email";
import { claimStripeEvent, markStripeEventCompleted, markStripeEventFailed, type Database } from "./eventLedger";
import { initializeOrganizationRenewalTerm } from "./renewalTerm";
import { stripe } from "./stripe";
import { getOrganizationTierLabel } from "./subscriptionProducts";
import { formatTeamPayment } from "./teamBillingDocuments";
import { isUsTeamBilling, usTeamBillingType } from "../../shared/usTeamBilling";
import { US_TEAM_ORDER, US_TEAM_READ_OPTIONS, matchesUsTeamCheckout, usTeamOrderFingerprint, type UsTeamOrder } from "./usTeamCheckout";
import { assertUsTeamCharge, stripeObjectId, verifyUsTeamPayment } from "./usTeamContract";

/** Bind even a checkout whose response was lost to the only paid Stripe session. */
async function paidCheckout(
  guard: typeof stripeEventLog.$inferSelect, order: UsTeamOrder, sub: Stripe.Subscription, invoice: Stripe.Invoice,
) {
  const sessions = await stripe.checkout.sessions.list({ subscription: sub.id, limit: 2 }, US_TEAM_READ_OPTIONS);
  const session = sessions.data[0];
  if (sessions.has_more || sessions.data.length !== 1 || !session.id ||
      (guard.stripeObjectId && session.id !== guard.stripeObjectId) ||
      !matchesUsTeamCheckout(session, order, guard.attemptCount, sub.metadata.catalogue_version) ||
      session.status !== "complete" || session.payment_status !== "paid" ||
      session.amount_total !== invoice.total || session.livemode !== invoice.livemode ||
      stripeObjectId(session.subscription) !== sub.id || stripeObjectId(session.customer) !== stripeObjectId(sub.customer)) {
    throw new Error("US Teams checkout cannot be bound to this invoice");
  }
  return session.id;
}

/**
 * Neither a completed Checkout session nor an active subscription is a grant.
 * Only a signed invoice.payment_succeeded delivery enters this path. Serialise
 * on the order before reading live payment state so a concurrent cancellation
 * cannot be overwritten by stale evidence, including before the first org exists.
 */
export async function processPaidUsTeamInvoice(
  db: Database, eventId: string, invoiceId: string, subscriptionId: string, orderId: string,
) {
  if (!invoiceId || !subscriptionId || !orderId) throw new Error("Incomplete US Teams delivery");
  const claim = await claimStripeEvent(db, {
    stripeEventId: eventId, eventType: "invoice.payment_succeeded", stripeObjectId: invoiceId,
  });
  if (claim.state === "completed") return;
  if (claim.state === "busy") throw new Error("Already processing US Teams payment");
  try {
    const result = await db.transaction(async tx => {
      const [owned] = await tx.select().from(stripeEventLog).where(and(
        eq(stripeEventLog.stripeEventId, eventId), eq(stripeEventLog.processingToken, claim.token),
      )).limit(1).for("update");
      if (!owned || owned.stripeObjectId !== invoiceId) throw new Error("Lost US Teams delivery ownership");
      const [guard] = await tx.select().from(stripeEventLog)
        .where(eq(stripeEventLog.stripeEventId, orderId)).limit(1).for("update");
      if (!guard || guard.eventType !== US_TEAM_ORDER) throw new Error("No verified US Teams checkout");
      if (guard.status === "us_cancelled") return;
      const sub = await stripe.subscriptions.retrieve(subscriptionId, {}, US_TEAM_READ_OPTIONS);
      if (sub.id !== subscriptionId || sub.metadata.us_team_order !== orderId ||
          sub.metadata.us_team_attempt !== String(guard.attemptCount)) throw new Error("Incorrect US Teams order");
      if (stripeObjectId(sub.latest_invoice) !== invoiceId || sub.status === "canceled") return;

      const [invoice, price, payments] = await Promise.all([
        stripe.invoices.retrieve(invoiceId, {}, US_TEAM_READ_OPTIONS),
        stripe.prices.retrieve(sub.items.data[0].price.id, { expand: ["tiers"] }, US_TEAM_READ_OPTIONS),
        stripe.invoicePayments.list({ invoice: invoiceId, status: "paid", limit: 2,
          expand: ["data.payment.payment_intent.latest_charge"] }, US_TEAM_READ_OPTIONS),
      ]);
      const { order, customerId, termStart, termEnd, chargeId, paymentIntentId } = verifyUsTeamPayment(sub, invoice, price, payments);
      if (guard.processingToken !== usTeamOrderFingerprint(order, sub.metadata.catalogue_version)) throw new Error("US Teams order changed");
      // The payment guard serializes late reversals with this exact invoice.
      // Re-read the charge after locking, including on first fulfilment.
      const paymentKey = usTeamPaymentKey(paymentIntentId);
      await tx.insert(stripeEventLog).values({
        stripeEventId: paymentKey, stripeObjectId: chargeId, eventType: US_PAYMENT,
        status: "us_paid", processingToken: String(termEnd.getTime()), dbProcessed: true,
      }).onDuplicateKeyUpdate({ set: { stripeEventId: paymentKey } });
      const [binding] = await tx.select().from(stripeEventLog)
        .where(eq(stripeEventLog.stripeEventId, paymentKey)).limit(1).for("update");
      if (!binding || binding.eventType !== US_PAYMENT || binding.stripeObjectId !== chargeId ||
          binding.status !== "us_paid" || binding.processingToken !== String(termEnd.getTime()) ||
          (binding.orgId && binding.orgId !== guard.orgId)) throw new Error("US Teams payment bound elsewhere or suspended");
      const charge = await stripe.charges.retrieve(chargeId, {}, US_TEAM_READ_OPTIONS);
      if (charge.id !== chargeId) throw new Error("US Teams charge changed");
      assertUsTeamCharge(charge, paymentIntentId, customerId, invoice.total, sub.livemode);
      const [existing] = await tx.select().from(organizations)
        .where(eq(organizations.stripeSubscriptionId, subscriptionId)).limit(1).for("update");

      let orgId: number;
      if (existing) {
        if (guard.status !== "us_paid" || guard.orgId !== existing.id ||
            existing.province !== "united-states" || existing.billingType !== usTeamBillingType(order.termMonths) ||
            existing.stripeCustomerId !== customerId || existing.managerEmail !== order.managerEmail ||
            existing.tier !== order.tier || existing.seatsTotal !== order.seats || !existing.termStart) {
          throw new Error("US Teams renewal ownership mismatch");
        }
        if (existing.status === "cancelled" || existing.termEnd > termEnd) return;
        orgId = existing.id;
        if (existing.termEnd.getTime() === termEnd.getTime()) {
          // A different event for the same invoice must not resend receipts.
          if (!owned.dbProcessed || owned.orgId !== orgId || existing.status !== "active" ||
              existing.termStart.getTime() !== termStart.getTime()) return;
        } else {
          if (invoice.billing_reason !== "subscription_cycle" ||
              existing.termEnd.getTime() !== termStart.getTime()) throw new Error("Non-contiguous US Teams term");
          await initializeOrganizationRenewalTerm(tx as unknown as Database, orgId, termStart, termEnd);
          await tx.update(organizations).set({ termStart, termEnd, status: "active" }).where(eq(organizations.id, orgId));
        }
      } else {
        if (guard.status !== "us_checkout" || guard.orgId || owned.dbProcessed ||
            invoice.billing_reason !== "subscription_create") throw new Error("US Teams initial payment missing");
        const sessionId = await paidCheckout(guard, order, sub, invoice);
        const [insert] = await tx.insert(organizations).values({
          name: order.orgName, province: "united-states", tier: order.tier, seatsTotal: order.seats,
          managerEmail: order.managerEmail, stripeSubscriptionId: subscriptionId, stripeCustomerId: customerId,
          termStart, termEnd, billingType: usTeamBillingType(order.termMonths), status: "active",
        });
        orgId = Number(insert.insertId);
        const [created] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
        if (!created) throw new Error("Missing paid US Teams organization");
        const { grantSeat } = await import("../routers/orgRouter");
        await grantSeat(tx as unknown as Database, created, order.managerEmail, "manager");
        await tx.update(stripeEventLog).set({ orgId, stripeObjectId: sessionId, status: "us_paid",
          dbProcessed: true, completedAt: new Date() }).where(eq(stripeEventLog.id, guard.id));
      }
      await tx.update(stripeEventLog).set({ orgId }).where(eq(stripeEventLog.id, binding.id));
      // Keep the processing lease during email delivery. The failure path
      // marks email pending without reapplying the committed grant.
      await tx.update(stripeEventLog).set({ orgId, dbProcessed: true, lastError: null })
        .where(eq(stripeEventLog.id, owned.id));
      return { orgId, order, invoice, termEnd, onboarding: !existing?.onboardingEmailSentAt };
    });
    if (result) {
      const { orgId, order, invoice, termEnd } = result;
      const details = { managerEmail: order.managerEmail, orgName: order.orgName, seats: order.seats,
        tierLabel: getOrganizationTierLabel(order.tier, "united-states") +
          (order.termMonths === 6 ? " · billed every six months" : " · billed annually") };
      if (result.onboarding) {
        await sendManagerOnboardingEmail({ ...details, dashboardUrl: SITE_ORIGINS.US + "/account?next=/team" });
        await db.update(organizations).set({ onboardingEmailSentAt: new Date() }).where(eq(organizations.id, orgId));
      }
      await sendOrgPaymentConfirmationEmail({
        ...details, amountFormatted: formatTeamPayment(invoice.currency, invoice.amount_paid), periodEnd: termEnd,
        hostedInvoiceUrl: invoice.hosted_invoice_url, invoicePdfUrl: invoice.invoice_pdf, billingReason: invoice.billing_reason,
      });
      await markStripeEventCompleted(db, eventId, claim.token);
    } else {
      // Stale and duplicate deliveries produced no financial document.
      await db.update(stripeEventLog).set({
        status: "completed", emailDelivered: false, completedAt: new Date(),
        processingToken: null, processingStartedAt: null,
      }).where(and(eq(stripeEventLog.stripeEventId, eventId), eq(stripeEventLog.processingToken, claim.token)));
    }
  } catch (error) {
    await markStripeEventFailed(db, eventId, claim.token, error);
    throw error;
  }
}

/** Negative events can remove access but cannot grant or extend a term. */
export async function syncUsTeamStatus(
  db: Database, subscriptionId: string, orderId: string | undefined, failedInvoiceId?: string,
) {
  await db.transaction(async tx => {
    const [guard] = orderId ? await tx.select().from(stripeEventLog)
      .where(eq(stripeEventLog.stripeEventId, orderId)).limit(1).for("update") : [];
    const [org] = await tx.select().from(organizations)
      .where(eq(organizations.stripeSubscriptionId, subscriptionId)).limit(1).for("update");
    if (!org || org.status === "cancelled") return;
    if (!isUsTeamBilling(org.billingType) || org.province !== "united-states") {
      throw new Error("US Teams status ownership mismatch");
    }
    const live = await stripe.subscriptions.retrieve(subscriptionId, {}, US_TEAM_READ_OPTIONS);
    if (live.id !== subscriptionId || stripeObjectId(live.customer) !== org.stripeCustomerId) {
      throw new Error("US Teams status customer mismatch");
    }
    if (live.status === "canceled" || live.status === "incomplete_expired") {
      await tx.update(organizations).set({ status: "cancelled" }).where(eq(organizations.id, org.id));
      await tx.update(organizationMembers).set({ status: "revoked", revokedAt: new Date() })
        .where(and(eq(organizationMembers.orgId, org.id), eq(organizationMembers.status, "assigned")));
      if (guard?.eventType === US_TEAM_ORDER && guard.orgId === org.id) {
        await tx.update(stripeEventLog).set({ status: "us_cancelled" }).where(eq(stripeEventLog.id, guard.id));
      }
    } else if (live.status !== "active" || live.pause_collection) {
      if (failedInvoiceId && stripeObjectId(live.latest_invoice) !== failedInvoiceId) return;
      await tx.update(organizations).set({ status: "past_due" }).where(eq(organizations.id, org.id));
    }
  });
}


const US_PAYMENT = "teams.us.payment";
function usTeamPaymentKey(paymentIntentId: string) {
  return "us_team_payment_" + createHash("sha256").update(paymentIntentId).digest("hex");
}

/** Only the charge backing this exact paid term may suspend access. A refund
 * or dispute requires review. No event can re-credit a reversed term. */
export async function holdUsTeamPayment(db: Database, paymentIntentId: string, chargeId?: string) {
  return db.transaction(async tx => {
    const [binding] = await tx.select().from(stripeEventLog)
      .where(eq(stripeEventLog.stripeEventId, usTeamPaymentKey(paymentIntentId))).limit(1).for("update");
    if (!binding || binding.eventType !== US_PAYMENT) return false;
    if (!binding.orgId || (chargeId && chargeId !== binding.stripeObjectId)) {
      throw new Error("US Teams reversal identity mismatch");
    }
    const [org] = await tx.select().from(organizations)
      .where(eq(organizations.id, binding.orgId)).limit(1).for("update");
    if (!org || org.province !== "united-states" || !isUsTeamBilling(org.billingType)) {
      throw new Error("US Teams reversal owner mismatch");
    }
    await tx.update(stripeEventLog).set({ status: "us_hold" }).where(eq(stripeEventLog.id, binding.id));
    if (binding.processingToken === String(org.termEnd.getTime()) && org.status === "active") {
      await tx.update(organizations).set({ status: "past_due" }).where(eq(organizations.id, org.id));
    }
    return true;
  });
}
