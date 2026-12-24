import { getCourseByKey } from "./courseRegistry";
import { getStateByCode, usLocalExamLabel } from "./usExamRouting";
import { usWastewaterOutline } from "./usWastewaterOutline";

export const REGIONAL_WASTEWATER_STATES = ["NV", "SC", "GA", "MS", "VA", "OR"] as const;
export type RegionalWastewaterState = typeof REGIONAL_WASTEWATER_STATES[number];

export function hasLocalWastewaterStudy(code?: string): code is RegionalWastewaterState {
  return REGIONAL_WASTEWATER_STATES.some(state => state === code);
}

type RegionalOutline = {
  edition: string;
  url: string;
  calculations: number;
  topics: readonly { name: string; count: number; objective: string }[];
};

type Stream = "wastewater-treatment" | "wastewater-collection";
type Grade = 1 | 2 | 3 | 4;
type Exercise = [count: number, objective: string];
type HistoricalGuide = {
  sources: Partial<Record<"NV" | "GA", string>>;
  calculations: number;
  exercises: [Exercise, Exercise, Exercise, Exercise, Exercise];
};

// Page 3 of the state-linked ABC guides, reprinted April 2023. Treatment
// separates equipment evaluation from operation. Calculations are included
// in the 100 scored questions. The study exercises are Echelon examples.
const areas = {
  "wastewater-treatment": [
    "Laboratory analysis", "Equipment evaluation and maintenance", "Equipment operation",
    "Treatment process monitoring and adjustment", "Safety, security and administration",
  ],
  "wastewater-collection": [
    "Equipment operation and maintenance", "Sewer operation and repair", "Lift stations",
    "System monitoring and adjustment", "Safety, security and administration",
  ],
};

