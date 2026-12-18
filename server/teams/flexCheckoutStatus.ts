import { and, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { stripe } from "../stripe/stripe";
import {
  teamFlexOrders,
  teamFlexOrderItems,
  teamFlexLicences,
  organizations,
  organizationMembers,
} from "../../drizzle/schema";
import { managerEmailForContext } from "./resolveManagerOrganization";

type Identity = Parameters<typeof managerEmailForContext>[0];
export async function readFlexCheckoutStatus(
  ctx: Identity,
  input: { orderId: number; sessionId: string }
) {
  const email = managerEmailForContext(ctx);
  if (!email)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in with the purchasing manager email to check this order.",
    });
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Order status is temporarily unavailable.",
    });
  const [order] = await db
    .select()
    .from(teamFlexOrders)
    .where(
      and(
        eq(teamFlexOrders.id, input.orderId),
        sql`LOWER(TRIM(${teamFlexOrders.managerEmail})) = ${email}`
      )
    )
    .limit(1);
  // Neither the order number nor the URL's session is a bearer credential.
  if (!order || order.stripeCheckoutSessionId !== input.sessionId)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "This order is not available for this manager account.",
    });
  const session = await stripe.checkout.sessions.retrieve(input.sessionId);
  if (
    session.metadata?.type !== "team_flex" ||
    session.metadata.teamFlexOrderId !== String(order.id) ||
    session.currency !== order.currency ||
    session.amount_subtotal !== order.totalBeforeTaxCents
  ) {
    return { state: "needs_review" as const, orderId: order.id };
  }
  if (
    [
      "refunded",
      "partially_refunded",
      "disputed",
      "reconciliation_needed",
    ].includes(order.status)
  ) {
    return { state: "needs_review" as const, orderId: order.id };
  }
  if (session.payment_status !== "paid")
    return {
      state:
        session.status === "expired"
          ? ("expired" as const)
          : ("payment_pending" as const),
      orderId: order.id,
    };
  const [inventory] = await db
    .select({ quantity: sql<number>`COUNT(*)` })
    .from(teamFlexLicences)
    .innerJoin(
      teamFlexOrderItems,
      eq(teamFlexOrderItems.id, teamFlexLicences.orderItemId)
    )
    .where(eq(teamFlexOrderItems.orderId, order.id));
  const [org] = await db
    .select({ status: organizations.status })
    .from(organizations)
    .where(eq(organizations.id, order.organizationId))
    .limit(1);
  const [manager] = await db
    .select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.orgId, order.organizationId),
        eq(organizationMembers.email, email),
        eq(organizationMembers.role, "manager"),
        eq(organizationMembers.status, "assigned")
      )
    )
    .limit(1);
  if (
    order.status === "paid" &&
    order.paidAt &&
    Number(inventory?.quantity ?? 0) === order.totalLicences &&
    org?.status === "active" &&
    manager
  ) {
    return {
      state: "ready" as const,
      orderId: order.id,
      orgId: order.organizationId,
      totalLicences: order.totalLicences,
    };
  }
  return { state: "processing" as const, orderId: order.id };
}
