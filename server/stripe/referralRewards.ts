import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type Stripe from "stripe";
import { purchases, stripeEventLog } from "../../drizzle/schema";
import { referralClaims, referralLinks } from "../../drizzle/referralsSchema";
import { REFERRAL_BONUS_DAYS, REFERRAL_DISCOUNT_CENTS } from "../../shared/referral";
import { normalizeEmail } from "../_core/access";
import type { PaymentTransaction } from "./paymentState";
import { buyerHash } from "./referralIdentity";
import { activeReferrer, priorOrder } from "./referrals";
import { validateOneTimeCheckout } from "./validateOneTimeCheckout";

const rewardMs = REFERRAL_BONUS_DAYS * 86_400_000;
const markerId = (paymentId: string) => "referral_" + createHash("sha256").update(paymentId).digest("hex");

/** Called only within the signed payment transaction, after successful charge validation. */
export async function applyReferralReward(tx: PaymentTransaction, session: Stripe.Checkout.Session, paidAt: Date) {
  if (session.metadata?.individual_offer !== "referral-v1") return;
  const checkout = validateOneTimeCheckout(session);
  const [claim] = await tx.select().from(referralClaims)
    .where(eq(referralClaims.sessionId, session.id)).limit(1).for("update");
  if (!claim || claim.status !== "pending" || claim.sessionId !== session.id) return;

  const paymentId = checkout.paymentIntentId;
  const valid = paymentId && session.status === "complete" && checkout.amountPaidCents > 0 &&
    session.total_details?.amount_discount === REFERRAL_DISCOUNT_CENTS &&
    session.amount_total === session.amount_subtotal! - REFERRAL_DISCOUNT_CENTS + session.total_details.amount_tax &&
    !session.total_details.amount_shipping && normalizeEmail(session.metadata.customer_email) === checkout.email &&
    buyerHash(checkout.email) === claim.buyerHash;
  const sender = valid ? await activeReferrer(tx, claim.code, paidAt, true) : null;
  const userId = Number(session.metadata.user_id) || undefined;
  const awarded = !!(paymentId && sender?.accessExpiresAt && buyerHash(sender.email) !== claim.buyerHash &&
    (!userId || sender.userId !== userId) &&
    !(await priorOrder(tx, checkout.email, userId, session.id)));
  if (awarded && sender?.accessExpiresAt && paymentId) {
    await tx.update(purchases).set({ accessExpiresAt: new Date(sender.accessExpiresAt.getTime() + rewardMs) })
      .where(eq(purchases.id, sender.id));
    // This breadcrumb lets refunds find rewards after the feature is switched off,
    // without requiring the optional referral schema for ordinary purchases.
    await tx.insert(stripeEventLog).values({
      stripeEventId: markerId(paymentId), eventType: "individual.referral_reward", stripeObjectId: session.id,
      status: "completed", dbProcessed: true, emailDelivered: true, completedAt: new Date(),
    });
  }
  await tx.update(referralClaims).set({ status: awarded ? "awarded" : "ineligible", updatedAt: new Date() })
    .where(eq(referralClaims.buyerHash, claim.buyerHash));
}

/** Shares the buyer's payment lock with refund and dispute writers. Terminal once reversed. */
export async function reverseReferralReward(tx: PaymentTransaction, paymentId: string) {
  const [marker] = await tx.select({ session: stripeEventLog.stripeObjectId }).from(stripeEventLog)
    .where(and(eq(stripeEventLog.stripeEventId, markerId(paymentId)),
      eq(stripeEventLog.eventType, "individual.referral_reward"))).limit(1);
  if (!marker?.session) return;
  const [reward] = await tx.select({ buyer: referralClaims.buyerHash, id: purchases.id, expiry: purchases.accessExpiresAt })
    .from(referralClaims).innerJoin(referralLinks, eq(referralClaims.code, referralLinks.code))
    .innerJoin(purchases, eq(purchases.id, referralLinks.purchaseId))
    .where(and(eq(referralClaims.sessionId, marker.session), eq(referralClaims.status, "awarded"))).for("update");
  if (!reward) return;
  // Remove just this bonus. A separate valid extension must survive a reversal.
  if (reward.expiry) {
    await tx.update(purchases).set({ accessExpiresAt: new Date(reward.expiry.getTime() - rewardMs) })
      .where(eq(purchases.id, reward.id));
  }
  await tx.update(referralClaims).set({ status: "reversed", updatedAt: new Date() })
    .where(eq(referralClaims.buyerHash, reward.buyer));
}
