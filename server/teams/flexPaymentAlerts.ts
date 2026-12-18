import type { Database } from "../stripe/eventLedger";
import { notifyOwner } from "../_core/notification";
import {
  deliverOnce,
  workKey,
  DeliveryUncertainError,
} from "../jobs/durableWork";

/** Observation only. No payment or customer access state is changed. */
export async function reportFlexPaymentFailure(
  db: Database,
  orderId: number,
  sessionId: string,
  reason: string
) {
  try {
    await deliverOnce(
      db,
      workKey("flex-paid-setup-alert", `${orderId}:${sessionId}`),
      async () => {
        const delivered = await notifyOwner({
          title: "Course Pass payment needs setup review",
          content: `Order #${orderId}, Stripe session ${sessionId}: ${reason}. Payment/setup require review. No access was granted by this alert.`,
        });
        if (!delivered) throw new Error("Owner notification was not accepted");
      }
    );
  } catch (error) {
    console.error(`[flex-payment-alert] Order #${orderId}: ${reason}`, error);
    if (!(error instanceof DeliveryUncertainError)) throw error;
  }
}