const historical: Record<Stream, Record<Grade, HistoricalGuide>> = {
  "wastewater-treatment": {
    1: {
      sources: { GA: "https://www.gowpi.org/download/1147/?tmstv=1683650086" },
      calculations: 10,
      exercises: [
        [10, "Choose a sampling point for dissolved oxygen and explain why you need a prompt reading."],
        [25, "Inspect a screen maintenance log for missed service and repeated overloads."],
        [25, "Trace the liquid and solids paths through a primary clarifier."],
        [30, "Compare influent and effluent suspended solids to calculate removal efficiency."],
        [10, "Use the plant spill plan to identify whom to notify and what information to record."],
      ],
    },
    2: {
      sources: { NV: "https://www.nvwea.org/_files/ugd/317995_2ca89eedc61d417d9f56fc9098c67f44.pdf" },
      calculations: 12,
      exercises: [
        [15, "Calculate five-day biochemical oxygen demand for an unseeded, diluted sample."],
        [20, "Compare a flow meter reading with a timed volume test and calculate the percent error."],
        [25, "Use measured pump output and run time to check the daily volume of chemical fed."],
        [30, "Explain how an increase in peak flow changes disinfection contact time at a fixed volume."],
        [10, "Review a chemical delivery record for correct identification, storage and documentation."],
      ],
    },
    3: {
      sources: {
        GA: "https://www.gowpi.org/download/1153/?tmstv=1683650140",
        NV: "https://www.nvwea.org/_files/ugd/317995_095051ca7f324c319b9c1a85dda31151.pdf",
      },
      calculations: 15,
      exercises: [
        [15, "Compare daily nitrogen loads using paired concentration and flow measurements."],
        [20, "Use pump vibration and discharge pressure trends to prioritize inspection work."],
        [25, "Check how a change in belt press feed affects cake solids and filtrate quality."],
        [30, "Investigate rising effluent ammonia using dissolved oxygen, temperature and solids age."],
        [10, "Assign spill response duties and check the shift roster for gaps in coverage."],
      ],
    },
    4: {
      sources: {
        GA: "https://www.gowpi.org/download/1156/?tmstv=1683650160",
        NV: "https://www.nvwea.org/_files/ugd/317995_3045551ecb1a4b008df1f09c27572331.pdf",
      },
      calculations: 18,
      exercises: [
        [20, "Investigate an unexpected effluent result using the sample log and laboratory quality controls."],
        [15, "Compare blower energy demand at equal air delivery to identify a unit that needs inspection."],
        [20, "Evaluate centrifuge operation using dry solids throughput, capture and polymer consumption."],
        [35, "Compare the clarifier solids loading at average and peak flows, including return sludge."],
        [10, "Use past repair costs and downtime to justify a replacement in the plant budget."],
      ],
    },
  },
  "wastewater-collection": {
    1: {
      sources: {
        GA: "https://www.gowpi.org/download/1188/?tmstv=1683666942",
        NV: "https://www.nvwea.org/_files/ugd/317995_c12f46ff97c64f6782aaf0bcc664f6d9.pdf",
      },
      calculations: 8,
      exercises: [
        [28, "Match a sewer cleaning tool to a root intrusion or a deposit of loose grit."],
        [20, "Trace a reported blockage on a sewer map and identify the upstream and downstream manholes."],
        [18, "Describe the sequence from rising wet well level to pump start and high-level alarm."],
        [18, "Read a daily flow chart and identify the time and magnitude of peak flow."],
        [16, "Identify traffic and fall hazards before a crew opens a manhole."],
      ],
    },
    2: {
      sources: { NV: "https://www.nvwea.org/_files/ugd/317995_b64ecf4247be4a1ba4cb4425d6b5fc8c.pdf" },
      calculations: 10,
      exercises: [
        [23, "Compare inspection results with the maintenance schedule for a sewer jetting unit."],
        [23, "Use a video inspection to distinguish a recurring blockage from a damaged pipe."],
        [15, "Estimate pump output from wet well drawdown and the rate of incoming flow."],
        [15, "Compare wet and dry weather flows to estimate how much extra water entered the sewer."],
        [24, "Calculate footage cleaned per crew hour and allow time for traffic control."],
      ],
    },
    3: {
      sources: { NV: "https://www.nvwea.org/_files/ugd/317995_25831709c2064ff8972b03f11e3b38c8.pdf" },
      calculations: 12,
      exercises: [
        [25, "Compare inspection tools for locating a suspected source of inflow in a lateral."],
        [25, "Use pipe condition and backup history to choose between cleaning and a spot repair."],
        [15, "Calculate available response time after a pump failure using incoming flow and free storage."],
        [15, "Use rainfall and meter records to identify which drainage area needs field checks first."],
        [20, "Prepare a crew handoff covering a temporary bypass, alarms and emergency contacts."],
      ],
    },
    4: {
      sources: { NV: "https://www.nvwea.org/_files/ugd/317995_b13adfd85d2b419684ed5f4d1ca9dd1c.pdf" },
      calculations: 15,
      exercises: [
        [25, "Compare the capacity and reliability of portable pumps proposed for an extended bypass."],
        [25, "Evaluate repair and replacement options using pipe condition, disruption and expected service life."],
        [15, "Review pump curves and peak inflow to assess station capacity with the largest pump out."],
        [15, "Use sulfide readings and detention times to assess an odor control trial."],
        [20, "Compare annual maintenance costs and overflow risk when ranking capital projects."],
      ],
    },
  },
};

/** Source and practice targets for a verified grade. Eligibility is determined by the certifier. */
export function regionalWastewaterOutline(stateCode: string, courseKey: string): RegionalOutline | undefined {
  if (!hasLocalWastewaterStudy(stateCode)) return;
  const course = getCourseByKey(courseKey);
  if (!course || !usLocalExamLabel(getStateByCode(stateCode), course)) return;
  const { track, classLevel } = course;
  if (track !== "wastewater-treatment" && track !== "wastewater-collection") return;
  if (classLevel !== 1 && classLevel !== 2 && classLevel !== 3 && classLevel !== 4) return;

  if (stateCode !== "NV" && stateCode !== "GA") return { edition: "2025 WPI", ...usWastewaterOutline(track, classLevel) };

  const url = historical[track][classLevel].sources[stateCode];
  if (!url) return;
  return { url, ...historicalWastewaterOutline(track, classLevel) };
}

/** April 2023 subject totals, also used by the independent Wyoming edition. */
export function historicalWastewaterOutline(track: Stream, classLevel: Grade) {
  const { calculations, exercises } = historical[track][classLevel];
  return {
    edition: "ABC (April 2023 reprint)",
    calculations,
    topics: exercises.map(([count, objective], index) => ({ name: areas[track][index], count, objective })),
  };
}
