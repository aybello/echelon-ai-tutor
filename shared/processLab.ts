import {
  incidentMode,
  networks,
  isNetwork,
  networkReadings,
  type NetworkFault,
} from "./municipality";
import { municipalLessons } from "./municipalLessons";
import { municipalIncidents } from "./municipalIncidents";
// Only public, authored training data belongs here. Neither a site nor a licence
// class can be inferred from these readings.
export const paths = {
  wastewater: [
    "screens",
    "primary",
    "aeration",
    "secondary",
    "uv",
    "outfall",
    "digester",
  ],
  water: ["intake", "rapid", "floc", "settling", "filters", "contact", "tower"],
  field: ["pump", "collection", "distribution", "laboratory"],
  ...networks,
} as const;
export type PathKey = keyof typeof paths;
export type UnitId = (typeof paths)[PathKey][number];
export const unitIds: readonly UnitId[] = Object.values(paths).flat();
export function plantFor(id: UnitId): PathKey {
  return (Object.keys(paths) as PathKey[]).find(k =>
    (paths[k] as readonly string[]).includes(id)
  )!;
}
export const validFlow = (q: number) =>
  Number.isInteger(q) && q >= 6000 && q <= 12000 && q % 500 === 0;
export function hydraulics(plant: PathKey, flow: number, us: boolean) {
  if (isNetwork(plant) || plant === "field" || !validFlow(flow))
    throw new RangeError("Outside the training example");
  const gallons = 264.172052358;
  const area = us ? 400 * 10.763910417 : 400;
  const volume = plant === "water" ? 250 : 1500;
  const time = (volume / flow) * (plant === "water" ? 1440 : 24);
  const q = us ? flow * gallons : flow;
  return {
    q,
    area,
    time,
    volume: us ? volume * gallons : volume,
    rate: q / area,
    qUnit: us ? "gal/day" : "m³/day",
    rateUnit: us ? "gal/day/ft²" : "m/day",
    timeUnit: plant === "water" ? "min" : "h",
    areaUnit: us ? "ft²" : "m²",
    volumeUnit: us ? "gal" : "m³",
  };
}
export type Fault =
  "blower" | "blanket" | "rain" | "breakthrough" | "residual" | NetworkFault;
