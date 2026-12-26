import type Stripe from "stripe";
import type { Organization, TeamFlexOrder, TeamFlexOrderItem } from "../../drizzle/schema";
import { US_FLEX_MONTHS, US_FLEX_POLICY } from "../../shared/usFlex";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { flexProof } from "./usFlexCheckout";
import { assertUsTeamCharge, stripeObjectId } from "./usTeamContract";
import { US_TEAM_READ_OPTIONS } from "./usTeamCheckout";

export function verifyUsFlexPayment(order: TeamFlexOrder, items: TeamFlexOrderItem[], org: Organization,
  session: Stripe.Checkout.Session, event: { id: string; payment_intent: string | null; customer: string | null;
    amount_total: number; amount_tax: number; livemode?: boolean }) {
  const meta = session.metadata;
  const intent = session.payment_intent;
  const tax = session.total_details?.amount_tax;
  const total = session.amount_total;
  if (order.currency !== "usd" || order.organizationId !== org.id || org.province !== "united-states" ||
      org.billingType !== "course-pass" || org.tier !== "course-pass" || org.seatsTotal !== 0 ||
      !["pending", "active"].includes(org.status) || org.managerEmail !== order.managerEmail ||
      order.totalLicences < 2 || order.totalLicences > 500 ||
      [session.customer_email, session.customer_details?.email].some(value =>
        value != null && value.trim().toLowerCase() !== order.managerEmail) ||
      !items.length || items.length > 20 || new Set(items.map(i => i.courseKey)).size !== items.length ||
      items.some(i => i.orderId !== order.id || !US_TEAM_LIBRARY["all-access"].includes(i.courseKey) ||
        i.termMonths !== US_FLEX_MONTHS || i.examFamily !== "us-state" || i.pricingBand !== US_FLEX_POLICY ||
        i.quantity < 1 || i.quantity > 100 || i.listUnitPriceCents <= 0 ||
        i.discountedUnitPriceCents !== Math.round(i.listUnitPriceCents * 4 / 5) ||
        i.lineTotalCents !== i.quantity * i.discountedUnitPriceCents) ||
      items.reduce((n,i) => n + i.quantity, 0) !== order.totalLicences ||
      items.reduce((n,i) => n + i.lineTotalCents, 0) !== order.totalBeforeTaxCents ||
      !meta || meta.type !== "team_flex" || meta.teamFlexOrderId !== String(order.id) ||
      meta.us_flex_policy !== US_FLEX_POLICY ||
      meta.us_flex_cart !== flexProof(order.managerEmail, org.id, order.id, items) ||
      session.id !== event.id || order.stripeCheckoutSessionId !== event.id ||
      session.mode !== "payment" || session.currency !== "usd" || session.status !== "complete" ||
      session.payment_status !== "paid" || session.amount_subtotal !== order.totalBeforeTaxCents ||
      !session.automatic_tax?.enabled || session.automatic_tax.status !== "complete" ||
      tax == null || !Number.isSafeInteger(tax) || tax < 0 || tax !== event.amount_tax ||
      session.total_details?.amount_discount !== 0 || session.total_details.amount_shipping !== 0 ||
      !total || total !== event.amount_total || total !== order.totalBeforeTaxCents + tax ||
      typeof event.livemode !== "boolean" || session.livemode !== event.livemode ||
      !event.customer || stripeObjectId(session.customer) !== event.customer ||
      !intent || typeof intent === "string" || intent.id !== event.payment_intent ||
      intent.currency !== "usd" || intent.status !== "succeeded" || intent.amount_received !== total ||
      intent.amount !== total || intent.livemode !== session.livemode || stripeObjectId(intent.customer) !== event.customer)
    throw Error("US Flex payment or course allocation does not match the pending order");
  assertUsTeamCharge(intent.latest_charge, intent.id, event.customer, total, session.livemode);
}

export async function readUsFlexPayment(id: string) {
  const { stripe } = await import("./stripe");
  return stripe.checkout.sessions.retrieve(id, { expand: ["payment_intent.latest_charge"] }, US_TEAM_READ_OPTIONS);
}
