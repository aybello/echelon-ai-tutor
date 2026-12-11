import { describe, it, expect } from "vitest";
import {
  US_TEAM_BASE_PRICE_USD,
  getUsTeamBasePriceUsdCents,
  getUsTeamTotalPriceUsdCents,
  getUsTeamEffectiveSeatPriceUsdCents,
  getTeamTotalPriceCents,
  getTeamBasePriceCents,
  formatTeamPriceUSD,
  teamRegionCurrency,
  teamRegionExamFamily,
  isTeamRegion,
  isCanadianTeamRegion,
  TEAM_REGION_VALUES,
  CANADIAN_TEAM_REGION_VALUES,
} from "./teamPricing";

describe("US team pricing (USD)", () => {
  it("prices one stream at US$449 and all streams at US$549 per operator", () => {
    expect(getUsTeamBasePriceUsdCents("stream-water")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-wastewater")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-water-dist")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("stream-wastewater-coll")).toBe(44900);
    expect(getUsTeamBasePriceUsdCents("all-access")).toBe(54900);
  });

  it("applies the same graduated volume bands as the CAD ladder", () => {
    // Same numeric base → identical graduated totals; only the currency differs.
    for (const seats of [1, 9, 10, 24, 25, 49, 50, 120]) {
      expect(getUsTeamTotalPriceUsdCents("all-access", seats)).toBe(
        getTeamTotalPriceCents("ontario", "all-access", seats),
      );
    }
  });

  it("gives a discounted effective seat price above the volume thresholds", () => {
    const list = getUsTeamBasePriceUsdCents("stream-water");
    expect(getUsTeamEffectiveSeatPriceUsdCents("stream-water", 1)).toBe(list); // no discount
    expect(getUsTeamEffectiveSeatPriceUsdCents("stream-water", 60)).toBeLessThan(list); // volume discount
  });

  it("formats USD team amounts", () => {
    expect(formatTeamPriceUSD(44900)).toBe("US$449");
    expect(formatTeamPriceUSD(54900)).toBe("US$549");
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

  it("prices US team base at the same $449/$549 figures", () => {
    expect(getTeamBasePriceCents("united-states", "stream-water")).toBe(44900);
    expect(getTeamBasePriceCents("united-states", "all-access")).toBe(54900);
  });

  it("is excluded from the public (Canadian) team region UI set", () => {
    // Valid as a region, but not offered in the client selector while held.
    expect(TEAM_REGION_VALUES).toContain("united-states");
    expect(CANADIAN_TEAM_REGION_VALUES).not.toContain("united-states");
    expect(isCanadianTeamRegion("united-states")).toBe(false);
    expect(isCanadianTeamRegion("ontario")).toBe(true);
  });
});