type Decision = {
  question: string;
  options: [string, string, string];
  best: 0 | 1 | 2;
  feedback: [string, string, string];
};
export type Incident = {
  id: Fault;
  unit: UnitId;
  title: string;
  signal: string;
  readings: string[];
  evidence: string;
  decision: Decision;
  response: Decision;
  review: string;
};
export const incidents: Incident[] = [
  {
    id: "blower",
    unit: "aeration",
    title: "Blower trip",
    signal:
      "Airflow falls sharply in one lane. The other lane still has bubbles.",
    readings: ["Blower B · trip", "DO · 2.1 → 0.6 mg/L", "Airflow B · 0%"],
    evidence:
      "The standby start indication is absent. A second dissolved oxygen probe in lane B agrees with the first. Flow and influent strength are steady.",
    decision: {
      question:
        "What would help distinguish lost air supply from a faulty probe?",
      options: [
        "Check blower status, header flow and a second DO reading",
        "Use the active lane as the DO value for both lanes",
        "Look only at the first probe’s calibration date",
      ],
      best: 0,
      feedback: [
        "Independent equipment and water readings test both explanations.",
        "The active lane can mask the oxygen shortage.",
        "A calibration date alone cannot establish current air delivery.",
      ],
    },
    response: {
      question: "How would you protect biological treatment?",
      options: [
        "Reset the tripped motor repeatedly",
        "Wait until ammonia rises at the outfall",
        "Escalate the trip and verify backup aeration under the plant procedure",
      ],
      best: 2,
      feedback: [
        "A trip can indicate an unsafe equipment fault. Leave resets to authorized procedures.",
        "Effluent response can lag the loss of oxygen.",
        "Verify actual air delivery and DO recovery before declaring the lane restored.",
      ],
    },
    review:
      "Track DO in both lanes and downstream ammonia. A running indication alone cannot confirm recovery.",
  },
  {
    id: "blanket",
    unit: "secondary",
    title: "Rising sludge blanket",
    signal:
      "Settled solids are approaching the outlet. Is the problem hydraulic or biological?",
    readings: [
      "Blanket · 0.7 → 2.1 m",
      "RAS flow · down 45%",
      "Forward flow · steady",
    ],
    evidence:
      "A second blanket reading confirms the rise. A settleometer test is close to baseline. The duty return pump shows running but its discharge flow is low.",
    decision: {
      question: "What should you compare first?",
      options: [
        "Influent pH alone",
        "Blanket trend, return flow and settling test",
        "UV intensity and lamp hours",
      ],
      best: 1,
      feedback: [
        "pH can affect biology but cannot explain the sludge balance by itself.",
        "These checks separate poor settling from poor solids withdrawal.",
        "UV is downstream of this separation problem.",
      ],
    },
    response: {
      question: "What does this evidence support?",
      options: [
        "Investigate return flow and verify the approved backup path",
        "Assume bulking and start chemical treatment",
        "Increase wasting until the water looks clear",
      ],
      best: 0,
      feedback: [
        "Actual flow matters even when the pump indicates running.",
        "The settling test gives little support for a sudden change in settleability.",
        "Unverified wasting can strip the microbial inventory.",
      ],
    },
    review:
      "Recheck withdrawal, blanket depth and effluent suspended solids. Keep return and waste streams distinct.",
  },
  {
    id: "rain",
    unit: "secondary",
    title: "Storm surge",
    signal:
      "Heavy rain doubles the forward flow to one secondary clarifier. Check how much hydraulic load changed.",
    readings: [
      "Forward flow · doubled",
      "Surface area · fixed",
      "Effluent solids · rising",
    ],
    evidence:
      "The flow meter is corroborated by the upstream totalizer. The same area remains in service. Settling tests are stable, but more solids are reaching disinfection.",
    decision: {
      question: "What happens to the surface overflow rate?",
      options: ["It halves", "It remains constant", "It doubles"],
      best: 2,
      feedback: [
        "Nominal detention time halves in a fixed volume.",
        "The numerator changed while the surface area stayed fixed.",
        "Forward flow divided by surface area doubles. That alone cannot predict blanket depth.",
      ],
    },
    response: {
      question: "Which follow-up checks matter most?",
      options: [
        "Read the daily average tomorrow",
        "Verify flow split, blanket depth and UV performance under the wet-weather plan",
        "Assume the higher flow dilutes every pollutant",
      ],
      best: 1,
      feedback: [
        "A daily average can hide the peak.",
        "Check the settling barrier and the downstream consequence of solids carryover.",
        "Dilution does not prevent solids from shielding microbes.",
      ],
    },
    review:
      "Keep the wet-weather response active until the flow trend, effluent solids and disinfection records support recovery.",
  },
  {
    id: "breakthrough",
    unit: "filters",
    title: "Filter breakthrough",
    signal:
      "Turbidity rises on one filter while the combined outlet still looks normal.",
    readings: [
      "Filter 2 · 0.08 → 0.62 NTU",
      "Filter 1 · 0.06 NTU",
      "Combined · 0.16 NTU",
    ],
    evidence:
      "An independent sample confirms the individual filter trend. Settled water and adjacent filters are stable. The combined reading blends several filter outlets.",
    decision: {
      question: "Which evidence could reveal a failing barrier?",
      options: [
        "The combined reading alone",
        "Individual filter trends and a verified sample",
        "Water colour at a distant tap",
      ],
      best: 1,
      feedback: [
        "Blending can obscure a single poor filter.",
        "Check individual effluent and confirm the measurement while following the plant response plan.",
        "Colour cannot substitute for filter turbidity.",
      ],
    },
    response: {
      question: "How should the suspect filter be handled?",
      options: [
        "Keep it online while the combined value looks low",
        "Raise chlorine to compensate automatically",
        "Use the approved filter response and verify return-to-service criteria",
      ],
      best: 2,
      feedback: [
        "Combined turbidity can conceal an individual failure.",
        "Disinfection cannot replace particle removal.",
        "Protect finished water, escalate and evaluate the filter under the facility procedure.",
      ],
    },
    review:
      "Investigate run history, media and restart conditions. Document individual filter recovery and any downstream impact.",
  },
  {
    id: "residual",
    unit: "contact",
    title: "Low chlorine residual",
    signal:
      "The outlet analyser shows a residual drop even though the chemical feed command is steady.",
    readings: [
      "Free chlorine · 0.9 → 0.2 mg/L",
      "Feed command · 65%",
      "Flow · steady",
    ],
    evidence:
      "An immediate DPD check agrees with the analyser. Measured chemical delivery has fallen. The feed command has stayed at its previous value.",
    decision: {
      question: "What would verify the low reading?",
      options: [
        "An immediate independent residual test and sample-line check",
        "The feed command on the screen",
        "The colour of the water",
      ],
      best: 0,
      feedback: [
        "An independent test distinguishes a low residual from a monitoring problem.",
        "The command is a request, not measured delivery.",
        "A loss of residual may be invisible.",
      ],
    },
    response: {
      question: "What is the appropriate next decision?",
      options: [
        "Calculate compliance from nominal volume alone",
        "Escalate, follow the disinfection response plan and verify actual delivery",
        "Assume the analyser drifted",
      ],
      best: 1,
      feedback: [
        "Effective contact time and verified residual are needed to evaluate the barrier.",
        "Protect the supply and verify recovery against site-specific requirements.",
        "The independent test confirms the drop.",
      ],
    },
    review:
      "Confirm residual and effective contact time, evaluate affected water, and follow applicable notification and release procedures.",
  },
  ...municipalIncidents,
];

