import { describe, it, expect } from "vitest";
import { US_STATE_PRACTICE_BANKS } from "./pennsylvaniaBanks";
import {
  US_STATE_USD_PRICE_CENTS,
  US_STATE_USD_TIERS,
  usStateUsdPriceCents,
} from "./usStatePricing";

const TIER_VALUES = Object.values(US_STATE_USD_TIERS);

describe("US state-bank USD pricing", () => {
  it("prices every practice bank exactly once", () => {
    const keys = US_STATE_PRACTICE_BANKS.map(b => b.courseKey);
    for (const key of keys) {
      expect(usStateUsdPriceCents(key), `missing price for ${key}`).toBeTypeOf("number");
    }
    // No stray keys beyond the live bank list.
    expect(Object.keys(US_STATE_USD_PRICE_CENTS).sort()).toEqual([...keys].sort());
  });

  it("uses only the four published tier amounts", () => {
    for (const [key, cents] of Object.entries(US_STATE_USD_PRICE_CENTS)) {
      expect(TIER_VALUES, `${key} is off-ladder`).toContain(cents);
    }
  });

  it("locks the agreed tier ladder", () => {
    expect(US_STATE_USD_TIERS).toEqual({ entry: 7900, standard: 12900, advanced: 17900, top: 22900 });
  });

  it("maps explicit single levels to the right tier (spot checks)", () => {
    expect(usStateUsdPriceCents("tx-water-a")).toBe(22900); // Class A → top
    expect(usStateUsdPriceCents("tx-water-b")).toBe(17900); // Class B → advanced
    expect(usStateUsdPriceCents("tx-water-c")).toBe(12900); // Class C → standard
    expect(usStateUsdPriceCents("tx-wastewater-d")).toBe(7900); // Class D → entry
    expect(usStateUsdPriceCents("ne-water-operator-grade-iv")).toBe(22900); // Grade IV → top
    expect(usStateUsdPriceCents("fl-water-distribution-l3")).toBe(12900); // Florida Level 3 is the entry level; owner set US$129
  });

  it("prices level ranges at the entry level of the range (spot checks)", () => {
    expect(usStateUsdPriceCents("ky-wastewater-treatment")).toBe(7900); // Classes I–IV → entry
    expect(usStateUsdPriceCents("fl-wastewater-treatment")).toBe(7900); // Class A–D → entry
    expect(usStateUsdPriceCents("la-water-treatment")).toBe(7900); // Class 1–4 → entry
    expect(usStateUsdPriceCents("mn-water-supply")).toBe(7900); // Class A–E → entry
  });

  it("prices generic single-license certs at the standard tier (spot checks)", () => {
    expect(usStateUsdPriceCents("ny-water-treatment")).toBe(12900);
    expect(usStateUsdPriceCents("abc-water-treatment")).toBe(12900);
    expect(usStateUsdPriceCents("wv-wastewater-treatment")).toBe(12900);
  });

  it("returns undefined for an unknown key", () => {
    expect(usStateUsdPriceCents("not-a-course")).toBeUndefined();
  });
});
