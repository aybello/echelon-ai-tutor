import { MySqlDialect } from "drizzle-orm/mysql-core";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { purchaseEmailOutbox, purchases, stripeEventLog } from "../../drizzle/schema";
import { getProductByKey } from "../../shared/products";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { getOperatorReceipt, listOperatorReceipts } from "./operatorReceipt";

const mocks = vi.hoisted(() => ({ retrieve: vi.fn(), getDb: vi.fn() }));
vi.mock("../db", () => ({ getDb: mocks.getDb }));
vi.mock("./stripe", () => ({ stripe: { checkout: { sessions: { retrieve: mocks.retrieve } } } }));

const email = "operator@example.test";
const row = {
  id: 28, email, productKey: "us-ww-collection", amountCAD: 7677, createdAt: new Date("2024-01-01"),
  stripeSessionId: "cs_test_operator", stripePaymentIntentId: "pi_operator", currency: "usd",
  receiptCurrency: "usd", status: "active", refundedAt: null, accessExpiresAt: new Date("2025-01-01"),
};
const course = getProductByKey(row.productKey)!.name;
const charge = {
  id: "ch_operator", payment_intent: "pi_operator", receipt_number: "2648-8375", created: 1_700_000_000,
  receipt_url: "https://pay.stripe.com/receipts/payment/fixture", amount: 7677, amount_captured: 7677,
  currency: "usd", paid: true, captured: true, status: "succeeded", livemode: false,
  refunded: false, disputed: false, amount_refunded: 0,
};
const intent = {
  id: "pi_operator", currency: "usd", status: "succeeded", livemode: false,
  amount: 7677, amount_received: 7677, latest_charge: charge,
};
const session = {
  id: row.stripeSessionId, object: "checkout.session", livemode: false, mode: "payment", status: "complete",
  payment_status: "paid", currency: "usd", amount_subtotal: 7900, amount_total: 7677,
  total_details: { amount_tax: 567, amount_discount: 790, amount_shipping: 0 },
  automatic_tax: { enabled: true, status: "complete" }, payment_intent: intent,
  metadata: { product_key: row.productKey, entitlement_type: "individual_exam_pass", checkout_site: "US" },
  customer_details: { email: email.toUpperCase(), name: "Test Operator", phone: "private" },
};
const otp = { studentEmail: email, user: null } as TrpcContext;
const oauth = { studentEmail: null, user: { id: 3, email: email.toUpperCase() } } as TrpcContext;
const missing = { code: "NOT_FOUND" };
const queries: unknown[][] = [];
let orders: Array<Record<string, unknown>>;
let ledger: string | null;
beforeEach(() => {
  vi.resetAllMocks();
  ledger = null;
  orders = [row];
  queries.length = 0;
  mocks.retrieve.mockResolvedValue(session);
  mocks.getDb.mockResolvedValue({
    select: () => ({ from: (table: unknown) => ({ leftJoin() { return this; }, where: (condition: SQL) => {
      if (table === stripeEventLog) return { limit: () => ledger ? [{ status: ledger }] : [] };
      expect(table).toBe(purchases);
      queries.push(new MySqlDialect().sqlToQuery(condition).params);
      return { orderBy: () => orders };
    } }) }),
  });
});

