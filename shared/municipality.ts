// Both networks share a street plan. Their operating examples are independent.
export const networks = {
  supply: [
    "highlift",
    "transmission",
    "reservoir",
    "zones",
    "mains",
    "backflow",
    "service",
  ],
  sewer: [
    "sources",
    "lateral",
    "gravity",
    "manhole",
    "lift",
    "force",
    "overflow",
  ],
} as const;
export type Network = keyof typeof networks;
export type MunicipalId = (typeof networks)[Network][number];
export function isNetwork(key: string): key is Network {
  return key === "supply" || key === "sewer";
}
export const waterModes = [
  "normal",
  "demand",
  "low",
  "break",
  "west",
  "east",
  "isolated",
] as const;
export const sewerModes = [
  "dry",
  "storm",
  "blockage",
  "trip",
  "assist",
] as const;
export type WaterMode = (typeof waterModes)[number];
export type SewerMode = (typeof sewerModes)[number];
export type Mode = WaterMode | SewerMode;
export const networkFaults = [
  "break",
  "low",
  "storm",
  "blockage",
  "trip",
] as const;
export type NetworkFault = (typeof networkFaults)[number];
// The second decision shows the newly revealed trial in the model, readouts and tutor.
export function incidentMode(fault: Mode, phase: number): Mode {
  if (phase > 0 && fault === "break") return "west";
  if (phase > 0 && fault === "storm") return "assist";
  return fault;
}
export function validMode<N extends Network>(
  network: N,
  mode: string
): mode is N extends "supply" ? WaterMode : SewerMode {
  const list: readonly string[] =
    network === "supply" ? waterModes : sewerModes;
  return list.includes(mode);
}

export const networkNote: Record<Mode, string> = {
  normal:
    "Water reaches the street along both sides of the loop. Compare this pressure with the readings under higher demand.",
  demand:
    "At the same tower level, a higher demand increases friction losses and lowers street pressure.",
  low: "The lower water surface reduces pressure at the valve inlet. The regulator can still maintain the outlet pressure.",
  break:
    "Both sides of the loop feed the break. Higher friction drops the valve inlet pressure below its target.",
  west: "The west valve is closed. Water still reaches the split from the east through the other side of the loop.",
  east: "The east valve is closed. Water from the west still feeds the split.",
  isolated:
    "Both valves are closed. The leak stops and the longer supply route leaves less pressure than the intact loop.",
  dry: "One pump matches incoming flow. With equal volumes entering and leaving, the wet well stays at its starting level.",
  storm:
    "Rainwater reaches the station faster than the running pump can remove it. The wet well rises.",
  blockage:
    "Wastewater backs up above the restriction. Less reaches the station, so the running pump draws the wet well down.",
  trip: "Both pumps have stopped. The wet well stores all incoming wastewater and the force main carries no flow.",
  assist:
    "Both pumps run during the same rain event. Together they slow the rise, but inflow still exceeds total discharge.",
};

export const waterBreak = (mode: Mode) =>
  mode === "break" || mode === "west" || mode === "east" || mode === "isolated";
export const westClosed = (mode: Mode) =>
  mode === "west" || mode === "isolated";
export const eastClosed = (mode: Mode) =>
  mode === "east" || mode === "isolated";
export function toggleValve(mode: WaterMode, side: "west" | "east"): WaterMode {
  const west = westClosed(mode) !== (side === "west");
  const east = eastClosed(mode) !== (side === "east");
  return west && east ? "isolated" : west ? "west" : east ? "east" : "break";
}

const kPaPerMetre = 9.80665;
const kPaPerPsi = 6.894757;
const metresPerFoot = 0.3048;
const litresPerUsGallon = 3.785411784;
const regulatorTarget = 350;

