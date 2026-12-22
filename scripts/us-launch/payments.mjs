// Protected project only. Stripe reads finish before the MySQL snapshot starts.
// Never print a Stripe object, a database row, a connection error or an identifier.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveCourseKey } from "../../shared/courseRegistry.ts";
import { individualCheckoutState } from "../../shared/funnelNavigation.ts";
import {
  getIndividualExamPassExpiry,
  INDIVIDUAL_EXAM_PASS_ENTITLEMENT_TYPE,
  usesTwelveMonthIndividualExamPassPolicy,
} from "../../server/stripe/individualExamPass.ts";
import { US_INDIVIDUAL_PRICING } from "../../server/stripe/individualPricing.ts";
import {
  flexAccessActive,
  flexOnboardingOpen,
  validFlexEmail,
  validFlexUserId,
} from "../../server/teams/flexEligibility.ts";
import { requireActiveTarget } from "./private-audit.mjs";

const completed = "checkout.session.completed";
const delayed = "checkout.session.async_payment_succeeded";
const idOf = value => (typeof value === "string" ? value : value?.id);
const hash = email =>
  createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

// Read the page envelope explicitly. A stream that stops after a partial
// response is not proof of complete event coverage.
async function* checkoutEvents(stripe, type, since, until) {
  let cursor;
  for (;;) {
    const page = await stripe.events.list({
      type,
      created: { gte: since, lt: until },
      limit: 100,
      ...(cursor ? { starting_after: cursor } : {}),
    });
    assert(Array.isArray(page.data) && page.data.length <= 100);
    assert(typeof page.has_more === "boolean");
    assert(page.data.length > 0 || (!cursor && !page.has_more));
    yield* page.data;
    if (!page.has_more) return;
    cursor = page.data.at(-1).id;
  }
}

// Stripe can emit both a completion and a later success for the same session.
// Count outstanding deliveries per event, but check access once per paid session.
export async function paymentWindow(stripe, until) {
  const since = until - 29 * 86400; // stay inside Stripe's 30-day event retention
  assert(Number.isSafeInteger(until) && since > 0);
  const events = new Set(),
    orders = new Map(),
    intents = new Set(),
    flexOrders = new Set();
  let outstandingEvents = 0,
    otherPaid = 0;
  for (const type of [completed, delayed]) {
    for await (const event of checkoutEvents(stripe, type, since, until)) {
      const s = event.data.object;
      assert(
        event.type === type && event.livemode === true && s.livemode === true
      );
      assert(
        typeof event.id === "string" &&
          event.id &&
          !events.has(event.id) &&
          events.size < 2000
      );
      assert(
        Number.isSafeInteger(event.created) &&
          event.created >= since &&
          event.created < until &&
          Number.isSafeInteger(event.pending_webhooks) &&
          event.pending_webhooks >= 0
      );
      events.add(event.id);
      if (event.pending_webhooks > 0) outstandingEvents++;
      if (s.payment_status !== "paid") {
        assert(
          type === completed &&
            ["unpaid", "no_payment_required"].includes(s.payment_status)
        );
        continue;
      }
      const m = s.metadata ?? {};
      const individual =
        m.entitlement_type === INDIVIDUAL_EXAM_PASS_ENTITLEMENT_TYPE;
      const flex = m.type === "team_flex";
      if (!individual && !flex) {
        otherPaid++;
        continue;
      }
      assert(
        individual !== flex && s.mode === "payment" && s.status === "complete"
      );
      const pi = idOf(s.payment_intent);
      assert(
        s.id?.startsWith("cs_") &&
          pi?.startsWith("pi_") &&
          Number.isSafeInteger(s.amount_total) &&
          s.amount_total > 0
      );
      assert(["cad", "usd"].includes(s.currency));
      const payment = {
        session: s.id,
        pi,
        amount: s.amount_total,
        currency: s.currency,
        individual,
      };
      if (individual) {
        const email =
          s.customer_details?.email ?? s.customer_email ?? m.customer_email;
        assert(
          typeof email === "string" &&
            email.includes("@") &&
            m.product_key &&
            usesTwelveMonthIndividualExamPassPolicy(m.individual_access_policy)
        );
        payment.owner = hash(email);
        payment.product = m.product_key;
        payment.us = m.checkout_site === "US";
        payment.usPricing = m.individual_pricing === US_INDIVIDUAL_PRICING;
        assert(
          Number.isSafeInteger(s.created) &&
            s.created > 0 &&
            s.created <= event.created
        );
        payment.created = s.created;
        if (payment.us)
          payment.state = individualCheckoutState(
            payment.product,
            m.checkout_state
          );
      } else {
        payment.orderId = Number(m.teamFlexOrderId);
        assert(Number.isSafeInteger(payment.orderId) && payment.orderId > 0);
        payment.subtotal = s.amount_subtotal;
        payment.tax = s.total_details?.amount_tax;
        assert(Number.isSafeInteger(payment.subtotal) && payment.subtotal > 0);
        assert(Number.isSafeInteger(payment.tax) && payment.tax >= 0);
      }
      if (orders.has(s.id)) {
        assert.deepEqual(orders.get(s.id), payment);
        continue;
      }
      assert(!intents.has(pi));
      if (!individual) {
        assert(!flexOrders.has(payment.orderId));
        flexOrders.add(payment.orderId);
      }
      intents.add(pi);
      orders.set(s.id, payment);
    }
  }
  for (const payment of orders.values()) {
    const intent = await stripe.paymentIntents.retrieve(payment.pi, {
      expand: ["latest_charge"],
    });
    const c = intent.latest_charge;
    assert(
      intent.livemode === true &&
        intent.id === payment.pi &&
        c?.livemode === true &&
        idOf(c.payment_intent) === payment.pi
    );
    payment.clear =
      intent.status === "succeeded" &&
      intent.currency === payment.currency &&
      intent.amount_received === payment.amount &&
      c.currency === payment.currency &&
      c.amount === payment.amount &&
      c.status === "succeeded" &&
      c.paid === true &&
      c.captured === true &&
      c.refunded === false &&
      c.amount_refunded === 0 &&
      c.disputed === false;
    if (payment.individual) {
      assert(Number.isSafeInteger(c.created) && c.created > 0);
      payment.expires =
        getIndividualExamPassExpiry(c.created * 1000).getTime() / 1000;
    }
  }
  return {
    since,
    until,
    events: events.size,
    outstandingEvents,
    otherPaid,
    orders: [...orders.values()],
  };
}

