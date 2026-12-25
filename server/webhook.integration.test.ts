/**
 * webhook.integration.test.ts
 *
 * Integration tests for org provisioning and invoice processing.
 * Uses the guarded disposable DATABASE_URL. Skips when DATABASE_URL is absent.
 * Set REQUIRE_WEBHOOK_INTEGRATION_DB=1 to fail instead of skip.
 *
 * All tests invoke the real production services (provisionOrgFromWebhook,
 * processOrgInvoice) with injected dependencies for email and notifications.
 * Manual writes arrange owned fixtures only (operator membership, cancellation,
 * and claim age); expected positive-writer outcomes are never manufactured.
 */

import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb } from "./db";
import {
  organizations,
  organizationMembers,
  organizationTermUsage,
  subscriptions,
  stripeEventLog,
} from "../drizzle/schema";
import {
  provisionOrgFromWebhook,
  productionProvisionOrgDependencies,
  type ProvisionOrgInput,
  type ProvisionOrgDependencies,
} from "./stripe/provisionOrg";
import {
  processOrgInvoice,
  productionProcessOrgInvoiceDependencies,
  type ProcessOrgInvoiceInput,
  type ProcessOrgInvoiceDependencies,
  classifyInvoiceSubscription,
} from "./stripe/processOrgInvoice";
import { sendManagerOnboardingEmail } from "./email";
import { buildOrgPaymentEmailCopy } from "./email";
import { notifyOwner } from "./_core/notification";
import { grantSeat } from "./routers/orgRouter";
import { initializeOrganizationRenewalTerm } from "./stripe/renewalTerm";
import { claimStripeEvent } from "./stripe/eventLedger";
import { buildLookupKey } from "./stripe/teamGraduatedPrice";
import { provisionIndividualSubscription } from "./stripe/provisionIndividualSubscription";
import {
  CATALOGUE_VERSION,
  TEAMS_SIX_MONTH_ALL_ACCESS_CENTS,
  getGraduatedStripeTiers,
} from "../shared/pricingCatalogue";

// ── CI guard ──────────────────────────────────────────────────────────────────

const hasIntegrationDatabase = Boolean(process.env.DATABASE_URL);

if (process.env.REQUIRE_WEBHOOK_INTEGRATION_DB === "1" && !hasIntegrationDatabase) {
  throw new Error(
    "DATABASE_URL is required for webhook integration tests. " +
    "Set DATABASE_URL or unset REQUIRE_WEBHOOK_INTEGRATION_DB.",
  );
}

