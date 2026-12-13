import { getTableName, sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";

const external = vi.hoisted(() => ({ getDb: vi.fn(), retrieve: vi.fn(), update: vi.fn(), priceRetrieve: vi.fn(), customerCreate: vi.fn(), sessionCreate: vi.fn(), sessionRetrieve: vi.fn(), invoice: vi.fn(), charge: vi.fn(), disputes: vi.fn(), invoicePayments: vi.fn() }));
const commerce = vi.hoisted(() => ({ enabled: true }));
vi.mock("../commercialAvailability", async importOriginal => ({
  ...await importOriginal<typeof import("../commercialAvailability")>(),
  get ORGANIZATION_COMMERCE_ENABLED() { return commerce.enabled; },
}));
vi.mock("../db", () => ({ getDb: external.getDb }));
vi.mock("../stripe/stripe", () => ({ stripe: {
  subscriptions: { retrieve: external.retrieve, update: external.update },
  prices: { retrieve: external.priceRetrieve }, customers: { create: external.customerCreate },
  checkout: { sessions: { create: external.sessionCreate, retrieve: external.sessionRetrieve } },
  invoices: { retrieve: external.invoice }, charges: { retrieve: external.charge },
  disputes: { list: external.disputes }, invoicePayments: { list: external.invoicePayments },
} }));
vi.mock("../_core/env", () => ({ ENV: { appBaseUrl: "http://127.0.0.1:3000" } }));
// Avoid importing unrelated access-token services. Use canonical, real normalization.
vi.mock("../_core/accessService", async () => ({ normalizeEmail: (await import("../_core/access")).normalizeEmail }));
import { activateHiringPilot, cancelHiringAtPeriodEnd, createHiringCheckout, getHiringStatus } from "./service";
import { HIRING_AMOUNT, HIRING_POLICY, HIRING_TYPE } from "./policy";
import { dispatchHiringEvent } from "./webhook";
import { assertApplicantGrant } from "../recruitment/access";
import { hiringRouter } from "../routers/hiringRouter";
import { stripeRouter } from "../routers/stripeRouter";
import { ORGANIZATION_COMMERCE_HOLD_MESSAGE } from "../commercialAvailability";

type Row = Record<string, any>;
const NOW = Date.parse("2026-11-28T05:00:00Z");
const EMAIL = "owner@example.test";
// A trusted Canadian request lets both checkout aliases reach the real billing guards.
const context = { user: null, studentEmail: EMAIL, req: { headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" } }, res: {} } as unknown as TrpcContext;
const adminContext = { ...context, user: { role: "admin", email: "admin@example.test" } } as unknown as TrpcContext;
const pilotInput = () => ({ orgId: 7, startsAtMs: NOW, endsAtMs: NOW + 86_400_000, quota: 25, sourcePilotId: "synthetic-pilot" });
const organization = () => ({ id: 7, managerEmail: EMAIL, name: "Synthetic organization", province: "ontario", tier: "all-access", status: "active", billingType: "stripe", seatsTotal: 12, stripeSubscriptionId: "sub_learner", stripeCustomerId: "cus_hiring", termStart: new Date("2026-01-01T00:00:00Z"), termEnd: new Date("2027-01-01T00:00:00Z"), createdAt: new Date("2026-01-01T00:00:00Z") });
const term = (changes: Row = {}) => ({ id: "term_current", orgId: 7, basis: "stripe", startsAtMs: Date.parse("2026-01-01T00:00:00Z"), endsAtMs: Date.parse("2027-01-01T00:00:00Z"), used: 9, quota: 100, state: "active", paymentState: "active", sourceSubscriptionId: "sub_hiring", ...changes });
const oldTerm = () => term({ id: "term_expired", startsAtMs: Date.parse("2025-01-01T00:00:00Z"), endsAtMs: Date.parse("2026-01-01T00:00:00Z"), sourceSubscriptionId: "sub_old", used: 88 });
const order = (id = "order_current", subId = "sub_hiring") => ({ id, orgId: 7, stripeSubscriptionId: subId, stripeCustomerId: "cus_hiring", status: "active", paymentState: "active", ownerEmail: EMAIL, createdAtMs: subId === "sub_hiring" ? NOW : START_OLD });
const START_OLD = Date.parse("2025-01-01T00:00:00Z");
const subscription = (changes: Row = {}) => ({
  id: "sub_hiring", customer: "cus_hiring", status: "active", metadata: { type: HIRING_TYPE, policy: HIRING_POLICY, orderId: "order_current", orgId: "7" }, collection_method: "charge_automatically", items: { data: [{ quantity: 1, price: { id: "price_hiring", currency: "cad", unit_amount: HIRING_AMOUNT, type: "recurring", recurring: { interval: "year", interval_count: 1, usage_type: "licensed" }, tax_behavior: "exclusive", billing_scheme: "per_unit", product: { id: "prod_hiring", metadata: { type: HIRING_TYPE, policy: HIRING_POLICY } } } }], has_more: false }, ...changes,
});
const price = () => ({ ...subscription().items.data[0].price, active: true, product: { ...subscription().items.data[0].price.product, active: true } });
const pendingOrder = (changes: Row = {}) => ({ ...order(), status: "pending", stripeSubscriptionId: null, stripeCheckoutSessionId: null, renewalCancelled: false, ...changes });
const session = (changes: Row = {}) => ({ id: "cs_hiring", mode: "subscription", customer: "cus_hiring", metadata: { type: HIRING_TYPE, policy: HIRING_POLICY, orderId: "order_current", orgId: "7", ownerEmail: EMAIL }, status: "open", subscription: null, url: "https://checkout.stripe.test/synthetic", ...changes });
const cancellation = () => ({ orgId: 7, expectedBillingOrderId: "order_current", expectedBillingSubscriptionId: "sub_hiring" });
const LOCKED_REQUEST = { timeout: 2_000, maxNetworkRetries: 0 };
const CHECKOUT_REQUEST = { timeout: 10_000, maxNetworkRetries: 0 };
const event = (type: string, object: Row) => ({ id: `evt_${type}`, type, data: { object } });

/** Evaluate the actual Drizzle SQL predicates, rather than queueing predetermined rows.
 * This is a query/read-write spy, not an assertion of real MySQL isolation. */
function memoryDb(terms: Row[] = [], org: Row = organization(), orders: Row[] = [order(), order("order_old", "sub_old")]) {
  const dialect = new MySqlDialect();
  const tables: Record<string, Row[]> = { organizations: [org], hiring_terms: structuredClone(terms), hiring_orders: structuredClone(orders), hiring_events: [], hiring_payments: [], organization_members: [], team_flex_licences: [] };
  const reads: { table: string; predicate: string; params: unknown[]; order: string[]; lock?: string }[] = [];
  const writes: { table: string; values: Row }[] = [];
  function matches(condition: SQL, row: Row) {
    const query = dialect.sqlToQuery(condition);
    const tokens = query.sql.match(/`[^`]+`\.`[^`]+`|<=|[=<>?(),]|\b(?:and|or|in|is|not|null)\b/gi) ?? [];
    let index = 0, parameter = 0;
    const take = (expected: string) => { if (tokens[index++]?.toLowerCase() !== expected) throw new Error(`Unsupported mocked SQL: ${query.sql}`); };
    function atom(): boolean {
      if (tokens[index] === "(") { index++; const value = expression(); take(")"); return value; }
      const column = tokens[index++]?.match(/`[^`]+`\.`([^`]+)`/)?.[1];
      if (!column) throw new Error(`Unsupported mocked SQL: ${query.sql}`);
      const value = row[column], operator = tokens[index++]?.toLowerCase();
      if (operator === "is") { take("not"); take("null"); return value != null; }
      if (operator === "in") {
        take("("); const accepted = [];
        do { take("?"); accepted.push(query.params[parameter++]); if (tokens[index] !== ",") break; index++; } while (true);
        take(")"); return accepted.includes(value);
      }
      take("?"); const expected: any = query.params[parameter++];
      if (!["=", ">", "<", "<="].includes(operator)) throw new Error(`Unsupported mocked SQL: ${query.sql}`);
      return operator === "=" ? value === expected : operator === ">" ? value > expected : operator === "<" ? value < expected : value <= expected;
    }
    function conjunction(): boolean { let value = atom(); while (tokens[index]?.toLowerCase() === "and") { index++; const right = atom(); value = value && right; } return value; }
    function expression(): boolean { let value = conjunction(); while (tokens[index]?.toLowerCase() === "or") { index++; const right = conjunction(); value = value || right; } return value; }
    const result = expression();
    if (index !== tokens.length || parameter !== query.params.length) throw new Error(`Unsupported mocked SQL: ${query.sql}`);
    return result;
  }
  const db = {
    select: vi.fn((selection?: Row) => ({ from: (table: any) => {
      const name = getTableName(table);
      if (!tables[name]) throw new Error(`Unexpected read: ${name}`);
      let condition: SQL | undefined, count = Infinity;
      const ordering: string[] = [];
      const read = { table: name, predicate: "", params: [] as unknown[], order: ordering, lock: undefined as string | undefined };
      const builder: any = {
        innerJoin: () => builder,
        where: (predicate: SQL) => { condition = predicate; const q = dialect.sqlToQuery(predicate); read.predicate = q.sql; read.params = q.params; return builder; },
        orderBy: (...columns: any[]) => { ordering.push(...columns.map(column => dialect.sqlToQuery(sql`${column}`).sql)); return builder; },
        limit: (value: number) => { count = value; return builder; },
        for: (lock: string) => { read.lock = lock; return builder; },
        then: (resolve: any, reject: any) => Promise.resolve().then(() => {
          reads.push(read);
          let rows = tables[name].filter(row => !condition || matches(condition, row));
          for (const expression of [...ordering].reverse()) {
            const column = expression.match(/`[^`]+`\.`([^`]+)`/)?.[1];
            if (!column) throw new Error(`Unsupported order: ${expression}`);
            rows = [...rows].sort((a, b) => (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0) * (/\bdesc\b/i.test(expression) ? -1 : 1));
          }
          return rows.slice(0, count).map(row => selection ? Object.fromEntries(Object.entries(selection).map(([key, column]) => [key, row[(column as any).name]])) : structuredClone(row));
        }).then(resolve, reject),
      };
      return builder;
    } })),
    update: vi.fn((table: any) => ({ set: (values: Row) => ({ where: async (predicate: SQL) => {
      const name = getTableName(table); writes.push({ table: name, values: structuredClone(values) });
      if (!["hiring_terms", "hiring_orders", "hiring_events", "hiring_payments"].includes(name) && !(name === "organizations" && Object.keys(values).join() === "stripeCustomerId")) throw new Error(`Forbidden learner/organization write: ${name}`);
      tables[name].filter(row => matches(predicate, row)).forEach(row => Object.assign(row, values));
    } }) })),
    insert: vi.fn((table: any) => ({ values: async (values: Row) => {
      const name = getTableName(table);
      if (!["hiring_orders", "hiring_terms", "hiring_events", "hiring_payments"].includes(name)) throw new Error(`Unexpected insert: ${name}`);
      writes.push({ table: name, values: structuredClone(values) });
      tables[name].push({ ...(name === "hiring_orders" ? { stripeSubscriptionId: null, stripeCheckoutSessionId: null, renewalCancelled: false } : {}), ...structuredClone(values) });
    } })),
    delete: vi.fn(() => { throw new Error("Unexpected delete in status/cancellation"); }),
  };
  let transactionDepth = 0;
  const transactionalDb = { ...db, transaction: vi.fn(async (work: (tx: typeof db) => Promise<any>) => {
    const snapshot = structuredClone(tables); transactionDepth++;
    try { return await work(db); }
    catch (error) { for (const name of Object.keys(tables)) tables[name] = snapshot[name]; throw error; }
    finally { transactionDepth--; }
  }) };
  external.getDb.mockResolvedValue(transactionalDb);
  return { db: transactionalDb, tables, reads, writes, get transactionDepth() { return transactionDepth; } };
}

beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(NOW);
  // Exercise enabled commerce explicitly; hold scenarios override this shared policy fixture.
  commerce.enabled = true;
  vi.stubEnv("HIRING_STRIPE_PRICE_ID", "price_hiring");
  external.retrieve.mockResolvedValue(subscription()); external.update.mockResolvedValue(subscription({ cancel_at_period_end: true }));
  external.priceRetrieve.mockResolvedValue(price()); external.customerCreate.mockResolvedValue({ id: "cus_hiring" });
  external.sessionCreate.mockImplementation(async parameters => session({ metadata: parameters.metadata, customer: parameters.customer }));
  external.sessionRetrieve.mockResolvedValue(session());
  external.disputes.mockResolvedValue({ data: [], has_more: false });
  external.invoicePayments.mockResolvedValue({ data: [], has_more: false });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("real Hiring status and owner cancellation", () => {
  it.each(["past_due", "unpaid", "canceled", "incomplete_expired"])("withdraws ALL current/future eligible terms on confirmed %s before lifecycle delivery, preserving payment and quota holds", async status => {
    const future = term({ id: "term_future", startsAtMs: NOW + 86_400_000, endsAtMs: NOW + 400 * 86_400_000, used: 37 });
    const held = ["disputed", "needs_review", "refunded", "dispute_lost"].map(paymentState => term({ id: `hold_${paymentState}`, paymentState, state: "suspended", used: 100 }));
    const manual = term({ id: "manual_hold", state: "suspended" });
    const pilot = term({ id: "complimentary", basis: "pilot", sourceSubscriptionId: null });
    const store = memoryDb([term(), future, ...held, manual, pilot]);
    const before = structuredClone(store.tables.hiring_terms);
    external.retrieve.mockResolvedValue(subscription({ status }));
    external.update.mockResolvedValue(subscription({ status, cancel_at_period_end: true }));
    await cancelHiringAtPeriodEnd(context, cancellation());
    for (const id of ["term_current", "term_future"]) {
      const updated = store.tables.hiring_terms.find(row => row.id === id)!;
      expect(updated).toEqual({ ...before.find(row => row.id === id), state: "subscription_suspended" });
      expect(() => assertApplicantGrant(organization() as any, updated as any, Math.max(NOW, updated.startsAtMs))).toThrow(/no longer active/);
    }
    expect(store.tables.hiring_terms.slice(2)).toEqual(before.slice(2));
    expect(store.tables.hiring_orders[0]).toMatchObject({ renewalCancelled: true, ...(["canceled", "incomplete_expired"].includes(status) ? { status: "cancelled" } : {}) });
    expect(external.update).toHaveBeenCalledTimes(["canceled", "incomplete_expired"].includes(status) ? 0 : 1);
    expect(store.db.insert).not.toHaveBeenCalled();
  });

  it("keeps active paid current and future scheduled-cancellation terms usable without clearing subscription or manual holds", async () => {
    const future = term({ id: "term_future", startsAtMs: NOW + 86_400_000, endsAtMs: NOW + 400 * 86_400_000, used: 17 });
    const held = [term({ id: "subscription_hold", state: "subscription_suspended" }), term({ id: "manual_hold", state: "suspended" })];
    const store = memoryDb([term(), future, ...held]);
    await cancelHiringAtPeriodEnd(context, cancellation());
    expect(store.tables.hiring_terms).toEqual([{ ...term(), state: "cancel_at_period_end" }, { ...future, state: "cancel_at_period_end" }, ...held]);
    for (const row of store.tables.hiring_terms.slice(0, 2)) expect(() => assertApplicantGrant(organization() as any, row as any, Math.max(NOW, row.startsAtMs))).not.toThrow();
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canCancelRenewal: false, canPurchase: false });
  });

  it.each(["past_due", "unpaid"])("does not use cancellation as positive recovery after observing %s even when the update reply is active", async status => {
    const store = memoryDb([term()]);
    external.retrieve.mockResolvedValue(subscription({ status }));
    // An independently changing remote lifecycle needs validated reconciliation;
    // cancellation alone cannot use it as proof to keep/restore usable access.
    await cancelHiringAtPeriodEnd(context, cancellation());
    expect(store.tables.hiring_terms).toEqual([{ ...term(), state: "subscription_suspended" }]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false });
  });

  it("dispatches the exact displayed identity through the real cancellation RPC", async () => {
    const store = memoryDb([term()], organization(), [order()]);
    await expect(hiringRouter.createCaller(context).cancelAtPeriodEnd(cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_terms).toEqual([{ ...term(), state: "cancel_at_period_end" }]);
  });

  it.each(["replacement", "same order rebound", "same subscription different order"])("requires refetch and reconfirmation when displayed billing is replaced: %s", async change => {
    const store = memoryDb([term()], organization(), [order()]);
    const displayed = await getHiringStatus(context, 7);
    const transaction = store.db.transaction.getMockImplementation()!;
    store.db.transaction.mockImplementationOnce(work => {
      if (change === "replacement") {
        store.tables.hiring_events.push({ id: "evt_deleted", orgId: 7, orderId: "order_current", eventType: "customer.subscription.deleted", state: "claimed" });
        Object.assign(store.tables.hiring_orders[0], { status: "cancelled", renewalCancelled: true });
        store.tables.hiring_orders.push({ ...order("order_replacement", "sub_test_replacement"), createdAtMs: NOW + 1 });
      } else if (change === "same order rebound") store.tables.hiring_orders[0].stripeSubscriptionId = "sub_test_replacement";
      else store.tables.hiring_orders[0].id = "order_replacement";
      return transaction(work);
    });
    await expect(cancelHiringAtPeriodEnd(context, { orgId: 7, expectedBillingOrderId: displayed.billingOrderId!, expectedBillingSubscriptionId: displayed.billingSubscriptionId! })).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("confirm cancellation again") });
    expect(external.retrieve).not.toHaveBeenCalled(); expect(external.update).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
    const fresh = await getHiringStatus(context, 7);
    external.retrieve.mockResolvedValue(subscription({ id: fresh.billingSubscriptionId }));
    external.update.mockResolvedValue(subscription({ id: fresh.billingSubscriptionId, cancel_at_period_end: true }));
    await expect(cancelHiringAtPeriodEnd(context, { orgId: 7, expectedBillingOrderId: fresh.billingOrderId!, expectedBillingSubscriptionId: fresh.billingSubscriptionId! })).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith(fresh.billingSubscriptionId, { cancel_at_period_end: true }, LOCKED_REQUEST);
  });

  it.each([{ orgId: 7 }, { ...cancellation(), expectedBillingOrderId: "" }, { ...cancellation(), expectedBillingSubscriptionId: "" }])("rejects missing displayed billing identity at the real RPC boundary: %j", async input => {
    const store = memoryDb([term()]);
    await expect(hiringRouter.createCaller(context).cancelAtPeriodEnd(input as any)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.db.select).not.toHaveBeenCalled(); expect(external.update).not.toHaveBeenCalled();
  });

  it.each([{ customer: "cus_unrelated" }, { id: "sub_unrelated" }, { cancel_at_period_end: false }])("rejects unconfirmed or mismatched cancellation responses without local writes: %j", async changes => {
    const store = memoryDb([term()]);
    external.update.mockResolvedValue(subscription({ cancel_at_period_end: true, ...changes }));
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.writes).toEqual([]); expect(store.tables.hiring_terms).toEqual([term()]);
  });

  it.each(["active", "suspended"])("selects latest %s billing term instead of an old expired active term", async state => {
    const current = term({ state, paymentState: state === "suspended" ? "disputed" : "active" });
    const store = memoryDb([oldTerm(), current]);
    const status = await getHiringStatus(context, 7);
    expect(status).toMatchObject({ active: state === "active", owner: true, termId: current.id, state, sourceSubscriptionId: "sub_hiring", used: 9, quota: 100, remaining: 91, canCancelRenewal: true });
    expect(store.reads.find(read => read.table === "hiring_terms" && read.params.includes("stripe"))?.order).toEqual(["`hiring_terms`.`endsAtMs` desc"]);
    expect(store.writes).toEqual([]); expect(external.retrieve).not.toHaveBeenCalled();
  });

  it.each(["disputed", "needs_review", "refunded"])("allows verified owner cancellation of the latest inaccessible %s Hiring term without restoring access", async paymentState => {
    const store = memoryDb([oldTerm(), term({ state: "suspended", paymentState })]);
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toEqual({ success: true, endsAtMs: term().endsAtMs });
    expect(external.retrieve).toHaveBeenCalledWith("sub_hiring", { expand: ["items.data.price.product"] }, LOCKED_REQUEST);
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_terms[0]).toEqual(oldTerm());
    expect(store.tables.hiring_terms[1]).toMatchObject({ paymentState });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false });
    expect(store.writes.every(write => (write.table === "hiring_terms" && write.values.state === "cancel_at_period_end") || (write.table === "hiring_orders" && write.values.renewalCancelled === true))).toBe(true);
    expect(store.tables.organizations[0]).toEqual(organization());
    expect(store.db.insert).not.toHaveBeenCalled(); expect(store.db.delete).not.toHaveBeenCalled();
  });

  it("allows cancellation of a future term that has not opened access yet", async () => {
    const future = term({ startsAtMs: Date.parse("2027-01-01T00:00:00Z"), endsAtMs: Date.parse("2028-01-01T00:00:00Z") });
    memoryDb([oldTerm(), future]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, termId: future.id, canCancelRenewal: true });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toEqual({ success: true, endsAtMs: future.endsAtMs });
  });

  it("does not leak an expired term into active Hiring access", async () => {
    memoryDb([oldTerm()]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, termId: "term_expired", canCancelRenewal: true });
  });

  it("denies an unverified identity before reading or writing billing", async () => {
    const store = memoryDb([term()]);
    const anonymous = { ...context, studentEmail: null };
    await expect(cancelHiringAtPeriodEnd(anonymous, cancellation())).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(store.db.select).not.toHaveBeenCalled(); expect(store.writes).toEqual([]); expect(external.update).not.toHaveBeenCalled();
  });

  it("denies a different verified email using the real organization resolver", async () => {
    const store = memoryDb([term()]);
    await expect(cancelHiringAtPeriodEnd({ ...context, studentEmail: "intruder@example.test" }, cancellation())).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(store.writes).toEqual([]); expect(external.retrieve).not.toHaveBeenCalled(); expect(external.update).not.toHaveBeenCalled();
  });

  it("rejects a mismatched live subscription/customer before cancellation or local writes", async () => {
    const store = memoryDb([term()]); external.retrieve.mockResolvedValue(subscription({ customer: "cus_unrelated" }));
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).rejects.toThrow(/customer binding mismatch/i);
    expect(external.update).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
  });

  it("does not write local cancellation when Stripe update fails", async () => {
    const store = memoryDb([term()]); external.update.mockRejectedValue(new Error("mock Stripe cancellation failure"));
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).rejects.toThrow("mock Stripe cancellation failure");
    expect(store.writes).toEqual([]); expect(store.tables.hiring_terms).toEqual([term()]);
  });

  it("permits owner cancellation after the parent team contract lapses, without renewing learner seats", async () => {
    // The owner remains authoritative; Hiring billing is separate from team access.
    const lapsed = { ...organization(), status: "cancelled", termEnd: new Date("2026-01-01T00:00:00Z") };
    const store = memoryDb([term({ state: "suspended", paymentState: "needs_review" })], lapsed);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canCancelRenewal: true });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.organizations[0]).toEqual(lapsed);
  });

  it("permits cancellation of a valid bound past-due Hiring subscription even though fulfilment must reject it", async () => {
    memoryDb([term({ state: "suspended", paymentState: "needs_review" })]);
    external.retrieve.mockResolvedValue(subscription({ status: "past_due" }));
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
  });

  it("cancels a verified bound pending subscription before any invoice term exists", async () => {
    const store = memoryDb([]); store.tables.hiring_orders[0].status = "pending";
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, termId: null, sourceSubscriptionId: "sub_hiring", canCancelRenewal: true });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toEqual({ success: true, endsAtMs: null });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", renewalCancelled: true });
    expect(store.tables.hiring_terms).toEqual([]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canCancelRenewal: false });
  });

  it("does not send another Stripe cancellation for an already nonrenewing subscription", async () => {
    const store = memoryDb([term({ state: "cancel_at_period_end" })]);
    store.tables.hiring_orders[0].renewalCancelled = true;
    external.retrieve.mockResolvedValue(subscription({ cancel_at_period_end: true }));
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canCancelRenewal: false });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).not.toHaveBeenCalled(); expect(store.tables.organizations[0]).toEqual(organization());
  });
});