const individualSQL = `SELECT p.stripeSessionId, p.stripePaymentIntentId, p.status, p.amountCAD, p.productKey,
  SHA2(LOWER(TRIM(p.email)),256) AS ownerHash, UNIX_TIMESTAMP(p.accessExpiresAt) AS expires,
  p.refundedAt IS NULL AND p.accessExpiresAt > CURRENT_TIMESTAMP AS currentPass,
  e.status AS receipt, e.sentAt IS NOT NULL AS sent,
  JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.paymentCurrency')) AS currency,
  JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.checkoutSite')) AS site,
  JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.checkoutState')) AS state,
  JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.productKey')) AS receiptProduct,
  JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.amountCAD')) AS receiptAmount,
  SHA2(LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(e.payload,'$.email')))),256) AS recipientHash
  FROM purchases p LEFT JOIN purchase_email_outbox e ON e.stripeSessionId=p.stripeSessionId
  WHERE p.stripeSessionId=? OR p.stripePaymentIntentId=?`;

async function individualCheck(db, p) {
  const [rows] = await db.execute(individualSQL, [p.session, p.pi]);
  const r = rows[0];
  const access =
    rows.length === 1 &&
    r.stripeSessionId === p.session &&
    r.stripePaymentIntentId === p.pi &&
    r.amountCAD === p.amount &&
    r.productKey === p.product &&
    r.status === "active" &&
    r.currentPass === 1 &&
    r.ownerHash === p.owner &&
    Number(r.expires) === p.expires;
  const sent =
    access &&
    r.receipt === "sent" &&
    r.sent === 1 &&
    r.recipientHash === p.owner &&
    r.receiptProduct === p.product &&
    Number(r.receiptAmount) === p.amount &&
    r.currency === p.currency &&
    (!p.us || (r.site === "US" && (r.state ?? undefined) === p.state));
  return { access, sent };
}

const flexSQL = `SELECT o.id, o.stripeCheckoutSessionId, o.stripePaymentIntentId, o.status, o.totalLicences,
  o.totalBeforeTaxCents, o.totalPaidCents, o.taxCents, o.currency, o.paidAt IS NOT NULL AS paid,
  (g.billingType <> 'course-pass' OR g.onboardingEmailSentAt IS NOT NULL) AS onboarding,
  g.status = 'active' AND EXISTS (SELECT 1 FROM organization_members m
    WHERE m.orgId=o.organizationId AND m.role='manager' AND m.status='assigned'
    AND m.revokedAt IS NULL AND m.email=LOWER(TRIM(o.managerEmail))) AS manager
  FROM team_flex_orders o JOIN organizations g ON g.id=o.organizationId
  WHERE o.stripeCheckoutSessionId=? OR o.stripePaymentIntentId=? OR o.id=?`;
