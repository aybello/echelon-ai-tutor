import { afterEach, expect, it, vi } from "vitest";
import { seatSeed, stateSeed, validSeats } from "./TeamPlanControls";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["", "", "2"],
  ["?seats=7", "7", "7"],
  ["?seats=1", "1", "2"],
  ["?seats=500", "500", "500"],
  ["?seats=501", "501", "2"],
  ["?seats=100000", "", "2"],
  ["?seats=4&seats=9", "", "2"],
  ["?seats=1e2", "", "2"],
  ["?seats=0.1", "", "2"],
])("accepts only one whole team size in range from %s", (search, planning, purchase) => {
  vi.stubGlobal("window", { location: { search } });
  expect(seatSeed(true)).toBe(planning);
  expect(seatSeed(false)).toBe(purchase);
});

it("keeps estimates optional only while planning", () => {
  for (const quantity of ["", "1", "99999"]) {
    expect(validSeats(quantity, true)).toBe(true);
    expect(validSeats(quantity, false)).toBe(false);
  }
  for (const quantity of ["0", "-4", "2.4", "2e2", "100000"]) {
    expect(validSeats(quantity, true)).toBe(false);
    expect(validSeats(quantity, false)).toBe(false);
  }
});

it.each([["?state=NY", "NY"], ["?state=NY&state=TX", ""], ["?state=unknown", ""]])(
  "keeps the same unambiguous state on both paths for %s", (search, expected) => {
    vi.stubGlobal("window", { location: { search } });
    expect(stateSeed()).toBe(expected);
  },
);
