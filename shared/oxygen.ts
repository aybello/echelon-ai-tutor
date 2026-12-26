// Synthetic records only. Concentrations are stored in tenths of a mg/L to
// compare the recorded values exactly at the two exercise boundaries.
export type Day = 0 | 5;
export type OxygenRecord = {
  initial: number;
  final: number;
  factor: number;
  // The control depletion and relative contribution are supplied by the report.
  correction?: { drop: number; ratio: number };
};
export type OxygenDecision = {
  choices: [string, string, string];
  answer: 0 | 1 | 2;
  why: string;
  hint: string;
};
type Case = {
  title: string;
  id: string;
  brief: string;
  record: OxygenRecord;
  finding: OxygenDecision;
  // Independent, simultaneous online and handheld basin DO readings.
  trend: [number, number][];
  diagnosis: OxygenDecision;
};
export const oxygenCases = {
  outlet: {
    title: "Outlet check",
    id: "EF-31",
    brief:
      "Review a final effluent record. The worksheet shows a dilution factor of 5 with no seed correction.",
    record: { initial: 88, final: 46, factor: 5 },
    finding: {
      choices: [
        "Record 4.2 mg/L as the full BOD₅ result",
        "Record 21.0 mg/L with the archived readings",
        "Flag the report because the final DO exceeds 1.0 mg/L",
      ],
      answer: 1,
      why: "Both criteria are met. Oxygen fell by 4.2 mg/L in the measured record. Multiplying by 5 gives 21.0 mg/L for the original sample.",
      hint: "Use the difference between the readings and the dilution factor. The final DO criterion is a minimum.",
    },
    trend: [
      [22, 23],
      [24, 24],
      [21, 22],
      [20, 21],
      [22, 22],
      [23, 22],
    ],
    diagnosis: {
      choices: [
        "The two readings broadly agree across the shift",
        "The meter reports the oxygen demand of the outlet",
        "One reading proves the process meets all permit limits",
      ],
      answer: 0,
      why: "At matching times the readings differ by at most 0.1 mg/L. They describe oxygen in the basin. The outlet report answers a separate question.",
      hint: "Compare the instruments at the same time and point. The basin and final effluent are different locations.",
    },
  },
  low: {
    title: "Low residual",
    id: "EF-42",
    brief:
      "A second outlet record shows a much larger drop. Check what oxygen remains before accepting a number.",
    record: { initial: 89, final: 7, factor: 4 },
    finding: {
      choices: [
        "Accept 32.8 mg/L because the drop exceeds 2.0 mg/L",
        "Replace the final reading with the minimum 1.0 mg/L",
        "Hold the result because too little oxygen remains",
      ],
      answer: 2,
      why: "The ending DO was only 0.7 mg/L. The record fails the exercise criterion even though the drop was large. Keep the measured values and flag the result for review.",
      hint: "An acceptable drop is only one of the two checks. Compare the final DO with the minimum.",
    },
    trend: [
      [27, 26],
      [25, 25],
      [22, 22],
      [20, 19],
      [16, 17],
      [13, 14],
    ],
    diagnosis: {
      choices: [
        "Assume the online sensor is drifting on its own",
        "Review the decline in both readings against the site plan",
        "Report 1.3 mg/L as the outlet’s five-day oxygen demand",
      ],
      answer: 1,
      why: "Both independent readings decline. That supports investigating a real change against site procedures. It does not establish the cause or validate the separate BOD₅ record.",
      hint: "Check whether the handheld readings move in the same direction as the online trend.",
    },
  },
  seeded: {
    title: "Seed correction",
    id: "EF-58",
    brief:
      "A report includes a seed control. The record attributes part of the observed oxygen loss to the seed.",
    record: {
      initial: 92,
      final: 44,
      factor: 10,
      correction: { drop: 16, ratio: 0.5 },
    },
    finding: {
      choices: [
        "Record 40.0 mg/L after the correction",
        "Record 48.0 mg/L from total oxygen loss",
        "Report 47.2 mg/L after correcting the scaled value",
      ],
      answer: 0,
      why: "The supplied seed contribution is 1.6 × 0.50 = 0.8 mg/L. Subtract it from the measured 4.8 mg/L drop, then multiply 4.0 by 10.",
      hint: "The supplied correction applies to the measured drop, before the dilution multiplier.",
    },
    trend: [
      [24, 24],
      [23, 24],
      [15, 23],
      [24, 23],
      [24, 24],
      [25, 24],
    ],
    diagnosis: {
      choices: [
        "Treat the single dip as a sustained loss across the basin",
        "Subtract 0.8 mg/L from every online reading",
        "Review the isolated online dip against instrument records",
      ],
      answer: 2,
      why: "At 10:00 the independent reading stays near its prior value while the online trace dips. Review the instruments and time stamps. The seed correction belongs only to the lab record.",
      hint: "Find the largest gap between the two traces. Does the second instrument show the same dip?",
    },
  },
  drift: {
    title: "Sensor drift",
    id: "EF-73",
    brief:
      "The shift log flags a drifting basin signal. Independently assess the archived effluent record for sufficient DO loss.",
    record: { initial: 90, final: 74, factor: 2 },
    finding: {
      choices: [
        "Accept 3.2 mg/L because it exceeds the 2.0 mg/L check",
        "Hold the result because the measured DO drop is too small",
        "Use the basin sensor to correct the ending DO",
      ],
      answer: 1,
      why: "The unscaled drop is only 1.6 mg/L. The minimum applies to the measured drop, before multiplying by 2. Basin data cannot repair the lab record.",
      hint: "Compare the original DO difference with 2.0 mg/L before applying the factor.",
    },
    trend: [
      [21, 22],
      [22, 22],
      [24, 21],
      [27, 22],
      [30, 22],
      [33, 21],
    ],
    diagnosis: {
      choices: [
        "Verify the growing disagreement before changing controls",
        "Use the last online reading as proof of excess aeration",
        "Assume the handheld has failed because it stays steady",
      ],
      answer: 0,
      why: "The gap widens to 1.2 mg/L. Verify the instruments, locations and time stamps. The trend alone cannot identify the faulty instrument or justify a control change.",
      hint: "An instrument disagreement is evidence to investigate. It cannot identify which reading is correct on its own.",
    },
  },
} satisfies Record<string, Case>;