// Worked snapshots with assumed demand and leakage in L/s. The gauges share
// an elevation. Trunk losses are in metres of water, street losses in kPa.
// The ideal regulator passes all available pressure below its target.
export function distribution(mode: WaterMode) {
  const fill = mode === "low" ? 0.15 : 0.85;
  const head = 38 + fill * 10;
  const demand = mode === "demand" ? 44 : 26;
  const leak =
    mode === "break" ? 36 : mode === "west" || mode === "east" ? 24 : 0;
  const draw = demand + leak;
  const loss = 0.004 * draw ** 2;
  const inlet = (head - loss) * kPaPerMetre;
  const outlet = Math.min(regulatorTarget, inlet);
  const bypass = waterBreak(mode) && mode !== "break";
  const pressure = outlet - (bypass ? 0.04 : 0.018) * draw ** 2;
  return { fill, head, demand, leak, draw, loss, inlet, outlet, pressure };
}

const initialLevel = 1.4;
const wellArea = 20;
const durationSeconds = 600;

// All trials start from the same level in a constant-area wet well.
// Held flow accumulates upstream and never reaches the well in this interval.
export function collection(mode: SewerMode) {
  const wet = mode === "storm" || mode === "assist";
  const incoming = wet ? 62 : 30;
  const retained = mode === "blockage" ? 16 : 0;
  const inflow = incoming - retained;
  const discharge = mode === "trip" ? 0 : mode === "assist" ? 56 : 30;
  const level =
    initialLevel + ((inflow - discharge) * durationSeconds) / 1000 / wellArea;
  return { inflow, discharge, retained, level, fill: level / 3, wet };
}
const number = (n: number, d = 0) =>
  n.toLocaleString("en-CA", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
const flow = (v: number, us: boolean) =>
  us ? number((v * 60) / litresPerUsGallon) + " gpm" : number(v) + " L/s";
const length = (v: number, us: boolean) =>
  number(us ? v / metresPerFoot : v, 2) + (us ? " ft" : " m");
const pressure = (v: number, us: boolean) =>
  us ? number(v / kPaPerPsi, 1) + " psi" : number(v) + " kPa";
export function networkReadings(mode: Mode, us: boolean): [string, string][] {
  if (validMode("supply", mode)) {
    const d = distribution(mode);
    return [
      ["Tower fill", number(d.fill * 100) + "%"],
      ["Trunk flow", flow(d.draw, us)],
      ["Leak flow", flow(d.leak, us)],
      ["Street pressure", pressure(d.pressure, us)],
    ];
  }
  const c = collection(mode);
  return [
    ["Well inflow", flow(c.inflow, us)],
    ["Pumped flow", flow(c.discharge, us)],
    ["Level at 10 min", length(c.level, us)],
    ["Held upstream", flow(c.retained, us)],
  ];
}

export function workedExample(mode: Mode, us: boolean) {
  if (validMode("supply", mode)) {
    const d = distribution(mode);
    const factor = us ? "0.4335 psi per foot" : "9.81 kPa per metre";
    return [
      `For the assumed flows, subtract ${length(d.loss, us)} of trunk loss from ${length(d.head, us)} of tower head.`,
      `At about ${factor}, the valve inlet reads ${pressure(d.inlet, us)}.`,
      `The ideal regulator has a ${pressure(regulatorTarget, us)} target. It delivers ${pressure(d.outlet, us)} here.`,
      `Street friction reduces this by ${pressure(d.outlet - d.pressure, us)} to ${pressure(d.pressure, us)}.`,
      "Readings are rounded.",
    ].join(" ");
  }
  const c = collection(mode);
  const change = (c.inflow - c.discharge) * durationSeconds;
  const volume = us
    ? number(change / litresPerUsGallon, 1) + " US gal"
    : number(change / 1000, 1) + " m³";
  const area = us
    ? number(wellArea / metresPerFoot ** 2, 1) + " ft²"
    : wellArea + " m²";
  return [
    `Multiply inflow minus discharge by ${us ? "10 minutes" : "600 seconds"} to get a volume change of ${volume}.`,
    us
      ? "Convert to cubic feet at 7.4805 US gal per cubic foot."
      : "There are 1,000 litres in a cubic metre.",
    `Divide the volume change by ${area} to find the level change.`,
    `Starting at ${length(initialLevel, us)}, the well ends at ${length(c.level, us)}. Readings are rounded.`,
  ].join(" ");
}
