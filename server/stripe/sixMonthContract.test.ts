import { describe, expect, it, vi } from "vitest";
import { CATALOGUE_VERSION } from "../../shared/pricingCatalogue";
import { buildLookupKey } from "./teamGraduatedPrice";
import { getPaidSixMonthContract, isSixMonthContract, validateSixMonthIdentity } from "./sixMonthContract";

const start = 1798761600;
const end = 1814400000;

function subscription(): any {
  return {
    id: "sub_six", status: "active", latest_invoice: "in_latest",
    metadata: { type: "org", term_months: "6", subscription_tier: "all-access", subscription_province: "ontario" },
    items: { data: [{
      id: "si_six", quantity: 10, current_period_start: start, current_period_end: end,
      price: {
        id: "price_six", recurring: { interval: "month", interval_count: 6 }, currency: "cad",
        tax_behavior: "exclusive", billing_scheme: "tiered", tiers_mode: "graduated",
        lookup_key: buildLookupKey("all-access", 32900, CATALOGUE_VERSION, "cad", undefined, 6),
        metadata: { list_price_cents: "32900", catalogue_version: CATALOGUE_VERSION, stream_tier: "all-access", term_months: "6" },
      },
    }] },
  };
}

function invoice(): any {
  return {
    id: "in_latest", status: "paid", amount_paid: 327938,
    parent: { type: "subscription_details", subscription_details: { subscription: "sub_six" } },
    lines: { data: [{
      id: "il_six", quantity: 10, amount: 325710, period: { start, end },
      parent: { type: "subscription_item_details", subscription_item_details: {
        subscription: "sub_six", subscription_item: "si_six", proration: false, proration_details: null,
      } },
      pricing: { price_details: { price: "price_six" } },
    }] },
  };
}

const contract = { currentPeriodStart: new Date(start * 1000), currentPeriodEnd: new Date(end * 1000), seats: 10 };

describe("six-month contract detection", () => {
  it("detects durable six-month identity despite removed or changed metadata and price", () => {
    expect(isSixMonthContract({}, "stripe-6m")).toBe(true);
    expect(isSixMonthContract({ metadata: { term_months: "12" } }, "stripe-6m")).toBe(true);
  });

  it("detects six-month metadata or cadence independently", () => {
    expect(isSixMonthContract({ metadata: { term_months: "6" } })).toBe(true);
    expect(isSixMonthContract({ metadata: { term_months: 6 } })).toBe(true);
    const sub = subscription();
    delete sub.metadata.term_months;
    expect(isSixMonthContract(sub)).toBe(true);
    sub.items.data.push({ price: { recurring: { interval: "year", interval_count: 1 } } });
    expect(isSixMonthContract(sub)).toBe(true);
  });

  it("does not classify ordinary annual, monthly, absent or null inputs as six-month", () => {
    for (const sub of [null, undefined, {}, { metadata: { term_months: "12" } },
      { items: { data: [{ price: { recurring: { interval: "month", interval_count: 1 } } }] } }]) {
      expect(isSixMonthContract(sub, "stripe")).toBe(false);
    }
  });
});