describe("real Hiring checkout with synthetic Stripe", () => {
  it.each(["hiring", "stripe"] as const)("honors the shared commerce hold before any DB or Stripe work at the %s alias", async alias => {
    commerce.enabled = false;
    const store = memoryDb([], organization(), []);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, owner: true, canPurchase: false });
    external.getDb.mockClear(); store.db.select.mockClear();
    const purchase = alias === "hiring" ? hiringRouter.createCaller(context).createCheckout({ orgId: 7 }) : stripeRouter.createCaller(context).createHiringCheckout({ orgId: 7 });
    await expect(purchase).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: ORGANIZATION_COMMERCE_HOLD_MESSAGE });
    expect(external.getDb).not.toHaveBeenCalled(); expect(store.db.select).not.toHaveBeenCalled();
    expect(store.db.transaction).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
    for (const transport of [external.priceRetrieve, external.customerCreate, external.sessionCreate, external.sessionRetrieve, external.retrieve, external.update]) expect(transport).not.toHaveBeenCalled();
  });

  it("keeps historical independently billed cancellation available during the shared commerce hold", async () => {
    commerce.enabled = false;
    const pilot = term({ basis: "pilot", sourceSubscriptionId: null });
    const store = memoryDb([pilot], organization(), [{ ...order(), status: "checkout_failed" }]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canPurchase: false, canCancelRenewal: true, billingSubscriptionId: "sub_hiring" });
    await expect(hiringRouter.createCaller(context).cancelAtPeriodEnd(cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_terms).toEqual([pilot]); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it.each(["hiring", "stripe"] as const)("rejects active complimentary allowance at the actual %s checkout alias consistently with status", async alias => {
    const pilot = term({ basis: "pilot", sourceSubscriptionId: null, used: 100 });
    const store = memoryDb([pilot], organization(), []);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canPurchase: false, hasBillingSubscription: false });
    const purchase = alias === "hiring" ? hiringRouter.createCaller(context).createCheckout({ orgId: 7 }) : stripeRouter.createCaller(context).createHiringCheckout({ orgId: 7 });
    await expect(purchase).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("active Hiring allowance") });
    expect(store.writes).toEqual([]); expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
    expect(store.reads.find(read => read.table === "organizations" && read.lock)).toMatchObject({ lock: "update" });
  });

  it.each(["hiring", "stripe"] as const)("rejects a scheduled complimentary window overlapping the upcoming paid year at the %s alias", async alias => {
    const store = memoryDb([], organization(), []);
    await activateHiringPilot(adminContext, { ...pilotInput(), startsAtMs: NOW + 86_400_000, endsAtMs: NOW + 2 * 86_400_000 });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canPurchase: false, hasBillingSubscription: false });
    const writes = structuredClone(store.writes);
    const purchase = alias === "hiring" ? hiringRouter.createCaller(context).createCheckout({ orgId: 7 }) : stripeRouter.createCaller(context).createHiringCheckout({ orgId: 7 });
    await expect(purchase).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("overlapping complimentary window") });
    expect(store.writes).toEqual(writes); expect(store.tables.hiring_orders).toEqual([]);
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it.each([
    { endsAtMs: NOW },
    { startsAtMs: Date.parse("2027-11-28T05:00:00Z"), endsAtMs: Date.parse("2027-11-29T05:00:00Z") },
    { startsAtMs: NOW + 86_400_000, state: "suspended" },
    { startsAtMs: NOW + 86_400_000, paymentState: "needs_review" },
    { startsAtMs: NOW + 86_400_000, orgId: 8 },
  ])("does not mistake a nonoverlapping or unavailable complimentary window for purchase authority: %j", async changes => {
    memoryDb([term({ basis: "pilot", sourceSubscriptionId: null, ...changes })], organization(), []);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canPurchase: true });
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ url: session().url });
  });

  it.each(["create", "retrieve"] as const)("rejects complimentary activation after final reservation while Stripe session %s is in flight", async transport => {
    const store = memoryDb([], organization(), transport === "create" ? [] : [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    const attempt = async (parameters?: Row) => {
      expect(store.transactionDepth).toBe(0);
      expect(store.tables.hiring_orders).toHaveLength(1);
      expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeSubscriptionId: null });
      const writes = structuredClone(store.writes);
      await expect(activateHiringPilot(adminContext, pilotInput())).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("billing is pending or still connected") });
      expect(store.writes).toEqual(writes); expect(store.tables.hiring_terms).toEqual([]); expect(store.tables.hiring_events).toEqual([]);
      return session({ metadata: parameters?.metadata ?? session().metadata });
    };
    if (transport === "create") external.sessionCreate.mockImplementation(attempt);
    else external.sessionRetrieve.mockImplementation(() => attempt());
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ url: session().url });
    expect(store.tables.hiring_terms).toEqual([]);
    expect(store.reads.filter(read => read.table === "hiring_orders" && read.lock === "update")).toHaveLength(3);
  });

  it("rechecks an allowance activated by the real admin helper between status and reservation", async () => {
    const store = memoryDb([], organization(), []);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: true });
    await activateHiringPilot({ ...context, user: { role: "admin", email: "admin@example.test" } } as any, { orgId: 7, startsAtMs: NOW, endsAtMs: NOW + 86_400_000, quota: 25, sourcePilotId: "synthetic-pilot" });
    expect(store.reads.find(read => read.table === "organizations" && read.lock)).toMatchObject({ lock: "update" });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("active Hiring allowance") });
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.tables.hiring_orders).toEqual([]);
  });

  it("rechecks active complimentary access on the second reservation after creating a customer outside locks", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    external.customerCreate.mockImplementation(async () => {
      await activateHiringPilot({ ...context, user: { role: "admin", email: "admin@example.test" } } as any, { orgId: 7, startsAtMs: NOW, endsAtMs: NOW + 86_400_000, quota: 25, sourcePilotId: "synthetic-pilot" });
      return { id: "cus_hiring" };
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("active Hiring allowance") });
    expect(store.tables.organizations[0].stripeCustomerId).toBeNull(); expect(store.tables.hiring_orders).toEqual([]); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("creates a customer outside every transaction and persists it only after a fresh authority check", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    external.customerCreate.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      expect(store.tables.hiring_orders).toEqual([]);
      expect(store.tables.organizations[0].stripeCustomerId).toBeNull();
      return { id: "cus_hiring" };
    });
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ url: session().url });
    expect(external.customerCreate).toHaveBeenCalledWith({ email: EMAIL, metadata: { orgId: "7", type: HIRING_TYPE, policy: HIRING_POLICY } }, { ...CHECKOUT_REQUEST, idempotencyKey: "hiring-customer:7" });
    expect(store.tables.organizations[0].stripeCustomerId).toBe("cus_hiring");
    expect(store.tables.hiring_orders).toHaveLength(1);
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeCheckoutSessionId: "cs_hiring", stripeCustomerId: "cus_hiring" });
    const customerWrites = store.writes.filter(write => write.table === "organizations");
    expect(customerWrites).toEqual([{ table: "organizations", values: { stripeCustomerId: "cus_hiring" } }]);
  });

  it.each(["owner", "annual"])("rejects a changed %s after customer creation without saving a customer or order", async change => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    external.customerCreate.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      if (change === "owner") store.tables.organizations[0].managerEmail = "new-owner@example.test";
      else store.tables.organizations[0].termEnd = new Date(NOW);
      return { id: "cus_hiring" };
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "FORBIDDEN", message: change === "owner" ? "Organization ownership changed. Reload billing." : "Recruitment assessments require a current Annual team contract." });
    expect(store.tables.organizations[0].stripeCustomerId).toBeNull();
    expect(store.tables.hiring_orders).toEqual([]); expect(store.writes).toEqual([]);
    expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("uses the fresh customer binding if another request saved it during customer creation", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    external.customerCreate.mockImplementation(async () => {
      store.tables.organizations[0].stripeCustomerId = "cus_winner";
      return { id: "cus_unused" };
    });
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ url: session().url });
    expect(external.sessionCreate.mock.calls[0][0].customer).toBe("cus_winner");
    expect(store.tables.organizations[0].stripeCustomerId).toBe("cus_winner");
    expect(store.writes.filter(write => write.table === "organizations")).toEqual([]);
  });

  it("reuses a pending operation's customer without creating a duplicate when the org binding is missing", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    await expect(createHiringCheckout(context, 7)).resolves.toEqual({ url: session().url, orderId: "order_current" });
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
    expect(external.sessionRetrieve).toHaveBeenCalledWith("cs_hiring", {}, CHECKOUT_REQUEST);
    expect(store.tables.organizations[0].stripeCustomerId).toBe("cus_hiring");
    expect(store.tables.hiring_orders).toHaveLength(1);
  });

  it("preserves the operation and idempotency key after an ambiguous Checkout transport failure", async () => {
    const store = memoryDb([], organization(), []);
    external.sessionCreate.mockRejectedValueOnce(new Error("response lost after Stripe accepted"));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: expect.stringContaining("billing outcome may still be pending") });
    expect(store.tables.hiring_orders).toHaveLength(1);
    const id = store.tables.hiring_orders[0].id;
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ orderId: id });
    expect(external.sessionCreate.mock.calls.map(call => call[1])).toEqual([{ ...CHECKOUT_REQUEST, idempotencyKey: `hiring-checkout:${id}` }, { ...CHECKOUT_REQUEST, idempotencyKey: `hiring-checkout:${id}` }]);
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(store.tables.hiring_orders).toHaveLength(1);
  });

  it.each([
    { recurring: { interval: "year", interval_count: 1, usage_type: "metered" } },
    { billing_scheme: "tiered" },
    { transform_quantity: { divide_by: 2, round: "up" } },
  ])("rejects configured prices that fulfilment would reject: %j", async invalid => {
    const store = memoryDb([], organization(), []);
    external.priceRetrieve.mockResolvedValue({ ...price(), ...invalid });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringContaining("approved annual CAD policy") });
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
    expect(store.writes).toEqual([]);
  });

  it.each([
    { id: "cs_unrelated" }, { customer: "cus_unrelated" }, { mode: "payment" },
    { metadata: { ...session().metadata, orderId: "order_unrelated" } },
    { metadata: { ...session().metadata, orgId: "8" } },
    { metadata: { ...session().metadata, policy: "wrong-policy" } },
    { metadata: { ...session().metadata, ownerEmail: "unrelated@example.test" } },
  ])("does not return an existing URL with mismatched Checkout binding: %j", async changes => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session(changes));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("binding could not be verified") });
    expect(store.writes).toEqual([]); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("commits confirmed unbound expiry, returns a retry conflict, and permits a new operation only on the next request", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session({ status: "expired", url: null }));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: "The previous Hiring checkout expired. Retry to start a new checkout." });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "checkout_expired", stripeSubscriptionId: null });
    expect(external.sessionCreate).not.toHaveBeenCalled();
    external.sessionCreate.mockImplementation(async parameters => session({ id: "cs_replacement", metadata: parameters.metadata }));
    const next = await createHiringCheckout(context, 7);
    expect(next.orderId).not.toBe("order_current"); expect(store.tables.hiring_orders).toHaveLength(2);
  });

  it.each(["complete", "expired"])("retains a live subscription on a %s session without returning a URL or allowing replacement", async status => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session({ status, subscription: { id: "sub_hiring" } }));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("awaiting billing reconciliation") });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeSubscriptionId: "sub_hiring" });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("already connected") });
    expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.tables.hiring_orders).toHaveLength(1);
  });

  it("does not release an expired session if a subscription binds while its live retrieval is in flight", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockImplementation(async () => {
      store.tables.hiring_orders[0].stripeSubscriptionId = "sub_hiring";
      return session({ status: "expired", url: null });
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("already connected") });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeSubscriptionId: "sub_hiring" });
    expect(store.writes).toEqual([]);
  });

  it.each(["checkout_failed", "checkout_expired", "cancelled", "active"])("does not bind, resurrect, or return a URL over a concurrently %s order", async status => {
    const store = memoryDb([], organization(), [pendingOrder()]);
    external.sessionCreate.mockImplementation(async parameters => {
      store.tables.hiring_orders[0].status = status;
      return session({ metadata: parameters.metadata });
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: "The Hiring checkout is no longer pending. Reload billing before retrying." });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status, stripeCheckoutSessionId: null, stripeSubscriptionId: null });
    expect(store.writes).toEqual([]);
  });

  it("preserves a bound subscription when a concurrent terminal event precedes the HTTP response", async () => {
    const store = memoryDb([], organization(), [pendingOrder()]);
    external.sessionCreate.mockImplementation(async parameters => {
      Object.assign(store.tables.hiring_orders[0], { status: "checkout_failed", stripeSubscriptionId: "sub_hiring", stripeCheckoutSessionId: "cs_hiring" });
      return session({ metadata: parameters.metadata, subscription: "sub_hiring" });
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "checkout_failed", stripeSubscriptionId: "sub_hiring", stripeCheckoutSessionId: "cs_hiring" });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("already connected") });
    expect(store.tables.hiring_orders).toHaveLength(1);
  });

  it("does not release a complete session without a known subscription", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session({ status: "complete", subscription: null, url: null }));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("awaiting billing reconciliation") });
    expect(store.tables.hiring_orders[0].status).toBe("pending"); expect(external.sessionCreate).not.toHaveBeenCalled();
  });
});

