// Steady-state teaching model. Each preset represents a separate feed system.
// Pressure cues and the linear pump response are illustrative, not plant limits.
export type Chemical = "chlorine" | "alum" | "lime" | "fluoride" | "polymer";
export type Fault = "normal" | "air" | "block" | "weak" | "empty";

type Product = {
  name: string;
  solution: string;
  strength: number; // % by mass on the same basis as dose
  density: number; // kg of stock per L
  dose: number; // mg/L added to the water
  capacity: number; // L/h at 100% command
  lesson: string;
};

export const products: Record<Chemical, Product> = {
  chlorine: {
    name: "Chlorine",
    solution: "Sodium hypochlorite as available Cl₂",
    strength: 12.5,
    density: 1.2,
    dose: 2.5,
    capacity: 15,
    lesson:
      "The pump meters liquid. Its available chlorine content determines the applied dose. Chlorine demand and contact conditions affect the residual measured downstream.",
  },
  alum: {
    name: "Alum",
    solution: "Liquid alum as dry alum equivalent",
    strength: 48,
    density: 1.33,
    dose: 30,
    capacity: 40,
    lesson:
      "Match the dose and product assay on a dry alum basis. Two stocks with the same mass fraction can deliver different amounts per litre when their densities differ. Jar tests evaluate treatment performance.",
  },
  lime: {
    name: "Lime",
    solution: "Hydrated lime slurry as Ca(OH)₂",
    strength: 10,
    density: 1.06,
    dose: 14.8,
    capacity: 100,
    lesson:
      "This example assumes a uniform suspension of hydrated lime. Settling can change the solids delivered per stroke. A dose expressed as CaO or as CaCO₃ equivalent needs a mass conversion before comparison.",
  },
  fluoride: {
    name: "Fluoride",
    solution: "Liquid fluoride stock as F⁻",
    strength: 23,
    density: 1.22,
    dose: 0.6,
    capacity: 2,
    lesson:
      "The example uses fluoride ion content by mass. The dose is the increase above the incoming concentration. A supplier’s acid percentage would need conversion to a fluoride basis.",
  },
  polymer: {
    name: "Polymer",
    solution: "Prepared stock as active polymer",
    strength: 0.5,
    density: 1,
    dose: 0.5,
    capacity: 75,
    lesson:
      "The pump draws prepared stock. Dilution increases the stock volume needed for the same active mass. This example assumes a fully dispersed polymer with constant strength.",
  },
};

export type Settings = {
  chemical: Chemical;
  flow: number; // m³/day
  dose: number;
  strength: number;
  density: number;
  mode: "auto" | "manual";
  manual: number; // % of pump capacity
  fault: Fault;
  fill: number; // % of 1,000 L working volume
};

export function defaults(chemical: Chemical): Settings {
  const { dose, strength, density } = products[chemical];
  return {
    chemical,
    flow: 10000,
    dose,
    strength,
    density,
    mode: "auto",
    manual: 50,
    fault: "normal",
    fill: 75,
  };
}

const percent = (x: number) =>
  Number.isFinite(x) ? Math.max(0, Math.min(x, 100)) : 0;

const positive = (x: number) => Number.isFinite(x) && x > 0;

export function calculate(s: Settings) {
  // 1 mg/L = 1 g/m³. Keep the nominal targets visible during a fault.
  const kgDay = (s.flow / 1000) * s.dose;
  const active = positive(s.flow) && positive(kgDay) ? kgDay : 0;
  const gramsLitre = s.density * s.strength * 10;
  const concentration =
    positive(s.strength) && s.strength <= 100 && positive(gramsLitre)
      ? gramsLitre
      : 0;
  const litresHour = concentration ? (active / concentration) * (1000 / 24) : 0;
  const required = positive(litresHour) ? litresHour : 0;

  const capacity = products[s.chemical].capacity;
  const available = s.fault === "empty" ? 0 : (percent(s.fill) / 100) * 1000;
  // Zero flow inhibits both modes. A manual command ignores a valid target,
  // but invalid inputs never generate a feed rate in this simulator.
  const ready =
    positive(s.flow) &&
    concentration > 0 &&
    available > 0 &&
    (s.dose === 0 || required > 0);
  const limited = ready && s.mode === "auto" && required > capacity;
  const command =
    s.mode === "auto"
      ? Math.min(required / capacity, 1) * 100
      : percent(s.manual);
  const speed = ready ? command : 0;
  const normalFeed = capacity * (speed / 100);
  const feed =
    s.fault === "block"
      ? 0
      : s.fault === "air"
        ? normalFeed * 0.35
        : normalFeed;
  // Weak stock changes mass delivery without changing volumetric calibration.
  const actualStrength =
    s.fault === "weak" ? concentration * 0.75 : concentration;
  const mgL = feed ? (feed * 24 * actualStrength) / s.flow : 0;
  const pressure = !speed
    ? 0
    : s.fault === "block"
      ? 6
      : s.fault === "air"
        ? 0.4
        : 2.4;
  const hours = feed ? available / feed : 0;
  return {
    active, // target kg/day
    concentration, // nominal g/L
    required, // target L/h before capacity and faults
    speed,
    feed, // metered L/h
    delivered: positive(mgL) ? mgL : 0,
    pressure, // bar
    remaining: positive(hours) ? hours : null,
    limited,
  };
}

/** Graduated column drawdown in mL over elapsed seconds, expressed in L/h. */
export function drawdown(startMl: number, endMl: number, seconds: number) {
  if (
    !positive(seconds) ||
    !Number.isFinite(startMl) ||
    !Number.isFinite(endMl) ||
    endMl < 0 ||
    endMl > startMl
  )
    return null;
  const rate = ((startMl - endMl) / seconds) * 3.6;
  return Number.isFinite(rate) ? rate : null;
}
