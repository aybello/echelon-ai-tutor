import Stripe from "stripe";
import { canadianAnnualPrice } from "./canadianAnnualPrice.fixture";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.STRIPE_SECRET_KEY ??= "sk_test_placeholder";

const pricesList = vi.fn();
const pricesCreate = vi.fn();
vi.mock("./stripe", () => ({
  stripe: { prices: { list: (...args: unknown[]) => pricesList(...args), create: (...args: unknown[]) => pricesCreate(...args) } },
}));

const { buildGraduatedTiers, buildLookupKey, getOrCreateTeamPrice, getOrCreateTeamAnnualPrice, resetTeamPriceCache } = await import("./teamGraduatedPrice");
const { calculateGraduatedTotal, CATALOGUE_VERSION } = await import("../../shared/pricingCatalogue");
const { getTeamBasePriceCents, getTeamTotalPriceCents } = await import("../../shared/teamPricing");

function stripeGraduatedCharge(tiers: Array<{ up_to: number | "inf"; unit_amount: number }>, quantity: number): number {
  let total = 0;
  let consumed = 0;
  for (const tier of tiers) {
    if (consumed >= quantity) break;
    const upper = tier.up_to === "inf" ? Infinity : tier.up_to;
    const units = Math.min(quantity, upper) - consumed;
    if (units > 0) total += units * tier.unit_amount;
    consumed += Math.max(units, 0);
  }
  return total;
}

describe("Stripe annual Team pricing", () => {
  it("builds graduated tiers for All Streams at CA$599", () => {
    expect(buildGraduatedTiers(59_900)).toEqual([
      { up_to: 9, unit_amount: 59_900 },
      { up_to: 24, unit_amount: 53_910 },
      { up_to: 49, unit_amount: 50_915 },
      { up_to: "inf", unit_amount: 47_920 },
    ]);
  });

  it("matches Team quote arithmetic for every All Streams seat count", () => {
    const tiers = buildGraduatedTiers(getTeamBasePriceCents("ontario", "all-access"));
    for (let seats = 1; seats <= 500; seats++) {
      for (const region of ["ontario", "western", "nova-scotia"] as const) {
        expect(stripeGraduatedCharge(tiers, seats)).toBe(getTeamTotalPriceCents(region, "all-access", seats));
      }
      expect(stripeGraduatedCharge(tiers, seats)).toBe(calculateGraduatedTotal(59_900, seats).totalCents);
    }
  });

  it("keeps one-stream pricing at CA$449", () => {
    expect(getTeamBasePriceCents("ontario", "stream-water")).toBe(44_900);
    expect(getTeamBasePriceCents("western", "stream-wastewater-coll")).toBe(44_900);
    expect(getTeamBasePriceCents("ontario", "all-access")).toBe(59_900);
  });
});

