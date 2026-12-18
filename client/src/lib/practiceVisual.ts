import { usBasin } from "./usBasin";

type Tank = {
  kind: "detention";
  volume: string;
  flow: string;
  dimensions?: {
    length: number;
    width: number;
    depth: number;
    unit: "ft" | "m";
  };
};

type Model =
  | Tank
  | { kind: "pipe"; diameter: number; length?: number; flow?: number }
  | { kind: "removal"; before: number; after: number; unit: string }
  | { kind: "dose"; flow: number; dose: number }
  | { kind: "filter"; flow: number; area: number }
  | { kind: "wet-well"; volume: number; inlet: number; outlet: number };

export type PracticeVisual = {
  model: Model;
  title: string;
  explanation: string;
  equation: string;
  answer: string;
};

type Item = {
  question?: string;
  options?: string[];
  isCalc?: boolean | string;
};
const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 5 });
const detention =
  "At a steady flow, detention time is the working volume divided by the flow rate.";

// Interpret a bounded set of complete prompts. No guessing from a topic, bank
// number or a keyword, and no question bank or answer key in the client bundle.
export function practiceVisual(
  item: Item,
  correctIndex: number
): PracticeVisual | null {
  if (item.isCalc !== true && item.isCalc !== "yes") return null;
  const stem = item.question?.trim().replace(/\s+/g, " ");
  const answer = (item.options?.[correctIndex] ?? "")
    .trim()
    .replace(/^[A-D][.)]\s+/, "");
  if (!stem || !answer || stem.length > 720 || answer.length > 100) return null;
  const basin = usBasin(stem, answer);
  if (basin) {
    const { length, width, depth, flow, volume, time, calculation } = basin;
    return {
      title: "Detention time",
      explanation: detention,
      answer: time,
      equation: calculation,
      model: {
        kind: "detention",
        flow,
        volume,
        dimensions: { length, width, depth, unit: "ft" },
      },
    };
  }

  const text = stem
    .replace(/³/g, "3")
    .replace(/²/g, "2")
    .replace(/(?<=\d),(?=\d{3}\b)/g, "")
    .replace(
      /^(?:During (?:the morning operating review|an afternoon performance check|the weekly performance review|shift handoff)|While (?:checking the daily process record|independently verifying the operator log|reviewing a process trend)|After confirming the field measurements), /,
      ""
    );
  const precision = text.match(/ Round to ([12]) decimal places?\.$/);
  const prompt = text.slice(0, precision?.index ?? text.length);
  const numbers = prompt.match(/(?<![a-zA-Z0-9.])\d+(?:\.\d+)?/g)?.map(Number);
  if (!numbers?.length || numbers.some(n => !(n > 0 && n <= 1e9))) return null;
  const [a, b, c, d] = numbers;
  const template = prompt.replace(/(?<![a-zA-Z0-9.])\d+(?:\.\d+)?/g, "#");
  function verify(
    value: number,
    unit: string,
    title: string,
    explanation: string,
    equation: string,
    model: Model
  ): PracticeVisual | null {
    if (!(value > 0) || !Number.isFinite(value)) return null;
    const parts = answer
      .replace(/(?<=\d),(?=\d{3}\b)/g, "")
      .match(/^(\d+(?:\.\d+)?)\s*(.+)$/);
    if (!parts || parts[2].replace("³", "3") !== unit.replace("³", "3"))
      return null;
    const scale = 10 ** Number(precision?.[1] ?? 6);
    if (Math.round(value * scale) / scale !== Number(parts[1])) return null;
    return {
      title,
      explanation,
      equation,
      model,
      answer: `${fmt(Number(parts[1]))} ${unit}`,
    };
  }

  switch (template) {
    case "A rectangular contact chamber is # m long, # m wide, and # m deep. The flow rate is # m3/day. What is the theoretical detention time in minutes?": {
      const volume = a * b * c;
      return verify(
        (volume * 1440) / d,
        "minutes",
        "Detention time",
        detention,
        `${a} × ${b} × ${c} = ${fmt(volume)} m³\n${fmt(volume)} ÷ (${fmt(d)} ÷ 1,440)`,
        {
          kind: "detention",
          volume: `${fmt(volume)} m³`,
          flow: `${fmt(d)} m³/day`,
          dimensions: { length: a, width: b, depth: c, unit: "m" },
        }
      );
    }
    case "a basin holds # m3 and receives # m3/d. What is the nominal detention time?":
    case "a tank contains # m3 and the zone uses # ML/d. What is the nominal detention time?":
    case "an aeration basin holds # m3 and receives # ML/d. What is the nominal hydraulic detention time?": {
      const flow = template.includes("ML/d") ? b * 1000 : b;
      return verify(
        (a * 24) / flow,
        "h",
        "Detention time",
        detention,
        `${fmt(a)} m³ ÷ ${fmt(flow)} m³/d × 24 h/d`,
        { kind: "detention", volume: `${fmt(a)} m³`, flow: `${fmt(flow)} m³/d` }
      );
    }
    case "a circular main has an inside diameter of # m and a length of # m. What volume does it hold?":
    case "a full circular sewer has an inside diameter of # m and length of # m. What volume does it contain?":
      return verify(
        ((Math.PI * a ** 2) / 4) * b,
        "m³",
        "Pipe volume",
        "Multiply the circular area inside the pipe by its length.",
        `π × (${a} m ÷ 2)² × ${b} m`,
        { kind: "pipe", diameter: a, length: b }
      );
    case "flow through a # m inside-diameter main is # m3/s. What is the average velocity?":
    case "a # m inside-diameter force main carries # m3/s. What is the average velocity?":
      return verify(
        b / ((Math.PI * a ** 2) / 4),
        "m/s",
        "Flow velocity",
        "Divide the flow rate by the pipe’s inside cross-sectional area.",
        `${b} m³/s ÷ (π × (${a} m ÷ 2)²)`,
        { kind: "pipe", diameter: a, flow: b }
      );
    case "a wet well has # m3 of usable volume. Inflow is # L/s while a small pump removes # L/s. How long will the usable volume take to fill?":
      return verify(
        (a * 1000) / ((b - c) * 60),
        "min",
        "Wet well fill time",
        "Only the difference between inflow and pumping fills the wet well.",
        `${a} m³ × 1,000 L/m³ ÷ (${b} − ${c}) L/s ÷ 60 s/min`,
        { kind: "wet-well", volume: a, inlet: b, outlet: c }
      );
    case "influent BOD is # mg/L and effluent BOD is # mg/L. What is the BOD removal efficiency?":
    case "raw-water turbidity is # NTU and settled-water turbidity is # NTU. What is the removal efficiency?":
      return verify(
        ((a - b) * 100) / a,
        "%",
        "Removal efficiency",
        "Divide the drop by the incoming value to find the fraction removed.",
        `(${a} − ${b}) ÷ ${a} × 100`,
        {
          kind: "removal",
          before: a,
          after: b,
          unit: template.includes("NTU") ? "NTU" : "mg/L",
        }
      );
    case "a plant treats # ML/d at a chemical dose of # mg/L. How many kilograms per day are required?":
    case "a booster station treats # ML/d with # mg/L of sodium hypochlorite as available chlorine. What chlorine mass is applied?":
      return verify(
        a * b,
        "kg/d",
        "Daily chemical mass",
        "One milligram per litre applied to one megalitre is one kilogram.",
        `${a} ML/d × ${b} mg/L`,
        { kind: "dose", flow: a, dose: b }
      );
    case "a filter receives # m3/h over # m2 of surface area. What is the hydraulic loading rate?":
      return verify(
        a / b,
        "m/h",
        "Filter loading rate",
        "Divide the hourly flow by the filter area. A larger area reduces loading at the same flow.",
        `${fmt(a)} m³/h ÷ ${b} m²`,
        { kind: "filter", flow: a, area: b }
      );
    default:
      return null;
  }
}
