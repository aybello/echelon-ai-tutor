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