describe("complimentary activation respects unresolved billing reservations", () => {
  it.each([
    pendingOrder(),
    pendingOrder({ stripeCheckoutSessionId: "cs_hiring" }),
    pendingOrder({ createdAtMs: NOW - 24 * 60 * 60 * 1000 }),
    { ...order(), stripeSubscriptionId: null },
    ...["pending", "active", "checkout_failed", "checkout_expired", "cancelled", "needs_review"].map(status => ({ ...order(), status })),
    { ...order(), status: "cancelled", renewalCancelled: true },
  ])("rejects pending, payable, or bound billing without creating a pilot: %j", async existing => {
    const store = memoryDb([], organization(), [existing]);
    await expect(activateHiringPilot(adminContext, pilotInput())).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("billing is pending or still connected") });
    expect(store.writes).toEqual([]); expect(store.tables.hiring_terms).toEqual([]); expect(store.tables.hiring_events).toEqual([]);
    expect(store.tables.hiring_orders).toEqual([existing]);
    expect(store.reads.filter(read => read.lock).map(read => [read.table, read.lock])).toEqual([["organizations", "update"], ["hiring_orders", "update"]]);
    expect(external.update).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("keeps an ambiguous transport failure reserved against subsequent complimentary activation", async () => {
    const store = memoryDb([], organization(), []);
    external.sessionCreate.mockRejectedValue(new Error("synthetic Stripe response lost"));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    const reserved = structuredClone(store.tables.hiring_orders);
    await expect(activateHiringPilot(adminContext, pilotInput())).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.tables.hiring_orders).toEqual(reserved); expect(store.tables.hiring_terms).toEqual([]);
  });

  it("permits activation after confirmed unbound checkout expiry, preserving historical billing", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session({ status: "expired", url: null }));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("Retry to start a new checkout") });
    const ended = structuredClone(store.tables.hiring_orders);
    await expect(activateHiringPilot(adminContext, pilotInput())).resolves.toMatchObject({ basis: "pilot" });
    expect(store.tables.hiring_orders).toEqual(ended); expect(store.tables.hiring_terms).toHaveLength(1);
  });

  it.each(["durable deletion", "canceled", "incomplete_expired"])("permits activation with definitively ended bindings via %s without detaching history", async evidence => {
    const historical = { ...order(), status: "cancelled", renewalCancelled: true };
    const store = memoryDb([], organization(), [historical]);
    if (evidence === "durable deletion") store.tables.hiring_events.push({ id: "evt_ended", orgId: 7, orderId: historical.id, eventType: "customer.subscription.deleted", state: "claimed" });
    external.retrieve.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      return subscription({ status: evidence });
    });
    await expect(activateHiringPilot(adminContext, pilotInput())).resolves.toMatchObject({ basis: "pilot" });
    expect(store.tables.hiring_orders).toEqual([historical]); expect(store.tables.hiring_terms).toHaveLength(1);
    expect(store.writes.every(write => ["hiring_terms", "hiring_events"].includes(write.table))).toBe(true);
    expect(external.retrieve).toHaveBeenCalledTimes(evidence === "durable deletion" ? 0 : 1);
  });

  it.each(["subscription", "customer", "new reservation"])("rechecks ended-binding proof under locks when %s changes", async change => {
    const store = memoryDb([], organization(), [{ ...order(), status: "cancelled", renewalCancelled: true }]);
    external.retrieve.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      if (change === "subscription") store.tables.hiring_orders[0].stripeSubscriptionId = "sub_other";
      else if (change === "customer") store.tables.hiring_orders[0].stripeCustomerId = "cus_other";
      else store.tables.hiring_orders.push(pendingOrder({ id: "new_pending", createdAtMs: NOW + 1 }));
      return subscription({ status: "canceled" });
    });
    await expect(activateHiringPilot(adminContext, pilotInput())).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.writes).toEqual([]); expect(store.tables.hiring_terms).toEqual([]);
  });
});