const describeWithDatabase = describe.skipIf(!hasIntegrationDatabase);

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock("./email", async () => {
  const actual = await vi.importActual<typeof import("./email")>("./email");
  return {
    ...actual,
    sendManagerOnboardingEmail: vi.fn().mockResolvedValue(undefined),
    sendOrgPaymentConfirmationEmail: vi.fn().mockResolvedValue(undefined),
    sendTeamEnrollmentEmail: vi.fn().mockResolvedValue(undefined),
    sendWelcomeOnboardingEmail: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// Mock the Stripe module so the test file can be imported without STRIPE_SECRET_KEY
vi.mock("./stripe/stripe", () => ({
  stripe: {
    subscriptions: {
      retrieve: vi.fn().mockResolvedValue({
        id: "sub_mock",
        metadata: {},
        status: "active",
        current_period_start: Math.floor(Date.now() / 1000),
        current_period_end: Math.floor(Date.now() / 1000) + 365 * 24 * 3600,
        items: { data: [{ quantity: 5 }] },
        customer: "cus_mock",
      }),
    },
  },
}));

// ── Test data helpers ─────────────────────────────────────────────────────────

const RUN_ID = `wh-${Date.now().toString(36)}`;
function runEmail(n: number | string) { return `wh-test-${RUN_ID}-${n}@echelon-test.invalid`; }
function runEventId(n: number | string) { return `evt_test_${RUN_ID}_${n}`; }
function runSubId(n: number | string) { return `sub_test_${RUN_ID}_${n}`; }

// Stripe timestamps have second precision; fixture Dates must not invent milliseconds.
const FIXTURE_NOW = Math.floor(Date.now() / 1000) * 1000;
const TERM_END = new Date(FIXTURE_NOW + 365 * 24 * 60 * 60 * 1000);
const TERM_START = new Date(FIXTURE_NOW - 1000);
const SIX_START = new Date("2027-01-01T00:00:00Z");
const SIX_RENEWAL = new Date("2027-07-01T00:00:00Z");
const SIX_END = new Date("2028-01-01T00:00:00Z");

function makeInput(n: number | string, overrides: Partial<ProvisionOrgInput> = {}): ProvisionOrgInput {
  return {
    stripeEventId: runEventId(n),
    eventType: "customer.subscription.created",
    stripeSubscriptionId: runSubId(n),
    stripeCustomerId: "cus_test_001",
    orgName: `Test Org ${RUN_ID}-${n}`,
    managerEmail: runEmail(n),
    province: "western",
    tier: "stream-wastewater-coll",
    seats: 5,
    currentPeriodStart: TERM_START,
    currentPeriodEnd: TERM_END,
    status: "active",
    ...overrides,
  };
}

function makeSixInput(n: number | string, overrides: Partial<ProvisionOrgInput> = {}): ProvisionOrgInput {
  return makeInput(n, {
    termMonths: 6, tier: "all-access", province: "ontario", seats: 10,
    currentPeriodStart: SIX_START, currentPeriodEnd: SIX_RENEWAL,
    ...overrides,
  });
}

/** Full Stripe fixture, including modern item dates and invoice parent bindings. */
function makeSixMonthEvidence(input: {
  stripeSubscriptionId: string;
  stripeInvoiceId?: string;
  currentPeriodStart?: Date | null;
  currentPeriodEnd?: Date;
  seats?: number;
}): { subscription: any; invoice: any } {
  const start = (input.currentPeriodStart ?? SIX_START).getTime() / 1000;
  const end = (input.currentPeriodEnd ?? SIX_RENEWAL).getTime() / 1000;
  const quantity = input.seats ?? 10;
  const invoiceId = input.stripeInvoiceId ?? `in_paid_${input.stripeSubscriptionId}`;
  const itemId = `si_${input.stripeSubscriptionId}`;
  const priceId = "price_test_cad_all_streams_6mo";
  return {
    subscription: {
      id: input.stripeSubscriptionId,
      status: "active",
      customer: "cus_test_001",
      metadata: {
        type: "org", term_months: "6", subscription_tier: "all-access",
        subscription_province: "ontario",
      },
      latest_invoice: invoiceId,
      items: { has_more: false, data: [{
        id: itemId, quantity,
        current_period_start: start, current_period_end: end,
        price: {
          id: priceId, currency: "cad", billing_scheme: "tiered",
          tiers_mode: "graduated", tax_behavior: "exclusive",
          recurring: { interval: "month", interval_count: 6 },
          lookup_key: buildLookupKey("all-access", TEAMS_SIX_MONTH_ALL_ACCESS_CENTS, CATALOGUE_VERSION, "cad", undefined, 6),
          metadata: {
            list_price_cents: String(TEAMS_SIX_MONTH_ALL_ACCESS_CENTS),
            catalogue_version: CATALOGUE_VERSION, stream_tier: "all-access", term_months: "6",
          },
          tiers: getGraduatedStripeTiers(TEAMS_SIX_MONTH_ALL_ACCESS_CENTS).map(tier => ({
            ...tier, up_to: tier.up_to === "inf" ? null : tier.up_to,
          })),
        },
      }] },
    },
    invoice: {
      id: invoiceId, status: "paid", currency: "cad", amount_paid: 325710,
      parent: { type: "subscription_details", subscription_details: { subscription: input.stripeSubscriptionId } },
      lines: { has_more: false, data: [{
        id: `il_${input.stripeSubscriptionId}`, quantity, amount: 325710,
        period: { start, end },
        parent: { type: "subscription_item_details", subscription_item_details: {
          subscription: input.stripeSubscriptionId, subscription_item: itemId, proration: false,
        } },
        pricing: { type: "price_details", price_details: { price: priceId } },
      }] },
    },
  };
}

function evidenceRetrievers(evidence: ReturnType<typeof makeSixMonthEvidence>, subscriptionId = evidence.subscription.id) {
  return {
    retrieveSubscription: vi.fn(async (id: string) => {
      expect(id).toBe(subscriptionId);
      return evidence.subscription;
    }),
    retrieveInvoice: vi.fn(async (id: string) => {
      expect(id).toBe(evidence.invoice.id);
      return evidence.invoice;
    }),
  };
}

function makeInvoiceInput(
  orgId: number,
  n: number | string,
  overrides: Partial<ProcessOrgInvoiceInput> = {},
): ProcessOrgInvoiceInput {
  return {
    stripeEventId: runEventId(`inv_${n}`),
    stripeInvoiceId: `in_test_${RUN_ID}_${n}`,
    stripeSubscriptionId: runSubId(n),
    amountPaid: 34900,
    billingReason: "subscription_cycle",
    hostedInvoiceUrl: null,
    invoicePdfUrl: null,
    organization: {
      id: orgId,
      name: `Test Org ${RUN_ID}-${n}`,
      managerEmail: runEmail(n),
      tier: "stream-wastewater-coll",
      seatsTotal: 5,
      status: "active",
    },
    ...overrides,
  };
}

function makeDeps(overrides: Partial<ProvisionOrgDependencies> = {}): ProvisionOrgDependencies {
  return {
    sendOnboardingEmail: vi.fn().mockResolvedValue(undefined),
    sendOwnerNotification: vi.fn().mockResolvedValue(true),
    ensureManager: grantSeat,
    initializeRenewalTerm: initializeOrganizationRenewalTerm,
    ...overrides,
  };
}

function makeInvoiceDeps(overrides: Partial<ProcessOrgInvoiceDependencies> = {}): ProcessOrgInvoiceDependencies {
  return {
    sendPaymentEmail: vi.fn().mockResolvedValue(undefined),
    retrieveSubscription: vi.fn(async (id: string) => ({
      id,
      current_period_start: Math.floor(TERM_START.getTime() / 1000),
      current_period_end: Math.floor(TERM_END.getTime() / 1000),
    })),
    ...overrides,
  };
}

// ── Setup / teardown ──────────────────────────────────────────────────────────

let db: Awaited<ReturnType<typeof getDb>>;
const createdOrgIds: number[] = [];
const createdEventIds: string[] = [];

beforeAll(async () => {
  if (!hasIntegrationDatabase) return;
  db = await getDb();
});

afterAll(async () => {
  if (!db) return;
  for (const orgId of createdOrgIds) {
    await db.delete(subscriptions).where(eq(subscriptions.orgId, orgId)).catch(() => {});
    await db.delete(organizationTermUsage).where(eq(organizationTermUsage.orgId, orgId)).catch(() => {});
    await db.delete(organizationMembers).where(eq(organizationMembers.orgId, orgId)).catch(() => {});
    await db.delete(organizations).where(eq(organizations.id, orgId)).catch(() => {});
  }
  for (const eventId of createdEventIds) {
    await db.delete(stripeEventLog).where(eq(stripeEventLog.stripeEventId, eventId)).catch(() => {});
  }
});

async function businessState(orgId: number) {
  const [orgs, members, seats, usage] = await Promise.all([
    db!.select().from(organizations).where(eq(organizations.id, orgId)),
    db!.select().from(organizationMembers).where(eq(organizationMembers.orgId, orgId)).orderBy(organizationMembers.id),
    db!.select().from(subscriptions).where(eq(subscriptions.orgId, orgId)).orderBy(subscriptions.id),
    db!.select().from(organizationTermUsage).where(eq(organizationTermUsage.orgId, orgId)).orderBy(organizationTermUsage.id),
  ]);
  return { orgs, members, seats, usage };
}

async function arrangePaidSixMonthOrg(n: string) {
  const input = makeSixInput(n);
  const evidence = makeSixMonthEvidence(input);
  createdEventIds.push(input.stripeEventId);
  const result = await provisionOrgFromWebhook(db!, input, makeDeps(evidenceRetrievers(evidence)));
  expect(result.state).toBe("completed");
  if (result.state !== "completed") throw new Error(`Paid fixture provisioning failed: ${result.state}`);
  createdOrgIds.push(result.orgId);
  const [org] = await db!.select().from(organizations).where(eq(organizations.id, result.orgId));
  // Arrange an operator and real managed subscription, never an expected renewal write.
  await grantSeat(db!, org, runEmail(`${n}-operator`), "operator", input.managerEmail, undefined, "oit");
  const invoiceInput = makeInvoiceInput(result.orgId, n, {
    termMonths: 6, amountPaid: 325710,
    organization: {
      id: org.id, name: org.name, managerEmail: org.managerEmail, tier: org.tier,
      province: org.province, seatsTotal: org.seatsTotal, status: org.status,
    },
  });
  return { input, orgId: result.orgId, invoiceInput };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describeWithDatabase("Stripe webhook integration", () => {

  it("renews six-month All Streams once per operator using Stripe item dates", async () => {
    const start = SIX_START;
    const renewal = SIX_RENEWAL;
    const end = SIX_END;
    const first = makeSixInput("six");
    const initialEvidence = makeSixMonthEvidence(first);
    createdEventIds.push(first.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, first, makeDeps(evidenceRetrievers(initialEvidence)));
    expect(result.state).toBe("completed");
    if (result.state !== "completed") throw new Error("Six-month provisioning failed");
    const { orgId } = result;
    createdOrgIds.push(orgId);
    const readOrg = async () => (await db!.select().from(organizations).where(eq(organizations.id, orgId)))[0];
    expect(await readOrg()).toMatchObject({ billingType: "stripe-6m", termStart: start, termEnd: renewal });
    const email = runEmail("operator");
    await db!.insert(organizationMembers).values({ orgId, email, role: "operator", status: "assigned", courseKey: "oit" });

    const invoice = makeInvoiceInput(orgId, "six", {
      termMonths: 6, amountPaid: 325710,
      organization: { id: orgId, name: first.orgName, managerEmail: first.managerEmail, tier: first.tier, seatsTotal: 10, status: "active" },
    });
    createdEventIds.push(invoice.stripeEventId);
    const renewalEvidence = makeSixMonthEvidence({
      ...invoice, currentPeriodStart: renewal, currentPeriodEnd: end,
    });
    // Legacy top-level dates deliberately disagree: the item period is authoritative.
    renewalEvidence.subscription.current_period_start = start.getTime() / 1000;
    renewalEvidence.subscription.current_period_end = renewal.getTime() / 1000;
    const invoiceDeps = makeInvoiceDeps(evidenceRetrievers(renewalEvidence));
    expect((await processOrgInvoice(db!, invoice, invoiceDeps)).state).toBe("completed");
    expect(await readOrg()).toMatchObject({ termStart: renewal, termEnd: end });
    expect(invoiceDeps.retrieveInvoice).toHaveBeenCalledWith(invoice.stripeInvoiceId);
    expect(invoiceDeps.sendPaymentEmail).toHaveBeenCalledWith(expect.objectContaining({
      periodEnd: end, tierLabel: expect.stringContaining("every 6 months"),
    }));

    // Invoice-first renewal must itself seed usage, before subscription updates can repair it.
    const usageBeforeUpdates = await db!.select().from(organizationTermUsage).where(eq(organizationTermUsage.orgId, orgId));
    expect(usageBeforeUpdates).toEqual([expect.objectContaining({ memberEmail: email, termStart: renewal, termEnd: end })]);

    for (const id of ["renewal", "update"]) {
      const update = { ...first, stripeEventId: runEventId(id), eventType: "customer.subscription.updated" as const,
        currentPeriodStart: renewal, currentPeriodEnd: end };
      createdEventIds.push(update.stripeEventId);
      expect((await provisionOrgFromWebhook(db!, update, makeDeps(evidenceRetrievers(renewalEvidence)))).state).toBe("completed");
    }
    const usage = await db!.select().from(organizationTermUsage).where(eq(organizationTermUsage.orgId, orgId));
    expect(usage).toEqual([expect.objectContaining({ memberEmail: email, termStart: renewal, termEnd: end })]);
    expect(usage).toEqual(usageBeforeUpdates);
  });

  it("does not provision or email a first unpaid past_due six-month subscription", async () => {
    const input = makeSixInput("first-unpaid", { status: "past_due" });
    const evidence = makeSixMonthEvidence(input);
    evidence.subscription.status = "past_due";
    evidence.invoice.status = "open";
    const deps = makeDeps(evidenceRetrievers(evidence));
    createdEventIds.push(input.stripeEventId);

    expect((await provisionOrgFromWebhook(db!, input, deps)).state).toBe("ignored");
    const orgs = await db!.select().from(organizations).where(eq(organizations.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(orgs).toEqual([]);
    const members = await db!.select().from(organizationMembers).where(eq(organizationMembers.email, input.managerEmail));
    expect(members).toEqual([]);
    expect(deps.ensureManager).toBe(grantSeat);
    expect(deps.sendOnboardingEmail).not.toHaveBeenCalled();
    expect(deps.sendOwnerNotification).not.toHaveBeenCalled();
  });

  it.each(["renewal", "seat-increase"] as const)(
    "unpaid six-month %s cannot extend term or capacity through either real writer",
    async change => {
      const { input, orgId, invoiceInput } = await arrangePaidSixMonthOrg(`unpaid-${change}`);
      const before = await businessState(orgId);
      expect(before.seats).toHaveLength(1);
      const update = {
        ...input, stripeEventId: runEventId(`unpaid-${change}-update`),
        eventType: "customer.subscription.updated", status: "past_due" as const,
        ...(change === "renewal" ? { currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END } : { seats: 20 }),
      };
      const invoice = { ...invoiceInput, stripeEventId: runEventId(`unpaid-${change}-invoice`) };
      const evidence = makeSixMonthEvidence({ ...update, stripeInvoiceId: invoice.stripeInvoiceId });
      evidence.invoice.status = "open";
      // Even an active subscription is insufficient if its latest invoice remains unpaid.
      const provisionDeps = makeDeps(evidenceRetrievers(evidence));
      const invoiceDeps = makeInvoiceDeps(evidenceRetrievers(evidence));
      createdEventIds.push(update.stripeEventId, invoice.stripeEventId);

      expect((await provisionOrgFromWebhook(db!, update, provisionDeps)).state).toBe("ignored");
      expect(await businessState(orgId)).toEqual(before);
      expect((await processOrgInvoice(db!, invoice, invoiceDeps)).state).toBe("ignored");
      expect(invoiceDeps.retrieveInvoice).toHaveBeenCalledWith(invoice.stripeInvoiceId);
      expect(await businessState(orgId)).toEqual(before);
      expect(provisionDeps.sendOnboardingEmail).not.toHaveBeenCalled();
      expect(provisionDeps.sendOwnerNotification).not.toHaveBeenCalled();
      expect(invoiceDeps.sendPaymentEmail).not.toHaveBeenCalled();
    },
  );

  const damagedEvidence = [
    "wrong-subscription-identity", "missing-org-marker", "missing-term-marker",
    "wrong-cadence", "wrong-currency", "wrong-price", "wrong-lookup",
    "wrong-invoice-owner", "wrong-line-price", "stale-invoice",
  ] as const;

  it.each(damagedEvidence)(
    "damaged six-month evidence (%s) leaves durable organization unchanged through both writers",
    async damage => {
      const { input, orgId, invoiceInput } = await arrangePaidSixMonthOrg(`invalid-${damage}`);
      const before = await businessState(orgId);
      const update = {
        ...input, stripeEventId: runEventId(`${damage}-update`), eventType: "customer.subscription.updated",
        currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END, seats: 20,
      };
      const invoice = { ...invoiceInput, stripeEventId: runEventId(`${damage}-invoice`) };
      const evidence = makeSixMonthEvidence({ ...update, stripeInvoiceId: invoice.stripeInvoiceId });
      const sub = evidence.subscription;
      const paidInvoice = evidence.invoice;
      const price = sub.items.data[0].price;
      if (damage === "wrong-subscription-identity") {
        // A fully coherent paid response for someone else's subscription is still wrong.
        sub.id = runSubId(`${damage}-other`);
        paidInvoice.parent.subscription_details.subscription = sub.id;
        paidInvoice.lines.data[0].parent.subscription_item_details.subscription = sub.id;
      } else if (damage === "missing-org-marker") delete sub.metadata.type;
      else if (damage === "missing-term-marker") {
        delete sub.metadata.term_months;
        // Durable stripe-6m ownership must prevent even a damaged annual-looking event bypass.
        delete update.termMonths;
        delete invoice.termMonths;
        price.recurring = { interval: "year", interval_count: 1 };
      } else if (damage === "wrong-cadence") price.recurring.interval_count = 1;
      else if (damage === "wrong-currency") price.currency = "usd";
      else if (damage === "wrong-price") price.metadata.list_price_cents = "54900";
      else if (damage === "wrong-lookup") price.lookup_key = "echelon_teams_annual_other";
      else if (damage === "wrong-invoice-owner") paidInvoice.parent.subscription_details.subscription = runSubId("different-owner");
      else if (damage === "wrong-line-price") paidInvoice.lines.data[0].pricing.price_details.price = "price_other";
      else if (damage === "stale-invoice") {
        paidInvoice.lines.data[0].period = { start: SIX_START.getTime() / 1000, end: SIX_RENEWAL.getTime() / 1000 };
      }
      const provisionDeps = makeDeps(evidenceRetrievers(evidence, input.stripeSubscriptionId));
      const invoiceDeps = makeInvoiceDeps(evidenceRetrievers(evidence, input.stripeSubscriptionId));
      createdEventIds.push(update.stripeEventId, invoice.stripeEventId);

      const provisionResult = await provisionOrgFromWebhook(db!, update, provisionDeps);
      // Soft assertions ensure invoice identity is exercised even if provisioning regresses.
      expect.soft(["ignored", "retryable_failure"]).toContain(provisionResult.state);
      expect.soft(await businessState(orgId)).toEqual(before);
      const invoiceResult = await processOrgInvoice(db!, invoice, invoiceDeps);
      expect.soft(["ignored", "retryable_failure"]).toContain(invoiceResult.state);
      expect.soft(await businessState(orgId)).toEqual(before);
      expect(provisionDeps.sendOnboardingEmail).not.toHaveBeenCalled();
      expect(provisionDeps.sendOwnerNotification).not.toHaveBeenCalled();
      expect(invoiceDeps.sendPaymentEmail).not.toHaveBeenCalled();
    },
  );

  it("an invoice event not equal to the latest paid invoice cannot mutate a six-month org", async () => {
    const { input, orgId, invoiceInput } = await arrangePaidSixMonthOrg("invoice-id-fence");
    const before = await businessState(orgId);
    const invoice = { ...invoiceInput, stripeEventId: runEventId("invoice-id-fence-old") };
    const evidence = makeSixMonthEvidence({
      ...input, stripeInvoiceId: `in_latest_${RUN_ID}`, currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END,
    });
    const deps = makeInvoiceDeps(evidenceRetrievers(evidence));
    createdEventIds.push(invoice.stripeEventId);

    expect((await processOrgInvoice(db!, invoice, deps)).state).toBe("ignored");
    expect(deps.retrieveInvoice).not.toHaveBeenCalled();
    expect(deps.sendPaymentEmail).not.toHaveBeenCalled();
    expect(await businessState(orgId)).toEqual(before);
  });

  it("durable organization ownership prevents individual access when the org metadata marker is missing", async () => {
    const { input, orgId } = await arrangePaidSixMonthOrg("individual-ownership-fence");
    const before = await businessState(orgId);
    const evidence = makeSixMonthEvidence({ ...input, currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END });
    delete evidence.subscription.metadata.type;
    const customer = vi.fn().mockResolvedValue({ email: runEmail("individual-ownership-fence-customer") });
    const send = vi.fn().mockResolvedValue(undefined);
    const notify = vi.fn().mockResolvedValue(true);
    const track = vi.fn().mockResolvedValue(undefined);
    const eventId = runEventId("individual-ownership-fence-individual-attempt");
    createdEventIds.push(eventId);

    const result = await provisionIndividualSubscription(db!, eventId, "customer.subscription.created", evidence.subscription, {
      customer, send, notify, track,
    });
    expect(result.state).toBe("retryable_failure");
    expect(customer).toHaveBeenCalledWith("cus_test_001");
    expect(await businessState(orgId)).toEqual(before);
    const individual = await db!.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(individual).toEqual([]);
    expect(send).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    const [ledger] = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, eventId));
    expect(ledger.dbProcessed).toBe(false);
    expect(ledger.lastError).toContain("Organization subscriptions cannot become individual access");
  });

  it("cancellation fences provision and invoice positive writers even with valid paid renewal evidence", async () => {
    const { input, orgId, invoiceInput } = await arrangePaidSixMonthOrg("cancelled-fence");
    // Arrange only this owned cancelled fixture, not the expected positive-writer result.
    await db!.update(organizations).set({ status: "cancelled" }).where(eq(organizations.id, orgId));
    await db!.update(subscriptions).set({ status: "expired" }).where(eq(subscriptions.orgId, orgId));
    const before = await businessState(orgId);
    expect(before.seats).toHaveLength(1);
    expect(before.seats[0].status).toBe("expired");
    const update = {
      ...input, stripeEventId: runEventId("cancelled-positive-update"), eventType: "customer.subscription.updated",
      currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END, seats: 20,
    };
    // Deliberately stale active organization input: writer must reread the locked durable row.
    const invoice = { ...invoiceInput, stripeEventId: runEventId("cancelled-positive-invoice") };
    const evidence = makeSixMonthEvidence({ ...update, stripeInvoiceId: invoice.stripeInvoiceId });
    const provisionDeps = makeDeps(evidenceRetrievers(evidence));
    const invoiceDeps = makeInvoiceDeps(evidenceRetrievers(evidence));
    createdEventIds.push(update.stripeEventId, invoice.stripeEventId);

    expect((await provisionOrgFromWebhook(db!, update, provisionDeps)).state).toBe("ignored");
    expect(await businessState(orgId)).toEqual(before);
    expect((await processOrgInvoice(db!, invoice, invoiceDeps)).state).toBe("ignored");
    expect(await businessState(orgId)).toEqual(before);
    expect(provisionDeps.sendOnboardingEmail).not.toHaveBeenCalled();
    expect(provisionDeps.sendOwnerNotification).not.toHaveBeenCalled();
    expect(invoiceDeps.sendPaymentEmail).not.toHaveBeenCalled();
  });

  it.each(["provision", "invoice"] as const)(
    "a reclaimed claim token stops stale %s business writes and email",
    async writer => {
      const { input, orgId, invoiceInput } = await arrangePaidSixMonthOrg(`reclaim-${writer}`);
      const before = await businessState(orgId);
      const update = {
        ...input, stripeEventId: runEventId(`reclaim-${writer}-update`), eventType: "customer.subscription.updated",
        currentPeriodStart: SIX_RENEWAL, currentPeriodEnd: SIX_END, seats: 20,
      };
      const invoice = { ...invoiceInput, stripeEventId: runEventId(`reclaim-${writer}-invoice`) };
      const evidence = makeSixMonthEvidence({ ...update, stripeInvoiceId: invoice.stripeInvoiceId });
      let release!: () => void;
      let announceRetrieval!: () => void;
      const blocked = new Promise<void>(resolve => { release = resolve; });
      const retrieving = new Promise<void>(resolve => { announceRetrieval = resolve; });
      const retrieveSubscription = vi.fn(async (id: string) => {
        expect(id).toBe(input.stripeSubscriptionId);
        announceRetrieval();
        await blocked;
        return evidence.subscription;
      });
      const retrievers = { ...evidenceRetrievers(evidence), retrieveSubscription };
      const provisionDeps = makeDeps(retrievers);
      const invoiceDeps = makeInvoiceDeps(retrievers);
      const eventId = writer === "provision" ? update.stripeEventId : invoice.stripeEventId;
      createdEventIds.push(eventId);
      const pending = writer === "provision"
        ? provisionOrgFromWebhook(db!, update, provisionDeps)
        : processOrgInvoice(db!, invoice, invoiceDeps);
      let reclaimedToken: string | undefined;
      try {
        // Deterministic rendezvous at dependency retrieval; no sleeps or frequent polling.
        await retrieving;
        const [originalClaim] = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, eventId));
        expect(originalClaim.status).toBe("processing");
        await db!.update(stripeEventLog).set({ processingStartedAt: new Date("2000-01-01T00:00:00Z") })
          .where(eq(stripeEventLog.stripeEventId, eventId));
        const reclaimed = await claimStripeEvent(db!, {
          stripeEventId: eventId,
          eventType: writer === "provision" ? update.eventType : "invoice.payment_succeeded",
          stripeObjectId: writer === "provision" ? input.stripeSubscriptionId : invoice.stripeInvoiceId,
          orgId,
        });
        expect(reclaimed.state).toBe("claimed");
        if (reclaimed.state !== "claimed") throw new Error("Failed to reclaim owned fixture event");
        reclaimedToken = reclaimed.token;
        expect(reclaimed.token).not.toBe(originalClaim.processingToken);
        expect(reclaimed.event.attemptCount).toBe(2);
      } finally {
        release();
      }

      const result = await pending;
      expect(result.state).toBe("retryable_failure");
      if (result.state === "retryable_failure") expect(result.error).toContain("claim is no longer owned");
      expect(await businessState(orgId)).toEqual(before);
      const [ledger] = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, eventId));
      expect(ledger.processingToken).toBe(reclaimedToken);
      expect(ledger.status).toBe("processing");
      expect(ledger.dbProcessed).toBe(false);
      expect(provisionDeps.sendOnboardingEmail).not.toHaveBeenCalled();
      expect(provisionDeps.sendOwnerNotification).not.toHaveBeenCalled();
      expect(invoiceDeps.sendPaymentEmail).not.toHaveBeenCalled();
    },
  );

  // 1. First org event creates one org and one manager
  it("1. First org event creates one org and one manager", async () => {
    const deps = makeDeps();
    const input = makeInput(101);
    createdEventIds.push(input.stripeEventId);

    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    const orgRows = await db!.select().from(organizations).where(eq(organizations.id, result.orgId)).limit(1);
    expect(orgRows).toHaveLength(1);
    expect(orgRows[0].managerEmail).toBe(input.managerEmail);
    expect(orgRows[0].seatsTotal).toBe(5);
    expect(orgRows[0].billingType).toBe("stripe");

    const memberRows = await db!.select().from(organizationMembers)
      .where(and(eq(organizationMembers.orgId, result.orgId), eq(organizationMembers.email, input.managerEmail)))
      .limit(1);
    expect(memberRows).toHaveLength(1);
    expect(memberRows[0].role).toBe("manager");

    expect(deps.sendOnboardingEmail).toHaveBeenCalledTimes(1);
  });

  // 2. Replaying the completed event creates no duplicates
  it("2. Replaying the completed event creates no duplicates", async () => {
    const deps = makeDeps();
    const input = makeInput(102);
    createdEventIds.push(input.stripeEventId);

    const result1 = await provisionOrgFromWebhook(db!, input, deps);
    expect(result1.state).toBe("completed");
    if (result1.state !== "completed") return;
    createdOrgIds.push(result1.orgId);

    const result2 = await provisionOrgFromWebhook(db!, input, deps);
    expect(result2.state).toBe("already_completed");

    const orgRows = await db!.select().from(organizations).where(eq(organizations.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(orgRows).toHaveLength(1);

    const memberRows = await db!.select().from(organizationMembers)
      .where(and(eq(organizationMembers.orgId, result1.orgId), eq(organizationMembers.role, "manager")));
    expect(memberRows).toHaveLength(1);

    // Email sent only once
    expect(deps.sendOnboardingEmail).toHaveBeenCalledTimes(1);
  });

  // 3. SMTP failure leaves event in db_completed_email_pending
  it("3. SMTP failure leaves event in db_completed_email_pending", async () => {
    const deps = makeDeps({
      sendOnboardingEmail: vi.fn().mockRejectedValue(new Error("SMTP unavailable")),
    });
    const input = makeInput(103);
    createdEventIds.push(input.stripeEventId);

    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("retryable_failure");

    const ledger = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, input.stripeEventId)).limit(1);
    expect(ledger[0].status).toBe("db_completed_email_pending");
    expect(ledger[0].dbProcessed).toBe(true);
    expect(ledger[0].emailDelivered).toBe(false);

    // Org was created despite email failure
    const orgRows = await db!.select().from(organizations).where(eq(organizations.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(orgRows).toHaveLength(1);
    createdOrgIds.push(orgRows[0].id);
  });

  // 4. Replaying the same event ID completes onboarding
  it("4. Replaying the same event ID completes onboarding", async () => {
    // First call: SMTP fails
    const failDeps = makeDeps({
      sendOnboardingEmail: vi.fn().mockRejectedValue(new Error("SMTP down")),
    });
    const input = makeInput(104);
    createdEventIds.push(input.stripeEventId);

    const result1 = await provisionOrgFromWebhook(db!, input, failDeps);
    expect(result1.state).toBe("retryable_failure");

    const orgRows = await db!.select().from(organizations).where(eq(organizations.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(orgRows).toHaveLength(1);
    createdOrgIds.push(orgRows[0].id);

    // Verify email not persisted
    expect(orgRows[0].onboardingEmailSentAt).toBeNull();

    // Second call: same event ID, SMTP recovered
    const successDeps = makeDeps({
      sendOnboardingEmail: vi.fn().mockResolvedValue(undefined),
    });
    const result2 = await provisionOrgFromWebhook(db!, input, successDeps);
    expect(result2.state).toBe("completed");

    // Email sent exactly once on retry
    expect(successDeps.sendOnboardingEmail).toHaveBeenCalledTimes(1);

    // onboardingEmailSentAt now set
    const orgAfter = await db!.select({ onboardingEmailSentAt: organizations.onboardingEmailSentAt }).from(organizations).where(eq(organizations.id, orgRows[0].id)).limit(1);
    expect(orgAfter[0].onboardingEmailSentAt).not.toBeNull();

    // Ledger is completed
    const ledger = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, input.stripeEventId)).limit(1);
    expect(ledger[0].status).toBe("completed");
  });

  // 5. Completed onboarding is not sent again
  it("5. Completed onboarding is not sent again", async () => {
    const deps = makeDeps();
    const input = makeInput(105);
    createdEventIds.push(input.stripeEventId);

    const result1 = await provisionOrgFromWebhook(db!, input, deps);
    expect(result1.state).toBe("completed");
    if (result1.state !== "completed") return;
    createdOrgIds.push(result1.orgId);
    expect(deps.sendOnboardingEmail).toHaveBeenCalledTimes(1);

    // Replay same event ID
    const result2 = await provisionOrgFromWebhook(db!, input, deps);
    expect(result2.state).toBe("already_completed");

    // Email not sent again
    expect(deps.sendOnboardingEmail).toHaveBeenCalledTimes(1);
  });

  // 6. Manager creation failure is repaired on retry
  it("6. Manager creation failure is repaired on retry", async () => {
    const ensureManager = vi.fn()
      .mockRejectedValueOnce(new Error("Manager insert failed"))
      .mockImplementation(grantSeat);

    const deps = makeDeps({ ensureManager });
    const input = makeInput(106);
    createdEventIds.push(input.stripeEventId);

    const first = await provisionOrgFromWebhook(db!, input, deps);
    expect(first.state).toBe("retryable_failure");

    // Retry with same event ID
    const retry = await provisionOrgFromWebhook(db!, input, deps);
    expect(retry.state).toBe("completed");
    if (retry.state !== "completed") return;
    createdOrgIds.push(retry.orgId);

    // Manager exists after repair
    const managerRows = await db!.select().from(organizationMembers)
      .where(and(
        eq(organizationMembers.orgId, retry.orgId),
        eq(organizationMembers.email, input.managerEmail),
        eq(organizationMembers.role, "manager"),
      ));
    expect(managerRows).toHaveLength(1);
  });

  // 7. Renewal-term initialization failure is retryable
  it("7. Renewal-term initialization failure is retryable", async () => {
    // Create an existing org first
    const initialInput = makeInput(107);
    createdEventIds.push(initialInput.stripeEventId);
    const initial = await provisionOrgFromWebhook(db!, initialInput, makeDeps());
    expect(initial.state).toBe("completed");
    if (initial.state !== "completed") return;
    createdOrgIds.push(initial.orgId);

    // Renewal event: same sub ID, new event ID, updated period
    const renewalInput = makeInput(107, {
      stripeEventId: runEventId("107_renewal"),
      eventType: "customer.subscription.updated",
      currentPeriodStart: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000),
    });
    createdEventIds.push(renewalInput.stripeEventId);

    // First attempt: initializeRenewalTerm fails
    const initializeRenewalTerm = vi.fn()
      .mockRejectedValueOnce(new Error("renewal ledger unavailable"))
      .mockResolvedValueOnce(undefined);

    const failDeps = makeDeps({ initializeRenewalTerm });
    const first = await provisionOrgFromWebhook(db!, renewalInput, failDeps);
    expect(first.state).toBe("retryable_failure");

    const failedEvent = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, renewalInput.stripeEventId)).limit(1);
    expect(failedEvent[0].status).toBe("failed");
    expect(failedEvent[0].dbProcessed).toBe(false);

    // Retry with same event ID
    const retry = await provisionOrgFromWebhook(db!, renewalInput, failDeps);
    expect(retry.state).toBe("completed");
    expect(initializeRenewalTerm).toHaveBeenCalledTimes(2);
  });

  // 8. Initial invoice sends activation language
  it("8. Initial invoice sends activation language (billing_reason=subscription_create)", async () => {
    // Set up an org first
    const deps = makeDeps();
    const input = makeInput(108);
    createdEventIds.push(input.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    const invoiceDeps = makeInvoiceDeps();
    const invoiceInput = makeInvoiceInput(result.orgId, 108, {
      billingReason: "subscription_create",
    });
    createdEventIds.push(invoiceInput.stripeEventId);

    const invoiceResult = await processOrgInvoice(db!, invoiceInput, invoiceDeps);
    expect(invoiceResult.state).toBe("completed");

    expect(invoiceDeps.sendPaymentEmail).toHaveBeenCalledTimes(1);
    const callArgs = (invoiceDeps.sendPaymentEmail as any).mock.calls[0][0];
    expect(callArgs.billingReason).toBe("subscription_create");
  });

  it("renews a grandfathered Canadian All Streams team and receipts the original paid amount", async () => {
    const key = "annual-549";
    const existing = makeInput(key, { tier: "all-access", termMonths: 12, seats: 5 });
    createdEventIds.push(existing.stripeEventId);
    const org = await provisionOrgFromWebhook(db!, existing, makeDeps());
    if (org.state !== "completed") throw new Error("Could not provision the previous annual plan");
    createdOrgIds.push(org.orgId);

    const nextEnd = new Date(TERM_END);
    nextEnd.setUTCFullYear(nextEnd.getUTCFullYear() + 1);
    const deps = makeInvoiceDeps({
      retrieveSubscription: async id => ({
        id, status: "active", metadata: { type: "org", term_months: "12", subscription_tier: "all-access" },
        items: { data: [{
          id: "si_existing", quantity: 5,
          current_period_start: TERM_END.getTime() / 1000, current_period_end: nextEnd.getTime() / 1000,
          price: { id: "price_grandfathered", currency: "cad", recurring: { interval: "year", interval_count: 1 },
            lookup_key: "echelon_teams_annual_all-access_54900_20260921" },
        }] },
      }),
    });
    const invoice = makeInvoiceInput(org.orgId, key, { currency: "cad", amountPaid: 274_500, termMonths: 12 });
    invoice.organization.tier = "all-access";
    createdEventIds.push(invoice.stripeEventId);
    expect(await processOrgInvoice(db!, invoice, deps)).toEqual({ state: "completed" });
    expect(deps.sendPaymentEmail).toHaveBeenCalledWith(expect.objectContaining({
      billingReason: "subscription_cycle", amountFormatted: "CA$2745.00",
    }));
    const [updated] = await db!.select().from(organizations).where(eq(organizations.id, org.orgId));
    expect(updated).toMatchObject({
      stripeSubscriptionId: existing.stripeSubscriptionId, tier: "all-access", seatsTotal: 5,
      status: "active", termStart: TERM_END, termEnd: nextEnd,
    });
  });

  // 9. Renewal invoice sends renewal language
  it("9. Renewal invoice sends renewal language (billing_reason=subscription_cycle)", async () => {
    const deps = makeDeps();
    const input = makeInput(109);
    createdEventIds.push(input.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    const invoiceDeps = makeInvoiceDeps();
    const invoiceInput = makeInvoiceInput(result.orgId, 109, {
      billingReason: "subscription_cycle",
    });
    createdEventIds.push(invoiceInput.stripeEventId);

    const invoiceResult = await processOrgInvoice(db!, invoiceInput, invoiceDeps);
    expect(invoiceResult.state).toBe("completed");

    const callArgs = (invoiceDeps.sendPaymentEmail as any).mock.calls[0][0];
    expect(callArgs.billingReason).toBe("subscription_cycle");
  });

  // 10. Non-cycle invoice uses neutral payment language
  it("10. Non-cycle invoice uses neutral billing_reason", async () => {
    const deps = makeDeps();
    const input = makeInput(110);
    createdEventIds.push(input.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    const invoiceDeps = makeInvoiceDeps();
    const invoiceInput = makeInvoiceInput(result.orgId, 110, {
      billingReason: "manual",
    });
    createdEventIds.push(invoiceInput.stripeEventId);

    const invoiceResult = await processOrgInvoice(db!, invoiceInput, invoiceDeps);
    expect(invoiceResult.state).toBe("completed");

    const callArgs = (invoiceDeps.sendPaymentEmail as any).mock.calls[0][0];
    expect(callArgs.billingReason).toBe("manual");
  });

  // 11. Payment email failure remains retryable using the same event ID
  it("11. Payment email failure remains retryable using the same event ID", async () => {
    const deps = makeDeps();
    const input = makeInput(111);
    createdEventIds.push(input.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    // First invoice attempt: email fails
    const failInvoiceDeps = makeInvoiceDeps({
      sendPaymentEmail: vi.fn().mockRejectedValue(new Error("SMTP down")),
    });
    const invoiceInput = makeInvoiceInput(result.orgId, 111);
    createdEventIds.push(invoiceInput.stripeEventId);

    const failResult = await processOrgInvoice(db!, invoiceInput, failInvoiceDeps);
    expect(failResult.state).toBe("retryable_failure");

    const ledger = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, invoiceInput.stripeEventId)).limit(1);
    expect(ledger[0].status).toBe("db_completed_email_pending");

    // Retry: email succeeds
    const successInvoiceDeps = makeInvoiceDeps();
    const retryResult = await processOrgInvoice(db!, invoiceInput, successInvoiceDeps);
    expect(retryResult.state).toBe("completed");
    expect(successInvoiceDeps.sendPaymentEmail).toHaveBeenCalledTimes(1);
  });

  // 12. A completed invoice event does not send duplicate email
  it("12. Completed invoice event does not send duplicate email", async () => {
    const deps = makeDeps();
    const input = makeInput(112);
    createdEventIds.push(input.stripeEventId);
    const result = await provisionOrgFromWebhook(db!, input, deps);
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    createdOrgIds.push(result.orgId);

    const invoiceDeps = makeInvoiceDeps();
    const invoiceInput = makeInvoiceInput(result.orgId, 112);
    createdEventIds.push(invoiceInput.stripeEventId);

    const first = await processOrgInvoice(db!, invoiceInput, invoiceDeps);
    expect(first.state).toBe("completed");
    expect(invoiceDeps.sendPaymentEmail).toHaveBeenCalledTimes(1);

    // Replay same event ID
    const replay = await processOrgInvoice(db!, invoiceInput, invoiceDeps);
    expect(replay.state).toBe("already_completed");

    // Email not sent again
    expect(invoiceDeps.sendPaymentEmail).toHaveBeenCalledTimes(1);
  });

  // 13. Invoice arriving before org creation returns retryable failure
  it("13. Invoice before org creation is not processed as individual subscription", async () => {
    // Test via classifyInvoiceSubscription which the production handler uses
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: true, organizationExists: false }))
      .toBe("organization_pending");
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: true, organizationExists: true }))
      .toBe("organization");
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: false, organizationExists: false }))
      .toBe("individual");

  });

  it("keeps the event lease if a duplicate arrives during onboarding or payment email delivery", async () => {
    const input = makeInput("delivery_lease");
    createdEventIds.push(input.stripeEventId);
    // Force the second delivery into the exact interval after DB commit
    // but before the first sender acknowledges the SMTP handoff.
    const duplicate = makeDeps();
    let replay: string | undefined;
    const first = await provisionOrgFromWebhook(db!, input, makeDeps({
      sendOnboardingEmail: async () => {
        replay = (await provisionOrgFromWebhook(db!, input, duplicate)).state;
      },
    }));
    if (first.state !== "completed") throw new Error("Expected a provisioned test team");
    createdOrgIds.push(first.orgId);
    expect(replay).toBe("busy");
    expect(duplicate.sendOnboardingEmail).not.toHaveBeenCalled();

    const invoice = makeInvoiceInput(first.orgId, "delivery_lease");
    createdEventIds.push(invoice.stripeEventId);
    const retry = makeInvoiceDeps();
    let invoiceReplay: string | undefined;
    const result = await processOrgInvoice(db!, invoice, makeInvoiceDeps({
      sendPaymentEmail: async () => {
        invoiceReplay = (await processOrgInvoice(db!, invoice, retry)).state;
      },
    }));
    expect(result.state).toBe("completed");
    expect(invoiceReplay).toBe("retryable_failure");
    expect(retry.sendPaymentEmail).not.toHaveBeenCalled();
    expect((await processOrgInvoice(db!, invoice, retry)).state).toBe("already_completed");
  });

  // 14. Two concurrent deliveries create one org, one manager, one onboarding attempt
  it("14. Two concurrent deliveries create one org, one manager, one onboarding attempt", async () => {
    const deps1 = makeDeps();
    const deps2 = makeDeps();
    const input = makeInput(114);
    createdEventIds.push(input.stripeEventId);

    const [result1, result2] = await Promise.all([
      provisionOrgFromWebhook(db!, input, deps1),
      provisionOrgFromWebhook(db!, input, deps2),
    ]);

    const successful = [result1, result2].filter(r => r.state === "completed" || r.state === "already_completed");
    const notBusy = [result1, result2].filter(r => r.state !== "busy");
    // At least one must succeed; the other may be busy or already_completed
    expect(successful.length + [result1, result2].filter(r => r.state === "busy").length).toBe(2);
    expect(successful.length).toBeGreaterThanOrEqual(1);

    const orgId = successful[0].state === "completed" || successful[0].state === "already_completed"
      ? (successful[0] as any).orgId
      : (successful[1] as any).orgId;
    createdOrgIds.push(orgId);

    // Only one org row
    const orgRows = await db!.select().from(organizations).where(eq(organizations.stripeSubscriptionId, input.stripeSubscriptionId));
    expect(orgRows).toHaveLength(1);

    // Only one manager member row
    const managerRows = await db!.select().from(organizationMembers)
      .where(and(eq(organizationMembers.orgId, orgId), eq(organizationMembers.role, "manager")));
    expect(managerRows).toHaveLength(1);

    // Total onboarding email calls across both workers = 1
    const totalEmailCalls = (deps1.sendOnboardingEmail as any).mock.calls.length +
      (deps2.sendOnboardingEmail as any).mock.calls.length;
    expect(totalEmailCalls).toBe(1);
  });

  // 15. Handler-level provisioning delegation test is in webhook.handler.test.ts

  // 16. Handler-level delegation test is in webhook.handler.test.ts

  // 17. Migration applies successfully
  it("17. Migration schema is present in the live database", async () => {
    // Verify stripe_event_log columns by inserting and reading back a test row
    const testEventId = runEventId("migration_check");
    createdEventIds.push(testEventId);

    // Insert a row with all required columns
    await db!.insert(stripeEventLog).values({
      stripeEventId: testEventId,
      eventType: "migration_test",
      stripeObjectId: null,
      orgId: null,
      status: "pending",
      dbProcessed: false,
      emailDelivered: false,
      attemptCount: 0,
      processingToken: "test-token-abc",
      processingStartedAt: new Date(),
    });

    const rows = await db!.select().from(stripeEventLog).where(eq(stripeEventLog.stripeEventId, testEventId)).limit(1);
    expect(rows).toHaveLength(1);
    expect(rows[0].stripeEventId).toBe(testEventId);
    expect(rows[0].processingToken).toBe("test-token-abc");
    expect(rows[0].processingStartedAt).not.toBeNull();
    expect(rows[0].dbProcessed).toBe(false);
    expect(rows[0].emailDelivered).toBe(false);
    expect(rows[0].attemptCount).toBe(0);

    // Verify onboardingEmailSentAt column exists on organizations by reading it
    const orgRows = await db!.select({ onboardingEmailSentAt: organizations.onboardingEmailSentAt }).from(organizations).limit(1);
    // Column exists if query succeeds (even with 0 rows)
    expect(Array.isArray(orgRows)).toBe(true);
  });

});

