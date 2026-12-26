// Recorded training samples. Concentrations use hundredths of a mg/L as Cl₂.
// The comparison tolerance is a fictional field check, never a compliance limit.
export const cells = ["blank", "free", "total"] as const;
export type Cell = (typeof cells)[number];
export const cellNames = {
  blank: "Sample blank",
  free: "Free chlorine",
  total: "Total chlorine",
};
export const marks = { blank: "B", free: "F", total: "T" };
export const formatResidual = (hundredths: number) =>
  (hundredths / 100).toFixed(2);
export const checkTolerance = 10;
type Trial = {
  title: string;
  location: string;
  brief: string;
  free: number;
  total: number;
  channel: "free" | "total";
  // At the grab time and two minutes later. A lag applies only where stated.
  online: [number, number];
  delay: 0 | 2;
  actions: [string, string, string];
  correct: number;
  why: string;
  hint: string;
};
export const cases = {
  mismatch: {
    title: "SCADA mismatch",
    location: "Clearwell outlet",
    brief:
      "The online free chlorine reading has fallen. Check a grab at the same point before drawing a conclusion.",
    free: 86,
    total: 104,
    channel: "free",
    online: [42, 44],
    delay: 0,
    actions: [
      "Use the average of both free readings to adjust feed",
      "Verify the sample line and repeat the matched check",
      "Compare total chlorine to the online free channel",
    ],
    correct: 1,
    why: "The 0.44 mg/L gap exceeds this exercise’s tolerance. Follow the site response plan. Verify sample flow, timing, the analyzer and the field method before attributing the change to the process.",
    hint: "Compare like with like. Resolve disagreement before relying on either instrument for control.",
  },
  chloramine: {
    title: "Chloraminated water",
    location: "Distribution station",
    brief:
      "This station tracks total chlorine in a chloraminated supply. A new operator has flagged the low free reading.",
    free: 7,
    total: 172,
    channel: "total",
    online: [168, 171],
    delay: 0,
    actions: [
      "Record the total comparison and flag species as unconfirmed",
      "Report the entire difference as measured monochloramine",
      "Flag a large mismatch by comparing free against total",
    ],
    correct: 0,
    why: "The total readings differ by only 0.04 mg/L. Most of the measured residual is combined. Identifying individual chloramine species would require further testing.",
    hint: "Read the analyzer channel label. Subtraction estimates the combined fraction without identifying its individual species.",
  },
  lag: {
    title: "Sample line delay",
    location: "Booster discharge",
    brief:
      "Water takes two minutes to reach the analyzer from the grab tap. The display timestamps the reading when it arrives.",
    free: 117,
    total: 125,
    channel: "free",
    online: [79, 120],
    delay: 2,
    actions: [
      "Record a 0.38 mg/L gap using the 09:20 display",
      "Offset the online analyzer until it reads 1.17 mg/L",
      "Record the matched 09:22 comparison and the delay",
    ],
    correct: 2,
    why: "The 09:22 reading represents water at the tap at 09:20. Its free residual differs by 0.03 mg/L. Agreement in this comparison does not establish compliance.",
    hint: "Find when the water collected at 09:20 reaches the analyzer. The line transit is the only delay in this exercise.",
  },
  reversed: {
    title: "Reversed pair",
    location: "Reservoir outlet",
    brief:
      "The online signal is steady. Check the relationship between the two field measurements before accepting the pair.",
    free: 103,
    total: 81,
    channel: "free",
    online: [101, 100],
    delay: 0,
    actions: [
      "Swap the two labels to put total above free",
      "Hold the pair, document it and repeat on fresh portions",
      "Enter zero for combined because free matches SCADA",
    ],
    correct: 1,
    why: "Total includes free. The observed reversal needs investigation. Preserve both readings, check labels, reagents, timing and instrument QC, then repeat under the approved method.",
    hint: "Agreement with one channel cannot resolve an inconsistent pair. Keep the original records intact.",
  },
} as const satisfies Record<string, Trial>;
export type CaseId = keyof typeof cases;
export const caseIds = Object.keys(cases) as CaseId[];
export type ResidualState = {
  trial: CaseId;
  count: number;
  selected: Cell;
  input: string;
  checked: boolean;
  choice: number | null;
  aligned: boolean;
};
export function start(trial: CaseId): ResidualState {
  return {
    trial,
    count: 0,
    selected: "blank",
    input: "",
    checked: false,
    choice: null,
    aligned: false,
  };
}

export function evaluate(s: ResidualState) {
  const trial = cases[s.trial];
  const ready = s.count === cells.length;
  const next = cells[s.count] as Cell | undefined;
  const free = s.count >= 2 ? trial.free : null;
  const total = ready ? trial.total : null;
  const reversed = ready && trial.total < trial.free;
  const combined = ready && !reversed ? trial.total - trial.free : null;
  const input = s.input.trim().replace(",", ".");
  const valid =
    /^(?:\d+|\d*\.\d{1,2})$/.test(input) && Number.isFinite(Number(input));
  const solved =
    combined !== null &&
    s.checked &&
    valid &&
    Math.round(Number(input) * 100) === combined;
  const comparable = ready && (!trial.delay || s.aligned);
  const online = trial.online[trial.delay && s.aligned ? 1 : 0];
  const delta =
    comparable && !reversed ? Math.abs(online - trial[trial.channel]) : null;
  const unlocked = comparable && (solved || reversed);
  return {
    trial,
    ready,
    next,
    free,
    total,
    reversed,
    combined,
    valid,
    solved,
    online,
    delta,
    unlocked,
  };
}

type Action =
  | { type: "restart"; trial: CaseId }
  | { type: "select"; cell: Cell }
  | { type: "read"; cell: Cell }
  | { type: "input"; value: string }
  | { type: "check" }
  | { type: "align" }
  | { type: "answer"; index: number };

export function residualReducer(s: ResidualState, a: Action): ResidualState {
  const { trial, next, solved, combined, unlocked } = evaluate(s);
  switch (a.type) {
    case "restart":
      return start(a.trial);
    case "select":
      return { ...s, selected: a.cell };
    case "read":
      if (!next || a.cell !== next || s.selected !== next) return s;
      return {
        ...s,
        count: s.count + 1,
        selected: cells[s.count + 1] ?? "total",
      };
    case "input":
      return combined === null || solved
        ? s
        : { ...s, input: a.value.slice(0, 10), checked: false };
    case "check":
      return combined === null || solved ? s : { ...s, checked: true };
    case "align":
      return trial.delay ? { ...s, aligned: true } : s;
    case "answer":
      return !unlocked ||
        s.choice === trial.correct ||
        !Number.isInteger(a.index) ||
        a.index < 0 ||
        a.index >= trial.actions.length
        ? s
        : { ...s, choice: a.index };
  }
}