describe("independent Hiring billing status", () => {
  it.each(["pending", "checkout_failed", "checkout_expired", "needs_review", "cancelled"])("keeps a bound %s subscription discoverable and cancellable without granting access", async status => {
    const store = memoryDb([], organization(), [{ ...order(), status }]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, termId: null, canCancelRenewal: true, billingOrderId: "order_current", billingSubscriptionId: "sub_hiring", billingRenewalCancelled: false, hasBillingSubscription: true });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_orders[0]).toMatchObject({ status, renewalCancelled: true });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, billingRenewalCancelled: true, canCancelRenewal: false });
  });

  it("reports a pilot's access independently from a separate collectible subscription", async () => {
    const pilot = term({ id: "pilot_term", basis: "pilot", sourceSubscriptionId: null, quota: 25 });
    const store = memoryDb([pilot], organization(), [{ ...order(), status: "checkout_failed" }]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, basis: "pilot", termId: "pilot_term", sourceSubscriptionId: null, billingOrderId: "order_current", billingSubscriptionId: "sub_hiring", hasBillingSubscription: true, canCancelRenewal: true, canPurchase: false });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("active Hiring allowance") });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(store.tables.hiring_terms).toEqual([pilot]);
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("reports absence of billing without changing active pilot access", async () => {
    memoryDb([term({ basis: "pilot", sourceSubscriptionId: null })], organization(), []);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, basis: "pilot", billingOrderId: null, billingSubscriptionId: null, hasBillingSubscription: false, billingRenewalCancelled: false, canCancelRenewal: false });
  });
});