const licenceSQL = `SELECT i.id, i.courseKey, i.quantity, l.id AS licenceId, l.courseKey AS course,
  l.organizationId=o.organizationId AND l.termMonths=i.termMonths AS matchesItem,
  l.status, l.startsAt, l.accessEndsAt, l.revokedAt, l.suspendedAt, l.activationDeadline,
  l.invitedEmail, l.operatorUserId, u.id IS NOT NULL AS linkedUserExists,
  CURRENT_TIMESTAMP AS checkedAt
  FROM team_flex_orders o JOIN team_flex_order_items i ON i.orderId=o.id
  LEFT JOIN team_flex_licences l ON l.orderItemId=i.id
  LEFT JOIN users u ON u.id=l.operatorUserId WHERE o.id=?`;

// An eligible record proves that the associated identity could access the
// course. It cannot prove a successful login. Never emit identity details.
function flexStage(row) {
  const email = !!validFlexEmail(row.invitedEmail);
  const unlinked = row.operatorUserId === null;
  const owner = unlinked
    ? email
    : validFlexUserId(row.operatorUserId) && row.linkedUserExists === 1;
  if (flexAccessActive(row, row.checkedAt) && owner)
    return unlinked ? "activeByEmail" : "activeById";
  if (!flexOnboardingOpen(row, row.checkedAt)) return "blocked";
  if (row.status === "unused" && unlinked && row.invitedEmail === null)
    return "unused";
  if (row.status === "invited" && unlinked && email) return "invited";
  if (row.status === "assigned" && owner) return "assigned";
  return "blocked";
}

async function flexCheck(db, p) {
  const [rows] = await db.execute(flexSQL, [p.session, p.pi, p.orderId]);
  const r = rows[0];
  const paid =
    rows.length === 1 &&
    r.stripeCheckoutSessionId === p.session &&
    r.stripePaymentIntentId === p.pi &&
    r.id === p.orderId &&
    r.status === "paid" &&
    r.paid === 1 &&
    Number.isSafeInteger(r.totalLicences) &&
    r.totalLicences > 0 &&
    r.manager === 1 &&
    r.currency === p.currency &&
    r.totalBeforeTaxCents === p.subtotal &&
    r.taxCents === p.tax &&
    r.totalPaidCents === p.amount;
  if (!paid) return { access: false, sent: false };
  const [licences] = await db.execute(licenceSQL, [p.orderId]);
  const remaining = new Map();
  const seen = new Set();
  const stages = {
    unused: 0,
    invited: 0,
    assigned: 0,
    activeByEmail: 0,
    activeById: 0,
    blocked: 0,
  };
  for (const l of licences) {
    const course = resolveCourseKey(l.courseKey)?.courseKey;
    if (
      !Number.isSafeInteger(l.id) ||
      l.id <= 0 ||
      !Number.isSafeInteger(l.licenceId) ||
      l.licenceId <= 0 ||
      seen.has(l.licenceId) ||
      !Number.isSafeInteger(l.quantity) ||
      l.quantity <= 0 ||
      l.matchesItem !== 1 ||
      !course ||
      resolveCourseKey(l.course)?.courseKey !== course
    )
      return { access: false, sent: false };
    seen.add(l.licenceId);
    if (!remaining.has(l.id)) remaining.set(l.id, l.quantity);
    remaining.set(l.id, remaining.get(l.id) - 1);
    stages[flexStage(l)]++;
  }
  if (
    licences.length !== r.totalLicences ||
    [...remaining.values()].some(n => n !== 0)
  )
    return { access: false, sent: false };
  return { access: stages.blocked === 0, sent: r.onboarding === 1, stages };
}

