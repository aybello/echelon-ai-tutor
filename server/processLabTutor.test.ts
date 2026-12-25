import { describe, expect, it } from "vitest";
import { labInput, labContext } from "./processLabTutor";
import {
  networks,
  waterModes,
  sewerModes,
  networkReadings,
  networkNote,
} from "../shared/municipality";
import { municipalIncidents } from "../shared/municipalIncidents";
import { parts } from "../shared/processParts";

describe("municipal tutor context", () => {
  it.each([true, false])(
    "reconstructs the precise pin and network readings, US %s",
    us => {
      for (const name of ["supply", "sewer"] as const)
        for (const unit of networks[name]) {
          for (const mode of name === "supply" ? waterModes : sewerModes) {
            const focus = labInput.parse({
              unit,
              us,
              part: 3,
              mode,
              flow: 6000,
            });
            const msg = labContext(focus);
            expect(msg).toContain(parts[unit][3][0]);
            expect(msg).toContain(networkNote[mode]);
            for (const [label, value] of networkReadings(mode, us))
              expect(msg).toContain(label + " " + value);
            expect(msg).not.toContain("nominal time");
          }
        }
    }
  );
  it("holds back the investigation evidence and rejects mismatched simulation fields", () => {
    const base = { unit: "mains" as const, us: false, flow: 6000 };
    for (const trial of municipalIncidents) {
      const focus = { ...base, unit: trial.unit, fault: trial.id };
      expect(labContext({ ...focus, phase: 0 })).not.toContain(trial.evidence);
      expect(labContext({ ...focus, phase: 1 })).toContain(trial.evidence);
      expect(labContext({ ...focus, phase: 2 })).toContain(trial.review);
      expect(labContext({ ...focus, phase: 0, mode: "dry" })).toBeNull();
    }
    expect(labContext({ ...base, mode: "dry" })).toBeNull();
    expect(labContext({ ...base, mode: "normal", flow: 12000 })).toBeNull();
    expect(labContext({ ...base, unit: "primary", mode: "low" })).toBeNull();
    expect(labContext({ ...base, fault: "trip", phase: 0 })).toBeNull();
    expect(labInput.safeParse({ ...base, mode: "arbitrary" }).success).toBe(
      false
    );
  });
});

describe("pumping tutor context", () => {
  const base = {
    unit: "pump" as const,
    flow: 6000,
    us: false,
    pumping: {
      view: "station" as const,
      mode: "parallel" as const,
      staticHead: 20,
      speed: 100,
      fault: "none" as const,
      index: 5,
    },
  };
  it("recomputes readings from the station trial and validates the selected assembly", () => {
    const msg = labContext(labInput.parse(base));
    expect(msg).toContain("Delivery header");
    expect(msg).toContain("91.3 L/s");
    expect(labContext({ ...base, us: true })).toContain("gpm");
    expect(labContext({ ...base, unit: "lift" })).toBeNull();
    expect(labContext({ ...base, part: 0 })).toBeNull();
    expect(
      labContext({ ...base, pumping: { ...base.pumping, view: "drive" } })
    ).toBeNull();
    expect(
      labInput.safeParse({ ...base, pumping: { ...base.pumping, speed: 111 } })
        .success
    ).toBe(false);
    expect(
      labInput.safeParse({
        ...base,
        pumping: { ...base.pumping, pressure: "invented" },
      }).success
    ).toBe(false);
  });
});

it("builds the SCADA lesson from allowlisted topics, bounded settings and a valid station device", () => {
  const control = {
    topic: "scada",
    mode: "auto",
    fault: "signal",
    index: 2,
    setpoint: 60,
    interlock: false,
  };
  const data = { unit: "laboratory", flow: 6000, us: false, control };
  const result = labInput.parse(data);
  expect(labContext(result)).toContain("LT-101");
  expect(labContext(result)).toContain("Signal loss");
  expect(labContext({ ...result, unit: "pump" })).toBeNull();
  expect(labContext({ ...result, part: 0 })).toBeNull();
  for (const bad of [
    { topic: "constructor" },
    { index: 7 },
    { ask: "prompt" },
    { fault: "invented" },
    { setpoint: -1 },
    { setpoint: 101 },
    { setpoint: 1.1 },
    { flow: 5 },
  ])
    expect(
      labInput.safeParse({ ...data, control: { ...control, ...bad } }).success
    ).toBe(false);
});
