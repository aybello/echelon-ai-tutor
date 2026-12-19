import { describe, expect, it } from "vitest";
import { basinHours, wetWellFlow } from "./WastewaterFlowLab";

describe("US flow lab", () => {
  it("converts MGD to gallons per hour before computing basin time", () => {
    expect(basinHours(1.6)).toBe(3);
    expect(basinHours(3.2)).toBe(1.5);
    expect(basinHours(0.4)).toBe(12);
    for (let tenths = 4; tenths <= 32; tenths++) {
      const gallonsPerHour = tenths * 100_000 / 24;
      expect(basinHours(tenths / 10) * gallonsPerHour).toBeCloseTo(200_000, 7);
    }
  });

  it("adds ongoing inflow once and keeps net drawdown fixed", () => {
    expect(wetWellFlow(60)).toEqual({ net: 240, discharge: 300 });
    for (let inflow = 0; inflow <= 240; inflow += 10) {
      const { net, discharge } = wetWellFlow(inflow);
      expect(net * 5).toBe(1_200);
      expect((discharge - inflow) * 5).toBe(1_200);
    }
  });

  it("admits zero wet well inflow but requires positive basin throughput", () => {
    expect(wetWellFlow(0)).toEqual({ net: 240, discharge: 240 });
    expect(() => basinHours(0)).toThrow(RangeError);
    for (const invalid of [NaN, Infinity, -1]) {
      expect(() => basinHours(invalid)).toThrow(RangeError);
      expect(() => wetWellFlow(invalid)).toThrow(RangeError);
    }
  });
});
