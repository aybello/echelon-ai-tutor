export type GuideId =
  | "drinking-water"
  | "wastewater-treatment"
  | "water-distribution"
  | "wastewater-collection"
  | "pumping-systems"
  | "instrumentation"
  | "chemical-feed";

export type GuideStream =
  | "water-treatment"
  | "wastewater-treatment"
  | "water-distribution"
  | "wastewater-collection";

export type GuideJurisdiction = "ontario" | "wpi";
export type GuideLevel = "oit" | "1" | "2" | "3" | "4";

export interface GuideDefinition {
  id: GuideId;
  title: string;
  shortTitle: string;
  eyebrow: string;
  description: string;
  route: string;
  stream: GuideStream;
  accent: string;
  softAccent: string;
  estimatedMinutes: number;
  stepCount: number;
  metric: string;
  topics: string[];
}

export const GUIDE_REGISTRY: GuideDefinition[] = [
  {
    id: "drinking-water",
    title: "Drinking Water Treatment",
    shortTitle: "Drinking Water",
    eyebrow: "Treatment process",
    description: "Follow source water through coagulation, filtration, disinfection and distribution.",
    route: "/process",
    stream: "water-treatment",
    accent: "#0B63CE",
    softAccent: "#EAF3FF",
    estimatedMinutes: 24,
    stepCount: 7,
    metric: "Turbidity, pH and residual",
    topics: ["Coagulation", "Filtration", "Disinfection"],
  },
  {
    id: "wastewater-treatment",
    title: "Wastewater Treatment",
    shortTitle: "Wastewater",
    eyebrow: "Treatment process",
    description: "Trace influent through primary, biological, nutrient, disinfection and solids processes.",
    route: "/wastewater",
    stream: "wastewater-treatment",
    accent: "#0F766E",
    softAccent: "#E7F8F5",
    estimatedMinutes: 26,
    stepCount: 7,
    metric: "BOD, TSS, ammonia and DO",
    topics: ["Primary", "Biological", "Solids"],
  },
  {
    id: "water-distribution",
    title: "Water Distribution",
    shortTitle: "Distribution",
    eyebrow: "Network process",
    description: "Explore pumping, storage, pressure zones, mains, cross-connections and services.",
    route: "/distribution-guide",
    stream: "water-distribution",
    accent: "#0369A1",
    softAccent: "#E8F5FC",
    estimatedMinutes: 22,
    stepCount: 7,
    metric: "Pressure, residual and water age",
    topics: ["Pressure", "Storage", "Cross-connection"],
  },
  {
    id: "wastewater-collection",
    title: "Wastewater Collection",
    shortTitle: "Collection",
    eyebrow: "Network process",
    description: "Move from building connections to gravity sewers, lift stations, force mains and CSOs.",
    route: "/collection-guide",
    stream: "wastewater-collection",
    accent: "#6D28D9",
    softAccent: "#F1EAFF",
    estimatedMinutes: 22,
    stepCount: 7,
    metric: "Flow, I/I and hydrogen sulphide",
    topics: ["Gravity sewers", "Lift stations", "I/I"],
  },
  {
    id: "pumping-systems",
    title: "Pumping Systems",
    shortTitle: "Pumping",
    eyebrow: "Interactive system",
    description: "Run a 3D pump station, explore four cutaways, compare pump curves and diagnose faults.",
    route: "/pumping",
    stream: "water-treatment",
    accent: "#1D4ED8",
    softAccent: "#EAF0FF",
    estimatedMinutes: 25,
    stepCount: 4,
    metric: "Flow, head, efficiency and NPSH",
    topics: ["Pump curves", "Cavitation", "Affinity laws"],
  },
  {
    id: "instrumentation",
    title: "Process Control & Instrumentation",
    shortTitle: "Instrumentation",
    eyebrow: "Interactive system",
    description: "Run a 3D tank station, adjust a PID controller and diagnose sensor faults on a simulated SCADA panel.",
    route: "/instrumentation",
    stream: "water-treatment",
    accent: "#4338CA",
    softAccent: "#EEEDFF",
    estimatedMinutes: 20,
    stepCount: 4,
    metric: "PV, setpoint, error and output",
    topics: ["Sensors", "PID", "SCADA"],
  },
  {
    id: "chemical-feed",
    title: "Chemical Feed & Dosing Systems",
    shortTitle: "Chemical Feed",
    eyebrow: "Operator lab",
    description: "Inspect a 3D dosing station, compare feed rates, run a calibration test and diagnose four faults across five chemicals.",
    route: "/chem-calc",
    stream: "water-treatment",
    accent: "#B45309",
    softAccent: "#FFF4D9",
    estimatedMinutes: 15,
    stepCount: 5,
    metric: "Dose, flow and feed rate",
    topics: ["Chlorine", "Coagulants", "Feed rates"],
  },
];

