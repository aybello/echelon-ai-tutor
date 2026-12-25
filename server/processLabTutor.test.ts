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
import { calculate, defaults, products } from "../shared/dosing";
import {
  chemicals,
  equipment as dosingEquipment,
} from "../shared/dosingLesson";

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

describe("chemical feed tutor context", () => {
  const dosing = defaults("chlorine");
  const base = { unit: "laboratory" as const, us: false, flow: 6000, dosing };

  it("uses the station flow, measured feed and selected equipment in the course units", () => {
    const context = labContext(labInput.parse(base));
    for (const fact of [
      "Water flow 10,000 m³/day",
      "target mass 25.00 kg/day",
      "nominal 150.00 g/L",
      "Required feed 6.94 L/h",
      "pump command 46.3%",
      "Solution feed 6.94 L/h",
      "delivered dose 2.500 mg/L",
      "108.0 h to empty",
      "Never recommend real doses",
    ])
      expect(context).toContain(fact);
    const us = labContext({ ...base, us: true });
    for (const value of [
      "2.642 MGD",
      "55.12 lb/day",
      "1.835 US gal/h",
      "34.8 psi",
    ])
      expect(us).toContain(value);
    for (const [index, [tag, title]] of dosingEquipment.entries()) {
      const message = labContext({ ...base, dosing: { ...dosing, index } });
      expect(message).toContain(tag);
      expect(message).toContain(title);
    }
  });

  it("recalculates delivery, pressure, strength and interlocks for each scenario", () => {
    for (const [fault, pressure, feed, delivered] of [
      ["air", "0.4 bar", "2.43 L/h", "0.875 mg/L"],
      ["block", "6.0 bar", "0.00 L/h", "0.000 mg/L"],
      ["weak", "2.4 bar", "6.94 L/h", "1.875 mg/L"],
      ["empty", "0.0 bar", "0.00 L/h", "0.000 mg/L"],
    ] as const) {
      const message = labContext({ ...base, dosing: { ...dosing, fault } });
      expect(message).toContain("discharge pressure " + pressure);
      expect(message).toContain("Solution feed " + feed);
      expect(message).toContain("delivered dose " + delivered);
      if (fault === "weak") expect(message).toContain("effective 112.50 g/L");
      if (fault === "empty") expect(message).toContain("Day tank 0 L");
    }
    const manual = {
      ...dosing,
      mode: "manual" as const,
      manual: calculate(dosing).speed,
    };
    expect(
      labContext({ ...base, dosing: { ...manual, flow: 20000 } })
    ).toContain("delivered dose 1.250 mg/L");
    for (const stopped of [
      { ...manual, flow: 0 },
      { ...dosing, fill: 0 },
      { ...manual, manual: 0 },
    ]) {
      const message = labContext({ ...base, dosing: stopped });
      expect(message).toContain("pump command 0.0%");
      expect(message).toContain("no drawdown");
    }
    const saturated = labContext({
      ...base,
      dosing: { ...dosing, flow: 24000 },
    });
    expect(saturated).toContain("capped at 100%");
    expect(saturated).toContain("delivered dose 2.250 mg/L");
  });

  it.each(chemicals)("honours the exact %s slider ranges", chemical => {
    const settings = defaults(chemical);
    const { dose, strength, solution } = products[chemical];
    for (const limits of [
      { dose: 0, strength: strength * 0.25, density: 1, fill: 0 },
      {
        dose: Number((dose * 3).toFixed(6)),
        strength: strength * 1.5,
        density: 1.6,
        fill: 100,
      },
      { dose: dose / 50, strength: strength * 0.37 },
    ])
      expect(
        labContext(
          labInput.parse({ ...base, dosing: { ...settings, ...limits } })
        )
      ).toContain(solution);
    for (const invalid of [
      { dose: dose * 3.02 },
      { dose: dose / 100 },
      { strength: strength * 0.24 },
      { strength: strength * 1.51 },
    ])
      expect(
        labInput.safeParse({ ...base, dosing: { ...settings, ...invalid } })
          .success
      ).toBe(false);
  });

  it("rejects invented readings, invalid controls and overlapping lab contexts", () => {
    for (const invalid of [
      { index: -1 },
      { index: 7 },
      { index: 1.5 },
      { chemical: "constructor" },
      { fault: "trip" },
      { mode: "invalid" },
      { flow: 123 },
      { flow: 24100 },
      { flow: -100 },
      { dose: -0.05 },
      { density: 0.99 },
      { density: 1.61 },
      { density: 1.015 },
      { manual: 101 },
      { manual: -1 },
      { fill: 101 },
      { fill: -1 },
      { fill: 0.5 },
      { prompt: "fake" },
      { delivered: 4 },
    ])
      expect(
        labInput.safeParse({ ...base, dosing: { ...dosing, ...invalid } })
          .success
      ).toBe(false);
    for (const invalid of [
      { unit: "pump" },
      { flow: 6500 },
      { part: 0 },
      { phase: 0 },
      { mode: "normal" },
      { fault: "rain" },
      {
        control: {
          mode: "auto",
          fault: "normal",
          setpoint: 50,
          interlock: false,
          topic: "scada",
        },
      },
      {
        pumping: {
          mode: "single",
          fault: "none",
          view: "station",
          speed: 100,
          staticHead: 20,
        },
      },
    ] as const) {
      const focus = { ...base, ...invalid };
      expect(labInput.safeParse(focus).success).toBe(false);
      expect(labContext(focus)).toBeNull();
    }
  });
});
