import { describe, expect, it } from "vitest";
import {
  calculateBod,
  calculateDilution,
  calculateRpd,
  calculateSpikeRecovery,
  formatLabPercent,
  formatLabReading,
} from "./labCalculation";

describe("Lab exercise limits", () => {
  it.each([
    ["0.9", "1.1"],
    ["1.1", "0.9"],
    ["9e-8", "1.1e-7"],
  ])("includes the exact 20%% RPD limit for %s and %s", (sample, duplicate) => {
    const result = calculateRpd({ sample, duplicate });
    expect(result).toEqual({ percent: 20, passes: true });
    expect(formatLabPercent(result!)).toBe("20.0");
  });

  it.each([
    ["10.7", 70],
    ["11.3", 130],
  ] as const)("includes the recovery limit for a spiked result of %s", (spiked, percent) => {
    const result = calculateSpikeRecovery({ unspiked: "10", spiked, added: "1" });
    expect(result).toEqual({ percent, passes: true });
    expect(formatLabPercent(result!)).toBe(percent.toFixed(1));
  });

  it("keeps a pair just above the RPD limit out of range on screen", () => {
    const result = calculateRpd({ sample: "0.9", duplicate: "1.10001" })!;
    expect(result.passes).toBe(false);
    expect(Number(formatLabPercent(result))).toBeGreaterThan(20);
  });

  it.each([
    ["10.6999", "69.99"],
    ["11.3001", "130.01"],
  ])("distinguishes a recovery outside the range at %s", (spiked, expected) => {
    const result = calculateSpikeRecovery({ unspiked: "10", spiked, added: "1" })!;
    expect(result.passes).toBe(false);
    expect(formatLabPercent(result)).toBe(expected);
  });
});

describe("Small lab readings", () => {
  it("keeps diluted trace concentrations visible", () => {
    const result = calculateDilution({
      initialConcentration: "0.01",
      initialVolume: "1",
      finalVolume: "100",
    });
    expect(formatLabReading(result!.finalConcentration, 3)).toBe("0.0001");
  });

  it("distinguishes slight oxygen depletion from a true zero", () => {
    const result = calculateBod({ initialDo: "8.5", finalDo: "8.48", dilutionFactor: "1" });
    expect(formatLabReading(result!.mgL)).toBe("0.02");
    expect(formatLabReading(0)).toBe("0.0");
    expect(formatLabReading(10, 3)).toBe("10.000");
  });

  it("rejects a nonzero measurement or dilution that underflows to zero", () => {
    expect(calculateRpd({ sample: "1e-400", duplicate: "1" })).toBeNull();
    expect(calculateDilution({
      initialConcentration: "1e-300",
      initialVolume: "1",
      finalVolume: "1e100",
    })).toBeNull();
  });
});
