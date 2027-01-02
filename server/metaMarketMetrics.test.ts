import { afterEach, describe, expect, it, vi } from "vitest";
import { canadianMetaLink, metaAdEntry, metaMarkets, usMetaLink, usMetaMarkets } from "../shared/metaCampaigns";
import { paidChannel } from "../shared/marketingDimensions";
import { hashAnalyticsAnonymousId, hashAnalyticsEmail } from "./analytics";
import { founderSales, reportingWindow } from "./founderMetrics";
import { asPaymentMetadata, checkoutDimensions, checkoutHash, metaPurchaseFields, paymentDimensions } from "./marketingDimensions";

vi.mock("./db", () => ({ getDb: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());

type Order = Parameters<typeof founderSales>[0][number];
type Event = Parameters<typeof founderSales>[2][number];
const now = new Date("2027-01-04T16:00:00Z");
const window = reportingWindow(7, now);
const email = "learner@example.test";
const browser = hashAnalyticsAnonymousId("browser-a");
const tag = { channel: "meta", metaAd: "calgary-levels" };
const saved = { utmSource: "meta", utmMedium: "paid_social", utmCampaign: "ei.meta.v1:calgary-levels" };
const zero = { visitors: 0, practiceStarts: 0, signups: 0, orders: 0, revenueCents: 0, newCustomers: 0 };

function activity(eventName: string, metaAd = tag.metaAd, market?: string): Event {
  return {
    eventName, productKey: null, occurredAt: window.start,
    anonymousHash: eventName === "meta_preview_signup" ? null : browser,
    emailHash: eventName === "meta_preview_signup" ? hashAnalyticsEmail(email) : null,
    metadata: JSON.stringify({ channel: "meta", metaAd, market }),
  };
}

function order(id: number, overrides: Partial<Order> = {}): Order {
  return {
    id, email, amountCAD: 4900, currency: "cad", productKey: "oit", status: "active",
    stripeSessionId: "cs_live_sample_" + id, stripePaymentIntentId: "pi_sample_" + id,
    purchaseRank: id, createdAt: window.start, refundedAt: null, accessExpiresAt: null,
    receiptSite: "CA", receiptState: null, referralSource: null, province: "ON", ...overrides,
  };
}

function completed(row: Order, overrides: Record<string, unknown> = {}): Event {
  return {
    eventName: "checkout_completed", emailHash: hashAnalyticsEmail(row.email), productKey: row.productKey,
    occurredAt: row.createdAt, metadata: JSON.stringify({
      ...tag, checkoutHash: checkoutHash(row.stripeSessionId), currency: row.currency,
      market: "CA", amountCents: row.amountCAD, ...overrides,
    }),
  };
}

function report(events: Event[], orders: Order[] = []) {
  return founderSales(orders, [], events, [], window, now);
}

it.each([
  ["CA", "https://echeloninstitute.ca/class2-ww?utm_source=meta&utm_medium=paid_social&utm_campaign=ottawa_wwt2&utm_content=ropec_class2", "ottawa"],
  ["US", usMetaLink("US-NC")!, "US-NC"],
  ["US", usMetaLink("US")!, "US"],
  ["CA", canadianMetaLink("ca-electricians")!, "ca-electricians"],
  ["US", usMetaLink("US-TX-electricians")!, "US-TX-electricians"],
] as const)("credits one order from a reviewed %s link with and without completion events (%s)", (market, href, target) => {
  const url = new URL(href);
  url.searchParams.set("fbclid", "discard-this");
  const channel = paidChannel(url.searchParams);
  const metaAd = metaAdEntry(url.searchParams, url.pathname, market);
  const metadata = {
    ...asPaymentMetadata(checkoutDimensions(market, { channel, metaAd })),
    ...(market === "US" ? { checkout_site: "US" } : {}),
  };
  const currency = market === "US" ? "usd" : "cad";
  const fields = metaPurchaseFields({ id: "cs_live_sample_1", payment_status: "paid", amount_total: 4900, currency, metadata });
  const row = order(1, {
    ...fields, currency, receiptSite: market, productKey: market === "US" ? "ca-water-treatment-t1" : "oit",
  });
  const event = completed(row, paymentDimensions(metadata));
  for (const events of [[], [event], [event, event]]) {
    const result = report(events, [row, row]);
    const markets = market === "US" ? result.usMetaMarkets : result.metaMarkets;
    expect(markets.find(value => value.id === target)).toMatchObject({ orders: 1, revenueCents: 4900, newCustomers: 1 });
    expect(JSON.stringify([metadata, fields, result])).not.toMatch(/fbclid|discard-this|utm_content/);
  }
});

describe("Canadian Meta campaign markets", () => {
  it("uses the paid order when checkout telemetry is lost and never adds it twice", () => {
    const first = order(1, saved);
    const second = order(2, saved);
    const result = report([completed(second), completed(second)], [
      first, first, second, order(3, { ...saved, refundedAt: now }), order(4, { ...saved, amountCAD: 0 }),
      order(5, { ...saved, stripeSessionId: "cs_test_example" }), order(6, { ...saved, status: "disputed" }),
    ]);
    expect(result.metaMarkets[0]).toEqual({ ...metaMarkets[0], ...zero, orders: 2, revenueCents: 9800, newCustomers: 1 });
    expect(result.sales.find(row => row.channel === "meta" && row.currency === "cad")).toMatchObject({ orders: 2 });
    expect(JSON.stringify(result)).not.toMatch(/utmCampaign|ei\.meta|calgary-levels/);
  });

  it("never treats legacy tags or contradictory payment evidence as a recovery", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8].map(id => order(id, saved));
    const result = report([
      completed(rows[0], { amountCents: 1 }), { ...completed(rows[1]), emailHash: hashAnalyticsEmail("other@example.test") },
      completed(rows[2], { metaAd: "ottawa-class2" }), completed(rows[3], { metaAd: undefined }),
      completed(rows[4]), completed(rows[4], { currency: "usd" }), completed(rows[5], { channel: "google" }),
      { ...completed(rows[6]), productKey: "teams-annual" }, completed(rows[7], { market: "US" }),
    ], [...rows, order(9, { ...saved, utmCampaign: "calgary-levels" }), order(10, { ...saved, utmSource: "google" }),
      order(11, { ...saved, utmMedium: "organic" }), order(12, { ...saved, utmCampaign: "ei.meta.v1:us-ny-operators" }),
      order(13, { ...saved, utmCampaign: "ei.meta.v1:unknown" }), order(14, { ...saved, receiptSite: "US" })]);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
    expect(result.usMetaMarkets).toEqual([]);
  });

  it("keeps activity distinct by market and measure across creatives and complete UTC days", () => {
    const toronto = ["meta_landing", "meta_practice_started", "meta_preview_signup"].map(name => activity(name, "toronto-humber"));
    const peel = toronto.map(event => activity(event.eventName, "peel-clarkson"));
    const events = [
      ...toronto, ...toronto, ...peel,
      { ...peel[0], anonymousHash: hashAnalyticsAnonymousId("browser-b"), occurredAt: new Date(+window.end - 1) },
      { ...peel[2], anonymousHash: hashAnalyticsAnonymousId("browser-b") },
      activity("meta_landing", "vancouver-crew"), activity("meta_practice_started", "ottawa-class2"),
      { ...activity("meta_landing"), occurredAt: new Date(+window.start - 1) },
      { ...activity("meta_practice_started"), occurredAt: window.end },
      { ...activity("meta_preview_signup"), occurredAt: now },
    ];
    const result = report(events);
    expect(result.metaMarkets).toEqual([
      { ...metaMarkets[0], ...zero },
      { ...metaMarkets[1], ...zero, visitors: 1 },
      { ...metaMarkets[2], ...zero, visitors: 2, practiceStarts: 1, signups: 1 },
      { ...metaMarkets[3], ...zero, practiceStarts: 1 },
      { ...metaMarkets[4], ...zero },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/@|[a-f0-9]{64}|metaAd|emailHash|anonymousHash|toronto-humber/);
  });

  it("ignores missing identities, malformed tags, other channels and internal addresses", () => {
    vi.stubEnv("INTERNAL_BUYER_EMAILS", " Team@example.test ");
    vi.stubEnv("OWNER_EMAIL", "OWNER@example.test");
    const landing = activity("meta_landing");
    const signup = activity("meta_preview_signup");
    const result = report([
      { ...landing, anonymousHash: null, emailHash: signup.emailHash },
      { ...activity("meta_practice_started"), anonymousHash: "invalid" },
      { ...signup, emailHash: null, anonymousHash: browser },
      { ...signup, emailHash: hashAnalyticsEmail("team@example.test") },
      { ...landing, emailHash: hashAnalyticsEmail("owner@example.test") },
      { ...landing, metadata: "{" }, { ...signup, metadata: null },
      { ...landing, metadata: JSON.stringify({ ...tag, channel: "google" }) },
      { ...landing, metadata: JSON.stringify({ ...tag, market: "US" }) },
      activity("meta_preview_signup", "constructor"), activity("meta_landing", "unknown"), activity("pricing_viewed"),
    ]);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
  });

  it("counts each qualifying CAD payment once and applies the historical buyer rank", () => {
    vi.stubEnv("OWNER_EMAIL", "owner@example.test");
    const first = order(1);
    const repeat = order(2, { status: "expired", amountCAD: 9700, createdAt: new Date(+window.end - 1) });
    const excluded = [
      order(3, { status: "refunded" }), order(4, { refundedAt: now }), order(5, { status: "disputed" }),
      order(6, { email: "owner@example.test" }), order(7, { email: "internal@echelon.test" }),
      order(8, { amountCAD: 0 }), order(9, { stripeSessionId: "cs_test_sample" }),
      order(10, { createdAt: window.end }), order(11, { productKey: "teams-annual" }),
      order(12, { createdAt: new Date(+window.start - 1) }),
    ];
    const result = report([
      completed(first), completed(first), { ...completed(repeat), occurredAt: now },
      ...excluded.map(row => completed(row)),
    ], [first, { ...first, stripeSessionId: "cs_live_duplicate" }, repeat, ...excluded]);
    expect(result.metaMarkets[0]).toEqual({ ...metaMarkets[0], ...zero, orders: 2, revenueCents: 14600, newCustomers: 1 });
    expect(result.sales.find(row => row.channel === "meta" && row.currency === "cad"))
      .toMatchObject({ orders: 2, sales: 14600, newCustomers: 1 });
    expect(JSON.stringify(result)).not.toMatch(/@|cs_live|pi_sample|[a-f0-9]{64}|calgary-levels/);
  });

  it("rejects disputed or absent ad tags without moving verified sales out of Meta", () => {
    const orders = [1, 2, 3, 4, 5].map(id => order(id));
    const [a, b, c, d, e] = orders;
    const result = report([
      completed(a), completed(a, { metaAd: "ottawa-class2" }), completed(a),
      completed(b, { metaAd: undefined }), completed(b),
      completed(c, { metaAd: "unrecognized" }), completed(d, { metaAd: undefined }),
      completed(e, { metaAd: "toronto-humber" }), completed(e, { metaAd: "peel-clarkson" }),
    ], orders);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
    expect(result.sales.find(row => row.channel === "meta" && row.currency === "cad"))
      .toMatchObject({ orders: 5, sales: 24500, newCustomers: 1 });
  });

  it("requires matching checkout evidence, Canadian market and CAD even for known ads", () => {
    const orders = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id => order(id));
    const usd = order(11, { currency: "usd" });
    const foreign = order(12, { receiptSite: "US" });
    const result = report([
      completed(orders[0], { amountCents: 500 }), completed(orders[1], { currency: "usd" }),
      completed(orders[2], { checkoutHash: checkoutHash("cs_live_other") }),
      { ...completed(orders[3]), emailHash: hashAnalyticsEmail("other@example.test") },
      { ...completed(orders[4]), productKey: "class1-water" },
      completed(orders[5], { market: "US" }), completed(orders[6], { market: undefined }),
      completed(orders[7], { channel: "google" }),
      { ...completed(orders[8]), eventName: "checkout_started" },
      { ...completed(orders[9]), occurredAt: new Date(+now + 1) },
      completed(usd), completed(foreign),
    ], [...orders, usd, foreign]);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
    expect(result.sales.find(row => row.channel === "meta" && row.currency === "usd")).toMatchObject({ orders: 1 });
  });
});

