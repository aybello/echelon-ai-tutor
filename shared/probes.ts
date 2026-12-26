// Synthetic records for a dual-channel meter. Temperatures and quality limits
// belong to the exercises, not to a particular operator's method or permit.
export const cases = {
  outlet: {
    title: "Outlet pH",
    channel: "pH",
    point: "Clearwell outlet",
    time: "08:10",
    brief:
      "The online pH reads 7.98. Check a matching grab before deciding what to do about the difference.",
    temp: 19,
    sample: 7.62,
    verify: 8.02,
    span: 174,
    choices: [
      "Change the online offset by 0.36 pH units now",
      "Check the online probe and sample path",
      "Average both readings and record only the mean",
    ],
    correct: 1,
    hint: "The exercise calls for review above a difference of 0.20. Which instrument has an independent check on record?",
    why: "The difference is 0.36, above the 0.20 review threshold. Log both results, confirm timing and temperature, and verify the online channel before changing any setting.",
  },
  warm: {
    title: "Warm sample",
    channel: "EC",
    point: "Distribution main",
    time: "13:45",
    brief:
      "The online system reports 0.710 mS/cm at 25 °C. Compare it with the field meter at the same reference temperature.",
    temp: 35,
    sample: 852,
    verify: 996,
    choices: [
      "Flag a 20% rise in dissolved material",
      "Convert 0.710 mS/cm to 71 µS/cm",
      "Record agreement at the reference temperature",
    ],
    correct: 2,
    hint: "Check both the unit prefix and the temperature basis. One mS/cm equals 1,000 µS/cm.",
    why: "The field reading is 852 µS/cm at 35 °C. At 25 °C it becomes 710 µS/cm, equal to 0.710 mS/cm. Document both the measured temperature and the reference basis.",
  },
  slope: {
    title: "Weak slope",
    channel: "pH",
    point: "Filter outlet",
    time: "09:20",
    brief:
      "A serviced electrode looks fine in the first buffer. Check its response across the whole working range before relying on the sample.",
    temp: 23,
    sample: 8.15,
    verify: 7.99,
    span: 144,
    choices: [
      "Retain the failed run and log the replacement check",
      "Accept the original electrode on its zero point alone",
      "Erase the first calibration once a second one passes",
    ],
    correct: 0,
    hint: "Look at the first slope and the independent check on the replacement. Both belong in the record.",
    why: "The first response was only 48 mV per pH unit, or 81.1% of ideal at 25 °C. Its zero point could still look good. Keep the failure, replacement and new verification together and review affected data under site procedures.",
  },
  cell: {
    title: "Cell check",
    channel: "EC",
    point: "Blending station",
    time: "16:30",
    brief:
      "The cell was just calibrated. Check a separate standard before comparing the outlet to a 750 µS/cm reference at 25 °C.",
    temp: 21,
    sample: 676.2,
    verify: 918,
    choices: [
      "Apply the first check error as a permanent correction",
      "Keep the failed check and use the verified repeat",
      "Compare 676.2 directly with the 25 °C reference",
    ],
    correct: 1,
    hint: "Compare the two independent checks to 1,000 µS/cm. Which run supports a sample result?",
    why: "The first check missed the target by 8.2%. The repeat passed after service. Its sample is 735 µS/cm at 25 °C, 15 µS/cm below the reference. Document the failed check and review affected results.",
  },
} as const;
export type CaseId = keyof typeof cases;
export const caseIds = Object.keys(cases) as CaseId[];
export type Vessel = "neutral" | "alkaline" | "standard" | "check" | "sample";
export const phVessels: Vessel[] = ["neutral", "alkaline", "check", "sample"];
export const ecVessels: Vessel[] = ["standard", "check", "sample"];
const phSteps = {
  neutral: {
    name: "Offset",
    mark: "7.00",
    action: "Set zero point",
    color: "#087c72",
    tip: "Start with the pH 7.00 buffer. This establishes the offset near the electrode’s zero potential.",
  },
  alkaline: {
    name: "Slope",
    mark: "10.00",
    action: "Calibrate slope",
    color: "#175fc6",
    tip: "Use pH 10.00 for the second point. The two buffers bracket the expected sample pH.",
  },
  check: {
    name: "Check",
    mark: "8.00",
    action: "Verify pH",
    color: "#764bab",
    tip: "Read the separate pH 8.00 check buffer without adjusting the curve. Accept 7.95 to 8.05 in this exercise.",
  },
  sample: {
    name: "Sample",
    mark: "H₂O",
    action: "Read sample",
    color: "#b66114",
    tip: "Record pH at the actual temperature. The meter accounts for the electrode response, not changes in sample chemistry.",
  },
};
const ecSteps = {
  standard: {
    name: "Standard",
    mark: "1413",
    action: "Calibrate cell",
    color: "#175fc6",
    tip: "Use the 1,413 µS/cm standard at 25 °C to set the conductivity cell response.",
  },
  check: {
    name: "Check",
    mark: "1000",
    action: "Verify cell",
    color: "#764bab",
    tip: "Measure the independent 1,000 µS/cm check standard. The exercise allows a 2% difference in either direction.",
  },
  sample: {
    name: "Sample",
    mark: "H₂O",
    action: "Read sample",
    color: "#b66114",
    tip: "Read the field sample and compare the observed conductivity to its value at 25 °C.",
  },
};
export const step = (id: CaseId, v: Vessel) => {
  if (v === "standard") return ecSteps.standard;
  if (v === "neutral" || v === "alkaline") return phSteps[v];
  return cases[id].channel === "pH" ? phSteps[v] : ecSteps[v];
};
export const vessels = (id: CaseId) =>
  cases[id].channel === "pH" ? phVessels : ecVessels;