describe("Hiring checkout conservative retry boundaries", () => {
  it("does not borrow the organization's customer for a pending operation missing its own binding", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCustomerId: null })]);
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: "Hiring customer binding is unavailable. Reconcile billing before retrying." });
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
  });

  it("reuses a pending operation that appears while customer creation is in flight", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    external.customerCreate.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      store.tables.hiring_orders.push(pendingOrder({ stripeCustomerId: "cus_prior", stripeCheckoutSessionId: "cs_hiring" }));
      return { id: "cus_unused" };
    });
    external.sessionRetrieve.mockResolvedValue(session({ customer: "cus_prior" }));
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ orderId: "order_current" });
    expect(store.tables.organizations[0].stripeCustomerId).toBe("cus_prior");
    expect(store.tables.hiring_orders).toHaveLength(1); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("uses the pending customer's binding rather than an unrelated organization customer", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: "cus_org_other" }, [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    await expect(createHiringCheckout(context, 7)).resolves.toEqual({ orderId: "order_current", url: session().url });
    expect(store.tables.organizations[0].stripeCustomerId).toBe("cus_org_other");
    expect(external.customerCreate).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("does not retry an old unbound operation with a possibly aged-out Stripe idempotency key", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ createdAtMs: NOW - 23 * 60 * 60 * 1000 })]);
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: "The earlier Hiring checkout needs billing reconciliation before retrying." });
    expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
  });

  it("retrieves a known old session and confirms expiry instead of assuming age means it is safe to replace", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ createdAtMs: NOW - 25 * 60 * 60 * 1000, stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockResolvedValue(session({ status: "expired", url: null }));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("Retry to start a new checkout") });
    expect(store.tables.hiring_orders[0].status).toBe("checkout_expired"); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("does not release a stored session when live retrieval fails ambiguously", async () => {
    const store = memoryDb([], organization(), [pendingOrder({ stripeCheckoutSessionId: "cs_hiring" })]);
    external.sessionRetrieve.mockRejectedValue(new Error("synthetic timeout"));
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: expect.not.stringContaining("No subscription was activated") });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeCheckoutSessionId: "cs_hiring" });
    expect(store.writes).toEqual([]); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("does not return a URL or save a session if ownership changes during the Stripe request", async () => {
    const store = memoryDb([], organization(), [pendingOrder()]);
    external.sessionCreate.mockImplementation(async parameters => {
      store.tables.organizations[0].managerEmail = "new-owner@example.test";
      return session({ metadata: parameters.metadata });
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "FORBIDDEN", message: "Organization ownership changed. Reload billing." });
    expect(store.tables.hiring_orders[0]).toMatchObject({ status: "pending", stripeCheckoutSessionId: null }); expect(store.writes).toEqual([]);
  });
});

