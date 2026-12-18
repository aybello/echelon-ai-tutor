import { CATALOGUE_VERSION, TEAMS_SIX_MONTH_ALL_ACCESS_CENTS } from "../../shared/pricingCatalogue";
import { isCanadianTeamRegion, teamBandsForRegion } from "../../shared/teamPricing";
import { getSubscriptionPeriod, invoiceSubscriptionId } from "./subscriptionPeriod";
import { buildLookupKey } from "./teamGraduatedPrice";

/** Detect even a damaged six-month identity so callers never silently use annual policy. */
export function isSixMonthContract(subscription: any, durableBillingType?: string): boolean {
  return durableBillingType === "stripe-6m" || subscription?.metadata?.term_months === "6" ||
    subscription?.metadata?.term_months === 6 ||
    (Array.isArray(subscription?.items?.data) && subscription.items.data.some((item: any) =>
      item?.price?.recurring?.interval === "month" && item.price.recurring.interval_count === 6));
}

/** Validate policy identity, independently of whether the current term has been paid. */
export function validateSixMonthIdentity(subscription: any): {
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  seats: number;
} {
  const metadata = subscription?.metadata;
  const items = subscription?.items?.data;
  if (metadata?.type !== "org" || metadata.term_months !== "6" ||
      metadata.subscription_tier !== "all-access" || !isCanadianTeamRegion(metadata.subscription_province) ||
      !Array.isArray(items) || items.length !== 1 || subscription.items.has_more === true) {
    throw new Error("Invalid six-month Teams subscription identity.");
  }

  const item = items[0];
  const seats = item?.quantity;
  const price = item?.price;
  const lookupKey = buildLookupKey("all-access", TEAMS_SIX_MONTH_ALL_ACCESS_CENTS, CATALOGUE_VERSION,
    "cad", teamBandsForRegion(metadata.subscription_province), 6);
  if (!Number.isInteger(seats) || seats < 5 || seats > 500 ||
      price?.recurring?.interval !== "month" || price.recurring.interval_count !== 6 ||
      price.currency !== "cad" || price.tax_behavior !== "exclusive" ||
      price.billing_scheme !== "tiered" || price.tiers_mode !== "graduated" ||
      price.metadata?.list_price_cents !== String(TEAMS_SIX_MONTH_ALL_ACCESS_CENTS) ||
      price.metadata?.catalogue_version !== CATALOGUE_VERSION ||
      price.metadata?.stream_tier !== "all-access" || price.metadata?.term_months !== "6" ||
      price.lookup_key !== lookupKey || price.transform_quantity != null) {
    throw new Error("Invalid six-month Teams price or seat identity.");
  }

  const { currentPeriodStart, currentPeriodEnd } = getSubscriptionPeriod(subscription);
  if (!currentPeriodStart || !currentPeriodEnd ||
      !Number.isFinite(currentPeriodStart.getTime()) || !Number.isFinite(currentPeriodEnd.getTime()) ||
      currentPeriodStart.getTime() <= 0 || currentPeriodStart >= currentPeriodEnd) {
    throw new Error("Invalid six-month Teams subscription period.");
  }
  return { currentPeriodStart, currentPeriodEnd, seats };
}

function objectId(value: any): string | undefined {
  const id = typeof value === "string" ? value : value?.id;
  return typeof id === "string" && id.length > 0 ? id : undefined;
}

/**
 * Only the latest paid invoice for the live, active subscription can prove capacity
 * for its current term. Discounts (including a zero-dollar invoice) are valid;
 * invoice amounts are not a substitute for subscription-item period evidence.
 * Identity failures throw; missing or stale payment evidence returns null.
 */
export async function getPaidSixMonthContract(
  subscription: any,
  retrieveInvoice: (id: string) => Promise<any>,
  expectedInvoiceId?: string,
): Promise<ReturnType<typeof validateSixMonthIdentity> | null> {
  const contract = validateSixMonthIdentity(subscription);
  if (subscription.status !== "active") return null;

  const latestInvoice = subscription.latest_invoice;
  const latestInvoiceId = objectId(latestInvoice);
  if (!latestInvoiceId || (expectedInvoiceId !== undefined && latestInvoiceId !== expectedInvoiceId)) return null;
  const invoice = typeof latestInvoice === "string" ? await retrieveInvoice(latestInvoiceId) : latestInvoice;
  const subscriptionId = objectId(subscription);
  const item = subscription.items.data[0];
  const itemId = objectId(item);
  if (!subscriptionId || !itemId || objectId(invoice) !== latestInvoiceId || invoice?.status !== "paid" ||
      invoiceSubscriptionId(invoice) !== subscriptionId || !Array.isArray(invoice.lines?.data)) return null;

  const start = contract.currentPeriodStart.getTime() / 1000;
  const end = contract.currentPeriodEnd.getTime() / 1000;
  const provesCurrentTerm = invoice.lines.data.some((line: any) => {
    const details = line?.parent?.subscription_item_details;
    // Support both modern parent.subscription_item_details and legacy lines.
    if (line?.parent && line.parent.type !== "subscription_item_details") return false;
    const lineItemId = objectId(details?.subscription_item ?? line?.subscription_item);
    if (lineItemId !== itemId) return false;
    const lineSubscriptionId = objectId(details?.subscription ?? line?.subscription);
    if (lineSubscriptionId && lineSubscriptionId !== subscriptionId) return false;
    const linePriceId = objectId(line?.pricing?.price_details?.price ?? line?.price);
    if (linePriceId && linePriceId !== objectId(item.price)) return false;

    const lineStart = line?.period?.start;
    const lineEnd = line?.period?.end;
    const proration = details?.proration ?? line?.proration;
    const creditedItems = (details?.proration_details ?? line?.proration_details)?.credited_items;
    return line.quantity === contract.seats && typeof line.amount === "number" &&
      Number.isFinite(line.amount) && line.amount >= 0 && !creditedItems &&
      typeof lineStart === "number" && Number.isFinite(lineStart) &&
      typeof lineEnd === "number" && Number.isFinite(lineEnd) && lineEnd === end &&
      lineStart >= start && lineStart < end && (proration === true || lineStart === start);
  });
  return provesCurrentTerm ? contract : null;
}