describe("Individual course payment history", () => {
  it("excludes test checkouts from production history and downloads", async () => {
    const original = ENV.isProduction;
    try {
      Object.assign(ENV, { isProduction: true });
      expect(await listOperatorReceipts(otp)).toEqual([]);
      await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
      expect(mocks.retrieve).not.toHaveBeenCalled();
    } finally {
      Object.assign(ENV, { isProduction: original });
    }
  });

  it("keeps the title at checkout, including on older purchases with no customer details", async () => {
    orders = [{ ...row, productName: "  Original title\n" }];
    mocks.retrieve.mockResolvedValue({ ...session, customer_details: null, metadata: {
      ...session.metadata, customer_name: "Test Buyer", customer_email: email,
    } });
    expect(await listOperatorReceipts(otp)).toMatchObject([{ course: "Original title" }]);
    expect(await getOperatorReceipt(otp, row.id)).toMatchObject({
      course: "Original title", payerEmail: email, payerName: "Test Buyer",
    });
  });

  it("reconciles a shared US WPI pass in USD including the real discount and tax", async () => {
    const key = "wpi-class1-wastewater";
    orders = [{ ...row, productKey: key }];
    const metadata = { ...session.metadata, product_key: key, currency: "usd", individual_pricing: "us-usd-v1" };
    mocks.retrieve.mockResolvedValue({ ...session, metadata });
    expect(await getOperatorReceipt(otp, row.id)).toMatchObject({
      currency: "usd", subtotal: 7900, discount: 790, tax: 567, total: 7677,
    });
    mocks.retrieve.mockResolvedValue({ ...session, metadata: { ...metadata, checkout_site: undefined } });
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
  });

  it("defers an ambiguous historical currency to the verified receipt", async () => {
    orders = [{ ...row, productKey: "oit", receiptCurrency: null }];
    expect(await listOperatorReceipts(otp)).toMatchObject([{ currency: null }]);
  });
  it.each([otp, oauth])("lists only the verified operator's orders without contacting Stripe", async ctx => {
    orders.push(
      { ...row, id: 29, email: "other@example.test" },
      { ...row, id: 30, status: "refunded" },
      { ...row, id: 31, status: "disputed" },
      { ...row, id: 32, status: "revoked" },
      { ...row, id: 33, stripeSessionId: "manual_record" },
      { ...row, id: 34, productKey: "team_flex" },
      { ...row, id: 35, amountCAD: 0 },
      { ...row, id: 36, stripePaymentIntentId: "sub_record" },
      { ...row, id: 37, productKey: "subscription" },
    );
    const item = { id: 28, createdAt: row.createdAt, course, amount: 7677, currency: "usd", status: "paid" };
    expect(await listOperatorReceipts(ctx)).toEqual([
      item, { ...item, id: 30, status: "refunded" }, { ...item, id: 31, status: "disputed" },
      { ...item, id: 32, status: "unavailable" },
    ]);
    expect(queries).toEqual([[email]]);
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });

  it.each([
    { studentEmail: null, user: null },
    { ...otp, user: { id: 1, email: null } },
    { ...oauth, studentEmail: "other@example.test" },
    { ...otp, assessmentOnlySession: { candidateEmail: email } },
  ])("rejects unverified, conflicting and applicant-only identities before any read", async value => {
    const ctx = value as TrpcContext;
    await expect(listOperatorReceipts(ctx)).rejects.toMatchObject({ code: expect.stringMatching(/UNAUTHORIZED|FORBIDDEN/) });
    await expect(getOperatorReceipt(ctx, row.id)).rejects.toMatchObject({ code: expect.stringMatching(/UNAUTHORIZED|FORBIDDEN/) });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it.each([
    { email: "other@example.test" }, { id: 12 }, { status: "refunded" }, { status: "revoked" },
    { status: "disputed" }, { refundedAt: new Date() }, { amountCAD: 0 }, { stripeSessionId: "manual_grant" },
  ])("does not query Stripe for ineligible or foreign receipts (%j)", async data => {
    orders = [{ ...row, ...data }];
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
    expect(queries).toEqual([[email, row.id]]);
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
});

describe("Read-only Stripe receipt verification", () => {
  it.each([oauth, otp])("verifies the charge and exact breakdown even after access expires", async ctx => {
    expect(await getOperatorReceipt(ctx, row.id)).toEqual({
      id: row.id, course, payerName: "Test Operator", payerEmail: email, paidAt: new Date(charge.created * 1000),
      receiptNumber: "2648-8375", subtotal: 7900, discount: 790, tax: 567, total: 7677, currency: "usd",
      stripeReceiptUrl: charge.receipt_url,
    });
    expect(mocks.retrieve).toHaveBeenCalledWith(row.stripeSessionId,
      { expand: ["payment_intent.latest_charge"] }, expect.objectContaining({ maxNetworkRetries: 0 }));
  });

  it.each([
    "https://pay.stripe.com/receipts/payment/fixture?s=ap",
    "https://pay.stripe.com/receipts/fixture?s=ap",
  ])("preserves the exact verified provider-style receipt URL (%s)", async receipt_url => {
    const latest_charge = { ...charge, receipt_url };
    mocks.retrieve.mockResolvedValue({ ...session, payment_intent: { ...intent, latest_charge } });
    expect(await getOperatorReceipt(otp, row.id)).toMatchObject({ stripeReceiptUrl: receipt_url });
  });

  it.each([
    ["wpi-class2-water", "usd", 14900],
    ["us-class1-water", "cad", 14900],
    ["oit", "cad", 4500],
  ] as const)("keeps verified historical amounts for %s in %s", async (productKey, currency, amount) => {
    orders = [{ ...row, amountCAD: amount, productKey, currency: "cad", receiptCurrency: currency,
      stripePaymentIntentId: null, accessExpiresAt: null }];
    mocks.retrieve.mockResolvedValue({
      ...session, metadata: { product_key: productKey }, currency, amount_subtotal: amount, amount_total: amount,
      customer_details: null, customer_email: email, automatic_tax: { enabled: false },
      total_details: { amount_tax: 0, amount_discount: 0, amount_shipping: null },
      payment_intent: { ...intent, currency, amount, amount_received: amount, latest_charge: {
        ...charge, amount, currency, amount_captured: amount, receipt_number: null, receipt_url: null,
      } },
    });
    expect(await listOperatorReceipts(otp)).toMatchObject([{ amount, currency }]);
    expect(await getOperatorReceipt(otp, row.id)).toMatchObject({
      currency, subtotal: amount, total: amount, tax: 0, payerName: null, receiptNumber: "ECH-28", stripeReceiptUrl: null,
    });
  });

  it.each([
    { id: "cs_test_other" }, { status: "open" }, { livemode: true }, { payment_status: "unpaid" },
    { mode: "subscription" }, { subscription: "sub_record" }, { customer_details: { email: "other@example.test" } },
    { metadata: { ...session.metadata, type: "team_flex" } }, { metadata: { ...session.metadata, product_key: "oit" } },
    { metadata: { ...session.metadata, entitlement_type: "team" } },
    { currency: "cad" }, { amount_total: 7800 }, { amount_subtotal: 7899 }, { total_details: null },
    { total_details: { ...session.total_details, amount_shipping: 99 } },
    { total_details: { ...session.total_details, amount_tax: 567.5 } },
    { automatic_tax: { enabled: true, status: "failed" } },
    { payment_intent: null }, { payment_intent: intent.id }, { payment_intent: { ...intent, id: "pi_other" } },
    { payment_intent: { ...intent, status: "processing" } }, { payment_intent: { ...intent, amount_received: 0 } },
    { payment_intent: { ...intent, latest_charge: charge.id } },
  ])("rejects inconsistent checkout evidence #%#", async changed => {
    mocks.retrieve.mockResolvedValue({ ...session, ...changed });
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
  });

  it.each([
    { disputed: true }, { refunded: true }, { amount_refunded: 1 }, { paid: false }, { captured: false },
    { status: "failed" }, { created: 0 }, { currency: "cad" }, { payment_intent: "pi_other" }, { amount_captured: 10 },
  ])("rejects an unverified or reversed charge (%j)", async changed => {
    mocks.retrieve.mockResolvedValue({ ...session, payment_intent: { ...intent, latest_charge: { ...charge, ...changed } } });
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
  });

  it.each(["https://pay.stripe.com.invalid/receipts/payment/fixture", "http://pay.stripe.com/receipts/other",
    "https://pay.stripe.com@other.example.test/receipts/foo", "https://pay.stripe.com/receipts/../other",
    "https://pay.stripe.com/receipts/payment/fixture?next=other", "https://pay.stripe.com/receipts/payment/pi_private",
    "https://other.example.test/receipts/payment/fixture?s=ap",
    Object.assign(new URL("https://pay.stripe.com/receipts/payment/fixture?s=ap"), { username: "fixture", password: "fixture" }).href,
    "https://pay.stripe.com/receipts/payment/ignored/../fixture?s=ap",
    "https://pay.stripe.com/receipts/payment/ignored/%2e%2e/fixture?s=ap",
    "https://pay.stripe.com/receipts/payment/ignored\\..\\fixture?s=ap",
    "https://pay.stripe.com/receipts/payment/cs_private?s=ap",
    "https://pay.stripe.com/receipts/payment/pi_private?s=ap",
    "https://pay.stripe.com/receipts/payment/fixture?s=ap&next=https%3A%2F%2Fother.example.test",
    "https://pay.stripe.com/receipts/payment/fixture?s=ap&s=ap",
    "https://pay.stripe.com/receipts/payment/fixture?s=other",
    "https://pay.stripe.com/receipts/payment/fixture?s=ap#other",
    "https://pay.stripe.com/receipts/payment/fixture?s=ap#",
    "https://pay.stripe.com/receipts/payment/fixture?s=%61p",
    "https://pay.stripe.com/receipts/payment/fixture?",
    "https://pay.stripe.com/receipts/payment/fixture\n?s=ap",
    "https://pay.stripe.com:444/receipts/payment/fixture?s=ap",
  ])("suppresses non-receipt URLs and internal references (%s)", async receipt_url => {
    const latest_charge = { ...charge, receipt_url, receipt_number: "pi_private" };
    mocks.retrieve.mockResolvedValue({ ...session, payment_intent: { ...intent, latest_charge } });
    expect(await getOperatorReceipt(otp, row.id)).toMatchObject({ receiptNumber: "ECH-28", stripeReceiptUrl: null });
  });

  it("does not publish a receipt if a refund committed during the Stripe read", async () => {
    mocks.retrieve.mockImplementation(async () => { orders = [{ ...row, status: "refunded" }]; return session; });
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
  });

  it("respects a payment ledger dispute even if the purchase looks active", async () => {
    ledger = "disputed";
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject(missing);
  });

  it("redacts provider and database details on failure", async () => {
    mocks.retrieve.mockRejectedValue(new Error("private pi_operator cs_test_operator"));
    await expect(getOperatorReceipt(otp, row.id)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE", message: "Receipt information is temporarily unavailable.",
    });
    mocks.getDb.mockRejectedValue(new Error("private SQL"));
    await expect(listOperatorReceipts(otp)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE", message: "Receipt information is temporarily unavailable.",
    });
  });
});

it.skipIf(process.env.AUDIT_INTEGRATION_TEST_DB !== "1")(
  "isolates operators, receipt currencies and revocations in a disposable MySQL session", async () => {
    const url = assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL, () => false);
    const connection = await mysql.createConnection(url.toString());
    try {
      // Shadow real tables on this single connection. Closing it drops every fixture.
      for (const name of ["purchases", "purchase_email_outbox", "stripe_event_log"]) {
        const [[schema]] = await connection.query<mysql.RowDataPacket[]>("SHOW CREATE TABLE ??", [name]);
        await connection.query(schema!["Create Table"].replace(/^CREATE TABLE /, "CREATE TEMPORARY TABLE "));
      }
      const db = drizzle(connection);
      mocks.getDb.mockResolvedValue(db);
      const order = {
        id: row.id, productKey: row.productKey, productName: course, email, amountCAD: row.amountCAD,
        createdAt: row.createdAt, accessExpiresAt: row.accessExpiresAt,
        stripeSessionId: row.stripeSessionId, stripePaymentIntentId: row.stripePaymentIntentId,
      };
      await db.insert(purchases).values([
        order,
        { ...order, id: 29, stripeSessionId: "cs_test_other", email: "other@example.test" },
        { ...order, id: 30, stripeSessionId: "cs_test_historical", productKey: "oit", amountCAD: 3500 },
        { ...order, id: 31, stripeSessionId: "cs_test_legacy", productKey: "us-class1-water", amountCAD: 14900 },
        { ...order, id: 32, stripeSessionId: "cs_test_disputed", status: "disputed" },
      ]);
      await db.insert(purchaseEmailOutbox).values([
        { stripeSessionId: "cs_test_historical", payload: JSON.stringify({ paymentCurrency: "usd" }) },
        { stripeSessionId: "cs_test_legacy", payload: "invalid" },
      ]);
      expect(await listOperatorReceipts(otp)).toMatchObject([
        { id: 32, status: "disputed" }, { id: 31, currency: "cad" },
        { id: 30, currency: "usd" }, { id: 28, currency: "usd" },
      ]);
      await expect(getOperatorReceipt(otp, 29)).rejects.toMatchObject(missing);
      await expect(getOperatorReceipt(otp, 32)).rejects.toMatchObject(missing);
      expect(mocks.retrieve).not.toHaveBeenCalled();
      expect(await getOperatorReceipt(oauth, 28)).toMatchObject({ currency: "usd", total: 7677, tax: 567 });
    } finally {
      await connection.end();
    }
  },
);
