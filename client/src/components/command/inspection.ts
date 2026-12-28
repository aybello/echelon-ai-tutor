import type { ScenarioStep } from "@shared/commandScenarios";
import type { UnitId } from "@shared/processLab";

// Only the incident owns the readings. Lab settings, grading and saved progress
// stay in their original exercises.
type Inspection = {
  unit: UnitId;
  pumpIndex?: number;
  title: string;
  reading: string;
  check: string;
};

const recovery: Inspection = {
  unit: "filters",
  title: "Filter bank",
  reading: "Filtered turbidity",
  check:
    "Trace the falling trend. What evidence would you need before returning a single filter to service?",
};
const street = {
  unit: "mains",
  title: "Elm Street · Zone 3",
  reading: "Zone 3 pressure",
} as const;

const stations: Record<string, Record<string, Inspection>> = {
  "summit-pump-cavitation": {
    "pump-noise": {
      pumpIndex: 0,
      unit: "pump",
      title: "P-101 alarm",
      reading: "Vibration",
      check:
        "Inspect the eye and compare the rattle with P-102. Does continued flow override the vibration stop limit?",
    },
    "suction-evidence": {
      pumpIndex: 1,
      unit: "pump",
      title: "P-101 alarm",
      reading: "Strainer drop",
      check:
        "Compare the pumps at the same speed. Which drops more on P-101, available or required NPSH? What happens to the margin?",
    },
    "duty-transfer": {
      pumpIndex: 2,
      unit: "pump",
      title: "P-101 alarm",
      reading: "Model NPSH margin",
      check:
        "Compare P-102 at the same speed. The model assumes an independent inlet. How would you verify that on site?",
    },
    "verify-standby": {
      pumpIndex: 3,
      unit: "pump",
      title: "P-102 duty",
      reading: "Model NPSH margin",
      check:
        "Compare the new duty point with the alarm. A positive margin alone cannot establish adequate reserve.",
    },
    "maintenance-handover": {
      pumpIndex: 4,
      unit: "pump",
      title: "P-102 duty",
      reading: "Vibration",
      check:
        "Inspect the seal and impeller on the P-101 replay. Which energy sources must be secured before anyone opens the equipment?",
    },
  },
  "cedar-ridge-storm": {
    "source-shift": {
      unit: "intake",
      title: "Raw water intake",
      reading: "Raw turbidity",
      check:
        "Compare the incoming water with the filtered water. Where would you see a storm change first?",
    },
    "filter-breakthrough": {
      unit: "filters",
      title: "Filter 2",
      reading: "Filter 2 effluent",
      check:
        "Compare Filter 2 with the combined outlet. Why can one filter break through before the combined reading alarms?",
    },
    "disinfection-risk": {
      unit: "contact",
      title: "Contact basin",
      reading: "Clearwell residual",
      check:
        "Trace the path around the baffles. Which reading describes the disinfectant left at the outlet?",
    },
    confirmation: {
      unit: "contact",
      title: "Finished water",
      reading: "Finished turbidity",
      check:
        "Locate the residual analyzer. Which result came from the retained sample instead?",
    },
    stabilize: recovery,
    "stabilize-controlled": recovery,
    "stabilize-record-gap": recovery,
    "stabilize-audit-loss": recovery,
  },
  "riverside-main-break": {
    "pressure-drop": {
      ...street,
      check: "Try each valve. Trace the paths that still feed the break.",
    },
    "customer-impact": {
      unit: "service",
      title: "Customer connection",
      reading: "Zone 3 pressure",
      check:
        "Trace a service connection back to the street. Compare the two zones before assessing the interruption.",
    },
    "repair-decision": {
      ...street,
      reading: "Bypass flow available",
      check:
        "Trace the alternate feed. Available bypass capacity and delivered flow are different measurements.",
    },
    "contamination-risk": {
      ...street,
      check:
        "Locate the exposed section. Can pressure alone tell you if water entered the pipe?",
    },
    "service-restoration": {
      ...street,
      check:
        "Compare the pressure trend with reservoir level. Which part of the system is still recovering?",
    },
  },
};

export function hasInspection(id: string) {
  return Object.hasOwn(stations, id);
}

export function inspectionFor(scenario: string, step: ScenarioStep) {
  const station = stations[scenario]?.[step.id];
  const reading = step.telemetry.find(item => item.label === station?.reading);
  return station && reading ? { ...station, reading } : null;
}
