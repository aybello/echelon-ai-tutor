import type Stripe from "stripe";
import { getUsTeamTotalPriceUsdCents, TEAM_STREAM_TIER_LABELS, type TeamStreamTier } from "../../shared/teamPricing";
import { invoiceSubscriptionId } from "./subscriptionPeriod";
import { assertUsTeamPrice } from "./teamGraduatedPrice";
import { US_TEAM_BILLING, US_TEAM_POLICY, usTeamOrderId, type UsTeamOrder } from "./usTeamCheckout";

export function stripeObjectId(value: string | { id?: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

export function isUsTeamSubscription(sub: Stripe.Subscription) {
  const meta = sub.metadata;
  return meta?.us_team_policy != null || meta?.us_team_order != null ||
    meta?.subscription_province === "united-states" ||
    (meta?.type === "org" && (sub.currency === "usd" || sub.items?.data?.some(item => item.price?.currency === "usd")));
}

export function isUsTeamOrganization(org?: { province?: string; billingType?: string }) {
  return org?.province === "united-states" || org?.billingType === US_TEAM_BILLING;
}

function requireProof(value: unknown, reason: string): asserts value {
  if (!value) throw new Error("US Teams payment cannot be verified: " + reason);
}

/** Only this versioned annual contract may grant a US organization a paid term. */
export function verifyUsTeamPayment(
  sub: Stripe.Subscription, invoice: Stripe.Invoice, price: Stripe.Price,
  payments: Stripe.ApiList<Stripe.InvoicePayment>, now = Date.now(),
) {
  const meta = sub.metadata;
  const tier = meta?.subscription_tier as TeamStreamTier;
  const item = sub.items?.data?.[0];
  const seats = item?.quantity;
  const customerId = stripeObjectId(sub.customer);
  requireProof(meta?.type === "org" && meta.us_team_policy === US_TEAM_POLICY &&
    meta.term_months === "12" && meta.subscription_province === "united-states" &&
    meta.catalogue_version && meta.pricing_model === "graduated" &&
    Object.hasOwn(TEAM_STREAM_TIER_LABELS, tier) && meta.org_name && meta.manager_email,
  "unknown order");
  requireProof(typeof sub.livemode === "boolean" && price.livemode === sub.livemode, "price environment");
  requireProof(sub.id && customerId && sub.status === "active" && sub.collection_method === "charge_automatically" &&
    sub.currency === "usd" && sub.automatic_tax?.enabled && !sub.discounts?.length &&
    !sub.pause_collection && !sub.trial_end && !sub.schedule && !sub.pending_update &&
    sub.items.has_more === false && sub.items.data.length === 1 && item?.id &&
    !item.discounts?.length && seats && Number.isInteger(seats) && seats >= 2 && seats <= 500 &&
    meta.seats === String(seats) && item.price?.id === price.id && item.price.currency === "usd",
  "subscription or capacity");
  // The order fingerprint pins its catalogue generation. A later Canadian
  // catalogue revision cannot silently invalidate an existing annual term.
  assertUsTeamPrice(price, tier, meta.catalogue_version);
  const order: UsTeamOrder = {
    seats, tier, orgName: meta.org_name, managerEmail: meta.manager_email, priceId: price.id,
  };
  const subtotal = getUsTeamTotalPriceUsdCents(tier, seats);
  requireProof(meta.expected_total_cents === String(subtotal) && meta.us_team_order === usTeamOrderId(order),
    "order or amount mismatch");

  const start = item.current_period_start, end = item.current_period_end;
  const termStart = new Date(start * 1000), termEnd = new Date(end * 1000);
  const anniversary = new Date(termStart);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  if (anniversary.getUTCMonth() !== termStart.getUTCMonth()) anniversary.setUTCDate(0);
  requireProof(Number.isSafeInteger(start) && Number.isSafeInteger(end) && termStart.getTime() <= now &&
    now < termEnd.getTime() && anniversary.getTime() === termEnd.getTime(), "annual item term");

  requireProof(invoice.id && stripeObjectId(sub.latest_invoice) === invoice.id &&
    invoiceSubscriptionId(invoice) === sub.id && stripeObjectId(invoice.customer) === customerId &&
    invoice.status === "paid" && invoice.currency === "usd" && invoice.livemode === sub.livemode &&
    invoice.collection_method === "charge_automatically" &&
    (invoice.billing_reason === "subscription_create" || invoice.billing_reason === "subscription_cycle") &&
    invoice.automatic_tax?.enabled && invoice.automatic_tax.status === "complete" &&
    Array.isArray(invoice.total_taxes) && invoice.total_taxes.every(t =>
      t.tax_behavior === "exclusive" && Number.isSafeInteger(t.amount) && t.amount >= 0),
  "invoice, tax or customer");
  const tax = invoice.total_taxes.reduce((sum, t) => sum + t.amount, 0);
  requireProof(invoice.subtotal === subtotal && invoice.total === subtotal + tax &&
    invoice.amount_due === invoice.total && invoice.amount_paid === invoice.total &&
    invoice.amount_remaining === 0 && !invoice.amount_paid_off_stripe && !invoice.discounts?.length &&
    !invoice.total_discount_amounts?.some(d => d.amount !== 0) && !invoice.starting_balance &&
    !invoice.pre_payment_credit_notes_amount && !invoice.post_payment_credit_notes_amount, "invoice total");

  // A graduated price can produce multiple lines. Every cent and every seat
  // must belong to this item, price and exact term. No proration or extras.
  requireProof(invoice.lines?.has_more === false && invoice.lines.data.length, "incomplete lines");
  let quantity = 0, amount = 0;
  for (const line of invoice.lines.data) {
    const details = line.parent?.subscription_item_details;
    requireProof(details?.proration === false && stripeObjectId(details.subscription) === sub.id &&
      stripeObjectId(details.subscription_item) === item.id &&
      stripeObjectId(line.pricing?.price_details?.price) === price.id && line.currency === "usd" &&
      line.period?.start === start && line.period.end === end && line.quantity &&
      Number.isSafeInteger(line.quantity) && line.quantity > 0 && Number.isSafeInteger(line.amount) &&
      line.amount > 0 && !line.discount_amounts?.some(d => d.amount !== 0), "invoice line");
    quantity += line.quantity;
    amount += line.amount;
  }
  requireProof(quantity === seats && amount === subtotal, "billed seats or amount");

  const allocation = payments.data?.[0];
  const intent = allocation?.payment.payment_intent;
  requireProof(payments.has_more === false && payments.data.length === 1 && allocation.status === "paid" &&
    stripeObjectId(allocation.invoice) === invoice.id && allocation.amount_paid === invoice.total &&
    allocation.livemode === sub.livemode && allocation.currency === "usd" && allocation.payment.type === "payment_intent" &&
    intent && typeof intent === "object" && intent.id && intent.status === "succeeded" &&
    stripeObjectId(intent.customer) === customerId && intent.currency === "usd" &&
    intent.livemode === sub.livemode && intent.amount === invoice.total && intent.amount_received === invoice.total, "payment allocation");
  const charge = intent.latest_charge;
  assertUsTeamCharge(charge, intent.id, customerId, invoice.total, sub.livemode);
  return { order, customerId, termStart, termEnd, subtotal, tax, chargeId: charge.id, paymentIntentId: intent.id };
}

/** Apply the same checks to the expanded charge and the final read under the payment lock. */
export function assertUsTeamCharge(
  charge: Stripe.Charge | string | null, paymentIntentId: string, customerId: string, total: number, live: boolean,
): asserts charge is Stripe.Charge {
  requireProof(charge && typeof charge === "object" && charge.id && charge.paid && charge.captured &&
    charge.status === "succeeded" && charge.amount === total && charge.amount_captured === total &&
    charge.currency === "usd" && stripeObjectId(charge.payment_intent) === paymentIntentId &&
    stripeObjectId(charge.customer) === customerId && !charge.refunded && !charge.disputed &&
    charge.amount_refunded === 0 && charge.livemode === live, "captured charge");
}
