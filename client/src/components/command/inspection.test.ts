import { expect, it } from "vitest";
import { ALL_SCENARIOS, CEDAR_RIDGE_STORM } from "@shared/commandScenarios";
import { inspectionFor, hasInspection } from "./inspection";
import { parts } from "@shared/processParts";
import { posterPins } from "../processLab/posters";

it("uses the incident snapshot for all 3D runs and every recovery branch", () => {
  const ids = [
    "cedar-ridge-storm",
    "riverside-main-break",
    "summit-pump-cavitation",
  ];
  for (const scenario of ALL_SCENARIOS) {
    expect(hasInspection(scenario.id)).toBe(ids.includes(scenario.id));
    for (const base of scenario.steps) {
      for (const step of [base, ...Object.values(base.branchSteps ?? {})]) {
        const station = inspectionFor(scenario.id, step);
        if (!ids.includes(scenario.id)) {
          expect(station).toBeNull();
          continue;
        }
        expect(step.telemetry).toContain(station!.reading);
        if (scenario.id === "summit-pump-cavitation") {
          expect(station?.unit).toBe("pump");
          expect(station?.pumpIndex).toBe(scenario.steps.indexOf(base));
        }
        expect(posterPins[station!.unit]).toHaveLength(
          parts[station!.unit].length
        );
      }
    }
  }
});

it("does not substitute a lab number or another instrument for Filter 2", () => {
  const { id, steps } = CEDAR_RIDGE_STORM;
  const step = steps[1];
  const selected = inspectionFor(id, step);
  expect(selected?.reading).toMatchObject({
    label: "Filter 2 effluent",
    value: "0.42",
    unit: "NTU",
  });
  const telemetry = step.telemetry.filter(item => item !== selected!.reading);
  expect(inspectionFor(id, { ...step, telemetry })).toBeNull();
  expect(inspectionFor("riverside-main-break", step)).toBeNull();
});