describe("Annual Stripe Price resolution", () => {
  beforeEach(() => {
    resetTeamPriceCache();
    pricesList.mockReset();
    pricesCreate.mockReset();
  });

  it("reuses an existing stream-specific Price", async () => {
    pricesList.mockResolvedValue({ data: [{ id: "price_existing" }] });
    await expect(getOrCreateTeamAnnualPrice("stream-water", 44_900)).resolves.toBe("price_existing");
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("creates a stream-specific graduated annual Price", async () => {
    pricesList.mockResolvedValue({ data: [] });
    pricesCreate.mockResolvedValue({ ...canadianAnnualPrice(), id: "price_new" });
    await expect(getOrCreateTeamAnnualPrice("all-access", 59_900)).resolves.toBe("price_new");
    const params = pricesCreate.mock.calls[0][0];
    expect(params.lookup_key).toBe(canadianAnnualPrice().lookup_key);
    expect(params.expand).toEqual(["tiers"]);
    expect(params).not.toHaveProperty("transfer_lookup_key");
    expect(params.billing_scheme).toBe("tiered");
    expect(params.tiers_mode).toBe("graduated");
    expect(params.currency).toBe("cad");
    expect(params.recurring).toEqual({ interval: "year" });
    expect(params.tiers).toEqual(buildGraduatedTiers(59_900));
    expect(params.metadata).toMatchObject({ stream_tier: "all-access", discount_model: "graduated" });
  });

  it("does not share an annual Price between a stream and All Streams", () => {
    expect(buildLookupKey("stream-water", 44_900)).not.toBe(buildLookupKey("all-access", 59_900));
    expect(buildLookupKey("all-access", 59_900)).toContain(CATALOGUE_VERSION.replace(/-/g, ""));
  });

  it("keeps the grandfathered price distinct and out of new orders", async () => {
    const previous = buildLookupKey("all-access", 54_900);
    expect(previous).toBe("echelon_teams_annual_all-access_54900_20260921");
    expect(buildLookupKey("all-access", 59_900)).not.toBe(previous);
    await expect(getOrCreateTeamAnnualPrice("all-access", 54_900)).rejects.toThrow(/current price/);
    expect(pricesList).not.toHaveBeenCalled();
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("rejects a stale or misconfigured saved price before caching it", async () => {
    const oldRate = canadianAnnualPrice();
    oldRate.tiers[0].unit_amount = 54_900;
    for (const wrong of [
      oldRate,
      { ...canadianAnnualPrice(), tiers: canadianAnnualPrice().tiers.map(tier => ({
        ...tier, unit_amount_decimal: Stripe.Decimal.from(tier.unit_amount + ".000000000001"),
      })) },
      { ...canadianAnnualPrice(), tiers: canadianAnnualPrice().tiers.map(tier => ({
        ...tier, unit_amount_decimal: tier.unit_amount + ".000000000001",
      })) },
      { ...canadianAnnualPrice(), tiers: canadianAnnualPrice().tiers.map(tier => ({
        ...tier, flat_amount_decimal: Stripe.Decimal.from("0.01"),
      })) },
      { ...canadianAnnualPrice(), lookup_key: buildLookupKey("all-access", 54_900) },
      { ...canadianAnnualPrice(), currency: "usd" },
      { ...canadianAnnualPrice(), recurring: { interval: "month", interval_count: 6 } },
      { ...canadianAnnualPrice(), metadata: { ...canadianAnnualPrice().metadata, list_price_cents: "54900" } },
    ]) {
      pricesList.mockResolvedValueOnce({ data: [wrong] });
      await expect(getOrCreateTeamAnnualPrice("all-access", 59_900)).rejects.toThrow(/Canadian Teams annual/);
    }
    pricesList.mockResolvedValueOnce({ data: [canadianAnnualPrice()] });
    await expect(getOrCreateTeamAnnualPrice("all-access", 59_900)).resolves.toBe("price_cad_599");
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("memoises only the exact stream and price combination", async () => {
    pricesList.mockResolvedValueOnce({ data: [{ id: "price_cached" }] })
      .mockResolvedValueOnce({ data: [canadianAnnualPrice()] });
    await getOrCreateTeamAnnualPrice("stream-water", 44_900);
    await getOrCreateTeamAnnualPrice("stream-water", 44_900);
    await getOrCreateTeamAnnualPrice("all-access", 59_900);
    expect(pricesList).toHaveBeenCalledTimes(2);
  });
});


describe("annual price identity for custom US schedules", () => {
  it("preserves existing Canadian keys while separating currency and discount schedules", () => {
    const base = buildLookupKey("stream-water", 44900);
    expect(base).toBe(`echelon_teams_annual_stream-water_44900_${CATALOGUE_VERSION.replace(/-/g, "")}`);
    const first = [{ min: 1, max: 9, rate: 0, label: "1-9" }, { min: 10, max: Infinity, rate: 0.1, label: "10+" }];
    const second = [{ min: 1, max: 9, rate: 0, label: "1-9" }, { min: 10, max: Infinity, rate: 0.2, label: "10+" }];
    expect(buildLookupKey("stream-water", 44900, CATALOGUE_VERSION, "usd", first)).not.toBe(buildLookupKey("stream-water", 44900, CATALOGUE_VERSION, "usd", second));
    expect(buildLookupKey("stream-water", 44900, CATALOGUE_VERSION, "usd")).not.toBe(base);
  });
});

describe("six-month All Streams pricing", () => {
  it("matches the quote at every valid seat count in each Canadian region", () => {
    const tiers = buildGraduatedTiers(32_900);
    for (const province of ["ontario", "western", "nova-scotia"] as const) {
      expect(getTeamBasePriceCents(province, "all-access", 6)).toBe(32_900);
      for (let seats = 5; seats <= 500; seats++) {
        expect(getTeamTotalPriceCents(province, "all-access", seats, 6)).toBe(stripeGraduatedCharge(tiers, seats));
      }
    }
  });

  it("refuses a saved price with a different renewal interval", async () => {
    resetTeamPriceCache();
    pricesList.mockResolvedValue({ data: [{ id: "wrong", recurring: { interval: "year", interval_count: 1 } }] });
    await expect(getOrCreateTeamPrice("all-access", 32_900, "cad", undefined, 6)).rejects.toThrow(/six-month/);
  });
});

function savedSixMonthPrice(): any {
  return {
    id: "price_saved_six", currency: "cad", recurring: { interval: "month", interval_count: 6 },
    billing_scheme: "tiered", tiers_mode: "graduated", tax_behavior: "exclusive", transform_quantity: null,
    lookup_key: buildLookupKey("all-access", 32900, CATALOGUE_VERSION, "cad", undefined, 6),
    metadata: { list_price_cents: "32900", catalogue_version: CATALOGUE_VERSION, stream_tier: "all-access", term_months: "6", discount_model: "graduated" },
    tiers: buildGraduatedTiers(32900).map(tier => ({
      up_to: tier.up_to === "inf" ? null : tier.up_to,
      unit_amount: tier.unit_amount, unit_amount_decimal: String(tier.unit_amount), flat_amount: null, flat_amount_decimal: null,
    })),
  };
}

describe("saved six-month graduated price identity", () => {
  beforeEach(() => {
    resetTeamPriceCache();
    pricesList.mockReset();
    pricesCreate.mockReset();
  });

  it("requests expanded actual tiers and reuses the canonical saved price", async () => {
    pricesList.mockResolvedValue({ data: [savedSixMonthPrice()] });
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).resolves.toBe("price_saved_six");
    expect(pricesList).toHaveBeenCalledWith({
      lookup_keys: [buildLookupKey("all-access", 32900, CATALOGUE_VERSION, "cad", undefined, 6)],
      active: true, limit: 1, expand: ["data.tiers"],
    });
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("permits absent decimals and zero flat amounts", async () => {
    const price = savedSixMonthPrice();
    price.tiers.forEach((tier: any) => {
      tier.unit_amount_decimal = null;
      tier.flat_amount = 0;
      tier.flat_amount_decimal = "0.000";
    });
    pricesList.mockResolvedValue({ data: [price] });
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).resolves.toBe(price.id);
  });

  it.each([
    ["one-cent tiers despite 32900 metadata", (p: any) => { p.tiers.forEach((t: any) => { t.unit_amount = 1; t.unit_amount_decimal = "1"; }); }],
    ["wrong first boundary", (p: any) => { p.tiers[0].up_to = 8; }],
    ["wrong intermediate boundary", (p: any) => { p.tiers[1].up_to = 25; }],
    ["bounded final tier", (p: any) => { p.tiers[3].up_to = 500; }],
    ["wrong discount unit amount", (p: any) => { p.tiers[1].unit_amount = 32899; }],
    ["nonzero flat amount", (p: any) => { p.tiers[0].flat_amount = 1; }],
    ["nonzero decimal flat amount", (p: any) => { p.tiers[0].flat_amount_decimal = "0.01"; }],
    ["negative flat amount", (p: any) => { p.tiers[0].flat_amount = -1; }],
    ["quantity transform", (p: any) => { p.transform_quantity = { divide_by: 5, round: "up" }; }],
    ["missing expanded tiers", (p: any) => { delete p.tiers; }],
    ["missing final tier", (p: any) => { p.tiers.pop(); }],
    ["extra tier", (p: any) => { p.tiers.push(p.tiers[3]); }],
    ["mismatched decimal unit amount", (p: any) => { p.tiers[0].unit_amount_decimal = "1"; }],
    ["invalid decimal unit amount", (p: any) => { p.tiers[0].unit_amount_decimal = "32900bad"; }],
    ["wrong cadence", (p: any) => { p.recurring.interval_count = 1; }],
    ["wrong currency", (p: any) => { p.currency = "usd"; }],
    ["inclusive tax", (p: any) => { p.tax_behavior = "inclusive"; }],
    ["non-tiered scheme", (p: any) => { p.billing_scheme = "per_unit"; }],
    ["volume tier mode", (p: any) => { p.tiers_mode = "volume"; }],
    ["wrong metadata price", (p: any) => { p.metadata.list_price_cents = "1"; }],
    ["missing metadata", (p: any) => { delete p.metadata; }],
    ["stale catalogue", (p: any) => { p.metadata.catalogue_version = "old"; }],
    ["wrong stream", (p: any) => { p.metadata.stream_tier = "stream-water"; }],
    ["wrong metadata term", (p: any) => { p.metadata.term_months = "12"; }],
    ["wrong discount model", (p: any) => { p.metadata.discount_model = "volume"; }],
    ["wrong lookup key", (p: any) => { p.lookup_key = "wrong"; }],
  ] as const)("rejects %s and never creates a replacement", async (_label, damage) => {
    const price = savedSixMonthPrice();
    damage(price);
    pricesList.mockResolvedValue({ data: [price] });
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).rejects.toThrow(/six-month/);
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("does not cache rejected saved prices", async () => {
    const bad = savedSixMonthPrice();
    bad.tiers[0].unit_amount = 1;
    pricesList.mockResolvedValueOnce({ data: [bad] }).mockResolvedValueOnce({ data: [savedSixMonthPrice()] });
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).rejects.toThrow(/six-month/);
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).resolves.toBe("price_saved_six");
    expect(pricesList).toHaveBeenCalledTimes(2);
  });

  it("creates canonical six-month pricing without requiring expanded create output", async () => {
    pricesList.mockResolvedValue({ data: [] });
    pricesCreate.mockResolvedValue({ id: "price_created_six" });
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).resolves.toBe("price_created_six");
    expect(pricesCreate).toHaveBeenCalledWith(expect.objectContaining({
      currency: "cad", recurring: { interval: "month", interval_count: 6 },
      tax_behavior: "exclusive", billing_scheme: "tiered", tiers_mode: "graduated", tiers: buildGraduatedTiers(32900),
      lookup_key: buildLookupKey("all-access", 32900, CATALOGUE_VERSION, "cad", undefined, 6),
      metadata: { catalogue_version: CATALOGUE_VERSION, stream_tier: "all-access", term_months: "6", list_price_cents: "32900", discount_model: "graduated" },
    }));
  });

  it("validates expanded actual tiers when reading a concurrent creation winner", async () => {
    pricesList.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [savedSixMonthPrice()] });
    pricesCreate.mockRejectedValue(new Error("lookup key already exists"));
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).resolves.toBe("price_saved_six");
    expect(pricesList).toHaveBeenCalledTimes(2);
    expect(pricesList.mock.calls[1][0].expand).toEqual(["data.tiers"]);
  });

  it("rejects a malformed concurrent creation winner", async () => {
    const bad = savedSixMonthPrice();
    bad.tiers[0].unit_amount = 1;
    pricesList.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [bad] });
    pricesCreate.mockRejectedValue(new Error("lookup key already exists"));
    await expect(getOrCreateTeamPrice("all-access", 32900, "cad", undefined, 6)).rejects.toThrow(/six-month/);
  });

  it.each([
    ["stream-water", 32900, "cad", undefined],
    ["all-access", 32900, "usd", undefined],
    ["all-access", 1, "cad", undefined],
    ["all-access", 32900, "cad", [{ min: 1, max: Infinity, rate: 0 }]],
  ] as const)("refuses unsupported six-month offer %s/%s/%s", async (tier, cents, currency, bands) => {
    await expect(getOrCreateTeamPrice(tier, cents, currency, bands, 6)).rejects.toThrow(/Six-month/);
    expect(pricesList).not.toHaveBeenCalled();
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("verifies the current annual price again after a concurrent creation", async () => {
    pricesList.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [{ ...canadianAnnualPrice(), id: "price_annual_winner" }] });
    pricesCreate.mockRejectedValue(new Error("lookup key already exists"));
    await expect(getOrCreateTeamAnnualPrice("all-access", 59900)).resolves.toBe("price_annual_winner");
    const params = { lookup_keys: [buildLookupKey("all-access", 59900)], active: true, limit: 1, expand: ["data.tiers"] };
    expect(pricesList.mock.calls.map(call => call[0])).toEqual([params, params]);
    expect(pricesCreate.mock.calls[0][0]).toMatchObject({
      currency: "cad", recurring: { interval: "year" }, tax_behavior: "exclusive",
      billing_scheme: "tiered", tiers_mode: "graduated", tiers: buildGraduatedTiers(59900),
      lookup_key: buildLookupKey("all-access", 59900),
      product_data: { name: "Echelon for Teams — All Streams (annual, per operator)" },
      metadata: { catalogue_version: CATALOGUE_VERSION, stream_tier: "all-access", term_months: "12", list_price_cents: "59900", discount_model: "graduated" },
    });
  });
});