const ww = [
  [
    "Screening and grit removal",
    "Screens catch wipes and rags. Heavy grit such as sand settles out before it can wear down pumps.",
    "Compare water levels",
    "At steady flow, a growing difference in water level across the screen can mean debris is blocking the openings.",
  ],
  [
    "Primary clarification",
    "Heavy solids settle to the bottom, where a scraper collects them for digestion. A skimmer removes floating grease.",
    "Watch the sludge blanket",
    "The blanket is the layer of settled solids. If it rises toward the outlet, more solids can escape to aeration.",
  ],
  [
    "Aeration",
    "Microbes use oxygen to break down dissolved organic matter. Mixing keeps the microbes and their food in contact.",
    "Check dissolved oxygen",
    "Bubbles show that air is entering the tank. A probe tells you how much oxygen is available to the microbes.",
  ],
  [
    "Secondary clarification",
    "Microbes settle in clumps. Return activated sludge (RAS) carries microbes back to aeration, while waste activated sludge (WAS) takes excess solids to digestion.",
    "Calculate surface overflow",
    "Divide forward flow by tank surface area. At higher rates, slow-settling solids are more likely to reach the UV channel.",
  ],
  [
    "UV disinfection",
    "Ultraviolet light damages microbes’ genetic material so they cannot reproduce. Particles carried over from settling can shield microbes.",
    "Check UV transmittance",
    "UV transmittance measures how much UV light passes through a water sample. It can drop even if lamp power stays steady.",
  ],
  [
    "Treated outfall",
    "Treated wastewater, called effluent, leaves the plant through the outfall and enters the receiving water.",
    "Check the final effluent",
    "Even clear water can contain microbes. Operators test for indicator bacteria to assess disinfection performance.",
  ],
  [
    "Anaerobic digestion",
    "In a separate tank, microbes break down organic matter in primary sludge and waste activated sludge without oxygen. This produces biogas and leaves a more stable sludge.",
    "Track gas production",
    "Compare gas output with the amount of sludge fed. A drop in gas production may simply reflect a lighter feed.",
  ],
] as const;

