import type { ModuleOverview } from "./questionTypes";

// Reviewed public bank modules and note headings on 2026-12-19.
// These are study suggestions only. See docs/audit-learning-taxonomy.md.
type Topics = readonly string[];
type Suggestions = Readonly<Record<string, Topics>>;

function treatment(groups: Record<"process" | "equipment" | "lab" | "safety", Topics>): Suggestions {
  return {
    "Treatment Process": groups.process,
    "Treatment Process Evaluation & Adjustment": groups.process,
    "Equipment Evaluation, Maintenance & Operation": groups.equipment,
    "Equipment Operation & Maintenance": groups.equipment,
    "Laboratory Analysis": groups.lab,
    "Security, Safety & Administrative Procedures": groups.safety,
    "Safety & Admin": groups.safety,
  };
}

function collection(groups: Record<"components" | "system" | "equipment" | "lift" | "monitoring" | "safety", Topics>): Suggestions {
  return {
    "Collection System Components": groups.components,
    "Collection System O&M & Restoration": groups.system,
    "Equipment Operation, Evaluation & Maintenance": groups.equipment,
    "Equipment Operation & Maintenance": groups.equipment,
    "Lift Station Operation & Maintenance": groups.lift,
    "Lift Station Operation and Maintenance": groups.lift,
    "Collection System Monitoring, Evaluation & Adjustment": groups.monitoring,
    "Collection System Monitoring & Evaluation": groups.monitoring,
    "Security, Safety & Administrative Procedures": groups.safety,
    "Safety & Regulations": groups.safety,
  };
}

export const WPI_CLASS1_WASTEWATER_NOTE_TOPICS = treatment({
  process: ["Primary & Secondary Treatment", "Solids Handling & Biosolids"],
  equipment: ["Primary & Secondary Treatment", "Solids Handling & Biosolids", "Wastewater Collection Systems"],
  lab: ["Laboratory & Monitoring"],
  safety: ["Safety, Regulations & Admin"],
});

const liftStationTitles = ["Lift Station Operation & Maintenance", "Lift Station Operation and Maintenance"];

/** Only the Class IV collection quiz calls this. Prefer either title from the bank. */
export function withClass4CollectionNotes(overviews: Record<string, ModuleOverview> | null) {
  if (!overviews) return undefined;
  if (liftStationTitles.some(title => overviews[title])) return overviews;
  const title = liftStationTitles[0];
  return {
    ...overviews,
    [title]: {
      title,
      intro: "A longer pump run can mean more incoming flow, less pump output or a faulty level signal. Compare operating conditions before deciding which explanation fits.",
      keyPoints: [
        {
          heading: "Check the trend",
          body: "Compare wet well levels, pump speed, discharge pressure and flow with a known good run at similar head. Confirm which pumps ran. Check the level signal against an independent reading before relying on the volume change.",
        },
        {
          heading: "Calculate pump output",
          body: "One pump lowers the stored volume by 2,400 US gal in 4 minutes while inflow holds at 180 US gal/min. The net drawdown is 2,400 ÷ 4 = 600 US gal/min. The pump also carries the incoming flow, so its output is 600 + 180 = 780 US gal/min.",
        },
        {
          heading: "Verify the result",
          body: "At 780 US gal/min, the pump removes 3,120 US gal in 4 minutes. The sewer adds 720 US gal. The difference is 2,400 US gal, matching the observed drop.",
        },
        {
          heading: "Investigate a shortfall",
          body: "If speed is unchanged but discharge pressure rises as flow falls, investigate increased downstream resistance. If the wet well rises rapidly after shutdown, check for reverse flow through the check valve. Follow site procedures for alarms, isolation and qualified maintenance.",
        },
      ],
      examTips: ["Use the wet well’s volume curve for irregular shapes. With changing inflow, use the average inflow over the same interval."],
    } satisfies ModuleOverview,
  };
}