describe("verified ended billing operations versus immutable history", () => {
  it.each(["canceled", "incomplete_expired"])("permits repurchase only after live validated %s termination, preserving the original binding", async status => {
    const historical = { ...order(), status: "cancelled", renewalCancelled: true };
    const store = memoryDb([term({ endsAtMs: NOW - 1, state: "subscription_suspended" })], organization(), [historical]);
    external.retrieve.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      return subscription({ status });
    });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canPurchase: true, hasBillingSubscription: false, billingOrderId: null, canCancelRenewal: false });
    const replacement = await createHiringCheckout(context, 7);
    expect(replacement.orderId).not.toBe(historical.id);
    expect(store.tables.hiring_orders).toHaveLength(2);
    expect(store.tables.hiring_orders[0]).toEqual(historical);
    expect(external.retrieve).toHaveBeenCalledWith("sub_hiring", {}, LOCKED_REQUEST);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: true, hasBillingSubscription: false });
    external.sessionRetrieve.mockResolvedValue(session({ metadata: { ...session().metadata, orderId: replacement.orderId } }));
    await expect(createHiringCheckout(context, 7)).resolves.toMatchObject({ orderId: replacement.orderId });
    expect(store.tables.hiring_orders).toHaveLength(2);
  });

  it.each([
    { status: "active" },
    { status: "active", cancel_at_period_end: true },
    { status: "past_due" },
    { status: "unpaid" },
    { status: "canceled", customer: "cus_unrelated" },
    { status: "canceled", id: "sub_unrelated" },
    { id: "sub_hiring", deleted: true },
  ])("does not trust local cancellation with nonterminal or invalid live evidence: %j", async live => {
    const historical = { ...order(), status: "cancelled", renewalCancelled: true };
    const store = memoryDb([], organization(), [historical]);
    external.retrieve.mockResolvedValue(subscription(live));
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: false, hasBillingSubscription: true });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.tables.hiring_orders).toEqual([historical]);
    expect(store.writes).toEqual([]); expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it.each([new Error("synthetic timeout"), Object.assign(new Error("resource missing is not verified termination"), { code: "resource_missing" })])("fails closed when terminal live verification is unavailable: %s", async failure => {
    const historical = { ...order(), status: "cancelled", renewalCancelled: true };
    const store = memoryDb([], organization(), [historical]); external.retrieve.mockRejectedValue(failure);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: false, hasBillingSubscription: true });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(store.tables.hiring_orders).toEqual([historical]); expect(store.writes).toEqual([]);
  });

  it.each(["pending", "checkout_failed", "checkout_expired", "cancelled"])("keeps ambiguous %s binding reserved even after every access term has expired", async status => {
    const store = memoryDb([term({ endsAtMs: NOW - 1 })], organization(), [{ ...order(), status, renewalCancelled: false }]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canPurchase: false, hasBillingSubscription: true, canCancelRenewal: true });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(external.retrieve).not.toHaveBeenCalled(); expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
  });

  it("does not mistake a review-required deletion claim for definitive noncollectible evidence", async () => {
    const store = memoryDb([], organization(), [{ ...order(), status: "cancelled", renewalCancelled: true }]);
    store.tables.hiring_events.push({ id: "evt_review", orgId: 7, orderId: "order_current", eventType: "customer.subscription.deleted", state: "review_required" });
    external.retrieve.mockRejectedValue(new Error("no authoritative live evidence"));
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: false, hasBillingSubscription: true });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("permits withdrawal of the durably bound bill despite mutable metadata drift, never a different live ID or customer", async () => {
    const store = memoryDb([term()], organization(), [order()]);
    external.retrieve.mockResolvedValue(subscription({ metadata: {} }));
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_terms[0]).toMatchObject({ state: "cancel_at_period_end", used: 9, quota: 100 });
    external.update.mockClear();
    for (const changes of [{ id: "sub_unrelated" }, { customer: "cus_unrelated" }]) {
      external.retrieve.mockResolvedValue(subscription({ metadata: {}, ...changes }));
      await expect(cancelHiringAtPeriodEnd(context, cancellation())).rejects.toMatchObject({ code: "CONFLICT" });
    }
    expect(external.update).not.toHaveBeenCalled();
  });

  it("keeps paid renewable cancellation accessible and blocks replacement through the paid term and ambiguous expiry", async () => {
    const store = memoryDb([term()], organization(), [order()]);
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canCancelRenewal: true, canPurchase: false, hasBillingSubscription: true });
    external.retrieve.mockImplementation(async (_id, _params, options) => {
      expect(store.transactionDepth).toBe(1); expect(options).toEqual(LOCKED_REQUEST);
      return subscription();
    });
    external.update.mockImplementation(async (_id, _params, options) => {
      expect(store.transactionDepth).toBe(1); expect(options).toEqual(LOCKED_REQUEST);
      return subscription({ cancel_at_period_end: true });
    });
    await cancelHiringAtPeriodEnd(context, cancellation());
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, canCancelRenewal: false, canPurchase: false, hasBillingSubscription: true });
    expect(store.tables.hiring_terms[0]).toMatchObject({ state: "cancel_at_period_end", used: 9, quota: 100 });
    store.tables.hiring_terms[0].endsAtMs = NOW - 1;
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: false, canPurchase: false, hasBillingSubscription: true });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(external.sessionCreate).not.toHaveBeenCalled();
  });

  it("retries bounded cancellation safely after remote success followed by local rollback without resetting usage", async () => {
    const store = memoryDb([term()], organization(), [order()]);
    const transaction = store.db.transaction.getMockImplementation()!;
    store.db.transaction.mockImplementationOnce(work => transaction(async tx => {
      await work(tx); throw new Error("synthetic local commit failure");
    }));
    external.update.mockImplementation(async () => {
      external.retrieve.mockResolvedValue(subscription({ cancel_at_period_end: true }));
      return subscription({ cancel_at_period_end: true });
    });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).rejects.toThrow("synthetic local commit failure");
    expect(store.tables.hiring_orders).toEqual([order()]); expect(store.tables.hiring_terms).toEqual([term()]);
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.update).toHaveBeenCalledTimes(1);
    expect(store.tables.hiring_terms[0]).toMatchObject({ used: 9, quota: 100, state: "cancel_at_period_end" });
  });

  it("preserves old bindings after authoritative deletion, repurchase, and delayed old paid/refund events", async () => {
    const old = { ...order(), stripeCheckoutSessionId: "cs_old" };
    const store = memoryDb([], organization(), [old]);
    const cancelledSub = subscription({ status: "canceled" });
    await expect(dispatchHiringEvent(event("customer.subscription.deleted", cancelledSub))).resolves.toEqual({ handled: true });
    expect(store.tables.hiring_orders[0]).toMatchObject({ id: old.id, status: "cancelled", stripeSubscriptionId: "sub_hiring" });
    external.retrieve.mockRejectedValue(new Error("durable verified deletion needs no live request"));
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ canPurchase: true, hasBillingSubscription: false });
    const replacement = await createHiringCheckout(context, 7);
    expect(replacement.orderId).not.toBe(old.id); expect(store.tables.hiring_orders).toHaveLength(2);
    expect(external.retrieve).not.toHaveBeenCalled();
    const newMetadata = { ...subscription().metadata, orderId: replacement.orderId };
    const newSub = subscription({ id: "sub_test_replacement", metadata: newMetadata });
    const annualInvoice = (id: string, subId: string, metadata: Row, chargeId: string, intentId: string) => ({
      id, metadata, subscription: subId, customer: "cus_hiring", currency: "cad", status: "paid", paid: true,
      collection_method: "charge_automatically", billing_reason: "subscription_create", subtotal: HIRING_AMOUNT,
      total: 113000, amount_paid: 113000, amount_remaining: 0,
      lines: { has_more: false, data: [{ type: "subscription", proration: false, quantity: 1, amount: HIRING_AMOUNT, currency: "cad", price: "price_hiring", period: { start: term().startsAtMs / 1000, end: term().endsAtMs / 1000 } }] },
      payments: { has_more: false, data: [{ status: "paid", amount_paid: 113000, payment: { payment_intent: { id: intentId, latest_charge: { id: chargeId } }, charge: { id: chargeId } } }] },
    });
    const oldInvoice = annualInvoice("in_old", old.stripeSubscriptionId, cancelledSub.metadata, "ch_old", "pi_old");
    const newInvoice = annualInvoice("in_new", newSub.id, newMetadata, "ch_new", "pi_new");
    const charge = (id: string) => ({ id, customer: "cus_hiring", payment_intent: id === "ch_old" ? "pi_old" : "pi_new", status: "succeeded", paid: true, captured: true, currency: "cad", amount: 113000, amount_captured: 113000, refunded: false, amount_refunded: 0 });
    external.retrieve.mockImplementation(async id => id === "sub_hiring" ? cancelledSub : newSub);
    external.invoice.mockImplementation(async id => id === "in_old" ? oldInvoice : newInvoice);
    external.charge.mockImplementation(async id => charge(id));
    await expect(dispatchHiringEvent(event("invoice.paid", newInvoice))).resolves.toEqual({ handled: true });
    const newTerm = store.tables.hiring_terms.find(row => row.sourceSubscriptionId === newSub.id)!;
    newTerm.used = 17;
    const savedNewTerm = structuredClone(newTerm);
    const savedNewOrder = structuredClone(store.tables.hiring_orders.find(row => row.id === replacement.orderId));
    await expect(dispatchHiringEvent({ ...event("invoice.paid", oldInvoice), id: "evt_late_old_paid" })).resolves.toEqual({ handled: true });
    external.charge.mockImplementation(async id => ({ ...charge(id), ...(id === "ch_old" ? { refunded: true, amount_refunded: 113000 } : {}) }));
    await expect(dispatchHiringEvent(event("charge.refunded", { id: "ch_old" }))).resolves.toEqual({ handled: true, reviewRequired: true });
    expect(store.tables.hiring_events.find(row => row.id === "evt_charge.refunded")).toMatchObject({ orderId: old.id, invoiceId: "in_old", state: "review_required" });
    expect(store.tables.hiring_orders.find(row => row.id === old.id)).toMatchObject({ stripeSubscriptionId: "sub_hiring", stripeCheckoutSessionId: "cs_old", paymentState: "refunded" });
    expect(store.tables.hiring_orders.find(row => row.id === replacement.orderId)).toEqual(savedNewOrder);
    expect(store.tables.hiring_terms.find(row => row.sourceSubscriptionId === newSub.id)).toEqual(savedNewTerm);
    expect(store.tables.hiring_terms.find(row => row.sourceSubscriptionId === "sub_hiring")).toMatchObject({ paymentState: "refunded", state: "suspended" });
    expect(store.tables.hiring_payments.find(row => row.id === "ch_old")).toMatchObject({ orderId: old.id, subscriptionId: "sub_hiring", paymentState: "refunded" });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ active: true, used: 17, remaining: 83, billingOrderId: replacement.orderId, billingSubscriptionId: newSub.id, hasBillingSubscription: true, canCancelRenewal: true, canPurchase: false });
    expect(store.tables.organizations).toEqual([organization()]); expect(store.db.delete).not.toHaveBeenCalled();
  });
});

