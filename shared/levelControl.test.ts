import { describe, expect, it } from "vitest";
import {
  alarms,
  calibrate,
  calibrationPoints,
  configure,
  initial,
  resetTrip,
  step,
  type Loop,
} from "./levelControl";

function run(s: Loop, seconds: number) {
  for (let i = 0; i < seconds; i++) s = step(s);
  return s;
}

const ids = (s: Loop) => alarms(s).map(a => a.id);

describe("Training loop LIC-101", () => {
  it("starts at an equilibrium that remains steady without noise or wall-clock time", () => {
    const s = initial();
    expect(s).toMatchObject({
      level: 60,
      measured: 60,
      current: 13.6,
      setpoint: 60,
      mode: "auto",
      output: 40,
      speed: 40,
      flow: 40,
      demand: 40,
      interlock: false,
    });
    expect(run(s, 240)).toEqual({ ...s, seconds: 240 });
    expect(ids(s)).toEqual([]);
  });

  it("separates command, drive lag, flow and volume at a manual step", () => {
    const s = configure(initial(), { mode: "manual", manual: 80 });
    expect(s).toMatchObject({
      output: 80,
      speed: 40,
      flow: 40,
      level: 60,
      seconds: 0,
    });
    const next = step(s);
    expect(next).toMatchObject({
      output: 80,
      speed: 60,
      flow: 60,
      level: 60.2,
    });
    expect(next.current).toBeCloseTo(13.632);
    expect(step(next).level).toBeCloseTo(60.5);
    expect(s.speed).toBe(40);
  });

  it("derives D from the measured slope and accumulates I only on clock ticks", () => {
    const s = configure(initial(), { setpoint: 70 });
    expect(s).toMatchObject({
      proportional: 40,
      derivative: 0,
      integral: 40,
      output: 80,
    });
    expect(configure(s, { setpoint: 70 })).toEqual(s);
    const next = step(s);
    expect(next.proportional).toBeCloseTo(39.2);
    expect(next.integral).toBeCloseTo(41.96);
    expect(next.derivative).toBeCloseTo(-0.1);
    expect(next.output).toBeCloseTo(81.06);
    expect(configure(next, { kd: 0 }).derivative).toBe(0);
  });

  it("rejects a load change with integral action and demonstrates proportional offset", () => {
    const s = configure(initial(), { fault: "demand" });
    expect(s).toMatchObject({ flow: 40, demand: 70 });
    expect(step(s).level).toBeCloseTo(59.7);
    expect(run(s, 30).level).toBeCloseTo(56.03, 2);
    const settled = run(s, 600);
    expect(settled.flow).toBeCloseTo(70, 2);
    expect(settled.level).toBeCloseTo(60, 2);
    const proportional = run(configure(s, { ki: 0, kd: 0 }), 600);
    // 40% bias + 4 × 7.5 points of error supplies the required 70 L/s.
    expect(proportional.level).toBeCloseTo(52.5);
    expect(proportional.flow).toBeCloseTo(70);
  });

  it("transfers without an output jump, even with a nonzero control error", () => {
    const moving = run(configure(initial(), { setpoint: 70 }), 10);
    const hand = configure(moving, { mode: "manual" });
    expect(hand.output).toBe(moving.output);
    const held = run(configure(hand, { manual: 33, setpoint: 50 }), 5);
    expect(held.output).toBe(33);
    const resumed = configure(held, { mode: "auto" });
    expect(resumed.output).toBeCloseTo(33);
    expect(step(resumed).output).toBeLessThan(33);
  });

  it("prevents accumulation at upper and lower output limits", () => {
    for (const setpoint of [0, 100]) {
      const extreme = configure(initial(), { setpoint, kp: 12, ki: 1 });
      const held = run(extreme, 10);
      expect(held.output).toBe(setpoint);
      expect(held.integral).toBe(40);
    }
    expect(
      configure(initial(), {
        manual: Infinity,
        setpoint: NaN,
        kp: 20,
        ki: -1,
        kd: 18,
      })
    ).toMatchObject({ setpoint: 60, manual: 40, kp: 12, ki: 0, kd: 8 });
  });

  it("shows how zero and span errors can hide an actual level error", () => {
    const s = configure(initial(), { fault: "bias" });
    expect(calibrationPoints(s)).toEqual([5.6, 18.4]);
    expect(s.measured).toBe(58);
    expect(s.current).toBeCloseTo(13.28);
    expect(ids(s)).toEqual(["bias"]);
    const settled = run(s, 600);
    expect(settled.measured).toBeCloseTo(60, 2);
    expect(settled.level).toBeCloseTo(62.5, 2);
    const repaired = calibrate(settled);
    expect(calibrationPoints(repaired)).toEqual([4, 20]);
    expect(repaired.measured).toBe(settled.level);
    expect(repaired.seconds).toBe(settled.seconds);
    expect(ids(repaired)).toEqual([]);
  });

  it("distinguishes missing current from a valid empty reading", () => {
    const failed = configure(initial(), { fault: "signal" });
    expect(failed).toMatchObject({
      current: 0,
      measured: null,
      output: 0,
      flow: 0,
    });
    expect(calibrationPoints(failed)).toEqual([0, 0]);
    expect(calibrate(failed)).toBe(failed);
    const drained = run(failed, 200);
    expect(drained).toMatchObject({ level: 0, demand: 0 });
    expect(ids(drained)).toEqual(["signal"]);
    const healthy = configure(drained, { fault: "normal" });
    expect(healthy).toMatchObject({ measured: 0, current: 4 });
    expect(ids(healthy)).toEqual(["low"]);
  });

  it("inhibits a tripped drive in either mode even when the level reading is valid", () => {
    const tripped = configure(initial(), { fault: "trip" });
    expect(tripped).toMatchObject({
      speed: 0,
      output: 0,
      flow: 0,
      measured: 60,
    });
    expect(ids(tripped)).toEqual(["trip"]);
    const hand = configure(tripped, { mode: "manual", manual: 100 });
    expect(run(hand, 80).flow).toBe(0);
    expect(ids(run(hand, 80))).toEqual(["trip", "low"]);
    expect(resetTrip(hand)).toBe(hand);
  });

  it("latches high-high on independent physical level with invalid LT-101", () => {
    const hand = configure(initial(), { mode: "manual", manual: 100 });
    expect(ids(run(hand, 40))).toEqual(["high"]);
    const noSignal = configure(hand, { fault: "signal" });
    const latched = run(noSignal, 51);
    expect(latched.level).toBeGreaterThanOrEqual(90);
    expect(latched).toMatchObject({ interlock: true, output: 0, speed: 0 });
    expect(ids(latched)).toEqual(["high-high", "signal"]);
    expect(resetTrip(latched)).toBe(latched);
    expect(resetTrip({ ...latched, level: 85 }).interlock).toBe(true);
    const recovered = configure(run(latched, 13), {
      fault: "normal",
      manual: 40,
    });
    expect(recovered).toMatchObject({ interlock: true, flow: 0, output: 0 });
    expect(resetTrip(recovered)).toMatchObject({
      interlock: false,
      output: 40,
    });
  });
});