export const GUIDE_BY_ID = Object.fromEntries(
  GUIDE_REGISTRY.map((guide) => [guide.id, guide]),
) as Record<GuideId, GuideDefinition>;

// Chapter names come from quiz.getBankMeta. Match only a chapter advertised by
// the chosen bank. Diagnostic question topics use a different vocabulary.
const drinking = ["Treatment Process", "Water Treatment"];
const chemicals = ["Chemical Feed & Dosing", "Chemical Feed & Storage", ...drinking];
const wastewater = ["Treatment Process Evaluation & Adjustment", "Treatment Process Monitoring", "Advanced Treatment Process Monitoring", "Treatment Process"];
const biological = ["Secondary Treatment", "Secondary & Biological Treatment", ...wastewater];
const distribution = ["Distribution System Components", "Processes", "Water Distribution"];
const mains = ["Maintain & Restore Collection System", "Collection System O&M & Restoration", "Collection System Components", "Wastewater Collection Systems"];
const monitoring = ["Monitor, Evaluate & Adjust Collection System", "Collection System Monitoring, Evaluation & Adjustment", "Collection System Monitoring & Evaluation", "Wastewater Collection Systems"];
const pumps = ["Pumping Systems", "Equipment Operation & Maintenance", "Equipment O&M", "Hydraulics"];
const control = ["Equipment Operation & Maintenance", "Equipment O&M"];
const step = (label: string, ...modules: string[]) => ({ label, modules });

