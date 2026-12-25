import { eq } from "drizzle-orm";
import { purchases } from "../../drizzle/schema";
import type { Database } from "./eventLedger";
import { normalizeEmail } from "../_core/access";
import type { TrpcContext } from "../_core/context";
/** A receipt URL is payment evidence, never proof of ownership of an email. */
export function checkoutIdentityMatches(
  ctx: Pick<TrpcContext, "user" | "studentEmail">,
  purchaserEmail: string
) {
  const identities = [ctx.user?.email, ctx.studentEmail]
    .filter(Boolean)
    .map(normalizeEmail);
  return (
    identities.length > 0 &&
    identities.every(email => email === normalizeEmail(purchaserEmail))
  );
}

/** Recheck ownership at write time, even if the confirmation page is still open. */
export async function activeCheckoutForBuyer(
  db: Pick<Database, "select">,
  ctx: Pick<TrpcContext, "user" | "studentEmail">,
  sessionId: string,
  now: Date | (() => Date) = () => new Date(),
  lockForUpdate = false
) {
  if (!ctx.user?.email && !ctx.studentEmail) return null;
  const lookup = db
    .select({ id: purchases.id, email: purchases.email, productKey: purchases.productKey,
      status: purchases.status, refundedAt: purchases.refundedAt, accessExpiresAt: purchases.accessExpiresAt })
    .from(purchases)
    .where(eq(purchases.stripeSessionId, sessionId))
    .limit(1);
  const [row] = await (lockForUpdate ? lookup.for("update") : lookup);
  const currentTime = typeof now === "function" ? now() : now;
  if (!row || row.status !== "active" || row.refundedAt || (row.accessExpiresAt && row.accessExpiresAt <= currentTime)
    || !checkoutIdentityMatches(ctx, row.email)) return null;
  return row;
}

export function validatedPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const phone = value.trim(),
    digits = phone.replace(/\D/g, "");
  return /^\+?[\d\s().-]+$/.test(phone) &&
    digits.length >= 7 &&
    digits.length <= 15
    ? phone
    : null;
}
