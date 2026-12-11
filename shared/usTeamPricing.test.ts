import { describe, it, expect } from "vitest";
import {
  US_TEAM_BASE_PRICE_USD,
  getUsTeamBasePriceUsdCents,
  getUsTeamTotalPriceUsdCents,
  getUsTeamEffectiveSeatPriceUsdCents,
  getTeamTotalPriceCents,
  formatTeamPriceUSD,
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
