import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Express, Request, Response } from "express";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { otpSuccessDestination, purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { productAnalyticsEvents, purchaseEmailOutbox, purchases } from "../drizzle/schema";
import { getProductByKey } from "../shared/products";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { wastewaterPassHref, wastewaterPaths, wastewaterVersion } from "../shared/wastewaterPaths";
import type { TrpcContext } from "./_core/context";
import { assertAuditIntegrationDatabaseTarget } from "./auditIntegrationGuard";
import { deliverPurchaseEmails } from "./purchaseEmailOutbox";
import { stripeRouter } from "./routers/stripeRouter";
import { wastewaterCourseRouter } from "./routers/wastewaterCourseRouter";
import type { Database } from "./stripe/eventLedger";
import { registerStripeWebhook } from "./stripe/webhook";

// Use the audit CI job's disposable MySQL. Only the external transports and
// connection provider are replaced. No live credentials, API clients or SMTP sockets.
const enabled = process.env.AUDIT_INTEGRATION_TEST_DB === "1";
const url = process.env.DATABASE_URL;
if (enabled) {
  assertAuditIntegrationDatabaseTarget(url, target =>
    target.pathname === "/echelon_ci" && target.username === "ww_pass_test" && target.port === "3306");
}

const mocks = vi.hoisted(() => ({
  db: vi.fn(), create: vi.fn(), session: vi.fn(), intent: vi.fn(), mail: vi.fn(), tutor: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: mocks.db }));
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn(async () => true) }));
vi.mock("./analytics", async original => ({
  ...await original<typeof import("./analytics")>(), trackEvent: vi.fn(async () => {}),
}));
vi.mock("./courseTutorLLM", () => ({ invokeCourseTutorLLM: mocks.tutor }));
vi.mock("./abandonedCheckout", () => ({ markAbandonedCheckoutRecovered: vi.fn(async () => {}) }));
vi.mock("./stripe/stripe", async () => {
  const { default: SDK } = await import("stripe");
  return { stripe: {
    webhooks: SDK.webhooks,
    checkout: { sessions: { create: mocks.create, retrieve: mocks.session } },
    paymentIntents: { retrieve: mocks.intent },
  } };
});
vi.mock("nodemailer", () => ({ default: {
  createTransport: () => ({ sendMail: mocks.mail }),
  createTestAccount: async () => ({ user: "receipt@example.test", pass: "fixture" }),
  getTestMessageUrl: () => undefined,
} }));

const origin = SITE_ORIGINS.US;
const secret = "whsec_local_wastewater_fixture";
const paid = Date.parse("2028-02-29T12:34:56Z");
const expiry = new Date("2029-02-28T12:34:56Z");
let connection: mysql.Pool | undefined;
let db: Database;

beforeEach(async () => {
  // The tutor quota requires a dedicated connection from the pool. Keep every
  // operation on the same session so these temporary tables shadow the real
  // schema, complete with unique indexes and defaults, until the pool closes.
  connection = mysql.createPool({ uri: url!, connectionLimit: 1 });
  for (const table of ["purchases", "purchase_email_outbox", "stripe_event_log", "product_analytics_events"]) {
    const [[row]] = await connection.query<mysql.RowDataPacket[]>("SHOW CREATE TABLE ??", [table]);
    await connection.query(row!["Create Table"].replace(/^CREATE TABLE /, "CREATE TEMPORARY TABLE "));
  }
  db = drizzle(connection);
  mocks.db.mockResolvedValue(db);
  mocks.create.mockResolvedValue({ url: "https://checkout.example.test/session" });
  mocks.tutor.mockResolvedValue({ status: "completed", text: "Synthetic tutor explanation" });
  mocks.intent.mockResolvedValue({ status: "succeeded", latest_charge: { paid: true, created: paid / 1000 } });
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.stubEnv("JWT_SECRET", "synthetic-wastewater-test-signing-secret");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(paid + 60_000);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  await connection?.end();
  connection = undefined;
});

function learner(studentEmail: string | null, referer?: string, user: { id: number; email: null } | null = null) {
  const ctx = {
    studentEmail, user, res: { setHeader: vi.fn() },
    req: { headers: { host: new URL(origin).host, origin, referer }, protocol: "https" },
  } as unknown as TrpcContext;
  return { stripe: stripeRouter.createCaller(ctx), course: wastewaterCourseRouter.createCaller(ctx) };
}