describe("US six-month Stripe price", () => {
  beforeEach(() => {
    resetTeamPriceCache();
    pricesList.mockReset();
    pricesCreate.mockReset();
  });

  it("provisions and reuses only the US graduated licensed six-month price", async () => {
    const { usTeamFixture } = await import("./usTeamBilling.fixture");
    const { US_TEAM_VOLUME_BANDS } = await import("../../shared/teamPricing");
    const { price } = usTeamFixture("all-access", 2, 6);
    pricesList.mockResolvedValue({ data: [] });
    pricesCreate.mockResolvedValue(price);
    const request = () => getOrCreateTeamPrice("all-access", 42900, "usd", US_TEAM_VOLUME_BANDS, 6);
    await expect(request()).resolves.toBe(price.id);
    await expect(request()).resolves.toBe(price.id);
    expect(pricesCreate).toHaveBeenCalledTimes(1);
    expect(pricesCreate.mock.calls[0][0]).toMatchObject({
      recurring: { interval: "month", interval_count: 6 }, currency: "usd", tax_behavior: "exclusive",
      lookup_key: price.lookup_key, expand: ["tiers"], metadata: price.metadata,
    });
    expect(price.lookup_key).toContain("echelon_teams_6mo_all-access_42900_usd_b");
    const tiers = pricesCreate.mock.calls[0][0].tiers;
    expect(tiers).toEqual([
      { up_to: 9, unit_amount: 42900 }, { up_to: 24, unit_amount: 38610 },
      { up_to: 49, unit_amount: 36465 }, { up_to: 99, unit_amount: 34320 },
      { up_to: 249, unit_amount: 32175 }, { up_to: "inf", unit_amount: 30030 },
    ]);
    for (let seats = 2; seats <= 500; seats++) {
      expect(stripeGraduatedCharge(tiers, seats)).toBe(getTeamTotalPriceCents("united-states", "all-access", seats, 6));
    }
    resetTeamPriceCache();
    pricesList.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [price] });
    pricesCreate.mockRejectedValueOnce(new Error("lookup already exists"));
    await expect(request()).resolves.toBe(price.id);
  });

  it("prevents unsupported amounts, bands, streams and mixed currency before a Stripe request", async () => {
    const { US_TEAM_VOLUME_BANDS } = await import("../../shared/teamPricing");
    await expect(getOrCreateTeamPrice("stream-water", 42900, "usd", US_TEAM_VOLUME_BANDS, 6)).rejects.toThrow();
    await expect(getOrCreateTeamPrice("all-access", 42900, "usd", undefined, 6)).rejects.toThrow();
    await expect(getOrCreateTeamPrice("all-access", 32900, "usd", US_TEAM_VOLUME_BANDS, 6)).rejects.toThrow();
    await expect(getOrCreateTeamPrice("all-access", 42900, "cad", undefined, 6)).rejects.toThrow();
    expect(pricesList).not.toHaveBeenCalled();
    expect(pricesCreate).not.toHaveBeenCalled();
  });

  it("rejects a malformed created price and inconsistent cached Stripe records", async () => {
    const { usTeamFixture } = await import("./usTeamBilling.fixture");
    const { US_TEAM_VOLUME_BANDS } = await import("../../shared/teamPricing");
    const { price } = usTeamFixture("all-access", 2, 6);
    const request = () => getOrCreateTeamPrice("all-access", 42900, "usd", US_TEAM_VOLUME_BANDS, 6);
    pricesList.mockResolvedValue({ data: [] });
    pricesCreate.mockResolvedValue({ ...price, recurring: { ...price.recurring, usage_type: "metered" } });
    await expect(request()).rejects.toThrow(/six-month/);
    for (const bad of [
      { recurring: { ...price.recurring, interval_count: 12 } },
      { metadata: { ...price.metadata, term_months: "12" } },
      { metadata: { ...price.metadata, catalogue_version: "older" } },
      { tax_behavior: "inclusive" },
      { tiers: price.tiers.map(t => ({ ...t, flat_amount: 1 })) },
      { tiers: price.tiers.map(t => ({ ...t, unit_amount_decimal: String(t.unit_amount) + ".1" })) },
    ]) {
      pricesList.mockResolvedValueOnce({ data: [{ ...price, ...bad }] });
      await expect(request()).rejects.toThrow(/six-month/);
    }
  });
});
