import { describe, expect, it } from "vitest";
import { equipment, topics } from "@shared/controlLesson";
import { alarms, configure, initial, step } from "@shared/levelControl";
import {
  clock,
  current,
  length,
  locked,
  pct,
  rate,
  reduce,
  start,
  startup,
  type Run,
} from "./console";
import { pins } from "./pins";
import { controlQuestions } from "./questions";

const advance = (run: Run, count: number) =>
  reduce(run, { type: "tick", count });

describe("SCADA training console", () => {
  it("opens with a real 50 to 60 percent step response that continues without a jump", () => {
    const run = startup();
    expect(run.samples).toHaveLength(61);
    let sample: ReturnType<typeof initial> = {
      ...initial(),
      level: 50,
      measured: 50,
      setpoint: 50,
      current: 12,
    };
    for (let t = 0; t <= 60; t++) {
      if (t === 12) sample = configure(sample, { setpoint: 60 });
      expect(run.samples[t]).toEqual(sample);
      sample = step(sample);
    }
    expect(run.samples[11]).toMatchObject({ level: 50, flow: 40, output: 40 });
    expect(run.samples[12]).toMatchObject({ level: 50, flow: 40, output: 80 });
    expect(run.events.map(e => e.time)).toEqual([12, 0]);
    expect(current(advance(run, 1))).toEqual(sample);
  });

  it("records operator actions at simulation time without inventing elapsed samples", () => {
    const original = advance(start(), 3);
    const changed = reduce(original, { type: "response", delta: 10 });
    expect(changed.events[0]).toMatchObject({ time: 3, kind: "action" });
    expect(changed.events[0].text).toContain("70%");
    const manual = reduce(changed, { type: "set", patch: { mode: "manual" } });
    expect(manual.events[0].text).toMatch(/manual/i);
    expect(reduce(manual, { type: "response", delta: -10 })).toBe(manual);
    const draw = reduce(manual, { type: "set", patch: { fault: "demand" } });
    expect(draw.events[0].text).toMatch(/demand/i);
    expect(draw.samples.map(s => s.seconds)).toEqual([0, 1, 2, 3]);
    expect(current(draw)).toMatchObject({
      mode: "manual",
      demand: 70,
      setpoint: 70,
    });
    expect(current(original)).toMatchObject({
      mode: "auto",
      demand: 40,
      setpoint: 60,
    });
  });

  it("keeps acknowledgement separate from the high-high latch and from other alarms", () => {
    const hand = reduce(start(), {
      type: "set",
      patch: { mode: "manual", manual: 100 },
    });
    const stopped = advance(hand, 51);
    expect(locked(current(stopped))).toBe(true);
    expect(alarms(current(stopped)).map(a => a.id)).toEqual([
      "high-high",
      "high",
    ]);
    const ack = reduce(stopped, { type: "ack", id: "high-high" });
    expect(ack.acknowledged).toEqual(["high-high"]);
    expect(ack.samples).toBe(stopped.samples);
    expect(reduce(ack, { type: "ack", id: "high-high" })).toBe(ack);
    expect(reduce(ack, { type: "tripReset" })).toBe(ack);
    const ready = advance(ack, 13);
    expect(ready.events).toEqual(ack.events);
    expect(ready.acknowledged).toEqual(["high-high"]);
    const safe = reduce(ready, { type: "set", patch: { manual: 40 } });
    const reset = reduce(safe, { type: "tripReset" });
    expect(locked(current(reset))).toBe(false);
    expect(reset.acknowledged).toEqual([]);
    expect(alarms(current(reset)).map(a => a.id)).toEqual(["high"]);
    expect(reset.events.filter(e => e.kind === "clear")).toHaveLength(1);
    expect(reduce(reset, { type: "ack", id: "high-high" })).toBe(reset);
  });

  it("restores two-point drift, logs one return to normal, and requires fresh acknowledgement on recurrence", () => {
    const active = reduce(start("bias"), { type: "ack", id: "bias" });
    const held = advance(active, 10);
    expect(held.events.filter(e => e.kind === "alarm")).toHaveLength(1);
    const corrected = reduce(held, { type: "calibrate" });
    expect(current(corrected).measured).toBe(current(held).level);
    expect(corrected.samples).toHaveLength(11);
    expect(corrected.acknowledged).toEqual([]);
    expect(corrected.events.filter(e => e.kind === "clear")).toHaveLength(1);
    expect(reduce(corrected, { type: "calibrate" })).toBe(corrected);
    const repeated = reduce(corrected, {
      type: "set",
      patch: { fault: "bias" },
    });
    expect(repeated.events.filter(e => e.kind === "alarm")).toHaveLength(2);
    expect(repeated.acknowledged).toEqual([]);
  });

  it("keeps invalid telemetry as a gap and clears all history on a fresh run", () => {
    const lost = advance(start("signal"), 10);
    expect(lost.samples.every(s => s.measured === null)).toBe(true);
    expect(locked(current(lost))).toBe(true);
    expect(reduce(lost, { type: "response", delta: 10 })).toBe(lost);
    expect(reduce(lost, { type: "calibrate" })).toBe(lost);
    const returned = reduce(lost, { type: "set", patch: { fault: "normal" } });
    expect(returned.samples.slice(0, -1).every(s => s.measured === null)).toBe(
      true
    );
    expect(current(returned).measured).toBeCloseTo(56);
    expect(locked(current(returned))).toBe(false);
    const restarted = reduce(returned, { type: "start", fault: "trip" });
    expect(restarted).toEqual(start("trip"));
    expect(locked(current(restarted))).toBe(true);
  });

  it("limits history to two minutes and the last 60 events, newest event first", () => {
    let run = start();
    for (let i = 0; i < 90; i++) {
      run = advance(run, 2);
      run = reduce(run, { type: "response", delta: i % 2 ? -1 : 1 });
    }
    expect(run.samples.map(s => s.seconds)).toEqual(
      Array.from({ length: 121 }, (_, i) => 60 + i)
    );
    expect(run.events.map(e => e.time)).toEqual(
      Array.from({ length: 60 }, (_, i) => 180 - i * 2)
    );
  });

  it("formats the same sample in both systems without confusing zero and signal loss", () => {
    expect(clock(61)).toBe("01:01");
    expect(rate(40, false)).toBe("40.0 L/s");
    expect(rate(40, true)).toBe("634 gpm");
    expect(length(60, false)).toBe("6.00 m");
    expect(length(60, true)).toBe("19.69 ft");
    expect(pct(0)).toBe("0.0%");
    expect(pct(null)).toBe("No signal");
  });
});

it("links every quiz concept to an inspectable part and covers every study topic", () => {
  expect(controlQuestions).toHaveLength(16);
  expect(new Set(controlQuestions.map(q => q.question.prompt)).size).toBe(16);
  expect(pins.twin).toHaveLength(equipment.length);
  for (const topic of topics) {
    expect(controlQuestions.filter(q => q.step === topic)).toHaveLength(4);
  }
  for (const { part, question: q } of controlQuestions) {
    expect(equipment[part]?.[0]).toBeTruthy();
    const [x, y] = pins.twin[part];
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(884);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(514);
    expect(new Set(q.choices).size).toBe(4);
    expect(q.choices[q.correct]?.trim()).toBeTruthy();
    expect(q.explanation.trim()).toBeTruthy();
  }
  expect(new Set(controlQuestions.map(q => q.part)).size).toBe(
    equipment.length
  );
});
