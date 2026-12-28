import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Express, Request, Response } from "express";
import Stripe from "stripe";
import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { purchaseEmailOutbox, purchases, questions, stripeEventLog, type InsertPurchase } from "../drizzle/schema";
import { getFormulaStudyLinks } from "../client/src/lib/courseNavigation";
import { otpSuccessDestination, purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { auditUSCatalogue } from "../scripts/audit-us-catalogue";
import { wastewaterVersion } from "../shared/wastewaterPaths";
import { getCourseByKey } from "../shared/courseRegistry";
import { buildPricingHref, readPricingSelection } from "../shared/funnelNavigation";
import { ALL_PRODUCTS, productCurrency, US_SHARED_WPI_PRICES } from "../shared/products";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { waterPracticeFromQuery } from "../shared/usWaterPractice";
import { US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";
import { getStateByCode, usCatalogueCourses } from "../shared/usExamRouting";
import { bankKeyToExamType, resolveEntitlementsByEmail } from "./_core/access";
import type { TrpcContext } from "./_core/context";
import { formatPurchasePaymentAmount, type PurchaseConfirmationPayload } from "./email";
import { renderPurchaseConfirmationEmail } from "./purchaseConfirmationTemplate";
import { issuePracticeReceipt, permitsPracticeAttempt } from "./practiceQuestionReceipt";
import { stripeRouter } from "./routers/stripeRouter";
import { registerStripeWebhook } from "./stripe/webhook";

const mocks = vi.hoisted(() => ({
  create: vi.fn(), retrieve: vi.fn(), intent: vi.fn(), getDb: vi.fn(),
}));
vi.mock("./stripe/stripe", async () => {
  // Real, local Stripe signature generation and verification. No API client.
  const { default: Stripe } = await import("stripe");
  return { stripe: {
    webhooks: Stripe.webhooks,
    checkout: { sessions: { create: mocks.create, retrieve: mocks.retrieve } },
    paymentIntents: { retrieve: mocks.intent },
  } };
});
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./analytics", () => ({ trackEvent: vi.fn(async () => {}), hashAnalyticsAnonymousId: vi.fn() }));
vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn(async () => true) }));
vi.mock("./abandonedCheckout", () => ({ markAbandonedCheckoutRecovered: vi.fn(async () => {}) }));

const buyer = "learner@example.test";
const secret = "whsec_local_fixture";
const origin = SITE_ORIGINS.US;
const dialect = new MySqlDialect();
const dedicated = ["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"];
const released = new Set<string>([...US_COMMERCIAL_RELEASE_KEYS, ...dedicated]);
const courses = ALL_PRODUCTS.filter(p => released.has(p.key) || p.key.startsWith("wpi-"));
const banks = courses.map(p => getCourseByKey(p.key)!.questionBankKey);

// These expectations are independent of the catalogue. In particular, a WPI
// Collection pass and its question bank have different canonical keys.
const sharedWastewater = [7900, 12900, 17900, 22900].flatMap((cents, i) => [
  { key: `wpi-class${i + 1}-wastewater`, bank: `wpi-class${i + 1}-wastewater`, cents, level: i + 1, stream: "treatment" as const },
  { key: `wpi-class${i + 1}-water-coll`, bank: `wpi-class${i + 1}-wastewater-coll`, cents, level: i + 1, stream: "collection" as const },
]);
// WPI class numbers, not state grades. Georgia Biological II, for instance,
// uses WPI III. A generic pass is still purchasable without a local match.
const sharedWastewaterCases = [
  { state: "AZ", treatment: [1, 2, 3, 4], collection: [1, 2, 3, 4] },
  { state: "AK", treatment: [1, 2, 3, 4], collection: [1, 2, 3, 4] },
  { state: "NV", treatment: [2, 3, 4], collection: [1, 2, 3, 4] },
  { state: "SC", treatment: [1, 4], collection: [1, 2, 3, 4] },
  { state: "GA", treatment: [1, 3, 4], collection: [1] },
  { state: "OR", treatment: [1, 2, 3, 4], collection: [1, 2, 3, 4] },
  { state: "VA", treatment: [1, 2, 3, 4], collection: [] },
  { state: "MS", treatment: [1, 2, 3, 4], collection: [] },
].flatMap(row => sharedWastewater.map(pass => ({
  ...pass, state: row.state, currency: "usd", matches: row[pass.stream].includes(pass.level),
})));
const texasWastewater = [
  { key: "tx-wastewater-d", cents: 7900 },
  { key: "tx-wastewater-treatment-c", cents: 12900 },
  { key: "tx-wastewater-b", cents: 17900 },
  { key: "tx-wastewater-a", cents: 22900 },
  { key: "tx-wastewater-collection-i", cents: 7900 },
  { key: "tx-wastewater-collection-ii", cents: 12900 },
  { key: "tx-wastewater-collection-iii", cents: 17900 },
].map(pass => ({ ...pass, bank: pass.key }));
const independentWater = [
  { key: "abc-water-treatment", state: "MD" },
  { key: "abc-water-treatment", state: "NH" },
  { key: "abc-water-distribution", state: "NH" },
  { key: "abc-water-distribution", state: "VA" },
].map(pass => ({ ...pass, bank: pass.key, cents: 12900, currency: "usd" }));
const wastewaterCases = [
  ...sharedWastewaterCases.filter(pass => pass.matches),
  ...["ms-wastewater-treatment", "ms-wastewater-collection"].map(key => ({
    key, bank: key, currency: "usd", cents: 7900, state: "MS",
  })),
  ...texasWastewater.map(pass => ({ ...pass, state: "TX", currency: "usd" })),
];

