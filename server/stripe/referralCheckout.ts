import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, isNull } from "drizzle-orm";
import type Stripe from "stripe";
import { referralClaims } from "../../drizzle/referralsSchema";
import { REFERRAL_DISCOUNT_CENTS } from "../../shared/referral";
import { normalizeEmail } from "../_core/access";
import type { TrpcContext } from "../_core/context";
import type { Database } from "./eventLedger";
import { buyerHash, referralBuyer } from "./referralIdentity";
import { qualifies, referralsEnabled, unavailable } from "./referrals";

type CheckoutParams = Stripe.Checkout.SessionCreateParams;
function discountedParams(params: CheckoutParams, email: string, customer: string, coupon: string, expiry: number): CheckoutParams {
  const { allow_promotion_codes, after_expiration, customer_email, ...standard } = params;
  return {
    ...standard,
    // A Stripe Customer with an existing email locks the email field.
    customer, customer_update: { address: "auto", name: "auto" },
    discounts: [{ coupon }],
    expires_at: expiry,
    metadata: { ...standard.metadata, customer_email: email, individual_offer: "referral-v1" },
  };
}

export async function verifiedOfferEmail(ctx: TrpcContext, code: string, provided?: string) {
  if (!referralsEnabled()) return unavailable();
  const email = await referralBuyer(ctx, code);
  if (!email || (provided && normalizeEmail(provided) !== email)) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Verify your email before using this offer." });
  }
  return email;
}

function pending(): never {
  throw new TRPCError({ code: "CONFLICT", message: "A checkout for this offer is already pending." });
}

export async function createOfferCheckout(
  db: Database, stripe: Stripe, params: CheckoutParams, code: string, email: string, userId: number | undefined,
  currency: "cad" | "usd", subtotal: number,
) {
  const hash = buyerHash(email);
  const couponId = currency === "cad" ? process.env.REFERRAL_COUPON_CAD : process.env.REFERRAL_COUPON_USD;
  if (!referralsEnabled() || !couponId || subtotal <= REFERRAL_DISCOUNT_CENTS || params.mode !== "payment") return unavailable();
  try {
    if (!await qualifies(db, code, email, userId)) return unavailable();
    const opts = { timeout: 7_000, maxNetworkRetries: 0 };
    const coupon = await stripe.coupons.retrieve(couponId, {}, opts);
    if (!coupon.valid || coupon.duration !== "once" || coupon.amount_off !== REFERRAL_DISCOUNT_CENTS ||
      coupon.currency !== currency || coupon.percent_off != null || coupon.applies_to?.products.length) return unavailable();

    // Persist the attempt before creating an external session. A Stripe timeout
    // or an interrupted local write must retry with identical expiration and key.
    const selector = eq(referralClaims.buyerHash, hash);
    const lifetime = 45 * 60;
    const slot = await db.transaction(async tx => {
      await tx.insert(referralClaims).values({ buyerHash: hash, code, updatedAt: new Date() })
        .onDuplicateKeyUpdate({ set: { buyerHash: hash } });
      const [claim] = await tx.select().from(referralClaims).where(selector).for("update");
      if (claim?.status !== "pending" || !await qualifies(tx, code, email, userId)) return unavailable();
      if (claim.sessionId) {
        const prior = await stripe.checkout.sessions.retrieve(claim.sessionId, {}, opts);
        if (prior.status === "open" && prior.url && claim.code === code && prior.cancel_url === params.cancel_url &&
          prior.metadata?.customer_email === email && prior.metadata?.product_key === params.metadata?.product_key &&
          prior.metadata?.individual_offer === "referral-v1" && prior.currency === currency &&
          prior.amount_subtotal === subtotal && prior.total_details?.amount_discount === REFERRAL_DISCOUNT_CENTS) {
          return { prior } as const;
        }
        // No timeout or local clock can release a known Checkout Session.
        if (prior.status !== "expired") return pending();
      } else if (claim.updatedAt.getTime() + lifetime * 1000 > Date.now()) {
        if (claim.code !== code) return pending();
        return { at: claim.updatedAt } as const;
      }

      // Previous session confirmed expired, or no URL was ever returned and
      // the fixed Stripe expiry has passed. Store a new, whole-second slot.
      const at = new Date(Math.floor(Date.now() / 1000) * 1000);
      await tx.update(referralClaims).set({ code, sessionId: null, updatedAt: at }).where(selector);
      return { at } as const;
    });
    if (slot.prior) return slot.prior;
    const customer = await stripe.customers.create({ email }, {
      ...opts, idempotencyKey: "referral-customer-" + createHash("sha256").update(email).digest("hex"),
    });
    if (customer.email !== email) return unavailable();
    const expires = Math.floor(slot.at.getTime() / 1000) + lifetime;
    const session = await stripe.checkout.sessions.create(discountedParams(params, email, customer.id, couponId, expires), {
      ...opts, idempotencyKey: "referral-session-" + hash + "-" + expires,
    });
    if (!session.url || session.status !== "open" || session.currency !== currency ||
        session.amount_subtotal !== subtotal || session.total_details?.amount_discount !== REFERRAL_DISCOUNT_CENTS) return unavailable();
    // Only the winning write may disclose a URL. Concurrent attempts share
    // Stripe idempotency and later retries read the persisted session above.
    const [saved] = await db.update(referralClaims).set({ sessionId: session.id }).where(and(
      selector, eq(referralClaims.code, code), eq(referralClaims.updatedAt, slot.at),
      eq(referralClaims.status, "pending"), isNull(referralClaims.sessionId),
    ));
    if (saved.affectedRows !== 1) return pending();
    return session;
  } catch (err) {
    if (err instanceof TRPCError) throw err;
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Unable to apply the offer. Try again or remove it." });
  }
}