describe("ended-binding proof cannot authorize another billing operation", () => {
  it.each(["subscription", "customer", "new operation"])("rechecks the exact immutable binding after live verification when %s changes", async change => {
    const store = memoryDb([], organization(), [{ ...order(), status: "cancelled", renewalCancelled: true }]);
    external.retrieve.mockImplementation(async () => {
      expect(store.transactionDepth).toBe(0);
      if (change === "subscription") store.tables.hiring_orders[0].stripeSubscriptionId = "sub_other";
      else if (change === "customer") store.tables.hiring_orders[0].stripeCustomerId = "cus_other";
      else store.tables.hiring_orders.push(pendingOrder({ id: "order_competing", stripeSubscriptionId: "sub_competing", createdAtMs: NOW + 1 }));
      return subscription({ status: "canceled" });
    });
    await expect(createHiringCheckout(context, 7)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(external.sessionCreate).not.toHaveBeenCalled(); expect(store.writes).toEqual([]);
  });

  it("keeps cancellation pointed at the collectible binding when a newer historical order is definitively ended", async () => {
    const collectible = order();
    const historical = { ...order("order_ended", "sub_ended"), createdAtMs: NOW + 1, status: "cancelled", renewalCancelled: true };
    const store = memoryDb([term()], organization(), [collectible, historical]);
    store.tables.hiring_events.push({ id: "evt_ended", orgId: 7, orderId: historical.id, eventType: "customer.subscription.deleted", state: "claimed" });
    await expect(getHiringStatus(context, 7)).resolves.toMatchObject({ billingOrderId: collectible.id, canCancelRenewal: true, canPurchase: false });
    await expect(cancelHiringAtPeriodEnd(context, cancellation())).resolves.toMatchObject({ success: true });
    expect(external.retrieve).toHaveBeenCalledTimes(1);
    expect(external.update).toHaveBeenCalledWith("sub_hiring", { cancel_at_period_end: true }, LOCKED_REQUEST);
    expect(store.tables.hiring_orders[1]).toEqual(historical);
    expect(store.tables.hiring_orders[0]).toMatchObject({ renewalCancelled: true });
  });

  it("uses explicit no-retry, bounded request options for every checkout transport", async () => {
    const store = memoryDb([], { ...organization(), stripeCustomerId: null }, []);
    const result = await createHiringCheckout(context, 7);
    expect(external.priceRetrieve).toHaveBeenCalledWith("price_hiring", { expand: ["product"] }, CHECKOUT_REQUEST);
    expect(external.customerCreate.mock.calls[0][1]).toEqual({ ...CHECKOUT_REQUEST, idempotencyKey: "hiring-customer:7" });
    expect(external.sessionCreate.mock.calls[0][1]).toEqual({ ...CHECKOUT_REQUEST, idempotencyKey: `hiring-checkout:${result.orderId}` });
    expect(store.tables.hiring_orders).toHaveLength(1);
  });
});
