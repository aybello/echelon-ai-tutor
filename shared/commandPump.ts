import { defaults, solve, type Settings } from "./pumpHydraulics";

export type PumpId = "P-101" | "P-102";

// Compare two separate suction lines, each with one pump in service. The
// recorded alarm is fixed. Trials never change a step, score or plant reading.
export function pumpTrial(pump: PumpId, speed: number) {
  const restricted = pump === "P-101";
  const settings: Settings = {
    ...defaults,
    speed,
    fault: restricted ? "suction" : "none",
  };
  return { pump, restricted, ...settings, ...solve(settings) };
}

export function pumpSnapshot(index: number) {
  return pumpTrial(index < 3 ? "P-101" : "P-102", defaults.speed);
}
