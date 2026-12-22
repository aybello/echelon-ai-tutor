import safety from "../test-safety.cjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { paymentWindow, reconcile } from "./payments.mjs";

safety.assertPreloaded();

const end = Date.parse("2027-01-10T00:00Z") / 1000;
const created = end - 86400;
const type = "checkout.session.completed";
const delayed = "checkout.session.async_payment_succeeded";
function fixture() {
  const pass = {
    created: created - 10,
    livemode: true,
    status: "complete",
    payment_status: "paid",
    mode: "payment",
    currency: "usd",
    id: "cs_fixtureone",
    payment_intent: "pi_fixtureone",
    amount_total: 10000,
    customer_details: { email: "test@example.invalid" },
    metadata: {
      individual_access_policy: "individual-exam-pass-12-month-v1",
      entitlement_type: "individual_exam_pass",
      product_key: "us-ww-treatment",
      checkout_site: "US",
      individual_pricing: "us-usd-v1",
      checkout_state: "NY",
    },
  };
  const team = {
    ...pass,
    currency: "cad",
    id: "cs_fixturetwo",
    payment_intent: "pi_fixturetwo",
    amount_subtotal: 9000,
    total_details: { amount_tax: 1000 },
    metadata: { type: "team_flex", teamFlexOrderId: "42" },
  };
  const event = (s, index) => ({
    id: "event" + index,
    type,
    pending_webhooks: 0,
    livemode: true,
    created,
    data: { object: s },
  });
  const events = [event(pass, 1), event(team, 2)];
  const charge = {
    created,
    livemode: true,
    captured: true,
    paid: true,
    status: "succeeded",
    refunded: false,
    amount_refunded: 0,
    disputed: false,
    amount: 10000,
  };
  const stripe = {
    events: {
      async *list(options) {
        assert.deepEqual(options.created, { gte: end - 29 * 86400, lt: end });
        for (const e of events) if (e.type === options.type) yield e;
      },
    },
    paymentIntents: {
      async retrieve(id, options) {
        assert.deepEqual(options, { expand: ["latest_charge"] });
        const currency =
          id === pass.payment_intent ? pass.currency : team.currency;
        return {
          id,
          currency,
          livemode: true,
          status: "succeeded",
          amount_received: 10000,
          latest_charge: { ...charge, payment_intent: id, currency },
        };
      },
    },
  };
  return { stripe, pass, team, events, charge, event };
}

function fixtureDb(window) {
  const calls = [];
  const ownerHash = window.orders.find(p => p.individual)?.owner;
  const pass = {
    stripeSessionId: "cs_fixtureone",
    stripePaymentIntentId: "pi_fixtureone",
    currentPass: 1,
    amountCAD: 10000,
    ownerHash,
    status: "active",
    productKey: "us-ww-treatment",
    expires: Date.parse("2028-01-09T00:00Z") / 1000,
    receipt: "sent",
    sent: 1,
    recipientHash: ownerHash,
    receiptProduct: "us-ww-treatment",
    receiptAmount: "10000",
    currency: "usd",
    site: "US",
    state: "NY",
  };
  const team = {
    stripeCheckoutSessionId: "cs_fixturetwo",
    stripePaymentIntentId: "pi_fixturetwo",
    id: 42,
    status: "paid",
    paid: 1,
    totalLicences: 2,
    totalBeforeTaxCents: 9000,
    taxCents: 1000,
    totalPaidCents: 10000,
    currency: "cad",
    manager: 1,
    onboarding: 1,
  };
  const licences = [1, 2].map(id => ({
    id,
    quantity: 1,
    course: "class1-water",
    courseKey: "class1-water",
    usable: 1,
  }));
  const responses = [[{ selectedSchema: "fixture" }], [pass], [team], licences];
  const db = {
    async query(sql) {
      calls.push(sql);
    },
    async execute(sql, params) {
      assert.match(sql, /^SELECT /);
      assert.doesNotMatch(
        sql,
        /;|\b(UPDATE|INSERT|DELETE|DROP|CREATE|ALTER|OUTFILE)\b/i
      );
      calls.push("select");
      const index = [
        "DATABASE()",
        "FROM purchases",
        "JOIN organizations",
        "JOIN team_flex_order_items",
      ].findIndex(key => sql.includes(key));
      assert.deepEqual(
        params,
        [
          undefined,
          ["cs_fixtureone", "pi_fixtureone"],
          ["cs_fixturetwo", "pi_fixturetwo", 42],
          [42],
        ][index]
      );
      return [responses[index]];
    },
    async rollback() {
      calls.push("rollback");
    },
  };
  return { db, pass, team, licences, responses, calls };
}

test("paid and delayed deliveries reconcile once per session, with a private, read-only snapshot", async () => {
  const { stripe, events, pass, event } = fixture();
  events.push({ ...event(pass, 3), type: delayed });
  events.push(event({ ...pass, payment_status: "unpaid", id: "cs_unpaid" }, 4));
  const window = await paymentWindow(stripe, end);
  const { db, calls } = fixtureDb(window);
  const r = await reconcile(db, "fixture", window, created - 60);
  assert.deepEqual(
    [r.events, r.paidSessions, r.verifiedFlex, r.verifiedUsIndividual, r.hold],
    [4, 2, 1, 1, false]
  );
  assert.deepEqual(calls, [
    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
    "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY",
    ...Array(4).fill("select"),
    "rollback",
  ]);
  assert.doesNotMatch(
    JSON.stringify(r),
    /cs_|pi_|fixture|example|us-ww|NY|ownerHash|@/
  );
});

