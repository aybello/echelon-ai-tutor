export interface Scenario {
  id: string;
  courseKey: string;
  moduleId: string;
  equipment: string;
  focus: string;
  title: string;
  location: string;
  observation: string;
  readings: [string, string, string][];
  question: string;
  choices: { label: string; why: string; best?: boolean }[];
  inspection: string;
  evidence: string;
  log: string;
  unsupported: string;
}

// Fictional practice only. These responses never enter the assessment bank.
export const scenarios: Scenario[] = [
  {
    id: "filter",
    courseKey: "ceu-water-treatment-process-control",
    moduleId: "filters",
    equipment: "rapid-gravity-filter",
    focus: "outlet",
    location: "Filter 2",
    title: "Why is turbidity rising?",
    observation:
      "Effluent turbidity rose from 0.18 to 0.31 NTU in 20 minutes. The other filters are steady.",
    readings: [
      ["Filter 2 turbidity", "0.31 NTU", "Rising"],
      ["Headloss", "1.42 m", "Stable"],
      ["Filter run time", "22.6 h", "Elapsed"],
    ],
    question: "What would you check first?",
    choices: [
      {
        label: "Assume the filter has broken through",
        why: "One signal cannot establish breakthrough. Follow the plant’s response procedures while verifying the reading.",
      },
      {
        label: "Compare the filter trend and verify the measurement",
        why: "Steady headloss and a change on one filter call for a comparison with upstream conditions and an independent check of the outlet reading.",
        best: true,
      },
      {
        label: "Increase coagulant dose across the plant",
        why: "A single downstream value does not show a plant-wide dose problem. Check for a local issue before proposing a process change.",
      },
      {
        label: "Wait until headloss changes",
        why: "Stable headloss does not rule out a water quality problem. Check the signal promptly.",
      },
    ],
    inspection:
      "Trace water from the inlet through the media to the outlet. Which reading would you verify independently?",
    evidence:
      "Influent turbidity is steady. A paired outlet sample reads 0.19 NTU while the online instrument reads 0.31 NTU.",
    log: "The readings disagree. Record both results, verify sampling and instrument performance, and follow the site response procedure.",
    unsupported:
      "The grab sample proves Filter 2 is safe. Discard the online reading.",
  },
  {
    id: "solids",
    courseKey: "ceu-activated-sludge-troubleshooting",
    moduleId: "inventory-boundary",
    equipment: "aeration-basin",
    focus: "ras-line",
    location: "Aeration basin",
    title: "Two solids ages, one plant",
    observation:
      "Two shift reports give solids retention times of 15.3 and 18.0 days. The flow and laboratory records are identical.",
    readings: [
      ["Aeration solids", "11,520 kg", "Inventory"],
      ["Clarifier solids", "2,031 kg", "Inventory"],
      ["External losses", "753.8 kg/d", "Daily"],
    ],
    question: "Where would you look for the difference?",
    choices: [
      {
        label: "Average the two reports",
        why: "A mean of two different system boundaries has no defined physical meaning.",
      },
      {
        label: "Count all return sludge as a loss",
        why: "Return sludge carries mass back to the basin. It stays inside the secondary system.",
      },
      {
        label: "Check which tanks each inventory includes",
        best: true,
        why: "Solids retention time divides inventory by daily solids losses. Clarifier inventory can change the result even when losses are identical.",
      },
    ],
    inspection:
      "Find the return and waste sludge lines. Trace which stream recirculates solids and which removes them from the system.",
    evidence:
      "11,520 ÷ 753.8 = 15.3 days. Including the clarifier gives (11,520 + 2,031) ÷ 753.8 = 18.0 days.",
    log: "Document the inventory boundary beside each result. Compare trends on a consistent basis before concluding that the process changed.",
    unsupported: "Solids age increased by 2.7 days during the shift.",
  },
  {
    id: "pumping",
    courseKey: "ceu-lift-stations",
    moduleId: "lift-stations-controls-and-monitoring",
    equipment: "lift-station",
    focus: "level-sensor",
    location: "Lift station 3",
    title: "The wet well keeps rising",
    observation:
      "The duty pump shows a run command, but the wet well level has risen 0.4 m in six minutes. The discharge flow indication is low.",
    readings: [
      ["Wet well level", "2.8 m", "Rising"],
      ["Run command", "On", "Unchanged"],
      ["Discharge flow", "4 L/s", "Falling"],
    ],
    question: "Which evidence would you compare first?",
    choices: [
      {
        label: "Check independent level, motor feedback and discharge flow",
        best: true,
        why: "A command alone cannot prove flow. Compare independent indications and follow high-level response procedures promptly.",
      },
      {
        label: "Conclude that the level sensor has failed",
        why: "A real increase is also possible. Confirm the level against an independent indication.",
      },
      {
        label: "Assume the pump is delivering its rated flow",
        why: "A run command is a request. Actual flow depends on the pump, discharge path and system conditions.",
      },
    ],
    inspection:
      "Locate the wet well sensor, pump and check valve. Separate the measurement of level from evidence of delivery.",
    evidence:
      "The independent level indication agrees with the trend. The controller shows a run command, but there is no motor run feedback.",
    log: "Record the rising level and missing run feedback. Escalate under the station response plan and verify available capacity from a safe location.",
    unsupported:
      "The pump impeller is definitely blocked. Record that as the cause.",
  },
];

export function scenarioUrl(scenario: Scenario) {
  return "/continuing-education-demo?scenario=" + scenario.id;
}
