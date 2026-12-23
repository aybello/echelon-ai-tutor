import type { TRPCError } from "@trpc/server";
import { notifyOwner } from "./_core/notification";

/** Every request that is meant to end on a Stripe payment page. */
const CHECKOUTS: Record<string, string> = {
  "stripe.createCheckoutSession": "an individual exam pass",
  "stripe.createSubscriptionCheckout": "an individual subscription",
  "stripe.createTeamCheckout": "a team plan",
  "stripe.createHiringCheckout": "hiring assessments",
  "teamFlex.createOrder": "Teams Flex passes",
  "teamFlex.createRetakeExtensionCheckout": "a Teams Flex extension",
  "hiring.createCheckout": "hiring assessments",
};
/** Our fault or a provider's. Everything else is an answer the buyer was meant to see. */
const OUTAGE_CODES = new Set(["INTERNAL_SERVER_ERROR", "SERVICE_UNAVAILABLE", "BAD_GATEWAY", "GATEWAY_TIMEOUT", "TIMEOUT"]);
/** A typing mistake by the buyer, reported by Stripe as an exception. */
const BUYER_CODES = new Set(["email_invalid"]);
const QUIET_MS = 30 * 60 * 1000;

let lastAlertAt = 0;
let unreported = 0;

/**
 * A broken payment page used to be visible only as missing sales. This tells the
 * owner about the first failure at once, then at most every 30 minutes. Stripe
 * messages can repeat the buyer's email, so only its error codes are passed on.
 */
export async function reportCheckoutFailure(
  path: string | undefined,
  error: Pick<TRPCError, "code" | "cause">,
  { now = Date.now(), send = notifyOwner }: { now?: number; send?: typeof notifyOwner } = {},
): Promise<boolean> {
  const buying = path ? CHECKOUTS[path] : undefined;
  if (!buying || !OUTAGE_CODES.has(error.code)) return false;
  const cause = (error.cause ?? {}) as { type?: unknown; code?: unknown };
  if (typeof cause.code === "string" && BUYER_CODES.has(cause.code)) return false;
  unreported += 1;
  if (now - lastAlertAt < QUIET_MS) return false;
  const failures = unreported;
  lastAlertAt = now;
  unreported = 0;
  const reason = [cause.type, cause.code].filter(part => typeof part === "string" && /^[\w.-]{1,64}$/.test(part)).join(" / ") || error.code;
  try {
    return await send({
      title: "Checkout is failing: a buyer could not reach the payment page",
      content: [
        `Someone tried to buy ${buying} and the payment page did not open.`,
        failures > 1 ? `This happened ${failures} times since the last alert.` : "",
        `Reason code: ${reason}`,
        "Try a purchase yourself from the pricing page. If it fails, check https://status.stripe.com and then the server log for the same time.",
        "You will not get another alert about this for 30 minutes.",
      ].filter(Boolean).join("\n"),
    });
  } catch (alertError) {
    console.error("[checkout-alert] could not notify the owner:", alertError instanceof Error ? alertError.name : "unknown");
    return false;
  }
}
