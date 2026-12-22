import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { purchaseEmailOutbox, purchases, type Purchase } from "../../drizzle/schema";
import { ALL_PRODUCTS, productCurrency } from "../../shared/products";
import { normalizeEmail } from "../_core/access";
import { identityEmail, resolveVerifiedIdentity } from "../_core/accessService";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { ENV } from "../_core/env";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { purchaseCurrency } from "../../shared/purchaseCurrency";
import { checkoutIdentityMatches } from "./checkoutIdentity";
import type { Database } from "./eventLedger";
import { INDIVIDUAL_EXAM_PASS_ENTITLEMENT_TYPE } from "./individualExamPass";
import { LEGACY_CAD_TRANSITION_PRICES, legacyUsdSubtotalForProduct } from "./legacyUsdCheckout";
import { readPaymentState } from "./paymentState";
import { productForPaidSession } from "./individualPricing";

const courses = new Map(ALL_PRODUCTS.map(product => [product.key, product]));
const cents = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Local evidence only. A previous purchase never implies current course access. */
export function isPersonalCoursePayment(row: Pick<Purchase,
  "productKey" | "stripeSessionId" | "stripePaymentIntentId" | "amountCAD">) {
  return courses.has(row.productKey) && cents(row.amountCAD) && row.amountCAD > 0
    && (!ENV.isProduction || row.stripeSessionId.startsWith("cs_live_"))
    && /^cs_(live|test)_[A-Za-z0-9_]+$/.test(row.stripeSessionId)
    && (row.stripePaymentIntentId === null || /^pi_[A-Za-z0-9_]+$/.test(row.stripePaymentIntentId));
}

function operatorEmail(ctx: TrpcContext) {
  assertLearnerStateAllowed(ctx);
  const email = identityEmail(resolveVerifiedIdentity(ctx));
  if (!email || !checkoutIdentityMatches(ctx, email)) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in with your purchase email." });
  }
  return email;
}

function unavailable(): never {
  throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Receipt information is temporarily unavailable." });
}

function missing(): never {
  throw new TRPCError({ code: "NOT_FOUND", message: "This receipt is unavailable." });
}

// The compatibility currency projection preserves legacy CAD purchases. A
// historical USD receipt can also exist for an originally Canadian product.
// Read just its currency from the immutable delivery payload, never the JSON.
const receiptCurrency = sql<string | null>`CASE WHEN JSON_VALID(${purchaseEmailOutbox.payload})
  THEN JSON_UNQUOTE(JSON_EXTRACT(${purchaseEmailOutbox.payload}, '$.paymentCurrency')) END`;

async function ownedPurchases(db: Database, email: string, id?: number) {
  const rows = await db.select({
    id: purchases.id, email: purchases.email, productKey: purchases.productKey, productName: purchases.productName,
    amountCAD: purchases.amountCAD, createdAt: purchases.createdAt, status: purchases.status,
    refundedAt: purchases.refundedAt, stripeSessionId: purchases.stripeSessionId,
    stripePaymentIntentId: purchases.stripePaymentIntentId, receiptCurrency,
  }).from(purchases)
    .leftJoin(purchaseEmailOutbox, eq(purchaseEmailOutbox.stripeSessionId, purchases.stripeSessionId))
    .where(and(eq(purchases.email, email), id === undefined ? undefined : eq(purchases.id, id)))
    .orderBy(desc(purchases.createdAt), desc(purchases.id));
  // MySQL's comparison may fold accents. Check the normalized identity too.
  return rows.filter(row => normalizeEmail(row.email) === email
    && (id === undefined || row.id === id) && isPersonalCoursePayment(row));
}

type Order = Awaited<ReturnType<typeof ownedPurchases>>[number];
function purchaseTitle(row: Order) {
  // Keep the description from the time of sale, even if the catalogue changes.
  const name = row.productName?.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").trim();
  return name || courses.get(row.productKey)!.name;
}

function receiptStatus(row: Order): "paid" | "refunded" | "disputed" | "unavailable" {
  if (row.status === "disputed") return "disputed";
  if (row.status === "refunded" || row.refundedAt != null) return "refunded";
  if (row.status === "active" || row.status === "expired") return "paid";
  return "unavailable";
}

export async function listOperatorReceipts(ctx: TrpcContext) {
  const email = operatorEmail(ctx);
  try {
    const rows = await ownedPurchases(await getDb() ?? unavailable(), email);
    return rows.map(row => ({
      id: row.id, course: purchaseTitle(row), createdAt: row.createdAt,
      status: receiptStatus(row), amount: row.amountCAD,
      currency: row.receiptCurrency === "usd" || row.receiptCurrency === "cad"
        ? row.receiptCurrency
        // Older Canadian courses were also sold in USD. Verify ambiguous
        // amounts against Stripe on download instead of guessing here.
        : legacyUsdSubtotalForProduct(row.productKey) !== undefined ? null : purchaseCurrency(row.productKey),
    }));
  } catch {
    // Neither SQL diagnostics nor provider errors belong in the client response.
    return unavailable();
  }
}

