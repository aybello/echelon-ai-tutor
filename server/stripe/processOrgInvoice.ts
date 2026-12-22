import { formatTeamPayment } from "./teamBillingDocuments";
import { isUsTeamOrganization, isUsTeamSubscription } from "./usTeamContract";
import { and, eq } from "drizzle-orm";
import { organizations, subscriptions, stripeEventLog } from "../../drizzle/schema";
import { sendOrgPaymentConfirmationEmail } from "../email";
import { getOrganizationTierLabel } from "./subscriptionProducts";
import { claimStripeEvent, markStripeEventCompleted, markStripeEventFailed, type Database } from "./eventLedger";
import { getSubscriptionPeriod } from "./subscriptionPeriod";
import { getPaidSixMonthContract, isSixMonthContract } from "./sixMonthContract";
import { initializeOrganizationRenewalTerm } from "./renewalTerm";
import { stripe } from "./stripe";

export type InvoiceSubscriptionRoute = "organization" | "organization_pending" | "individual";
export function classifyInvoiceSubscription(input: { isOrganizationSubscription: boolean; organizationExists: boolean }): InvoiceSubscriptionRoute {
  if (input.isOrganizationSubscription && !input.organizationExists) return "organization_pending";
  if (input.isOrganizationSubscription || input.organizationExists) return "organization";
  return "individual";
}

export interface ProcessOrgInvoiceInput {
  stripeEventId: string;
  stripeInvoiceId: string;
  stripeSubscriptionId: string;
  termMonths?: 6 | 12;
  amountPaid: number;
  currency?: string;
  billingReason: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  organization: { id: number; name: string; managerEmail: string; tier: string; province?: string; seatsTotal: number; status: string };
}
export type ProcessOrgInvoiceResult =
  | { state: "completed" | "already_completed" }
  | { state: "ignored"; reason: string }
  | { state: "retryable_failure"; error: string };
export interface ProcessOrgInvoiceDependencies {
  sendPaymentEmail: typeof sendOrgPaymentConfirmationEmail;
  retrieveSubscription: (id: string) => Promise<any>;
  retrieveInvoice?: (id: string) => Promise<any>;
}
export const productionProcessOrgInvoiceDependencies: ProcessOrgInvoiceDependencies = {
  sendPaymentEmail: sendOrgPaymentConfirmationEmail,
  retrieveSubscription: id => stripe.subscriptions.retrieve(id),
};