test("delivery issues, confirmation, and access are independent. Canadian receipts cannot clear US checks", async () => {
  for (const kind of [
    "delivery",
    "receipt",
    "recipient",
    "region",
    "domestic",
    "unsupported",
    "empty",
    "charge",
  ]) {
    const { stripe, events, pass, event, charge } = fixture();
    if (kind === "delivery") events[0].pending_webhooks = 1;
    if (kind === "domestic") pass.metadata.checkout_site = "CA";
    if (kind === "unsupported")
      events.push(event({ ...pass, metadata: {} }, 4));
    if (kind === "empty") events.length = 0;
    if (kind === "charge") charge.amount_refunded = 1;
    const window = await paymentWindow(stripe, end);
    const rows = fixtureDb(window);
    if (kind === "receipt") rows.pass.sent = 0;
    if (kind === "recipient") rows.pass.recipientHash = "wrong";
    if (kind === "region") rows.pass.state = "AZ";
    const r = await reconcile(rows.db, "fixture", window, created - 60);
    assert(r.hold, kind);
    assert.equal(r.unmatchedAccess, 0);
    assert.equal(r.outstandingEvents, kind === "delivery" ? 1 : 0);
    assert.equal(r.chargeReview, kind === "charge" ? 2 : 0);
    assert.equal(
      r.missingSendEvidence,
      ["receipt", "recipient", "region"].includes(kind) ? 1 : 0
    );
  }
});

test("wrong identity, duplicate payment, stale access, missing manager and mismatched licence allocation are held", async () => {
  const window = await paymentWindow(fixture().stripe, end);
  for (const damage of [
    x => (x.pass.ownerHash = "wrong"),
    x => x.pass.expires++,
    x => (x.pass.currentPass = 0),
    x => (x.pass.productKey = "other"),
    x => x.responses[1].push(x.pass),
    x => x.responses[1].pop(),
    x => (x.team.manager = 0),
    x => x.team.taxCents++,
    x => (x.licences[0].usable = 0),
    x => (x.licences[0].course = "other"),
    x => (x.licences[0].id = 2),
    x => x.licences.pop(),
  ]) {
    const rows = fixtureDb(window);
    damage(rows);
    const r = await reconcile(rows.db, "fixture", window, created - 60);
    assert(r.hold);
    assert.equal(r.unmatchedAccess, 1);
  }
});

test("mixed live/test data, ambiguous events, a wrong database or failed rollback never produce a pass", async () => {
  for (const damage of [
    x => (x.pass.livemode = false),
    x => (x.charge.livemode = false),
    x => x.events.push(x.events[0]),
    x => (x.events[0].pending_webhooks = undefined),
    x => (x.team.payment_intent = x.pass.payment_intent),
    x =>
      x.events.push({
        ...x.event({ ...x.pass, amount_total: 33 }, 3),
        type: delayed,
      }),
  ]) {
    const f = fixture();
    damage(f);
    await assert.rejects(paymentWindow(f.stripe, end));
  }
  const window = await paymentWindow(fixture().stripe, end);
  const { db, calls } = fixtureDb(window);
  await assert.rejects(reconcile(db, "other", window));
  assert.equal(calls.at(-1), "rollback");
  db.rollback = async () => {
    throw Error("closed");
  };
  await assert.rejects(reconcile(db, "fixture", window));
});

test("old US orders can settle later but a new US order requires the USD pricing policy", async () => {
  for (const kind of ["cad", "missing-policy", "both"]) {
    const { stripe, pass } = fixture();
    if (kind !== "missing-policy") pass.currency = "cad";
    if (kind !== "cad") delete pass.metadata.individual_pricing;
    const window = await paymentWindow(stripe, end);
    for (const cutoff of [pass.created, pass.created + 1]) {
      const rows = fixtureDb(window);
      rows.pass.currency = pass.currency;
      const report = await reconcile(rows.db, "fixture", window, cutoff);
      assert.equal(report.verifiedUsIndividual, 1);
      assert.equal(report.verifiedUsSinceDeploy, 0);
      assert.equal(
        report.usPricingMismatchesSinceDeploy,
        cutoff === pass.created ? 1 : 0
      );
      assert(report.hold);
    }
  }
});

test("only a checkout started after the verified deployment counts for this release", async () => {
  const window = await paymentWindow(fixture().stripe, end);
  for (const cutoff of [undefined, created - 5, created + 1]) {
    const report = await reconcile(
      fixtureDb(window).db,
      "fixture",
      window,
      cutoff
    );
    assert.equal(report.verifiedUsIndividual, 1);
    assert.equal(report.verifiedUsSinceDeploy, 0);
    assert(report.hold);
  }
  await assert.rejects(reconcile(fixtureDb(window).db, "fixture", window, end));
});