export const percentSlope = (span: number) =>
  (100 * Math.abs(span)) / (3 * 59.16);
export const validSlope = (value: number) => value >= 95 && value <= 105;
export const validCheck = (id: CaseId, value: number) =>
  cases[id].channel === "pH"
    ? value >= 7.95 && value <= 8.05
    : value >= 980 && value <= 1020;
// This linear approximation only applies to the simulated water in these cases.
export const temperatureFactor = (c: number) => 1 + 0.02 * (c - 25);
export const atReference = (reading: number, temp: number) =>
  reading / temperatureFactor(temp);
export type Observation = {
  vessel: Vessel;
  name: string;
  reading: string;
  result: string;
  failed: boolean;
};
type State = {
  id: CaseId;
  picked: Vessel;
  stage: number;
  observations: Observation[];
  serviced: boolean;
  answer: number | null;
  // The exploratory chart never changes meter readings or calibration.
  chartSetting: number | null;
};
export function start(id: CaseId = "outlet"): State {
  return {
    id,
    picked: vessels(id)[0],
    stage: 0,
    observations: [],
    serviced: false,
    answer: null,
    chartSetting: null,
  };
}
export function status(s: State) {
  const trial = cases[s.id],
    rack = vessels(s.id),
    ph = trial.channel === "pH";
  const expected = rack[s.stage] as Vessel | undefined;
  const complete = !expected;
  const failure = s.observations.at(-1)?.failed === true && !s.serviced;
  const span = trial.channel === "pH" ? (s.serviced ? 174 : trial.span) : null;
  const slope = span === null ? null : percentSlope(span);
  const verify = s.serviced && s.id === "cell" ? 1004 : trial.verify;
  const last = s.observations.at(-1);
  const selectable = !failure && !complete;
  return {
    trial,
    rack,
    ph,
    complete,
    failure,
    span,
    chartSetting: s.chartSetting ?? span ?? trial.temp,
    slope,
    verify,
    last,
    expected,
    selectable,
    canRead: selectable && s.picked === expected,
  };
}
function measure(s: State): Observation {
  const { trial, ph, verify, span, slope } = status(s);
  const vessel = s.picked;
  const name = step(s.id, vessel).name;
  switch (vessel) {
    case "neutral":
      return {
        vessel,
        name,
        reading: "+2 mV",
        result: "pH 7.00 set",
        failed: false,
      };
    case "alkaline": {
      if (slope === null || span === null)
        throw new Error("Slope requires a pH channel");
      return {
        vessel,
        name,
        reading: 2 - span + " mV",
        result: slope.toFixed(1) + "% slope",
        failed: !validSlope(slope),
      };
    }
    case "standard":
      return {
        vessel,
        name,
        reading: "1,413 µS/cm",
        result: "Cell calibrated",
        failed: false,
      };
    case "check": {
      const failed = !validCheck(s.id, verify);
      return {
        vessel,
        name,
        reading: ph ? "pH " + verify.toFixed(2) : verify + " µS/cm",
        result: failed ? "Outside check range" : "Check passed",
        failed,
      };
    }
    case "sample":
      return {
        vessel,
        name,
        reading: ph ? "pH " + trial.sample.toFixed(2) : trial.sample + " µS/cm",
        result: trial.temp + " °C",
        failed: false,
      };
  }
}
export type ProbeAction =
  | { type: "restart"; id: CaseId }
  | { type: "pick"; vessel: Vessel }
  | { type: "read" }
  | { type: "service" }
  | { type: "chart"; value: number }
  | { type: "answer"; index: number };
export function update(s: State, a: ProbeAction): State {
  const { complete, canRead, failure, selectable, rack } = status(s);
  if (a.type === "restart") return start(a.id);
  if (a.type === "chart") {
    const ph = cases[s.id].channel === "pH";
    const [min, max] = ph ? [120, 195] : [5, 45];
    return Number.isInteger(a.value) && a.value >= min && a.value <= max
      ? { ...s, chartSetting: a.value }
      : s;
  }
  if (a.type === "pick" && selectable && rack.includes(a.vessel))
    return { ...s, picked: a.vessel };
  if (a.type === "read" && canRead) {
    const row = measure(s);
    const stage = row.failed ? s.stage : s.stage + 1;
    return {
      ...s,
      observations: [...s.observations, row],
      stage,
      picked: rack[stage] ?? s.picked,
    };
  }
  if (a.type === "service" && failure)
    return { ...start(s.id), observations: s.observations, serviced: true };
  if (
    a.type === "answer" &&
    complete &&
    Number.isInteger(a.index) &&
    a.index >= 0 &&
    a.index <= 2
  )
    return { ...s, answer: a.index };
  return s;
}