// ── Unit tests (no database required) ────────────────────────────────────────

describe("organization payment email copy", () => {
  it("uses activation language for subscription_create", () => {
    const copy = buildOrgPaymentEmailCopy("subscription_create", "City of Winnipeg");
    expect(copy.subject).toContain("is active");
    expect(copy.body).toContain("now active");
    expect(copy.summaryLabel).toBe("Activation Summary");
    expect(copy.subject).not.toContain("renewed");
    expect(copy.periodLabel).toBe("Next renewal");
  });

  it("uses renewal language for subscription_cycle", () => {
    const copy = buildOrgPaymentEmailCopy("subscription_cycle", "City of Winnipeg");
    expect(copy.subject).toContain("renewed");
    expect(copy.body).toContain("has been renewed");
    expect(copy.summaryLabel).toBe("Renewal Summary");
    expect(copy.periodLabel).toBe("Next renewal");
  });

  it("uses neutral language for manual or prorated invoices", () => {
    for (const billingReason of ["manual", "subscription_update", null]) {
      const copy = buildOrgPaymentEmailCopy(billingReason, "City of Winnipeg");
      expect(copy.subject).toContain("Payment confirmed");
      expect(copy.subject).not.toContain("renewed");
      expect(copy.body).toContain("received a payment");
      expect(copy.summaryLabel).toBe("Payment Summary");
      expect(copy.periodLabel).toBe("Current term ends");
    }
  });
});

describe("invoice subscription routing", () => {
  it("routes org subscription with existing org to organization", () => {
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: true, organizationExists: true }))
      .toBe("organization");
  });

  it("routes org subscription with no org to organization_pending", () => {
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: true, organizationExists: false }))
      .toBe("organization_pending");
  });

  it("routes non-org subscription to individual", () => {
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: false, organizationExists: false }))
      .toBe("individual");
  });

  it("keeps durable organization ownership when metadata is missing", () => {
    expect(classifyInvoiceSubscription({ isOrganizationSubscription: false, organizationExists: true }))
      .toBe("organization");
  });
});
