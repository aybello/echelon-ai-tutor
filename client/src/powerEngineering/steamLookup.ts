import {
  MAX_SAT_KPA,
  MAX_SUPERHEAT_KPA,
  MIN_KPA,
  saturatedAtPressure,
  saturatedAtTemperature,
  superheated,
} from "./steam";

export type Mode = "pressure" | "temperature" | "superheated";
export type Reading = { x: number; h: number };

export function readNumber(raw: string) {
  const trimmed = raw.trim();
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(trimmed))
    throw new RangeError("Enter a number with no thousands separators.");
  return Number(trimmed.replace(",", "."));
}

// Interpolate in one dimension, at fixed pressure for superheated vapour.
// Bound both rows to the same region as the target.
export function interpolate(
  x: number,
  min: number,
  max: number,
  interval: number,
  property: (x: number) => number
) {
  const floor = Math.floor(x / interval) * interval;
  const a = Math.max(min, floor);
  const b = Math.min(max, floor + interval);
  if (Math.abs(x - a) < 1e-10 || Math.abs(x - b) < 1e-10) return null;
  const left: Reading = { x: a, h: property(a) };
  const right: Reading = { x: b, h: property(b) };
  const fraction = (x - a) / (b - a);
  return {
    left,
    right,
    fraction,
    estimate: left.h + fraction * (right.h - left.h),
  };
}

export function lookup(mode: Mode, pressure: string, temperature: string) {
  const isP = mode === "pressure";
  const isSuper = mode === "superheated";
  const p = mode === "temperature" ? 0 : readNumber(pressure);
  const t = isP ? 0 : readNumber(temperature);
  if (
    mode !== "temperature" &&
    (p < 1 || p > (isSuper ? MAX_SUPERHEAT_KPA : MAX_SAT_KPA))
  )
    throw new RangeError(
      `Enter an absolute pressure from 1 to ${isSuper ? MAX_SUPERHEAT_KPA : Math.floor(MAX_SAT_KPA)} kPa.`
    );
  if (!isP && t > (isSuper ? 800 : 350))
    throw new RangeError(
      `Use a temperature of ${isSuper ? 800 : 350} °C or lower.`
    );
  const sat =
    mode === "temperature" ? saturatedAtTemperature(t) : saturatedAtPressure(p);
  if (isSuper && t <= sat.temperatureC + 1e-9)
    throw new RangeError(
      `Steam must be hotter than saturation. Enter at least ${((Math.floor(sat.temperatureC * 100) + 1) / 100).toFixed(2)} °C at this pressure.`
    );
  const vapour = isSuper ? superheated(p, t) : sat.vapour;
  const x = isP ? p : t;
  const interval = p < 10 ? 0.1 : p < 100 ? 1 : p < 1000 ? 10 : 50;
  const sample = isP
    ? interpolate(
        p,
        Math.max(1, MIN_KPA),
        MAX_SAT_KPA,
        interval,
        n => saturatedAtPressure(n).vapour.h
      )
    : isSuper
      ? interpolate(t, sat.temperatureC, 800, 5, n =>
          Math.abs(n - sat.temperatureC) <= 1e-9
            ? sat.vapour.h
            : superheated(p, n).h
        )
      : interpolate(t, 0, 350, 5, n => saturatedAtTemperature(n).vapour.h);
  return { sat, vapour, sample, x, unit: isP ? "kPa" : "°C", isSuper };
}