describe("US Meta campaign markets", () => {
  const northCarolina = { market: "US", metaAd: "us-nc-operators" };
  const national = { market: "US", metaAd: "us-national-operators" };
  function usOrder(id: number, overrides: Partial<Order> = {}) {
    return order(id, {
      currency: "usd", productKey: "ca-water-treatment-t1", receiptSite: "US",
      receiptState: "CA", province: null, ...overrides,
    });
  }

  it("keeps the US ad target and USD order separate from Canada when both analytics writes fail", () => {
    const us = { ...saved, utmCampaign: "ei.meta.v1:us-nc-operators" };
    const result = report([], [order(1, saved), usOrder(2, us), usOrder(3, saved), usOrder(4, { ...us, receiptSite: "CA" })]);
    expect(result.metaMarkets[0]).toMatchObject({ orders: 1, revenueCents: 4900 });
    expect(result.usMetaMarkets).toEqual([{ id: "US-NC", name: "North Carolina", ...zero, orders: 1, revenueCents: 4900 }]);
  });

  it("credits electrician ads to their own row in each country, apart from water ads in the same place", () => {
    const texas = usOrder(2, { ...saved, utmCampaign: "ei.meta.v1:us-tx-electricians", productKey: "tx-journeyman-electrician", amountCAD: 9900, receiptState: "TX" });
    const canada = order(1, { ...saved, utmCampaign: "ei.meta.v1:ca-electricians", productKey: "electrician-309a", amountCAD: 9900 });
    const result = report([
      activity("meta_landing", "us-tx-electricians", "US"), activity("meta_landing", "us-tx-operators", "US"),
      activity("meta_practice_started", "ca-electricians", "CA"),
    ], [canada, texas]);
    expect(result.usMetaMarkets).toEqual([
      { id: "US-TX-electricians", name: "Texas electricians", ...zero, visitors: 1, orders: 1, revenueCents: 9900 },
      { id: "US-TX", name: "Texas", ...zero, visitors: 1 },
    ]);
    expect(result.metaMarkets.filter(row => row.orders || row.practiceStarts)).toEqual([
      { id: "ca-electricians", name: "Electricians, all of Canada", ...zero, practiceStarts: 1, orders: 1, revenueCents: 9900, newCustomers: 1 },
    ]);
  });

  it("shows only measured targets and counts national, state and Canadian events separately", () => {
    const events = [
      activity("meta_landing", national.metaAd, "US"),
      activity("meta_practice_started", "us-ca-operators", "US"),
      activity("meta_landing", northCarolina.metaAd, "US"),
      activity("meta_preview_signup", northCarolina.metaAd, "US"),
      activity("meta_landing", "calgary-levels", "CA"),
    ];
    const result = report([...events, ...events]);
    expect(result.usMetaMarkets).toEqual([
      { ...usMetaMarkets[0], ...zero, visitors: 1 },
      { id: "US-CA", name: "California", ...zero, practiceStarts: 1 },
      { id: "US-NC", name: "North Carolina", ...zero, visitors: 1, signups: 1 },
    ]);
    expect(result.metaMarkets[0]).toEqual({ ...metaMarkets[0], ...zero, visitors: 1 });
    expect(JSON.stringify(result)).not.toMatch(/[a-f0-9]{64}|us-nc-operators|us-national-operators/);
  });

  it("attributes a verified USD order to the ad target independently of the study state", () => {
    const first = usOrder(1);
    const repeat = usOrder(2, { amountCAD: 5700, status: "expired" });
    const refund = usOrder(3, { refundedAt: now });
    const result = report([
      completed(first, { ...northCarolina, region: "US-CA" }),
      completed(first, { ...northCarolina, region: "US-CA" }),
      completed(repeat, national), completed(refund, national),
    ], [first, { ...first, stripeSessionId: "cs_live_duplicate" }, repeat, refund]);
    expect(result.usMetaMarkets).toEqual([
      { ...usMetaMarkets[0], ...zero, orders: 1, revenueCents: 5700 },
      { id: "US-NC", name: "North Carolina", ...zero, orders: 1, revenueCents: 4900, newCustomers: 1 },
    ]);
    expect(result.courses).toMatchObject([{ market: "US", region: "US-CA", currency: "usd", orders: 2 }]);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
  });

  it("drops missing, conflicting and cross-country evidence without changing paid channel totals", () => {
    const usd = [usOrder(1), usOrder(2), usOrder(3), usOrder(4, { receiptSite: "CA" }), usOrder(5)];
    const cad = [order(6), order(7, { receiptSite: "US" })];
    const result = report([
      activity("meta_landing", northCarolina.metaAd), activity("meta_practice_started", national.metaAd, "CA"),
      activity("meta_preview_signup", tag.metaAd, "US"), activity("meta_landing", "us-zz-operators", "US"),
      { ...activity("meta_landing", national.metaAd, "US"), occurredAt: window.end },
      completed(usd[0], { ...northCarolina, market: undefined }),
      completed(usd[1], { market: "US" }), completed(usd[2], { ...national, market: "CA" }),
      completed(usd[3], northCarolina), completed(usd[4], national), completed(usd[4], northCarolina),
      completed(cad[0], { metaAd: national.metaAd }), completed(cad[1], northCarolina),
    ], [...usd, ...cad]);
    expect(result.usMetaMarkets).toEqual([]);
    expect(result.metaMarkets).toEqual(metaMarkets.map(market => ({ ...market, ...zero })));
    expect(result.sales.filter(row => row.channel === "meta")).toMatchObject([
      { currency: "cad", orders: 2, sales: 9800 }, { currency: "usd", orders: 5, sales: 24500 },
    ]);
  });
});
