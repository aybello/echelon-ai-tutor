import { describe, expect, it } from "vitest";
import { pumpSnapshot, pumpTrial } from "./commandPump";
import { ALL_SCENARIOS, SUMMIT_PUMP_CAVITATION } from "./commandScenarios";
import { defaults, solve } from "./pumpHydraulics";

describe("Summit high-lift incident", () => {
  const { id, steps } = SUMMIT_PUMP_CAVITATION;

  it("registers five choice decisions with one full-credit action each", () => {
    expect(ALL_SCENARIOS.filter(s => s.id === id)).toEqual([
      SUMMIT_PUMP_CAVITATION,
    ]);
    expect(steps).toHaveLength(5);
    for (const [index, step] of steps.entries()) {
      if (index > 0) expect(step.time > steps[index - 1].time).toBe(true);
      expect(step.judgment).toBeUndefined();
      expect(step.choices).toHaveLength(3);
      expect(new Set(step.choices.map(c => c.id)).size).toBe(3);
      expect(step.choices.filter(c => c.points === 20)).toHaveLength(1);
      expect(step.choices.every(c => c.rationale && c.consequence)).toBe(true);
    }
  });

  it("separates recorded readings from the model before and after the transfer", () => {
    expect(steps[1].telemetry).toEqual(steps[0].telemetry);
    expect(steps[2].telemetry).toEqual(steps[0].telemetry);
    expect(steps[4].telemetry).toEqual(steps[3].telemetry);
    for (const [index, step] of steps.entries()) {
      const restricted = index < 3;
      const duty = solve({
        ...defaults,
        fault: restricted ? "suction" : "none",
      });
      expect(pumpSnapshot(index)).toMatchObject({
        pump: restricted ? "P-101" : "P-102",
        speed: 100,
        restricted,
        ...duty,
      });
      const reading = (label: string) =>
        step.telemetry.find(t => t.label === label)!;
      expect(reading("Model flow")).toMatchObject({
        value: duty.flow.toFixed(1),
        unit: "L/s",
        trend: [],
      });
      expect(reading("Model NPSH margin")).toMatchObject({
        value: duty.margin.toFixed(2),
        unit: "m",
        trend: [],
        status: restricted ? "critical" : "warning",
      });
      for (const label of ["Vibration", "Strainer drop"]) {
        const { value, trend } = reading(label);
        expect(trend.at(-1)).toBe(Number(value));
        if (restricted) expect(Number(value)).toBeGreaterThan(trend[0]);
      }
    }
  });

  it("keeps a reduced-speed or standby trial separate from the alarm record", () => {
    const alarm = pumpSnapshot(0);
    const recorded = structuredClone(steps[0].telemetry);
    expect(alarm.margin).toBeCloseTo(-0.4);
    expect(pumpTrial("P-101", 85).margin).toBeGreaterThan(0);
    expect(pumpTrial("P-102", 100).margin).toBeCloseTo(0.458, 3);
    expect(pumpSnapshot(0)).toEqual(alarm);
    expect(steps[0].telemetry).toEqual(recorded);
  });
});