async function deliver(session: { id: string; [key: string]: unknown }, signingSecret = secret) {
  const post = vi.fn();
  registerStripeWebhook({ post } as unknown as Express);
  const handler = post.mock.calls[0]![2] as (req: Request, res: Response) => Promise<unknown>;
  const payload = JSON.stringify({
    id: "evt_" + session.id, type: "checkout.session.completed", data: { object: session },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: signingSecret });
  const res = {
    statusCode: 200, status(code: number) { this.statusCode = code; return this; }, json: vi.fn(), send: vi.fn(),
  };
  await handler({ headers: { "stripe-signature": signature }, body: Buffer.from(payload) } as unknown as Request,
    res as unknown as Response);
  return res.statusCode;
}

describe.skipIf(!enabled)("US wastewater individual study passes", () => {
  it.each([
    { stream: "treatment", count: 13, other: "collection", distinct: 572 },
    { stream: "collection", count: 22, other: "treatment", distinct: 617 },
  ] as const)("takes a New York $stream learner from checkout to all $count editions and expiry", async ({ stream, count, other, distinct }) => {
    const productKey = "us-ww-" + stream;
    const buyer = productKey + "@example.test";
    const referer = origin + wastewaterPassHref(stream, "NY");
    const { stripe, course } = learner(buyer, referer);
    const guest = learner(null, referer);
    const { owner } = await course.identity();
    const ny = { owner, version: wastewaterVersion, key: "us-ww-ny-" + stream } as const;

    vi.stubEnv("US_WASTEWATER_RELEASE", "ww-2026-12-v2");
    await expect(guest.stripe.createCheckoutSession({ productKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.create).not.toHaveBeenCalled();
    vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
    const availableProducts = await guest.stripe.getCommercialAvailability();
    expect(availableProducts.products).toContainEqual({ key: productKey, questionCount: distinct });
    await expect(guest.stripe.createCheckoutSession({ productKey: ny.key })).rejects.toThrow();
    await expect(learner("stale@example.test", referer, { id: 2, email: null }).stripe.createCheckoutSession({ productKey }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    // Exercise both same-origin referral and explicit selection without a Referer.
    const tags = stream === "treatment"
      ? { utmSource: "google", utmMedium: "cpc", utmCampaign: "ny_ww_treatment" }
      : { utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ny_ww_collection" };
    if (stream === "treatment") await guest.stripe.createCheckoutSession({ productKey, ...tags });
    else await learner(null).stripe.createCheckoutSession({ productKey, studyState: "NY", ...tags });
    expect(mocks.create).toHaveBeenCalledOnce();
    const params = mocks.create.mock.lastCall![0];
    expect(params).toMatchObject({
      mode: "payment", automatic_tax: { enabled: true },
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 7900, tax_behavior: "exclusive" } }],
      metadata: {
        product_key: productKey, checkout_site: "US", checkout_state: "NY",
        utm_source: tags.utmSource, utm_medium: tags.utmMedium, utm_campaign: tags.utmCampaign,
        entitlement_type: "individual_exam_pass", individual_access_policy: "individual-exam-pass-12-month-v1",
      },
    });
    expect(params.success_url).toBe(origin + "/purchase-success?session_id={CHECKOUT_SESSION_ID}&studyState=NY");
    const cancel = new URL(params.cancel_url);
    expect(cancel.origin).toBe(origin);
    expect(cancel.searchParams.get("state")).toBe("NY");
    expect(cancel.searchParams.get("usProduct")).toBe(productKey);

    // Synthetic tax for one pass exercises the actual paid total without
    // inferring a tax rate from the learner's study state.
    const tax = stream === "collection" ? 632 : 0;
    const session = {
      id: "cs_test_ww_" + stream, object: "checkout.session", mode: params.mode, metadata: params.metadata,
      payment_intent: "pi_test_ww_" + stream, payment_status: "paid", currency: "usd",
      amount_subtotal: 7900, amount_total: 7900 + tax, customer_details: { email: buyer.toUpperCase() },
      automatic_tax: { enabled: true, status: "complete" },
      total_details: { amount_discount: 0, amount_tax: tax, amount_shipping: 0 },
    };
    mocks.session.mockResolvedValue(session);
    const lookup = { sessionId: session.id };
    expect(await stripe.verifySession(lookup)).toMatchObject({ fulfillmentPending: true, unlockedExamTypes: [] });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await deliver(session, "whsec_wrong")).toBe(400);
      expect(await deliver({ ...session, currency: "cad" })).toBe(503);
      expect(await deliver({ ...session, amount_subtotal: 1, amount_total: 1 })).toBe(503);
    } finally {
      errors.mockRestore();
    }
    expect(await deliver({ ...session, payment_status: "unpaid" })).toBe(200);
    expect(mocks.intent).not.toHaveBeenCalled();
    await expect(course.open(ny)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.select().from(purchaseEmailOutbox)).toHaveLength(0);
    expect(await stripe.operatorReceipts()).toEqual([]);

    expect(await deliver(session)).toBe(200);
    expect(await deliver(session)).toBe(200);
    const confirmed = await stripe.verifySession(lookup);
    expect(confirmed).toMatchObject({
      productKey, checkoutState: "NY", purchaseCurrent: true, unlockedExamTypes: [productKey], accessExpiresAt: expiry,
    });
    await expect(stripe.createCheckoutSession({ productKey })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.create).toHaveBeenCalledOnce();
    const outsider = learner("other@example.test", referer);
    expect(await outsider.stripe.verifySession(lookup)).toMatchObject({ requiresSignIn: true, email: "", unlockedExamTypes: [] });
    await expect(outsider.course.open({ ...ny, ...await outsider.course.identity() })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(course.open({ ...ny, key: "us-ww-ny-" + other })).rejects.toMatchObject({ code: "FORBIDDEN" });

    const expectedPath = "/us/wastewater/" + stream;
    const navigation = purchasedCourseNavigation(productKey, new URL(origin).host, confirmed.checkoutState);
    const tabs = navigation?.links.map(({ path }) => {
      const resume = new URL(otpSuccessDestination(path, false), origin);
      expect(resume.pathname).toBe(expectedPath);
      expect(resume.searchParams.get("state")).toBe("NY");
      return resume.searchParams.get("tab");
    });
    expect(tabs).toEqual(["practice", "mock"]);

    const queued = await db.select().from(purchaseEmailOutbox);
    expect(queued).toHaveLength(1);
    const available = queued[0]!.availableAt;
    expect(await deliverPurchaseEmails(db, undefined, available, session.id)).toEqual({ sent: 1 });
    expect(mocks.mail).toHaveBeenCalledOnce();
    const receipt = mocks.mail.mock.calls[0]![0];
    expect(receipt.to).toBe(buyer);
    for (const body of [receipt.html, receipt.text]) {
      expect(body).toContain(tax ? "US$85.32" : "US$79.00");
      expect(body).toContain(origin + "/account");
      expect(body).toContain("February 28, 2029 at 12:34:56 UTC");
      expect(body).not.toContain("/admin/");
    }
    const links = (receipt.text as string).split(/\s+/).filter(part => part.startsWith(origin + expectedPath));
    const receiptTabs = links.map(href => {
      const link = new URL(href);
      expect(link.searchParams.get("state")).toBe("NY");
      expect(receipt.html).toContain(link.href.replaceAll("&", "&amp;"));
      return link.searchParams.get("tab");
    });
    expect(new Set(receiptTabs)).toEqual(new Set(["practice", "mock", "flashcards", "notes"]));

    // My Account must reconcile the single fulfilled order with the paid charge,
    // even after the outbox has delivered and the signed webhook was replayed.
    const orders = await stripe.operatorReceipts();
    const title = getProductByKey(productKey)!.name;
    expect(orders).toEqual([{
      id: expect.any(Number), course: title, createdAt: expect.any(Date),
      status: "paid", amount: session.amount_total, currency: "usd",
    }]);
    const purchaseId = orders[0]!.id;
    expect(confirmed).toMatchObject({ receiptPurchaseId: purchaseId });
    const readsBeforeDenial = mocks.session.mock.calls.length;
    expect(await outsider.stripe.operatorReceipts()).toEqual([]);
    await expect(outsider.stripe.operatorReceipt({ purchaseId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(guest.stripe.operatorReceipt({ purchaseId })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.session).toHaveBeenCalledTimes(readsBeforeDenial);

    async function expectPaidReceipt() {
      // Only the receipt download expands the intent and charge. Other reads
      // continue to return the same unexpanded session used for checkout.
      const amount = session.amount_total;
      mocks.session.mockResolvedValueOnce({
        ...session, status: "complete", livemode: false,
        payment_intent: {
          id: session.payment_intent, status: "succeeded", livemode: false,
          currency: "usd", amount, amount_received: amount,
          latest_charge: {
            id: "ch_test_ww_" + stream, payment_intent: session.payment_intent, created: paid / 1000,
            status: "succeeded", livemode: false, paid: true, captured: true, currency: "usd",
            amount, amount_captured: amount, refunded: false, amount_refunded: 0, disputed: false,
            receipt_number: "WW-1234", receipt_url: null,
          },
        },
      });
      expect(await stripe.operatorReceipt({ purchaseId })).toEqual({
        id: purchaseId, course: title, payerEmail: buyer, payerName: null, paidAt: new Date(paid),
        receiptNumber: "WW-1234", stripeReceiptUrl: null,
        subtotal: 7900, discount: 0, tax, total: 7900 + tax, currency: "usd",
      });
      expect(mocks.session).toHaveBeenLastCalledWith(session.id,
        { expand: ["payment_intent.latest_charge"] }, expect.objectContaining({ maxNetworkRetries: 0 }));
    }
    await expectPaidReceipt();

    // A paused sale does not revoke an existing purchase. New York opens first.
    vi.stubEnv("US_WASTEWATER_RELEASE", "");
    const book = await course.open(ny);
    expect(book.suite.key).toBe(ny.key);
    const question = book.practice[0]!;
    const answer = await course.practiceAnswer({ ...ny, id: question.id, choice: 0 });
    expect(answer.id).toBe(question.id);
    const messages = [{ role: "user" as const, content: "Explain my answer." }];
    const practice = { kind: "practice" as const, id: question.id, feedback: answer.tutorReceipt };
    await expect(course.tutor({ ...ny, reference: practice, messages })).resolves.toMatchObject({ reply: "Synthetic tutor explanation" });
    const packet = await course.start(ny);
    expect(packet.items).toHaveLength(100);
    await expect(course.resume({ ...ny, ticket: packet.ticket })).resolves.toMatchObject({ items: packet.items });
    const reference = { kind: "review" as const, id: packet.items[0]!.id, receipt: packet.ticket };
    await expect(course.tutor({ ...ny, reference, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const report = await course.finish({ ...ny, ticket: packet.ticket, answers: packet.items.map(() => null) });
    if (report.status !== "submitted") throw new Error("Paid attempt was not graded");
    expect(report).toMatchObject({ correct: 0, total: 100, unanswered: 100, passed: false });
    expect(await course.review({ ...ny, ticket: report.ticket })).toEqual(report);
    const review = { ...reference, receipt: report.ticket };
    await expect(course.tutor({ ...ny, reference: review, messages })).resolves.toMatchObject({ reply: "Synthetic tutor explanation" });
    expect(mocks.tutor).toHaveBeenCalledTimes(2);
    for (const [request] of mocks.tutor.mock.calls) {
      expect(request.systemPrompt).toContain("New York");
      expect(JSON.stringify(request)).not.toContain(buyer);
    }
    const events = await db.select().from(productAnalyticsEvents);
    expect(events).toHaveLength(2);
    for (const event of events) {
      expect(event).toMatchObject({ eventName: "ai_tutor_message", productKey, examType: productKey });
      expect(JSON.parse(event.metadata!)).toMatchObject({ edition: ny.key, freePreview: false, reserved: false });
    }
    const prompts = new Set(book.practice.map(q => q.stem));
    const others = wastewaterPaths.filter(p => p.stream === stream && p.code !== "NY");
    expect(new Set(others.map(p => p.code)).size).toBe(count - 1);
    for (const { key } of others) {
      const edition = await course.open({ ...ny, key });
      expect(edition.suite.key).toBe(key);
      expect(edition.practice.length).toBeGreaterThanOrEqual(100);
      edition.practice.forEach(q => prompts.add(q.stem));
    }
    expect(prompts.size).toBe(distinct);

    // A billing hold must block existing receipts and proofs immediately.
    const order = eq(purchases.stripeSessionId, session.id);
    await db.update(purchases).set({ status: "disputed" }).where(order);
    const readsBeforeHold = mocks.session.mock.calls.length;
    expect(await stripe.operatorReceipts()).toEqual([{ ...orders[0], status: "disputed" }]);
    await expect(stripe.operatorReceipt({ purchaseId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.session).toHaveBeenCalledTimes(readsBeforeHold);
    await expect(course.review({ ...ny, ticket: report.ticket })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(course.tutor({ ...ny, reference: review, messages })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(course.tutor({ ...ny, reference: practice, messages })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.tutor).toHaveBeenCalledTimes(2);
    await db.update(purchases).set({ status: "active" }).where(order);
    expect(await course.review({ ...ny, ticket: report.ticket })).toEqual(report);

    vi.setSystemTime(expiry);
    expect(await deliver(session)).toBe(200);
    expect(await stripe.verifySession(lookup)).toMatchObject({ purchaseCurrent: false, unlockedExamTypes: [] });
    await expect(course.open(ny)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(course.resume({ ...ny, ticket: packet.ticket })).rejects.toMatchObject({ code: "FORBIDDEN" });
    // A lapsed course does not invalidate proof of the original payment.
    expect(await stripe.operatorReceipts()).toEqual(orders);
    await expectPaidReceipt();
    expect(await db.select().from(purchases)).toMatchObject([{ email: buyer, productKey, amountCAD: session.amount_total, accessExpiresAt: expiry }]);
    expect(await db.select().from(purchaseEmailOutbox)).toMatchObject([{ attempts: 1, status: "sent" }]);
    expect(await deliverPurchaseEmails(db, undefined, available, session.id)).toEqual({ sent: 0 });
  }, 20_000);
});