// Model just the Drizzle boundaries used by this route. Leave release checks,
// payment guards, transaction writers, email rendering and access logic intact.
function fixture(availableBanks: string[] = banks) {
  const orders: InsertPurchase[] = [];
  const receipts: PurchaseConfirmationPayload[] = [];
  const guards = new Map<string, Record<string, string>>();
  const inventory = availableBanks.map(bankKey => ({ bankKey, questionCount: 100 }));
  const db = {
    execute: vi.fn(async () => []),
    transaction: (work: (tx: unknown) => Promise<unknown>): Promise<unknown> => work(db),
    insert: (table: unknown) => ({
      values(row: Record<string, string>) {
        if (table === stripeEventLog) return { onDuplicateKeyUpdate: () => {
          if (!guards.has(row.stripeEventId)) guards.set(row.stripeEventId, row);
        } };
        if (table === purchases) orders.push({ status: "active", ...row } as InsertPurchase);
        else if (table === purchaseEmailOutbox) receipts.push(JSON.parse(row.payload));
        else throw new Error("Unexpected write in individual flow");
      },
    }),
    select: () => ({
      from(table: unknown) {
        return {
          innerJoin() { return this; },
          where(condition: SQL) {
            if (table === questions) return { groupBy: () => inventory };
            const { sql, params } = dialect.sqlToQuery(condition);
            const result = table === stripeEventLog ? [...guards.values()].filter(r => r.stripeEventId === params[0])
              : table === purchases ? orders.filter(row =>
                (sql.includes("stripeSessionId") ? row.stripeSessionId : row.email) === params[0]) : [];
            return Object.assign(result, {
              limit: (n: number) => Object.assign(result.slice(0, n), { for: () => result.slice(0, n) }),
            });
          },
        };
      },
    }),
  };
  mocks.getDb.mockResolvedValue(db);
  return { orders, receipts, inventory, db };
}

function caller(studentEmail: string | null = null, site: string = origin, referer?: string) {
  return stripeRouter.createCaller({
    studentEmail, user: null, res: {},
    req: { headers: { host: new URL(site).host, origin: site, referer }, protocol: "https" },
  } as TrpcContext);
}

async function checkout(productKey: string, site: string = origin, referer?: string, studyState?: string) {
  const result = await caller(null, site, referer).createCheckoutSession({ productKey, studyState });
  const params = mocks.create.mock.lastCall![0];
  const { currency, unit_amount } = params.line_items[0].price_data;
  const session = {
    id: "cs_test_us_learner", object: "checkout.session", mode: params.mode,
    metadata: params.metadata, payment_status: "paid", payment_intent: "pi_test_learner",
    amount_subtotal: unit_amount, amount_total: unit_amount, currency, customer_details: { email: buyer.toUpperCase() },
  };
  mocks.retrieve.mockResolvedValue(session);
  return { session, params, result };
}

async function deliver(session: object, signingSecret = secret, eventId = "evt_us_fixture") {
  const post = vi.fn();
  registerStripeWebhook({ post } as unknown as Express);
  const handler = post.mock.calls[0][2] as (req: Request, res: Response) => Promise<unknown>;
  const payload = JSON.stringify({ id: eventId, type: "checkout.session.completed", data: { object: session } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: signingSecret });
  const res = { statusCode: 200, status(code: number) { this.statusCode = code; return this; }, json: vi.fn(), send: vi.fn() };
  await handler({ headers: { "stripe-signature": signature }, body: Buffer.from(payload) } as unknown as Request, res as unknown as Response);
  return res.statusCode;
}