export async function processOrgInvoice(db: Database, input: ProcessOrgInvoiceInput,
  dependencies: ProcessOrgInvoiceDependencies = productionProcessOrgInvoiceDependencies): Promise<ProcessOrgInvoiceResult> {
  const claim = await claimStripeEvent(db, {
    stripeEventId: input.stripeEventId, eventType: "invoice.payment_succeeded",
    stripeObjectId: input.stripeInvoiceId, orgId: input.organization.id,
  });
  if (claim.state === "completed") return { state: "already_completed" };
  if (claim.state === "busy") return { state: "retryable_failure", error: "Event is already being processed" };
  const { token } = claim;
  try {
    let currentPeriodEnd: Date | null = null;
    let ignored: string | null = null;
    if (!claim.event.dbProcessed) {
      const subData = await dependencies.retrieveSubscription(input.stripeSubscriptionId);
      const [stored] = await db.select().from(organizations).where(eq(organizations.id, input.organization.id)).limit(1);
      if (!stored || stored.stripeSubscriptionId !== input.stripeSubscriptionId) throw new Error("Invoice organization ownership mismatch");
      if (isUsTeamOrganization(stored) || isUsTeamSubscription(subData)) {
        throw new Error("US Teams invoices require paid annual fulfilment");
      }
      const sixMonth = isSixMonthContract(subData, stored.billingType) || input.termMonths === 6;
      if (sixMonth && subData.id !== input.stripeSubscriptionId) throw new Error("Six-month subscription ownership mismatch");
      const paid = sixMonth ? await getPaidSixMonthContract(subData,
        dependencies.retrieveInvoice ?? ((id: string) => stripe.invoices.retrieve(id)), input.stripeInvoiceId) : null;
      if (sixMonth && !paid) {
        await markStripeEventCompleted(db, input.stripeEventId, token);
        return { state: "ignored", reason: "Invoice does not prove the current paid six-month contract" };
      }
      const period = paid ?? getSubscriptionPeriod(subData);
      currentPeriodEnd = period.currentPeriodEnd;
      const { currentPeriodStart } = period;
      if (!currentPeriodEnd) throw new Error(`Could not resolve currentPeriodEnd for org invoice ${input.stripeInvoiceId}`);
      await db.transaction(async tx => {
        // The claim lock prevents a reclaimed worker from committing business writes.
        const [owned] = await tx.select().from(stripeEventLog).where(and(
          eq(stripeEventLog.stripeEventId, input.stripeEventId), eq(stripeEventLog.processingToken, token),
        )).limit(1).for("update");
        if (!owned || owned.dbProcessed) throw new Error("Stripe event claim is no longer owned");
        // Assignment, cancellation and positive writers serialize on the same row.
        const [organization] = await tx.select().from(organizations)
          .where(eq(organizations.id, input.organization.id)).limit(1).for("update");
        if (!organization || organization.stripeSubscriptionId !== input.stripeSubscriptionId) throw new Error("Invoice organization ownership changed");
        if (isUsTeamOrganization(organization)) throw new Error("Incorrect US Teams invoice route");
        if (organization.status === "cancelled") ignored = "Organization contract is cancelled";
        else if (organization.termEnd && organization.termEnd > currentPeriodEnd!) ignored = "Older invoice cannot move the paid term backwards";
        if (!ignored) {
          if (currentPeriodStart) await initializeOrganizationRenewalTerm(tx as any, organization.id, currentPeriodStart, currentPeriodEnd!);
          const seats = paid ? (organization.termStart?.getTime() === currentPeriodStart?.getTime()
            ? Math.max(organization.seatsTotal, paid.seats) : paid.seats) : organization.seatsTotal;
          await tx.update(organizations).set({ status: "active", termEnd: currentPeriodEnd!,
            ...(currentPeriodStart ? { termStart: currentPeriodStart } : {}), ...(paid ? { seatsTotal: seats, billingType: "stripe-6m" } : {}),
          }).where(eq(organizations.id, organization.id));
          await tx.update(subscriptions).set({ status: "active", currentPeriodEnd: currentPeriodEnd! }).where(and(
            eq(subscriptions.orgId, organization.id), eq(subscriptions.status, "active"),
          ));
        }
        // Keep the lease through delivery, just as for manager onboarding.
        await tx.update(stripeEventLog).set({ dbProcessed: true, lastError: null })
          .where(and(eq(stripeEventLog.stripeEventId, input.stripeEventId), eq(stripeEventLog.processingToken, token)));
      });
    } else {
      const [organization] = await db.select().from(organizations).where(eq(organizations.id, input.organization.id)).limit(1);
      if (isUsTeamOrganization(organization)) throw new Error("Incorrect US Teams invoice route");
      currentPeriodEnd = organization?.termEnd ?? null;
      if (organization?.status === "cancelled") ignored = "Organization contract is cancelled";
    }
    if (ignored) {
      await markStripeEventCompleted(db, input.stripeEventId, token);
      return { state: "ignored", reason: ignored };
    }
    if (!currentPeriodEnd) throw new Error("Could not resolve period end for payment email");
    await dependencies.sendPaymentEmail({
      managerEmail: input.organization.managerEmail, orgName: input.organization.name, seats: input.organization.seatsTotal,
      tierLabel: getOrganizationTierLabel(input.organization.tier, input.organization.province) + (input.termMonths === 6 ? " · billed every 6 months" : ""),
      amountFormatted: formatTeamPayment(input.currency ?? "cad", input.amountPaid), periodEnd: currentPeriodEnd,
      hostedInvoiceUrl: input.hostedInvoiceUrl, invoicePdfUrl: input.invoicePdfUrl, billingReason: input.billingReason ?? "",
    });
    await markStripeEventCompleted(db, input.stripeEventId, token);
    return { state: "completed" };
  } catch (error) {
    await markStripeEventFailed(db, input.stripeEventId, token, error);
    return { state: "retryable_failure", error: error instanceof Error ? error.message : String(error) };
  }
}