const dw = [
  [
    "Raw water intake",
    "Water enters from the source. Screens catch leaves and other large debris, while fine particles pass through to treatment.",
    "Watch for changes after rain",
    "Runoff can make raw water cloudier. A rise in turbidity, a measure of cloudiness, is a reason to review the coagulant dose.",
  ],
  [
    "Rapid mix and coagulation",
    "A fast mixer spreads coagulant through the water. The chemical reduces the repulsion between tiny particles so they can stick together.",
    "Compare doses in a jar test",
    "Treat small samples of the same raw water with different doses. Compare how well particles clump and settle.",
  ],
  [
    "Flocculation",
    "Gentle stirring brings particles together. As they collide and stick, they form larger clumps called flocs that settle more easily.",
    "Watch the flocs",
    "Too little mixing limits collisions. Too much can tear apart the flocs that have already formed.",
  ],
  [
    "Sedimentation",
    "Flocs sink to the bottom, where a scraper collects them for removal. Clearer water flows over the outlet edge toward the filters.",
    "Check the water leaving",
    "Rising turbidity at the outlet can mean more solids are reaching the filters, shortening the time between backwashes.",
  ],
  [
    "Media filtration",
    "Water passes through a bed of granular material. The grains trap fine particles that escaped sedimentation.",
    "Track head loss",
    "As particles collect, water meets more resistance. At steady flow, the pressure drop across the bed increases.",
  ],
  [
    "Chlorine contact",
    "Chlorine needs time to inactivate microbes. Divide the water volume in the basin by the flow rate to estimate nominal contact time.",
    "Check for shortcuts",
    "Some water may reach the outlet early. A tracer test shows how quickly water travels through the basin.",
  ],
  [
    "Storage and distribution",
    "Water stored high in the tower helps maintain pressure in the pipes. When demand exceeds the supply from pumps, the tower releases water.",
    "Check chlorine at distant taps",
    "Chlorine levels can fall as water travels through the network. Compare the residual at the plant with readings far away.",
  ],
] as const;
const facilities = [
  [
    "Pumping station",
    "Gravity brings wastewater to a wet well. A submersible pump lifts it into a pressurized force main.",
    "Compare level and discharge",
    "A run light with a rising wet well can mean the pump is delivering less than the incoming flow.",
  ],
  [
    "Collection system",
    "A lateral carries wastewater into a sloping gravity main. Manholes provide access where the sewer changes direction or grade.",
    "Trace inflow after rain",
    "A rapid response can suggest direct inflow. Compare upstream and downstream flows before locating the source.",
  ],
  [
    "Distribution network",
    "Pressurized mains deliver treated water to branches, hydrants and customer services.",
    "Check pressure under demand",
    "A static reading can look normal while high demand exposes a restriction. Compare readings during the same event.",
  ],
  [
    "Water quality laboratory",
    "Follow a sample from collection to turbidity, pH and free chlorine testing. Use separate portions and the approved method for each test.",
    "Protect the sample",
    "Check the sample identity, timing and instrument controls. Measure unstable parameters promptly at the required location.",
  ],
] as const;
export type Lesson = readonly [string, string, string, string];
const allLessons: readonly Lesson[] = [...ww, ...dw, ...facilities];
export const lessonFor = (id: UnitId): Lesson =>
  Object.hasOwn(municipalLessons, id)
    ? municipalLessons[id as keyof typeof municipalLessons]
    : allLessons[unitIds.indexOf(id)];
export const fmt = (value: number) =>
  value.toLocaleString("en-CA", { maximumFractionDigits: 2 });
export type LabFocus = {
  dosing?: import("./dosing").Settings & { index?: number };
  control?: Pick<
    import("./levelControl").Loop,
    "mode" | "fault" | "setpoint" | "interlock"
  > & { topic: import("./controlLesson").Topic; index?: number };
  pumping?: import("./pumpHydraulics").Settings & {
    view: import("./pumpLessons").View;
    index?: number;
  };
  unit: UnitId;
  part?: number;
  flow: number;
  fault?: Fault;
  phase?: 0 | 1 | 2;
  us: boolean;
  mode?: import("./municipality").Mode;
};

export function incidentReadings(incident: Incident, us: boolean, phase = 0) {
  if (municipalIncidents.includes(incident)) {
    const trial = incidentMode(incident.id as NetworkFault, phase);
    const readings = networkReadings(trial, us).filter(
      ([k]) =>
        phase !== 0 ||
        (k !== "Leak flow" && k !== "Held upstream" && k !== "Level at 10 min")
    );
    const status =
      trial === "west"
        ? ["West · closed", "East · open"]
        : trial === "assist"
          ? ["Duty · running", "Assist · running"]
          : incident.readings;
    return [...status, ...readings.map(([k, v]) => k + " · " + v)];
  }
  return incident.readings.map(line =>
    us && line === "Blanket · 0.7 → 2.1 m" ? "Blanket · 2.3 → 6.9 ft" : line
  );
}