describe("six-month policy identity", () => {
  it.each(["ontario", "western", "nova-scotia"])("validates canonical Canadian %s subscriptions", region => {
    const sub = subscription();
    sub.metadata.subscription_province = region;
    expect(validateSixMonthIdentity(sub)).toEqual(contract);
  });

  it("reads legacy top-level periods without mutating the subscription", () => {
    const sub = subscription();
    delete sub.items.data[0].current_period_start;
    delete sub.items.data[0].current_period_end;
    sub.current_period_start = start;
    sub.current_period_end = end;
    const before = JSON.stringify(sub);
    expect(validateSixMonthIdentity(sub)).toEqual(contract);
    expect(JSON.stringify(sub)).toBe(before);
  });

  it.each([
    ["missing metadata", (s: any) => { delete s.metadata; }],
    ["missing type", (s: any) => { delete s.metadata.type; }],
    ["individual type", (s: any) => { s.metadata.type = "individual"; }],
    ["removed term", (s: any) => { delete s.metadata.term_months; }],
    ["changed term", (s: any) => { s.metadata.term_months = "12"; }],
    ["numeric rather than exact string term", (s: any) => { s.metadata.term_months = 6; }],
    ["changed stream", (s: any) => { s.metadata.subscription_tier = "stream-water"; }],
    ["US region", (s: any) => { s.metadata.subscription_province = "united-states"; }],
    ["unknown region", (s: any) => { s.metadata.subscription_province = "canada"; }],
    ["missing region", (s: any) => { delete s.metadata.subscription_province; }],
    ["no items", (s: any) => { s.items.data = []; }],
    ["multiple items", (s: any) => { s.items.data.push(s.items.data[0]); }],
    ["incomplete item list", (s: any) => { s.items.has_more = true; }],
    ["missing price", (s: any) => { delete s.items.data[0].price; }],
    ["annual cadence", (s: any) => { s.items.data[0].price.recurring.interval = "year"; }],
    ["monthly cadence", (s: any) => { s.items.data[0].price.recurring.interval_count = 1; }],
    ["USD", (s: any) => { s.items.data[0].price.currency = "usd"; }],
    ["inclusive tax", (s: any) => { s.items.data[0].price.tax_behavior = "inclusive"; }],
    ["per unit", (s: any) => { s.items.data[0].price.billing_scheme = "per_unit"; }],
    ["volume mode", (s: any) => { s.items.data[0].price.tiers_mode = "volume"; }],
    ["wrong list price", (s: any) => { s.items.data[0].price.metadata.list_price_cents = "1"; }],
    ["stale catalogue", (s: any) => { s.items.data[0].price.metadata.catalogue_version = "old"; }],
    ["wrong price tier", (s: any) => { s.items.data[0].price.metadata.stream_tier = "stream-water"; }],
    ["wrong price term", (s: any) => { s.items.data[0].price.metadata.term_months = "12"; }],
    ["missing price metadata", (s: any) => { delete s.items.data[0].price.metadata; }],
    ["wrong lookup key", (s: any) => { s.items.data[0].price.lookup_key = "wrong"; }],
    ["quantity transform", (s: any) => { s.items.data[0].price.transform_quantity = { divide_by: 5, round: "up" }; }],
    ["missing period", (s: any) => { delete s.items.data[0].current_period_start; }],
    ["invalid period", (s: any) => { s.items.data[0].current_period_end = NaN; }],
    ["reversed period", (s: any) => { s.items.data[0].current_period_end = start - 1; }],
    ["empty period", (s: any) => { s.items.data[0].current_period_end = start; }],
  ] as const)("throws for %s instead of falling back to annual", (_label, damage) => {
    const sub = subscription();
    damage(sub);
    expect(() => validateSixMonthIdentity(sub)).toThrow(/six-month/);
  });

  it.each([undefined, null, "10", 4, 501, 5.5, NaN])("rejects invalid quantity %s", seats => {
    const sub = subscription();
    sub.items.data[0].quantity = seats;
    expect(() => validateSixMonthIdentity(sub)).toThrow(/six-month/);
  });

  it.each([5, 500])("accepts the seat boundary %s", seats => {
    const sub = subscription();
    sub.items.data[0].quantity = seats;
    expect(validateSixMonthIdentity(sub).seats).toBe(seats);
  });
});