function safeStripeUrl(url: string | null) {
  if (!url || url.length > 2048 || /\/(cs_|pi_)/.test(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.origin !== "https://pay.stripe.com" || parsed.username || parsed.password
      || !/^\/receipts\/(?:payment\/)?[A-Za-z0-9_-]+$/.test(parsed.pathname)
      // Retain Stripe's receipt display parameter, not arbitrary redirect queries.
      || (parsed.search !== "" && parsed.search !== "?s=ap")) return null;
    // Parsing normalizes traversal, backslashes and whitespace. Require the
    // original shape too, excluding those aliases and fragments (even empty).
    if (url !== parsed.origin + parsed.pathname + parsed.search) return null;
    return url;
  } catch {
    return null;
  }
}

/** Reconcile the amount actually paid, independent of today's course price. */
function verifiedReceipt(row: Order, session: Stripe.Checkout.Session) {
  const metadata = session.metadata;
  const email = normalizeEmail(session.customer_details?.email ?? session.customer_email ?? metadata?.customer_email);
  if (session.id !== row.stripeSessionId || session.object !== "checkout.session"
    || session.livemode !== row.stripeSessionId.startsWith("cs_live_")
    || session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid"
    || session.subscription != null || !email || email !== normalizeEmail(row.email)
    || metadata?.product_key !== row.productKey || metadata.type || metadata.org_id || metadata.subscription_tier
    || (metadata.entitlement_type && metadata.entitlement_type !== INDIVIDUAL_EXAM_PASS_ENTITLEMENT_TYPE)) return null;

  const { currency, amount_subtotal: subtotal, amount_total: total, total_details: details } = session;
  const product = productForPaidSession(courses.get(row.productKey)!, metadata);
  if (!product || (currency !== "usd" && currency !== "cad")
    || (row.receiptCurrency != null && row.receiptCurrency !== currency)
    || (metadata.currency && metadata.currency !== currency)
    || !details || !cents(subtotal) || !cents(total) || total !== row.amountCAD
    || !cents(details.amount_discount) || !cents(details.amount_tax) || (details.amount_shipping ?? 0) !== 0
    || details.amount_discount > subtotal || subtotal - details.amount_discount + details.amount_tax !== total
    || (session.automatic_tax?.enabled && session.automatic_tax.status !== "complete")) return null;
  if (currency !== productCurrency(product)) {
    const historical = currency === "cad" ? LEGACY_CAD_TRANSITION_PRICES[row.productKey] : legacyUsdSubtotalForProduct(row.productKey);
    if (metadata.checkout_site === "US" || subtotal !== historical) return null;
  }

  const intent = session.payment_intent;
  if (!intent || typeof intent === "string" || !/^pi_[A-Za-z0-9_]+$/.test(intent.id)
    || (row.stripePaymentIntentId != null && intent.id !== row.stripePaymentIntentId)
    || intent.status !== "succeeded" || intent.livemode !== session.livemode || intent.currency !== currency
    || intent.amount !== total || intent.amount_received !== total) return null;

  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string" || charge.status !== "succeeded" || charge.livemode !== session.livemode
    || (typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id) !== intent.id
    || !charge.paid || !charge.captured || charge.amount !== total || charge.amount_captured !== total
    || charge.currency !== currency || charge.refunded !== false || charge.amount_refunded !== 0 || charge.disputed !== false
    || !Number.isSafeInteger(charge.created) || charge.created <= 0) return null;
  const paidAt = new Date(charge.created * 1000);
  if (!Number.isFinite(paidAt.getTime())) return null;
  const number = charge.receipt_number;
  return {
    intentId: intent.id,
    receipt: {
      id: row.id, course: purchaseTitle(row),
      payerName: session.customer_details?.name?.trim() || metadata.customer_name?.trim() || null,
      payerEmail: email, paidAt,
      receiptNumber: number && /^[A-Za-z0-9-]{1,64}$/.test(number) ? number : "ECH-" + row.id,
      subtotal, discount: details.amount_discount, tax: details.amount_tax, total, currency,
      stripeReceiptUrl: safeStripeUrl(charge.receipt_url),
    } as const,
  };
}

export async function getOperatorReceipt(ctx: TrpcContext, purchaseId: number) {
  const email = operatorEmail(ctx);
  if (!Number.isSafeInteger(purchaseId) || purchaseId <= 0) return missing();
  const db = await getDb().catch(() => null);
  if (!db) return unavailable();
  const [row] = await ownedPurchases(db, email, purchaseId).catch(unavailable);
  if (!row || receiptStatus(row) !== "paid") return missing();
  try {
    const { stripe } = await import("./stripe");
    const session = await stripe.checkout.sessions.retrieve(row.stripeSessionId,
      { expand: ["payment_intent.latest_charge"] }, { maxNetworkRetries: 0, timeout: 6000 });
    // Recheck the order after the remote read in case a refund or dispute
    // committed while Stripe was responding. Never write to the payment ledger.
    const [current] = await ownedPurchases(db, email, purchaseId);
    if (current && receiptStatus(current) === "paid" && current.stripeSessionId === row.stripeSessionId) {
      const result = verifiedReceipt(current, session);
      if (result && await readPaymentState(db, result.intentId) === "clear") return result.receipt;
    }
  } catch {
    return unavailable();
  }
  return missing();
}