beforeEach(() => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  mocks.create.mockResolvedValue({ url: "https://checkout.example.test/session" });
  mocks.intent.mockResolvedValue({ status: "succeeded", latest_charge: { paid: true, created: 1_777_852_800 } });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("Individual passes on echelonpass.com", () => {
  it.each(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water", "tx-wastewater-d"])(
    "rechecks an active buyer before opening a second checkout for %s", async key => {
      const { orders } = fixture([key]);
      const { session } = await checkout(key);
      mocks.intent.mockResolvedValue({ status: "succeeded", latest_charge: { paid: true, created: Math.floor(Date.now() / 1000) } });
      expect(await deliver(session)).toBe(200);
      expect(orders).toHaveLength(1);
      const learner = caller(buyer);
      expect(await learner.checkAccess({ examType: key })).toMatchObject({ hasAccess: true });
      mocks.create.mockClear();
      await expect(learner.createCheckoutSession({ productKey: key, email: "other@example.test" }))
        .rejects.toMatchObject({ code: "CONFLICT" });
      expect(mocks.create).not.toHaveBeenCalled();
      const { issueSubscriptionToken } = await import("./_core/subscriptionToken");
      const accessToken = await issueSubscriptionToken({ email: buyer, examTypes: [key] });
      await expect(caller().createCheckoutSession({ productKey: key, accessToken }))
        .rejects.toMatchObject({ code: "CONFLICT" });
      expect(mocks.create).not.toHaveBeenCalled();
      // An unverified address must never disclose a purchase or block a guest.
      await expect(caller().createCheckoutSession({ productKey: key, email: buyer }))
        .resolves.toMatchObject({ url: "https://checkout.example.test/session" });
      expect(mocks.create).toHaveBeenCalledTimes(1);
      expect(orders).toHaveLength(1);
    }
  );

  // No live network, payments or sessions. Only the OTP, receipt lookup, and exam
  // data are synthetic on top of the usual isolated Stripe and database fixtures.
  it.each([
    { state: "HI", site: origin, width: 390 },
    { state: "HI", site: "https://www.echelonpass.com", width: 1280 },
    { state: "SD", site: origin, width: 390 },
    { state: "SD", site: "https://www.echelonpass.com", width: 1280 },
    { state: "AZ", site: origin, width: 390 },
    { state: "AZ", site: "https://www.echelonpass.com", width: 1280 },
    { state: "NY", site: origin, width: 390 },
    { state: "NY", site: "https://www.echelonpass.com", width: 1280 },
    { state: "MD", site: origin, width: 390 },
    { state: "MD", site: "https://www.echelonpass.com", width: 1280 },
    { state: "TX", site: origin, width: 390 },
    { state: "TX", site: "https://www.echelonpass.com", width: 1280 },
  ] as const)("keeps a $state buyer in the purchased course through personal billing on $site ($width px)", async ({site, width, state}) => {
    const { runUSBuyer, buyerJourneys } = await import("./testHelpers/usBuyerBrowser");
    const { key, cents, course, billing } = buyerJourneys[state];
    if (state === "NY") vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
    const { orders, receipts } = fixture([state === "AZ" ? "wpi-class2-wastewater-coll" : key]);
    mocks.intent.mockResolvedValue({ status: "succeeded", latest_charge: { paid: true, created: Math.floor(Date.now()/1000) } });
    let signedIn = false;
    let studyActions = 0;
    let purchase: Awaited<ReturnType<typeof checkout>> | undefined;
    await runUSBuyer(state, site, width, buyer, async (name, input) => {
      const api = caller(signedIn ? buyer : null, site);
      switch (name) {
        case "auth.me": return null;
        case "dashboardAuth.me": return signedIn ? { email: buyer } : null;
        case "stripe.getCommercialAvailability": return api.getCommercialAvailability();
        case "stripe.checkAccess": return api.checkAccess({ examType: String(input.examType) });
        case "stripe.createCheckoutSession": {
          expect(input.productKey).toBe(key);
          expect(input.studyState).toBe(state === "TX" ? undefined : state);
          purchase = await checkout(key, site, undefined, input.studyState as string | undefined);
          expect(purchase.session).toMatchObject({ currency: "usd", amount_subtotal: cents });
          return purchase.result;
        }
        case "test.checkout": {
          if (!purchase) throw new Error("Missing checkout");
          const { session, params } = purchase;
          expect(await caller(buyer, site).checkAccess({ examType: key })).toMatchObject({ hasAccess: false });
          expect(await deliver(session)).toBe(200);
          expect(await deliver(session)).toBe(200);
          expect(orders).toHaveLength(1);
          expect(receipts).toHaveLength(1);
          const receipt = renderPurchaseConfirmationEmail(receipts[0], {
            amountFormatted: formatPurchasePaymentAmount(cents, "usd"), accessLabel: "12 months",
          });
          if (state === "MD") {
            expect(receipt.text).toContain(origin + buyerJourneys.MD.guide);
            expect(await caller(buyer, site).checkAccess({ examType: "abc-water-distribution" })).toMatchObject({ hasAccess: false });
          }
          if (state === "HI" || state === "SD") {
            const other = state === "HI" ? "us-class1-water-dist" : "us-class1-water";
            for (const denied of [other, "class1-water", "class1-water-dist"]) {
              expect(await caller(buyer, site).checkAccess({ examType: denied })).toMatchObject({ hasAccess: false });
            }
          }
          expect(receipt.text).toContain(origin + billing);
          expect(receipt.html).toContain(`href="${origin}${billing.replaceAll("&", "&amp;")}"`);
          Object.assign(orders[0], { id: 41 });
          return params.success_url.replace("{CHECKOUT_SESSION_ID}", session.id);
        }
        case "stripe.verifySession": {
          const result = await api.verifySession({ sessionId: String(input.sessionId) });
          expect(result).toMatchObject({ requiresSignIn: true, email: "", unlockedExamTypes: [] });
          return result;
        }
        case "emailOtp.requestOtp":
          expect(input.email).toBe(buyer);
          return { success: true };
        case "emailOtp.verifyOtp":
          expect(input).toMatchObject({ email: buyer, code: "314159" });
          signedIn = true;
          return { valid: true, sessionKind: "verified-email", email: buyer, examTypes: [key], isManager: false };
        case "access.auditMyEntitlements": {
          expect(signedIn).toBe(true);
          const { unlockedExamTypes } = await resolveEntitlementsByEmail(buyer);
          expect(unlockedExamTypes).toEqual([key]);
          return { email: buyer, accessibleCourses: unlockedExamTypes.map(courseKey => ({courseKey})), purchasedProductKeys: unlockedExamTypes, isManager: false };
        }
        case "teamFlex.myLicences": return [];
        case "flashcard.getAllProgress": return { progress: {} };
        case "stripe.getMySubscriptionsForEmailSession": return { subscriptions: [], unlockedExamTypes: [] };
        case "stripe.operatorReceipts":
          expect(signedIn).toBe(true);
          return [{ id: 41, course, currency: "usd", amount: orders[0].amountCAD, status: "paid", createdAt: new Date() }];
        case "stripe.operatorReceipt":
          expect(signedIn).toBe(true);
          expect(input.purchaseId).toBe(41);
          return { id: 41, course, paidAt: new Date(), payerName: "Operator", payerEmail: buyer,
            receiptNumber: "TEST-41", subtotal: orders[0].amountCAD, total: orders[0].amountCAD, tax: 0, discount: 0, currency: "usd" };
        case "training.start":
        case "training.heartbeat":
        case "training.complete": return { success: true };
        case "quiz.getBankMeta": return { totalQuestions: 500, modules: ["Operations"], moduleTargets: null };
        case "nyGrade.status": return { enabled: false };
        case "wastewaterCourse.identity":
        case "wastewaterCourse.open":
        case "wastewaterCourse.practiceAnswer": {
          expect(state).toBe("NY");
          expect(signedIn).toBe(true);
          const { wastewaterCourseRouter } = await import("./routers/wastewaterCourseRouter");
          const learner = wastewaterCourseRouter.createCaller({ studentEmail: buyer, user: null,
            res: { setHeader() {} }, req: { headers: { host: "echelonpass.com" } },
          } as unknown as TrpcContext);
          if (name === "wastewaterCourse.identity") return learner.identity();
          expect(input.key).toBe("us-ww-ny-treatment");
          if (name === "wastewaterCourse.open") return learner.open(input as Parameters<typeof learner.open>[0]);
          expect(input.choice).toBe(0);
          studyActions++;
          return learner.practiceAnswer(input as Parameters<typeof learner.practiceAnswer>[0]);
        }
        case "quiz.getRandomQuestions": {
          expect(["MD", "TX", "HI", "SD"]).toContain(state);
          expect(input.bankKey).toBe(key);
          expect(signedIn).toBe(true);
          expect(await api.checkAccess({ examType: key })).toMatchObject({ hasAccess: true });
          const questions = Array.from({length: 15}, (_, i) => ({
            id: i + 1, module: "Operations", topic: "Storage", difficulty: "medium",
            question: "Synthetic water question " + (i + 1), options: ["Alpha","Bravo","Charlie","Delta"],
            correctIndex: 0, explanation: "Synthetic water explanation", isCalc: false, attemptToken: "test-" + i,
          }));
          return { questions, total: 500, locked: false, hasMore: true };
        }
        case "quiz.logAttempt":
          expect(["MD", "TX", "HI", "SD"]).toContain(state);
          expect(signedIn).toBe(true);
          expect(input).toMatchObject({ examType: key, bankKey: key, quizMode: "standard" });
          studyActions++;
          return { success: true };
        case "quiz.getModuleOverviews": return {};
        case "quiz.getMissedQuestions": return { total: 0, questionIds: [] };
        case "dashboard.bookmarkedQuestions":
        case "dashboard.lowConfidenceQuestions": return [];
        case "funnelAnalytics.track": return { success: true };
        case "exam.startMock":
          expect(input).toMatchObject({ courseKey: key, usPractice: true, studyState: "AZ" });
          expect(await api.checkAccess({ examType: key })).toMatchObject({ hasAccess: true });
          studyActions++;
          return { sessionId: "mock-1", token: "ticket-1", examType: key, preview: false, duration: 10800,
            deadline: Date.now() + 10800000, questions: Array.from({ length: 110 }, (_, i) => ({
              id: 7001 + i, module: "Operations", question: "Practice item " + (i + 1), options: ["Alpha","Bravo","Charlie","Delta"],
            })) };
        default: throw new Error("Unexpected request " + name);
      }
    });
    expect(studyActions).toBe(1);
  }, 30000);

  it.each([
    ["2026-12-25T00:00:00Z", 314],
    ["2027-01-01T06:00:00Z", 325],
  ] as const)("keeps the displayed USD offer and state through every listed checkout at %s", async (date, placements) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(date));
    // Simulate the existing release flag only in this isolated fixture.
    vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
    fixture();
    const rows = auditUSCatalogue();
    const seen = new Set<string>();
    let checked = 0;
    for (const row of rows) for (const offer of row.products) {
      const label = row.code + "/" + row.stream + "/" + offer.key;
      const { params } = await checkout(offer.key, origin, origin + offer.pass, row.code);
      const formatted = "US$" + params.line_items[0].price_data.unit_amount / 100;
      expect(formatted, label).toBe(offer.price);
      expect(params.line_items[0].price_data.currency, label).toBe("usd");
      expect(params.metadata, label).toMatchObject({ checkout_site: "US", checkout_state: row.code, product_key: offer.key });
      const cancel = new URL(params.cancel_url);
      expect(cancel.origin, label).toBe(origin);
      expect(cancel.searchParams.get("state"), label).toBe(row.code);
      expect(cancel.searchParams.get("usProduct") ?? cancel.searchParams.get("product"), label).toBe(offer.key);
      const success = new URL(params.success_url);
      expect(success.origin, label).toBe(origin);
      const course = getCourseByKey(offer.key)!;
      if (course.examFamily === "us-wpi" || course.examFamily === "western" || offer.key.startsWith("us-ww-")) {
        expect(success.searchParams.get("studyState"), label).toBe(row.code);
        // Repeat without Referer. The validated client selection alone must
        // preserve the state and can never override the billing region.
        const hidden = (await checkout(offer.key, origin, undefined, row.code)).params;
        expect(hidden.metadata.checkout_state, label).toBe(row.code);
        expect(hidden.line_items[0].price_data.currency, label).toBe("usd");
        expect(hidden.success_url, label).toBe(params.success_url);
      }
      seen.add(offer.key);
      checked++;
    }
    expect(seen.size).toBe(155);
    expect(checked).toBe(placements);
  }, 30000);

  it.each([
    { key: "us-class1-water", state: "HI", other: "us-class1-water-dist" },
    { key: "us-class1-water-dist", state: "SD", other: "us-class1-water" },
  ])("restores only the purchased $state Class I course after expiry and a second payment", async ({ key, state, other }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { orders, receipts } = fixture([key]);
    const access = () => caller(buyer).checkAccess({ examType: key });
    const firstPaid = Date.parse("2026-12-27T14:00:00Z");
    const expires = Date.parse("2027-12-27T14:00:00Z");
    const paidAgain = Date.parse("2028-02-29T15:30:00Z");
    const secondExpiry = Date.parse("2029-02-28T15:30:00Z");
    const charge = (when: number) => ({ status: "succeeded", latest_charge: { paid: true, created: when / 1000 } });
    vi.setSystemTime(firstPaid);
    const { session: first } = await checkout(key, origin, undefined, state);
    mocks.intent.mockResolvedValue(charge(firstPaid));
    expect(await deliver(first)).toBe(200);
    Object.assign(orders[0], { id: 41 });
    vi.setSystemTime(expires - 1);
    const active = await access();
    expect(active).toMatchObject({ hasAccess: true, recoveryOwner: expect.any(String) });
    // An unexpired practice receipt cannot override a lapsed paid pass.
    const owner = active.recoveryOwner!;
    const token = await issuePracticeReceipt(key, [31], owner, false);
    expect(await permitsPracticeAttempt(token, key, 31, owner, active.hasAccess)).toBe(true);
    vi.setSystemTime(expires);
    const lapsed = await access();
    expect(lapsed.hasAccess).toBe(false);
    expect(await permitsPracticeAttempt(token, key, 31, owner, lapsed.hasAccess)).toBe(false);
    expect(await deliver(first)).toBe(200);
    expect((await access()).hasAccess).toBe(false);
    expect(orders).toHaveLength(1);
    expect(receipts).toHaveLength(1);

    vi.setSystemTime(paidAgain);
    const { session } = await checkout(key, origin, undefined, state);
    const second = { ...session, id: "cs_test_us_second", payment_intent: "pi_test_second" };
    mocks.retrieve.mockResolvedValue(second);
    mocks.intent.mockResolvedValue(charge(paidAgain));
    expect(await caller(buyer).verifySession({ sessionId: second.id })).toMatchObject({
      fulfillmentPending: true, unlockedExamTypes: [],
    });
    expect((await access()).hasAccess).toBe(false);
    expect(await deliver(second, secret, "evt_us_second")).toBe(200);
    expect(await deliver(second, secret, "evt_us_second")).toBe(200);
    expect(orders).toHaveLength(2);
    expect(receipts).toHaveLength(2);
    Object.assign(orders[1], { id: 42 });
    expect(orders.map(row => row.accessExpiresAt)).toEqual([new Date(expires), new Date(secondExpiry)]);
    expect(receipts[1]).toMatchObject({ checkoutSite: "US", checkoutState: state, paymentCurrency: "usd", amountCAD: 12900 });
    expect(await caller(buyer).verifySession({ sessionId: second.id })).toMatchObject({
      purchaseCurrent: true, receiptPurchaseId: 42, checkoutState: state, unlockedExamTypes: [key],
    });
    mocks.retrieve.mockResolvedValue(first);
    expect(await caller(buyer).verifySession({ sessionId: first.id })).toMatchObject({
      purchaseCurrent: false, receiptPurchaseId: 41, unlockedExamTypes: [], accessExpiresAt: new Date(expires),
    });
    mocks.intent.mockResolvedValue(charge(firstPaid));
    expect(await deliver(first)).toBe(200);
    expect(orders).toHaveLength(2);
    expect(receipts).toHaveLength(2);
    expect(await access()).toMatchObject({ hasAccess: true, recoveryOwner: active.recoveryOwner });
    expect((await resolveEntitlementsByEmail(buyer)).unlockedExamTypes).toEqual([key]);
    for (const examType of [other, "class1-water", "class1-water-dist"]) {
      expect((await caller(buyer).checkAccess({ examType })).hasAccess).toBe(false);
    }
    vi.setSystemTime(secondExpiry);
    expect((await access()).hasAccess).toBe(false);
  });

  it("retains receipt access only for the verified buyer of an expired pass", async () => {
    const { orders } = fixture(["us-class1-water"]);
    const { session } = await checkout("us-class1-water");
    expect(await deliver(session)).toBe(200);
    Object.assign(orders[0], { id: 145, status: "expired" });
    const lookup = { sessionId: session.id };
    expect(await caller(buyer).verifySession(lookup)).toMatchObject({
      receiptPurchaseId: 145, purchaseCurrent: false, unlockedExamTypes: [],
    });
    expect(await caller("other@example.test").verifySession(lookup)).not.toHaveProperty("receiptPurchaseId");
  });

  it.each(["buyer", "course", "refund"])("withholds current access when the fulfillment record disagrees about the %s", async mismatch => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-01T00:00:00Z"));
    const { orders } = fixture(["us-class1-water"]);
    const { session } = await checkout("us-class1-water");
    expect(await deliver(session)).toBe(200);
    expect(orders).toHaveLength(1);
    if (mismatch === "buyer") orders[0].email = "different@example.test";
    if (mismatch === "course") orders[0].productKey = "us-class1-water-dist";
    if (mismatch === "refund") orders[0].refundedAt = new Date();

    const result = await caller(buyer).verifySession({ sessionId: session.id });
    expect(result).toMatchObject({ paid: true, unlockedExamTypes: [],
      fulfillmentPending: mismatch !== "refund", purchaseCurrent: mismatch === "refund" ? false : null });
    expect(result).not.toHaveProperty("receiptPurchaseId");
    if (mismatch !== "refund") expect(result.accessExpiresAt).toBeNull();
    const access = await resolveEntitlementsByEmail(buyer);
    expect(access.unlockedExamTypes).not.toContain("us-class1-water");
    expect(orders).toHaveLength(1);
  });

  it("creates every released US and shared WPI cart in USD with course-specific returns", async () => {
    fixture();
    const live = await caller().getCommercialAvailability();
    expect(live.products.map(p => p.key).sort()).toEqual(courses.map(p => p.key).sort());
    const cad = await caller(null, SITE_ORIGINS.CA).getProducts();
    expect(cad.some(p => released.has(p.key))).toBe(false);
    const us = await caller().getProducts();
    expect(us.map(p => p.key).sort()).toEqual(courses.map(p => p.key).filter(key => !["wpi-class1-water", "wpi-class1-water-dist"].includes(key)).sort());
    expect(us.every(p => "priceUSD" in p && !("priceCAD" in p))).toBe(true);
    expect(courses.filter(p => productCurrency(p) === "usd")).toHaveLength(released.size);
    expect(Object.keys(US_SHARED_WPI_PRICES)).toHaveLength(14);
    for (const product of courses) {
      if (product.key === "wpi-class1-water" || product.key === "wpi-class1-water-dist") {
        await expect(checkout(product.key)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
        continue;
      }
      const level = /^wpi-class([1-4])-/.exec(product.key)?.[1];
      const usd = level ? [7900, 12900, 17900, 22900][Number(level) - 1] : product.priceUSD;
      const { params } = await checkout(product.key);
      expect(us.find(p => p.key === product.key)).toMatchObject({ currency: "usd", priceUSD: usd });
      expect(product.examTypes).toEqual([bankKeyToExamType(getCourseByKey(product.key)!.questionBankKey)]);
      expect(params.line_items[0]).toMatchObject({
        quantity: 1, price_data: { currency: "usd", unit_amount: usd, tax_behavior: "exclusive" },
      });
      expect(params.automatic_tax).toEqual({ enabled: true });
      expect(params.adaptive_pricing).toEqual({ enabled: false });
      expect(params.after_expiration).toBeUndefined();
      expect(params.metadata).toMatchObject({ product_key: product.key, checkout_site: "US", individual_pricing: "us-usd-v1", currency: "usd" });
      expect(params.success_url).toBe(origin + "/purchase-success?session_id={CHECKOUT_SESSION_ID}");
      const cancel = new URL(params.cancel_url);
      expect(cancel.origin).toBe(origin);
      expect(cancel.searchParams.get("country")).toBe("US");
      expect(cancel.searchParams.has("province")).toBe(false);
      if (cancel.pathname === "/us/courses") expect(cancel.searchParams.get("usProduct")).toBe(product.key);
      else expect(readPricingSelection(cancel.search).requestedProductKey).toBe(product.key);
    }
  });

  it.each(dedicated)("keeps direct %s visits selected without a referrer", key => {
    const url = new URL(buildPricingHref(key), origin);
    expect(readPricingSelection(url.search).requestedProductKey).toBe(key);
    expect(url.searchParams.get("country")).toBe("US");
  });

  it("preserves only trusted state context in shared WPI cancellations and keeps Canadian buyers in Canada", async () => {
    const { receipts } = fixture();
    const key = "wpi-class1-wastewater";
    const www = "https://www.echelonpass.com";
    const target = www + "/pricing?product=" + key + "&country=US";
    const query = "/pricing?country=US&state=AZ&token=secret";
    expect((await checkout(key, www, www + query)).params.cancel_url).toBe(target + "&state=AZ");
    expect((await checkout(key, www, SITE_ORIGINS.CA + query)).params.cancel_url).toBe(target);
    const { session, params } = await checkout(key, SITE_ORIGINS.CA);
    expect(params.cancel_url).toBe(SITE_ORIGINS.CA + "/pricing?product=" + key + "&province=BC");
    expect(session.metadata.checkout_site).toBeUndefined();
    expect(await deliver(session)).toBe(200);
    const receipt = renderPurchaseConfirmationEmail(receipts[0], { amountFormatted: "CA$149", accessLabel: "12 months" });
    expect(receipt.text).toContain(SITE_ORIGINS.CA + "/wpi-class1-wastewater");
    expect(receipt.text).not.toContain(origin);
  });

  it("uses only the matching US state page or catalogue for shared passes", async () => {
    fixture();
    const key = "wpi-class2-water-coll";
    const path = "/us/states/alaska?state=TX&stream=wastewater-collection&token=private";
    const { params } = await checkout(key, origin, origin + path);
    expect(params.metadata.checkout_state).toBe("AK");
    expect(params.cancel_url).toBe(origin + "/pricing?product=" + key + "&country=US&state=AK");
    expect(JSON.stringify(params)).not.toContain("private");
    for (const referrer of [undefined, SITE_ORIGINS.CA + path, origin + "/us/courses?state=TX"]) {
      const { params } = await checkout(key, origin, referrer);
      expect(params.metadata.checkout_state).toBeUndefined();
      expect(new URL(params.cancel_url).searchParams.has("state")).toBe(false);
    }
  });

  it.each(independentWater)("keeps $state for $key with or without a referrer", async ({ key, state }) => {
    fixture([key]);
    const stream = getCourseByKey(key)!.track;
    const pass = `/us/courses?country=US&state=${state}&stream=${stream}&usProduct=${key}#course-prices`;
    for (const [referer, hint] of [[origin + pass, undefined], [undefined, state], ["https://example.test/?state=TX", state]]) {
      const { params } = await checkout(key, origin, referer, hint);
      expect(params.metadata).toMatchObject({ product_key: key, checkout_site: "US", checkout_state: state });
      expect(params.cancel_url).toBe(origin + pass);
      expect(params.success_url).toBe(origin + "/purchase-success?session_id={CHECKOUT_SESSION_ID}&studyState=" + state);
    }
  });

  it.each([
    ["abc-water-treatment", "VA" as const], ["abc-water-distribution", "MD" as const], ["abc-water-treatment", "NY" as const],
  ])("drops an unrelated state on a shared bank %s / %s", async (key, state) => {
    const { receipts } = fixture([key]);
    const { params, session } = await checkout(key, origin, origin + "/us/courses?country=US&state=" + state, state);
    expect(params.metadata.checkout_state).toBeUndefined();
    expect(params.cancel_url).not.toContain("state=");
    expect(params.success_url).not.toContain("studyState=");
    expect(await deliver({ ...session, metadata: { ...session.metadata, checkout_state: state } })).toBe(200);
    expect(receipts[0].checkoutState).toBeUndefined();
    const receipt = renderPurchaseConfirmationEmail({ ...receipts[0], checkoutState: state }, { amountFormatted: "US$129", accessLabel: "12 months" });
    expect(receipt.text).not.toMatch(/state=|lesson=/);
  });

  it.each(sharedWastewaterCases.filter(pass => !pass.matches))(
    "drops an unverified $state match without substituting a different pass for $key",
    async ({ state, key, bank, cents }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-07-01T00:00:00Z"));
      const { receipts } = fixture([bank]);
      const pricing = buildPricingHref(key, undefined, `country=US&state=${state}`);
      const { session, params } = await checkout(key, origin, origin + pricing);
      expect(params.metadata.checkout_state).toBeUndefined();
      expect(params.cancel_url).toBe(origin + "/pricing?product=" + key + "&country=US");
      expect(session).toMatchObject({ amount_subtotal: cents, currency: "usd", metadata: { product_key: key } });
      // A stale state on an existing session must also be rechecked during
      // fulfilment and return to study, independently of checkout creation.
      const stale = { ...session, metadata: { ...session.metadata, checkout_state: state } };
      mocks.retrieve.mockResolvedValue(stale);
      expect(await deliver(stale)).toBe(200);
      const verified = await caller(buyer).verifySession({ sessionId: session.id });
      expect(verified.unlockedExamTypes).toEqual([key]);
      expect(verified.checkoutState).toBeUndefined();
      expect(receipts).toHaveLength(1);
      expect(receipts[0].checkoutState).toBeUndefined();
      const receipt = renderPurchaseConfirmationEmail(receipts[0], {
        amountFormatted: formatPurchasePaymentAmount(cents, "usd"), accessLabel: "12 months",
      });
      expect(receipt.text).toContain(origin + getCourseByKey(key)!.quizPath + "?country=US");
      expect(receipt.text).not.toContain("state=");
      expect(receipt.html).not.toContain("state=");
    },
  );

  it.each([
    { key: "tx-water-a", state: "TX", bank: "tx-water-a", currency: "usd", cents: 22900 },
    { key: "us-class1-water", state: "", bank: "us-class1-water", currency: "usd", cents: 12900 },
    { key: "us-texas-class-d-water", state: "TX", bank: "us-texas-class-d-water", currency: "usd", cents: 12900 },
    ...independentWater,
    ...wastewaterCases,
  ])("grants $key ($state) only on signed fulfilment and returns the verified learner to the US course", async ({ key, state, bank, currency, cents }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-01T00:00:00Z"));
    const course = getCourseByKey(key)!;
    expect(course).toMatchObject({ productKey: key, questionBankKey: bank, isActive: true });
    expect(bankKeyToExamType(bank)).toBe(key);
    const { orders, receipts } = fixture([bank]);
    expect((await caller().getCommercialAvailability()).products.map(p => p.key)).toEqual([key]);
    const pricing = buildPricingHref(key, undefined, `country=US&state=${state}`);
    const { session, params } = await checkout(key, origin, origin + pricing);
    expect(session).toMatchObject({ amount_subtotal: cents, currency });
    expect(params.metadata.checkout_state).toBe(state || undefined);
    if (state) {
      expect(usCatalogueCourses(getStateByCode(state), course.track)).toContainEqual(course);
      const cancel = new URL(params.cancel_url);
      expect(cancel.searchParams.get("state")).toBe(state);
      expect(cancel.searchParams.get("usProduct") ?? cancel.searchParams.get("product")).toBe(key);
    }
    // A receipt URL alone cannot issue access, even to the right email.
    const lookup = { sessionId: session.id };
    const pending = await caller(buyer).verifySession(lookup);
    expect(pending).toMatchObject({ paid: true, fulfillmentPending: true, unlockedExamTypes: [] });
    expect(pending.checkoutState).toBeUndefined();
    expect(orders).toHaveLength(0);
    expect(await deliver(session)).toBe(200);
    expect(await deliver(session)).toBe(200);
    expect(orders).toHaveLength(1);
    expect(receipts).toHaveLength(1);
    const expiry = new Date(1_777_852_800_000);
    expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
    expect(orders[0]).toMatchObject({ email: buyer, productKey: key, amountCAD: cents, accessExpiresAt: expiry });
    expect(orders[0]).not.toHaveProperty("checkoutSite");
    expect(orders[0]).not.toHaveProperty("checkoutState");
    expect(receipts[0].checkoutState).toBe(state || undefined);
    expect(receipts[0]).toMatchObject({ email: buyer, paymentCurrency: currency, amountCAD: cents, checkoutSite: "US" });
    expect(await caller().verifySession(lookup)).toMatchObject({ requiresSignIn: true, email: "", unlockedExamTypes: [] });
    const other = await caller("other@example.test").verifySession(lookup);
    expect(other).toMatchObject({ requiresSignIn: true, email: "", unlockedExamTypes: [] });
    expect(other.checkoutState).toBeUndefined();
    const confirmed = await caller(buyer).verifySession(lookup);
    expect(confirmed.checkoutState).toBe(state || undefined);
    expect(confirmed).toMatchObject({
      purchaseCurrent: true, fulfillmentPending: false, unlockedExamTypes: [key], accessExpiresAt: expiry,
    });
    if (state) {
      const navigation = purchasedCourseNavigation(confirmed.productKey, new URL(origin).host, confirmed.checkoutState);
      expect(navigation?.links.map(link => otpSuccessDestination(link.path, false))).toEqual([
        course.quizPath + "?country=US&state=" + state,
        course.mockExamPath + "?country=US&state=" + state,
      ]);
    }
    expect((await resolveEntitlementsByEmail(buyer)).unlockedExamTypes).toEqual([key]);
    const access = { examType: bankKeyToExamType(bank) };
    expect(await caller(buyer).checkAccess(access)).toMatchObject({ hasAccess: true, isOwner: false });
    expect(await caller().checkAccess({ ...access, email: buyer })).toMatchObject({ hasAccess: false });
    expect((await resolveEntitlementsByEmail("other@example.test")).unlockedExamTypes).toEqual([]);
    const receipt = renderPurchaseConfirmationEmail(receipts[0], {
      amountFormatted: formatPurchasePaymentAmount(receipts[0].amountCAD, receipts[0].paymentCurrency),
      accessLabel: expiry.toISOString(),
    });
    for (const message of [receipt.text, receipt.html]) {
      expect(message).toContain(`${currency === "cad" ? "CA" : "US"}$${(cents / 100).toFixed(2)}`);
      expect(message).toContain(origin + "/account");
      expect(message).toContain(origin + course.quizPath + (key.startsWith("wpi-") ? "?country=US" : ""));
      expect(message).toContain(origin + course.mockExamPath);
      expect(message).not.toContain(SITE_ORIGINS.CA + "/account");
    }
    if (independentWater.some(pass => pass.key === key)) {
      const lesson = new URL(receipt.text.match(/^.+: (https:\/\/echelonpass\.com\/us\/courses\?\S+)/m)![1]);
      expect(waterPracticeFromQuery(lesson.searchParams)).toMatchObject({ state, stream: course.track, courseKey: key });
      expect(receipt.html).toContain(lesson.href.replaceAll("&", "&amp;"));
    }
    // Formula sheets can serve more than one course. Follow the receipt link
    // through the same resolver as the sheet's practice and mock buttons.
    if (course.formulaPath) {
      const formula = new URL(receipt.text.match(/^Formula sheet: (\S+)/m)![1]);
      expect(formula.pathname).toBe(course.formulaPath);
      expect(receipt.html).toContain(formula.href.replaceAll("&", "&amp;"));
      const links = getFormulaStudyLinks(formula.pathname, formula.search);
      expect(links.course?.courseKey).toBe(key);
      expect(new URL(links.practiceHref, origin).pathname).toBe(course.quizPath);
      expect(new URL(links.mockHref, origin).pathname).toBe(course.mockExamPath);
      for (const href of [links.practiceHref, links.mockHref]) {
        const params = new URL(href, origin).searchParams;
        expect(params.get("country")).toBe("US");
        expect(params.get("state")).toBe(state || null);
      }
    }
    // Ignore the common logo asset. Every clickable return link is US-local.
    for (const [, href] of receipt.html.matchAll(/href="([^"]+)"/g)) {
      const url = new URL(href.replaceAll("&amp;", "&"));
      expect(url.origin).toBe(origin);
      if (url.pathname !== "/account") {
        expect(url.searchParams.get("country")).toBe("US");
        expect(url.searchParams.get("state")).toBe(state || null);
        expect(receipt.text).toContain(url.href);
      }
    }
    vi.setSystemTime(expiry);
    // A delayed repeat delivery must neither renew the pass nor enqueue a receipt.
    expect(await deliver(session)).toBe(200);
    expect(orders).toHaveLength(1);
    expect(receipts).toHaveLength(1);
    expect((await resolveEntitlementsByEmail(buyer)).unlockedExamTypes).toEqual([]);
    const expired = await caller(buyer).verifySession(lookup);
    expect(expired).toMatchObject({ purchaseCurrent: false, unlockedExamTypes: [] });
    expect(expired.checkoutState).toBeUndefined();
    expect(await caller(buyer).checkAccess(access)).toMatchObject({ hasAccess: false });
  });

  it.each([
    { site: SITE_ORIGINS.CA, key: "wpi-class1-water", subtotal: 14900, discount: 0, tax: 1937, total: 16837 },
    { site: SITE_ORIGINS.CA, key: "wpi-class1-water", subtotal: 14900, discount: 1490, tax: 1743, total: 15153 },
    { site: SITE_ORIGINS.US, key: "us-class1-water", subtotal: 12900, discount: 0, tax: 1677, total: 14577 },
    { site: SITE_ORIGINS.US, key: "us-class1-water", subtotal: 12900, discount: 12900, tax: 0, total: 0 },
  ])("records the actual tax-added or discounted total for $key on $site ($total cents)", async ({ site, key, subtotal, discount, tax, total }) => {
    const { orders, receipts } = fixture();
    const { session, params } = await checkout(key, site);
    expect(params.automatic_tax).toEqual({ enabled: true });
    const paid = { ...session, amount_subtotal: subtotal, amount_total: total,
      automatic_tax: { enabled: true, status: "complete" },
      total_details: { amount_discount: discount, amount_tax: tax, amount_shipping: 0 } };
    expect(await deliver(paid)).toBe(200);
    expect(await deliver(paid)).toBe(200);
    expect(orders).toHaveLength(1);
    expect(receipts).toHaveLength(1);
    expect(orders[0]).toMatchObject({ productKey: key, amountCAD: total, status: "active" });
    expect(receipts[0]).toMatchObject({ productKey: key, amountCAD: total, paymentCurrency: session.currency });
    mocks.retrieve.mockResolvedValue(paid);
    expect(await caller(buyer, site).verifySession({ sessionId: session.id })).toMatchObject({ purchaseCurrent: true, fulfillmentPending: false });
  });

  it("blocks each wastewater pass if only its own bank falls short, even with all sibling banks ready", async () => {
    const { inventory } = fixture();
    for (const { key, bank } of [...sharedWastewater, ...texasWastewater]) {
      const target = inventory.find(row => row.bankKey === bank)!;
      target.questionCount = 99;
      await expect(caller().createCheckoutSession({ productKey: key })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      target.questionCount = 100;
    }
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects orders below the live inventory threshold and orders with unavailable payment storage before Stripe", async () => {
    const { inventory, db } = fixture();
    const productKey = "tx-water-a";
    inventory.find(row => row.bankKey === productKey)!.questionCount = 99;
    await expect(caller().createCheckoutSession({ productKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    const unavailable = fixture();
    unavailable.db.execute.mockRejectedValueOnce(new Error("missing table"));
    await expect(caller().createCheckoutSession({ productKey })).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(db.execute).toHaveBeenCalledTimes(3);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("honours an existing US-site CAD cart without reclassifying the payment or access", async () => {
    const { orders, receipts } = fixture();
    const { session } = await checkout("wpi-class2-water-coll");
    const legacy = { ...session, currency: "cad", amount_subtotal: 19900, amount_total: 19900,
      metadata: { ...session.metadata, currency: "cad", individual_pricing: undefined } };
    expect(await deliver(legacy)).toBe(200);
    expect(orders).toHaveLength(1);
    expect(receipts[0]).toMatchObject({ productKey: "wpi-class2-water-coll", checkoutSite: "US", paymentCurrency: "cad", amountCAD: 19900 });
    mocks.retrieve.mockResolvedValue(legacy);
    expect(await caller(buyer).verifySession({ sessionId: session.id })).toMatchObject({
      purchaseCurrent: true, unlockedExamTypes: ["wpi-class2-water-coll"],
    });
  });

  it("does not grant on an unsigned, pending, underpriced, or legacy-priced new US order", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { orders, receipts } = fixture();
    const { session } = await checkout("wpi-class1-wastewater");
    expect(await deliver(session, "whsec_wrong")).toBe(400);
    expect(await deliver({ ...session, payment_status: "unpaid" })).toBe(200);
    expect(await deliver({ ...session, amount_subtotal: 1 })).toBe(503);
    expect(await deliver({ ...session, currency: "cad", metadata: { ...session.metadata, currency: "cad" }, amount_subtotal: 14900, amount_total: 14900 })).toBe(503);
    expect(await deliver({ ...session, metadata: { ...session.metadata, checkout_site: undefined } })).toBe(503);
    expect(await deliver({ ...session, metadata: { ...session.metadata, individual_pricing: "unknown" } })).toBe(503);
    expect(await deliver({ ...session, currency: "usd", amount_subtotal: 10900, amount_total: 10900 })).toBe(503);
    const dedicated = await checkout("us-class1-water");
    expect(await deliver({ ...dedicated.session, currency: "cad", amount_subtotal: 14900, amount_total: 14900 })).toBe(503);
    expect(orders).toHaveLength(0);
    expect(receipts).toHaveLength(0);
    expect(mocks.intent).not.toHaveBeenCalled();
  });
});