describe("paid six-month contract proof", () => {
  it("retrieves and validates the latest paid invoice for the active current term", async () => {
    const retrieve = vi.fn().mockResolvedValue(invoice());
    await expect(getPaidSixMonthContract(subscription(), retrieve, "in_latest")).resolves.toEqual(contract);
    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(retrieve).toHaveBeenCalledWith("in_latest");
  });

  it("uses an expanded invoice without an API call or object mutation", async () => {
    const sub = subscription();
    sub.latest_invoice = invoice();
    const retrieve = vi.fn();
    const before = JSON.stringify(sub);
    await expect(getPaidSixMonthContract(sub, retrieve)).resolves.toEqual(contract);
    expect(retrieve).not.toHaveBeenCalled();
    expect(JSON.stringify(sub)).toBe(before);
  });

  it("supports legacy and expanded subscription, item and price references", async () => {
    const inv = invoice();
    delete inv.parent;
    inv.subscription = { id: "sub_six" };
    const line = inv.lines.data[0];
    delete line.parent;
    delete line.pricing;
    line.type = "subscription";
    line.subscription = { id: "sub_six" };
    line.subscription_item = { id: "si_six" };
    line.price = { id: "price_six" };
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockResolvedValue(inv))).resolves.toEqual(contract);
  });

  it("accepts a paid zero-amount invoice from a full promotion", async () => {
    const inv = invoice();
    inv.amount_paid = 0;
    inv.lines.data[0].amount = 0;
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockResolvedValue(inv))).resolves.toEqual(contract);
  });

  it("accepts a positive proration for all current seats starting within the term", async () => {
    const inv = invoice();
    inv.lines.data[0].period.start = start + 1000;
    inv.lines.data[0].parent.subscription_item_details.proration = true;
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockResolvedValue(inv))).resolves.toEqual(contract);
  });

  it.each(["past_due", "incomplete", "unpaid", "canceled", "trialing", undefined])("grants no contract when live status is %s", async status => {
    const sub = subscription();
    sub.status = status;
    const retrieve = vi.fn();
    await expect(getPaidSixMonthContract(sub, retrieve)).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each(["open", "draft", "uncollectible", "void", undefined])("grants no contract when invoice status is %s even with paid=true", async status => {
    const inv = invoice();
    inv.status = status;
    inv.paid = true;
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockResolvedValue(inv))).resolves.toBeNull();
  });

  it.each([null, undefined, {}, ""])('grants no contract without a latest invoice (%s)', async latest => {
    const sub = subscription();
    sub.latest_invoice = latest;
    const retrieve = vi.fn();
    await expect(getPaidSixMonthContract(sub, retrieve)).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it("ignores a delayed older paid-invoice event before retrieval", async () => {
    const retrieve = vi.fn().mockResolvedValue(invoice());
    await expect(getPaidSixMonthContract(subscription(), retrieve, "in_old")).resolves.toBeNull();
    expect(retrieve).not.toHaveBeenCalled();
  });

  it("validates identity before inactive status or missing invoice can hide policy damage", async () => {
    const sub = subscription();
    sub.status = "past_due";
    sub.latest_invoice = null;
    delete sub.metadata.term_months;
    const retrieve = vi.fn();
    await expect(getPaidSixMonthContract(sub, retrieve)).rejects.toThrow(/six-month/);
    expect(retrieve).not.toHaveBeenCalled();
  });

  it.each([
    ["retrieved invoice id mismatch", (i: any) => { i.id = "in_old"; }],
    ["wrong subscription", (i: any) => { i.parent.subscription_details.subscription = "sub_other"; }],
    ["no invoice subscription", (i: any) => { delete i.parent; }],
    ["no invoice lines", (i: any) => { delete i.lines; }],
    ["empty lines", (i: any) => { i.lines.data = []; }],
    ["non-subscription line", (i: any) => { i.lines.data[0].parent.type = "invoice_item_details"; }],
    ["wrong item", (i: any) => { i.lines.data[0].parent.subscription_item_details.subscription_item = "si_other"; }],
    ["missing item", (i: any) => { delete i.lines.data[0].parent.subscription_item_details.subscription_item; }],
    ["wrong line subscription", (i: any) => { i.lines.data[0].parent.subscription_item_details.subscription = "sub_other"; }],
    ["wrong line price", (i: any) => { i.lines.data[0].pricing.price_details.price = "price_other"; }],
    ["missing period", (i: any) => { delete i.lines.data[0].period; }],
    ["prior paid term", (i: any) => { i.lines.data[0].period = { start: start - 1000, end: start }; }],
    ["end mismatch", (i: any) => { i.lines.data[0].period.end = end - 1; }],
    ["start before current term", (i: any) => { i.lines.data[0].period.start = start - 1; }],
    ["start after term end", (i: any) => { i.lines.data[0].period.start = end + 1; }],
    ["empty line period", (i: any) => { i.lines.data[0].period.start = end; }],
    ["non-proration with later start", (i: any) => { i.lines.data[0].period.start = start + 1; }],
    ["invalid period number", (i: any) => { i.lines.data[0].period.start = NaN; }],
    ["missing quantity", (i: any) => { delete i.lines.data[0].quantity; }],
    ["old paid quantity after seat increase", (i: any) => { i.lines.data[0].quantity = 5; }],
    ["credit line", (i: any) => { i.lines.data[0].amount = -1; }],
    ["credited proration", (i: any) => { i.lines.data[0].parent.subscription_item_details.proration_details = { credited_items: { invoice: "in_old" } }; }],
    ["missing line amount", (i: any) => { delete i.lines.data[0].amount; }],
  ] as const)("fails closed for %s", async (_label, damage) => {
    const inv = invoice();
    damage(inv);
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockResolvedValue(inv))).resolves.toBeNull();
  });

  it("propagates retrieval failures explicitly", async () => {
    await expect(getPaidSixMonthContract(subscription(), vi.fn().mockRejectedValue(new Error("offline retrieval failure"))))
      .rejects.toThrow("offline retrieval failure");
  });
});