export const GUIDE_STEPS: Record<GuideId, Record<string, ReturnType<typeof step>>> = {
  "drinking-water": {
    intake: step("Intake & Screening", "Water Sources & Quality", "Source Water Characteristics", "Source Water Protection", "Source Water", "Water Quality & Sampling"),
    coagulation: step("Coagulation", "Coagulation & Flocculation", ...drinking),
    flocculation: step("Flocculation", "Coagulation & Flocculation", ...drinking),
    sedimentation: step("Sedimentation", "Sedimentation", ...drinking),
    filtration: step("Filtration", "Filtration", ...drinking),
    disinfection: step("Disinfection", "Disinfection", ...drinking),
    distribution: step("Distribution", "Water Distribution"),
  },
  "wastewater-treatment": {
    screening: step("Screening & Grit Removal", "Wastewater Characteristics & Preliminary Treatment", "Preliminary & Primary Treatment", ...wastewater),
    primary: step("Primary Clarification", "Primary Treatment", "Preliminary & Primary Treatment", ...wastewater),
    biological: step("Biological Treatment", ...biological),
    secondary: step("Secondary Clarification", ...biological),
    nutrient: step("Nutrient Removal", "Biological Nutrient Removal", "Nutrient Removal & Advanced Treatment", ...wastewater),
    disinfection: step("Disinfection", "Disinfection", "Disinfection & Effluent Quality", ...wastewater),
    sludge: step("Sludge Processing", "Solids Handling & Biosolids", "Biosolids Management & Regulations", ...wastewater),
  },
  "water-distribution": {
    pumping: step("High-Lift Pumping", "Equipment Installation, O&M & Repair", "Support Systems", "Pumping Systems"),
    transmission: step("Transmission Mains", ...distribution),
    storage: step("Storage & Reservoirs", ...distribution),
    pressurezones: step("Pressure Zones", "Hydraulics & Pressure Management", ...distribution),
    distribution_mains: step("Distribution Mains", ...distribution),
    crossconnection: step("Cross-Connection Control", "Water Quality Monitoring & Laboratory Analysis", ...distribution),
    service: step("Service Connections", ...distribution),
  },
  "wastewater-collection": {
    sources: step("Wastewater Sources", ...monitoring),
    lateral: step("Lateral & House Connection", ...mains),
    gravity_sewer: step("Gravity Sewer Mains", ...mains),
    manholes: step("Manholes & Access", ...mains),
    liftstation: step("Lift Station", "Maintain Lift Stations", "Lift Station Operation & Maintenance", "Lift Station Operation and Maintenance", "Pumping & Hydraulics"),
    forcemain: step("Force Main", ...mains),
    cso: step("Overflow & CSO Control", ...monitoring),
  },
  "pumping-systems": {
    cutaway: step("Pump Anatomy", ...pumps),
    curves: step("Pump Curves", "Hydraulics", ...pumps),
    config: step("Series / Parallel", "Hydraulics", ...pumps),
    tips: step("Exam Tips", ...pumps),
  },
  instrumentation: {
    instruments: step("Instruments", ...control, "Water Quality & Sampling"),
    pid: step("PID Control", ...control),
    scada: step("SCADA", ...control),
    tips: step("Exam Tips", ...control),
  },
  "chemical-feed": {
    chlorine: step("Chlorine", ...chemicals),
    alum: step("Alum", "Coagulation & Flocculation", ...chemicals),
    lime: step("Lime", ...chemicals),
    fluoride: step("Fluoride", ...chemicals),
    polymer: step("Polymer", ...chemicals),
  },
};

function normalizedLevel(jurisdiction: GuideJurisdiction, level: GuideLevel): Exclude<GuideLevel, "oit"> | "oit" {
  if (jurisdiction === "wpi" && level === "oit") return "1";
  return level;
}

export function getPracticePath(
  stream: GuideStream,
  jurisdiction: GuideJurisdiction,
  requestedLevel: GuideLevel,
): string {
  const level = normalizedLevel(jurisdiction, requestedLevel);

  if (jurisdiction === "wpi") {
    const classLevel = level === "oit" ? "1" : level;
    if (stream === "water-treatment") return `/wpi-class${classLevel}-water`;
    if (stream === "wastewater-treatment") return `/wpi-class${classLevel}-wastewater`;
    if (stream === "water-distribution") return `/wpi-class${classLevel}-water-dist`;
    return `/wpi-class${classLevel}-water-coll`;
  }

  if (level === "oit") {
    return stream === "wastewater-treatment" || stream === "wastewater-collection"
      ? "/oit-ww"
      : "/quiz";
  }

  if (stream === "water-treatment") return `/class${level}-water`;
  if (stream === "wastewater-treatment") return `/class${level}-ww`;
  if (stream === "water-distribution") return `/class${level}-water-dist`;
  return `/class${level}-wastewater-coll`;
}

export function getPracticeHref(
  guideId: GuideId,
  stepId: string,
  practicePath: string,
  availableModules: readonly string[] = [],
): string {
  const [path, context] = practicePath.split("?");
  const steps = GUIDE_STEPS[guideId];
  const chapter = Object.hasOwn(steps, stepId) && steps[stepId].modules.find(name => availableModules.includes(name));
  const query = new URLSearchParams(context);
  query.set("source", "process-guides");
  if (chapter) query.set("module", chapter);
  return path + "?" + query;
}

export function isGuideId(value: string): value is GuideId {
  return GUIDE_REGISTRY.some((guide) => guide.id === value);
}