// The quiz supplies course keys, which differ from the collection bank keys.
const relatedByCourse = new Map<string, Suggestions>([
  ["ny-water-treatment", {
    "New York operator roles": ["New York water operator certification rules"],
    "Sources and water quality": ["Source water and water quality"],
    "Coagulation and clarification": ["Coagulation, flocculation and sedimentation"],
    "Filtration and backwash": ["Filtration"],
    "Chemical treatment and feed": ["Chemical feed and process control", "Corrosion control, fluoridation and softening"],
    "Safety and emergencies": ["Safety"],
    "Specialized treatment": ["Iron, manganese and specialized treatment"],
    "Operations and compliance": ["Monitoring, regulations and reporting"],
    "Sampling and laboratory": ["Laboratory"],
  }],
  ["ny-water-distribution", {
    "New York operator roles": ["New York water operator certification rules"],
    "Cross-connection control": ["Backflow and cross-connection control"],
    "Safety and emergency response": ["Safety"],
    "Disinfection and flushing": ["Disinfection and water quality in distribution"],
    "Water quality and sampling": ["Sampling, corrosion and regulations"],
    "Storage and demand": ["Storage facilities"],
    "Pumps and hydraulics": ["Pumping and pressure", "Distribution system components and hydraulics"],
    "Mains and service lines": ["Mains, pipe and installation"],
  }],
  ["wpi-class1-wastewater", WPI_CLASS1_WASTEWATER_NOTE_TOPICS],
  ["wpi-class2-wastewater", treatment({
    process: ["Secondary Treatment Processes", "Nutrient Removal", "Advanced Treatment & Effluent Quality", "Biosolids Management"],
    equipment: ["Secondary Treatment Processes", "Biosolids Management", "Advanced Treatment & Effluent Quality"],
    lab: ["Nutrient Removal", "Advanced Treatment & Effluent Quality"],
    safety: ["Safety, Regulations & Administration"],
  })],
  ["wpi-class3-wastewater", treatment({
    process: ["Advanced Biological Treatment", "Biological Nutrient Removal", "Advanced Process Control & Troubleshooting"],
    equipment: ["Membrane Bioreactors & Advanced Processes", "Advanced Process Control & Troubleshooting", "Advanced Biosolids Management"],
    lab: ["Industrial Pretreatment & Toxicity", "Advanced Biological Treatment"],
    safety: ["Health, Safety & Environmental Management", "Regulatory Compliance & Reporting"],
  })],
  ["wpi-class4-wastewater", treatment({
    process: ["Advanced Process Control & Optimization", "Advanced Nutrient Removal & Resource Recovery", "Emerging Technologies & Innovation"],
    equipment: ["Advanced Process Control & Optimization", "Plant Management, Asset Management & Leadership"],
    lab: ["Health, Safety & Environmental Stewardship", "Regulatory Compliance, Reporting & Environmental Management"],
    safety: ["Health, Safety & Environmental Stewardship", "Emergency Response & Resilience Planning", "Plant Management, Asset Management & Leadership"],
  })],
  ["wpi-class1-water-coll", collection({
    components: ["Collection System Components"],
    system: ["Collection System Components", "Equipment Operation & Maintenance"],
    equipment: ["Equipment Operation & Maintenance"],
    lift: ["Equipment Operation & Maintenance", "Math & Calculations"],
    monitoring: ["Collection System Components", "Math & Calculations"],
    safety: ["Safety & Regulations", "Environmental & Public Health"],
  })],
  ["wpi-class2-water-coll", collection({
    components: ["Advanced Collection System Design", "Intermediate Lift Station Operations"],
    system: ["System Maintenance & Rehabilitation"],
    equipment: ["Intermediate Lift Station Operations", "System Maintenance & Rehabilitation"],
    lift: ["Intermediate Lift Station Operations"],
    monitoring: ["Hydraulics & Flow Analysis", "System Maintenance & Rehabilitation"],
    safety: ["Hydraulics & Flow Analysis", "Regulatory Compliance & Reporting"],
  })],
  ["wpi-class3-water-coll", collection({
    components: ["Advanced Pump Station Engineering", "System Hydraulic Modelling"],
    system: ["Advanced Maintenance Management", "Complex System Operations & SCADA"],
    equipment: ["Advanced Maintenance Management", "Advanced Pump Station Engineering"],
    lift: ["Advanced Pump Station Engineering", "Complex System Operations & SCADA"],
    monitoring: ["Complex System Operations & SCADA", "System Hydraulic Modelling"],
    safety: ["Leadership, Safety & Regulatory Management"],
  })],
  ["wpi-class4-water-coll", collection({
    components: ["Advanced Engineering & Design", "System Planning & Capital Improvement"],
    system: ["Advanced Engineering & Design", "Emerging Technologies & Innovation"],
    equipment: ["Emerging Technologies & Innovation"],
    lift: liftStationTitles,
    monitoring: ["Emerging Technologies & Innovation"],
    safety: ["Utility Management & Leadership", "Advanced Regulatory & Environmental Management"],
  })],
]);

export function resolveStudyNotesTopics(courseKey: string | undefined, practiceModule: string | null | undefined, availableTopics: readonly string[]) {
  const available = [...new Set(availableTopics)];
  const related = courseKey && relatedByCourse.get(courseKey);
  const recommendations = practiceModule && available.includes(practiceModule)
    ? [practiceModule]
    : related && practiceModule && Object.hasOwn(related, practiceModule)
      ? related[practiceModule].filter(topic => available.includes(topic))
      : [];
  return {
    recommendedTopics: recommendations,
    // A multi-topic module opens the chooser, never an arbitrary first topic.
    initialTopic: recommendations.length === 1 ? recommendations[0] : null,
    topics: [...recommendations, ...available.filter(topic => !recommendations.includes(topic))],
  };
}
/** A cached/selected note key may disappear when the independent payload reloads. */
export function availableStudyNote(selectedTopic: string | null, availableTopics: readonly string[]) {
  return selectedTopic && availableTopics.includes(selectedTopic) ? selectedTopic : null;
}