export async function reconcile(db, database, window, deployedAt) {
  if (deployedAt !== undefined)
    assert(
      Number.isSafeInteger(deployedAt) &&
        deployedAt > 0 &&
        deployedAt < window.until
    );
  const { orders, since, until, events, outstandingEvents, otherPaid } = window;
  const report = {
    fromUtc: new Date(since * 1000).toISOString(),
    deployedUtc:
      deployedAt === undefined
        ? null
        : new Date(deployedAt * 1000).toISOString(),
    untilUtc: new Date(until * 1000).toISOString(),
    events,
    outstandingEvents,
    otherPaid,
    paidSessions: orders.length,
    chargeReview: 0,
    unmatchedAccess: 0,
    verifiedIndividual: 0,
    verifiedFlex: 0,
    flexPaidInventory: 0,
    flexPendingOnboarding: 0,
    flexActiveLicences: 0,
    flexFullyActivatedOrders: 0,
    flexLicences: {
      unused: 0,
      invited: 0,
      assigned: 0,
      activeByEmail: 0,
      activeById: 0,
      blocked: 0,
    },
    missingSendEvidence: 0,
    verifiedUsIndividual: 0,
    verifiedUsSinceDeploy: 0,
    usPricingMismatchesSinceDeploy: 0,
  };
  try {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await db.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
    const [target] = await db.execute("SELECT DATABASE() AS selectedSchema");
    assert(
      database && target.length === 1 && target[0].selectedSchema === database
    );
    for (const p of orders) {
      // A pre-release CAD session can settle later. Check when the session
      // started, even if a delayed webhook or payment arrives after rollout.
      const newUsCheckout =
        p.individual &&
        p.us &&
        deployedAt !== undefined &&
        p.created >= deployedAt;
      const correctPricing = p.usPricing && p.currency === "usd";
      if (newUsCheckout && !correctPricing)
        report.usPricingMismatchesSinceDeploy++;
      // Never recommend restoring a disputed, refunded or otherwise unclear payment.
      if (!p.clear) {
        report.chargeReview++;
        continue;
      }
      const { access, sent, stages } = p.individual
        ? await individualCheck(db, p)
        : await flexCheck(db, p);
      if (stages) {
        const active = stages.activeByEmail + stages.activeById;
        const pending = stages.unused + stages.invited + stages.assigned;
        for (const [name, count] of Object.entries(stages))
          report.flexLicences[name] += count;
        report.flexPaidInventory += active + pending + stages.blocked;
        report.flexActiveLicences += active;
        report.flexPendingOnboarding += pending;
        if (access && pending === 0) report.flexFullyActivatedOrders++;
      }
      if (!access) {
        report.unmatchedAccess++;
        continue;
      }
      if (p.individual) report.verifiedIndividual++;
      else report.verifiedFlex++;
      if (!sent) report.missingSendEvidence++;
      else if (p.individual && p.us) {
        report.verifiedUsIndividual++;
        if (newUsCheckout && correctPricing) report.verifiedUsSinceDeploy++;
      }
    }
  } finally {
    await db.rollback();
  }
  return {
    ...report,
    hold:
      !report.verifiedUsSinceDeploy ||
      !!(
        outstandingEvents ||
        otherPaid ||
        report.unmatchedAccess ||
        report.usPricingMismatchesSinceDeploy ||
        report.chargeReview ||
        report.missingSendEvidence
      ),
  };
}

export function requirePaymentTarget(env) {
  requireActiveTarget(env);
  assert(/^([sr]k)_live_[a-zA-Z0-9]+$/.test(env.STRIPE_SECRET_KEY ?? ""));
  assert(env.NODE_TLS_REJECT_UNAUTHORIZED !== "0");
}

export function requirePaymentDatabase(options) {
  assert(
    options.ssl?.rejectUnauthorized === true &&
      options.ssl.verifyIdentity === true
  );
  assert(
    options.database &&
      !/^(echelon_(upgrade_|standalone_)?ci|exam_dates_test_.*)$/i.test(
        options.database
      )
  );
}

async function main() {
  const args = process.argv.slice(2);
  let deployedAt;
  if (args.length === 3) {
    assert(
      args[1] === "--deployed-utc" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(args[2])
    );
    deployedAt = Date.parse(args[2]) / 1000;
    assert(
      new Date(deployedAt * 1000).toISOString() ===
        args[2].replace("Z", ".000Z")
    );
  } else assert(args.length === 1);
  assert(args[0] === "--active");
  assert.equal(
    realpathSync(process.cwd()),
    realpathSync(fileURLToPath(new URL("../../", import.meta.url)))
  );
  requirePaymentTarget(process.env);
  const { activeDatabaseSettings, databasePoolOptions } =
    await import("../../server/_core/databaseTls.ts");
  const { stripe } = await import("../../server/stripe/stripe.ts");
  const { default: mysql } = await import("mysql2/promise");
  const settings = activeDatabaseSettings();
  const { connectionLimit, queueLimit, waitForConnections, ...options } =
    databasePoolOptions(settings.connectionString, settings);
  requirePaymentDatabase(options);
  const window = await paymentWindow(stripe, Math.floor(Date.now() / 1000));
  const db = await mysql.createConnection({
    ...options,
    multipleStatements: false,
  });
  let report;
  try {
    report = await reconcile(db, options.database, window, deployedAt);
  } finally {
    await db.end();
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.hold) process.exitCode = 1;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch(() => {
    console.error(
      "BLOCKED. Payment reconciliation incomplete. Verify the protected project, live read permissions, event coverage and active database."
    );
    process.exitCode = 2;
  });
}