export type CaseName = keyof typeof oxygenCases;
export const caseNames = Object.keys(oxygenCases) as CaseName[];
export const reading = (tenths: number) => (tenths / 10).toFixed(1);

export function assess({ initial, final, correction, factor }: OxygenRecord) {
  const loss = initial - final;
  const seed = correction ? correction.drop * correction.ratio : 0;
  const enoughLoss = loss >= 20;
  const enoughLeft = final >= 10;
  const valid =
    [initial, final, loss].every(n => Number.isSafeInteger(n) && n >= 0) &&
    Number.isFinite(factor) &&
    factor >= 1 &&
    (!correction ||
      (Number.isSafeInteger(correction.drop) &&
        correction.drop >= 0 &&
        Number.isFinite(correction.ratio) &&
        correction.ratio > 0 &&
        seed <= loss));
  const result = ((loss - seed) * factor) / 10;
  return {
    loss,
    seed,
    enoughLoss,
    enoughLeft,
    bod:
      valid && enoughLeft && enoughLoss && Number.isFinite(result)
        ? result
        : null,
  };
}

export type OxygenState = {
  name: CaseName;
  // Each endpoint may be reviewed independently in the 3D model.
  reviewed: Day[];
  selected: Day;
  choice: number | null;
  trendIndex: number;
  trendChoice: number | null;
  showMath: boolean;
};
export const initialOxygen = (name: CaseName = "outlet"): OxygenState => ({
  name,
  reviewed: [],
  selected: 0,
  choice: null,
  trendChoice: null,
  trendIndex: oxygenCases[name].trend.length - 1,
  showMath: false,
});
export type OxygenAction =
  | { type: "case"; name: CaseName }
  | { type: "select" | "review"; day: Day }
  | { type: "answer" | "trendAnswer" | "time"; index: number }
  | { type: "math" };

export function oxygenReducer(
  state: OxygenState,
  action: OxygenAction
): OxygenState {
  const complete = state.reviewed.length === 2;
  const scenario = oxygenCases[state.name];
  switch (action.type) {
    case "case":
      return initialOxygen(action.name);
    case "select":
      return { ...state, selected: action.day };
    case "review":
      return {
        ...state,
        selected: action.day,
        reviewed: state.reviewed.includes(action.day)
          ? state.reviewed
          : [...state.reviewed, action.day],
      };
    case "math":
      return complete ? { ...state, showMath: !state.showMath } : state;
    case "answer":
      return complete && scenario.finding.choices[action.index]
        ? { ...state, choice: action.index }
        : state;
    case "trendAnswer":
      return scenario.diagnosis.choices[action.index]
        ? { ...state, trendChoice: action.index }
        : state;
    case "time":
      return scenario.trend[action.index]
        ? { ...state, trendIndex: action.index }
        : state;
  }
}
