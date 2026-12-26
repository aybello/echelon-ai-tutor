import { describe, it, expect } from "vitest";
import {
  US_TEAM_BASE_PRICE_USD,
  US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS,
  supportsTeamTerm,
  US_TEAM_VOLUME_BANDS,
  getUsTeamBasePriceUsdCents,
  getUsTeamTotalPriceUsdCents,
  getUsTeamEffectiveSeatPriceUsdCents,
  getTeamTotalPriceCents,
  getTeamBasePriceCents,
  getTeamEffectiveDiscountPct,
  formatTeamPriceUSD,
  teamRegionCurrency,
  teamRegionExamFamily,
  teamBandsForRegion,
  isTeamRegion,
  isCanadianTeamRegion,
  TEAM_REGION_VALUES,
  CANADIAN_TEAM_REGION_VALUES,
} from "./teamPricing";

describe("US team pricing (USD)", () => {
  it("prices one stream at US$449 and all streams at US$749 (widened gap)", () => {
    expect(getUsTeamBasePriceUsdCents("stream-water")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-wastewater")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-water-dist")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-wastewater-coll")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("all-access")).toBe(74900);
  });

  it("offers six months only for All Streams at the US graduated rates", () => {
    expect(US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS).toBe(42_900);
    expect(getUsTeamBasePriceUsdCents("all-access", 6)).toBe(42_900);
    expect(getTeamBasePriceCents("ontario", "all-access", 6)).toBe(32_900);
    for (const tier of ["stream-water", "stream-wastewater", "stream-water-dist", "stream-wastewater-coll"] as const) {
      expect(supportsTeamTerm("united-states", tier, 6)).toBe(false);
      expect(() => getUsTeamTotalPriceUsdCents(tier, 2, 6)).toThrow(/All Streams/);
    }
    // Every marginal seat is discounted in its own band only.
    let total = 0;
    for (let seats = 1; seats <= 500; seats++) {
      total += seats < 10 ? 42_900 : seats < 25 ? 38_610 : seats < 50 ? 36_465 :
        seats < 100 ? 34_320 : seats < 250 ? 32_175 : 30_030;
      expect(getUsTeamTotalPriceUsdCents("all-access", seats, 6)).toBe(total);
      expect(getUsTeamEffectiveSeatPriceUsdCents("all-access", seats, 6)).toBe(Math.round(total / seats));
    }
  });

  it("applies deeper enterprise volume bands (25% marginal at 100+, 30% at 250+)", () => {
    expect(US_TEAM_VOLUME_BANDS.map(b => b.rate)).toEqual([0, 0.10, 0.15, 0.20, 0.25, 0.30]);
    // Graduated (non-retroactive): the blended discount rises with order size.
    expect(getTeamEffectiveDiscountPct("united-states", "all-access", 1)).toBe(0);
    const d60 = getTeamEffectiveDiscountPct("united-states", "all-access", 60);
    const d120 = getTeamEffectiveDiscountPct("united-states", "all-access", 120);
    const d300 = getTeamEffectiveDiscountPct("united-states", "all-access", 300);
    expect(d60).toBeLessThan(d120);
    expect(d120).toBeLessThan(d300);
    // The deeper US bands beat the national ladder for the same large order.
    expect(d300).toBeGreaterThan(getTeamEffectiveDiscountPct("ontario", "all-access", 300));
  });

  it("gives a discounted effective seat price above the volume thresholds", () => {
    const list = getUsTeamBasePriceUsdCents("stream-water");
    expect(getUsTeamEffectiveSeatPriceUsdCents("stream-water", 1)).toBe(list);
    expect(getUsTeamEffectiveSeatPriceUsdCents("stream-water", 120)).toBeLessThan(list);
  });

  it("matches the region-aware total via the United States region", () => {
    for (const seats of [2, 9, 10, 60, 120, 300]) {
      expect(getTeamTotalPriceCents("united-states", "all-access", seats)).toBe(
        getUsTeamTotalPriceUsdCents("all-access", seats),
      );
    }
  });

  it("formats USD team amounts", () => {
    expect(formatTeamPriceUSD(44900)).toBe("US$449");
    expect(formatTeamPriceUSD(74900)).toBe("US$749");
  });

  it("covers every stream tier", () => {
    expect(Object.keys(US_TEAM_BASE_PRICE_USD).sort()).toEqual(
      ["all-access", "stream-wastewater", "stream-wastewater-coll", "stream-water", "stream-water-dist"],
    );
  });
});

describe("United States team region", () => {
  it("is a valid team region charged in USD", () => {
    expect(isTeamRegion("united-states")).toBe(true);
    expect(teamRegionCurrency("united-states")).toBe("usd");
    expect(teamRegionCurrency("ontario")).toBe("cad");
    expect(teamRegionCurrency("western")).toBe("cad");
    expect(teamRegionCurrency("nova-scotia")).toBe("cad");
  });

  it("resolves to the dedicated US state exam family", () => {
    expect(teamRegionExamFamily("united-states")).toBe("us-state");
    expect(teamRegionExamFamily("ontario")).toBe("ontario");
    expect(teamRegionExamFamily("nova-scotia")).toBe("western");
  });

  it("prices US team base at $449 one-stream / $749 all-streams", () => {
    expect(getTeamBasePriceCents("united-states", "stream-water")).toBe(44900);
    expect(getTeamBasePriceCents("united-states", "all-access")).toBe(74900);
  });

  it("uses deeper bands only for the US region", () => {
    expect(teamBandsForRegion("united-states")).toBe(US_TEAM_VOLUME_BANDS);
    expect(teamBandsForRegion("ontario").map(b => b.rate)).toEqual([0, 0.10, 0.15, 0.20]);
  });

  it("is excluded from the public (Canadian) team region UI set", () => {
    expect(TEAM_REGION_VALUES).toContain("united-states");
    expect(CANADIAN_TEAM_REGION_VALUES).not.toContain("united-states");
    expect(isCanadianTeamRegion("united-states")).toBe(false);
    expect(isCanadianTeamRegion("ontario")).toBe(true);
  });
});
