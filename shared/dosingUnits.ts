import type { Settings } from "./dosing";
export const litresPerGallon = 3.785411784;
export const num = (n: number, dp = 2) =>
  n.toLocaleString("en-CA", {
    maximumFractionDigits: dp,
    minimumFractionDigits: dp,
  });
export function units(us: boolean) {
  return {
    water: (v: number) =>
      us ? num(v / 3785.411784, 3) + " MGD" : num(v, 0) + " m³/day",
    feed: (v: number) =>
      us ? num(v / litresPerGallon, 3) + " US gal/h" : num(v) + " L/h",
    pressure: (v: number) =>
      us ? num(v * 14.503774, 1) + " psi" : num(v, 1) + " bar",
    stock: (v: number) =>
      us ? num(v / litresPerGallon, 1) + " US gal" : num(v, 0) + " L",
    mass: (v: number) =>
      us ? num(v / 0.45359237) + " lb/day" : num(v) + " kg/day",
    density: (v: number) =>
      us
        ? num((v * litresPerGallon) / 0.45359237, 3) + " lb/US gal"
        : num(v, 2) + " kg/L",
  };
}
export const inventory = (s: Settings) => (s.fault === "empty" ? 0 : s.fill);
