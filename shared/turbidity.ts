// Fictional lab records, in hundredths of an NTU. These values illustrate
// measurement uncertainty. No process set points or regulatory thresholds.
export const tubes = ["standard", "sample", "duplicate"] as const;
export type Tube = (typeof tubes)[number];
export const labels = {
  standard: "Check standard",
  sample: "Sample A",
  duplicate: "Duplicate B",
};
export const marks = { standard: "STD", sample: "A", duplicate: "B" };
type Issue = "print" | "air";
type Case = {
  title: string;
  brief: string;
  readings: Record<Tube, number>;
  defect?: { issue: Issue; before: number };
  // Final readings in three matched time series (oldest first).
  trends: [number[], number[], number[]];
  choices: [string, string, string];
  correct: number;
  why: string;
  hint: string;
};
const steady: Case["trends"] = [
  [11, 10, 12, 11, 10, 11],
  [13, 12, 11, 13, 11, 12],
  [10, 12, 11, 12, 11, 11],
];
export const trials = {
  spike: {
    title: "Filter spike",
    brief:
      "The combined outlet looks steady. Two grab samples from Filter 2 just arrived. Does the individual trend deserve follow-up?",
    readings: { standard: 101, sample: 64, duplicate: 66 },
    trends: [
      [11, 10, 12, 10, 11, 12],
      [12, 13, 15, 26, 43, 65],
      [10, 11, 12, 13, 14, 16],
    ],
    choices: [
      "Dismiss Filter 2 because the combined outlet is lower",
      "Flag the rise and check Filter 2",
      "Conclude that damaged media caused the rise",
    ],
    correct: 1,
    why: "The two grabs agree with the rise on Filter 2. Other filters can mask a change at the combined outlet. Follow the response procedure and check operating records before assigning a cause.",
    hint: "Look at both grabs alongside the individual filter trend. A combined sample includes other flows.",
  },
  print: {
    title: "Marked vial",
    brief:
      "Sample A reads high, yet the online trace is steady. Inspect the optical surface and compare the same vial before and after cleaning.",
    readings: { standard: 100, sample: 12, duplicate: 13 },
    defect: { issue: "print", before: 48 },
    trends: steady,
    choices: [
      "Flag the interference and keep both results",
      "Replace the first result with the repeat in the original log",
      "Assume that the filter recovered during the test",
    ],
    correct: 0,
    why: "The outside of the vial changed while the sample stayed the same. The clean repeat agrees with the field duplicate. Document both the suspect reading and the check.",
    hint: "Which part of the light path changed between the two readings?",
  },
  bubbles: {
    title: "Air bubbles",
    brief:
      "The pressurized sample has visible bubbles on the vial wall. Compare it with a fresh, bubble-free portion prepared under the practice method.",
    readings: { standard: 99, sample: 13, duplicate: 12 },
    defect: { issue: "air", before: 39 },
    trends: steady,
    choices: [
      "Subtract the difference from each future reading on this meter",
      "Wait indefinitely for all particles to settle",
      "Record the bubbles and compare both portions",
    ],
    correct: 2,
    why: "Air can scatter light too. The fresh portion and the duplicate support a much lower result. Settling the sample could remove the very particles being measured.",
    hint: "A fresh portion changes the evidence. Never assume bubbles cause a fixed error.",
  },
  pair: {
    title: "Split results",
    brief:
      "Two independent grabs share a time and sampling point. Check how closely the results agree before interpreting the average.",
    readings: { standard: 102, sample: 35, duplicate: 45 },
    trends: [
      [12, 11, 12, 13, 12, 12],
      [22, 25, 25, 31, 35, 39],
      [12, 11, 12, 12, 12, 14],
    ],
    choices: [
      "Use the mean to make the disagreement disappear",
      "Flag the pair and check handling",
      "Treat the larger result as the only valid one",
    ],
    correct: 1,
    why: "The samples differ by 0.10 NTU and their mean is 0.40 NTU. The relative difference is 25%, above the exercise limit. Keep both records and investigate the disagreement.",
    hint: "Check precision separately from the instrument verification. A passing standard cannot prove sample agreement.",
  },
  check: {
    title: "Meter check",
    brief:
      "A new shift is starting. Check the 1.00 NTU standard before trusting this meter with either grab.",
    readings: { standard: 108, sample: 12, duplicate: 11 },
    trends: steady,
    choices: [
      "Apply a fixed offset to every sample",
      "Proceed because the two vials look clear",
      "Hold the run and investigate the check",
    ],
    correct: 2,
    why: "The check is outside this exercise’s range. Verification tests the response. It does not adjust the calibration. Resolve the failed check and review affected results before relying on them.",
    hint: "Compare the standard with the exercise range first. The cause of a failed check is still unknown.",
  },
} satisfies Record<string, Case>;
export type Trial = keyof typeof trials;
export const names = Object.keys(trials) as Trial[];
export const ntu = (value: number) => (value / 100).toFixed(2);
export const passes = (n: number) => n >= 95 && n <= 105;
export type RecordEntry = { tube: Tube; value: number; issue?: Issue };
export type Session = {
  trial: Trial;
  selected: Tube;
  prepared: boolean;
  entries: RecordEntry[];
  choice: number | null;
};
export function initial(trial: Trial = "spike", demo = false): Session {
  const session: Session = {
    trial,
    selected: "standard",
    prepared: false,
    entries: [],
    choice: null,
  };
  if (!demo || trial !== "spike") return session;
  return read({ ...read(session), selected: "sample" });
}
export function status(s: Session) {
  const trial: Case = trials[s.trial];
  const defect = trial.defect && !s.prepared ? trial.defect : undefined;
  const find = (tube: Tube) => s.entries.find(e => e.tube === tube && !e.issue);
  const std = find("standard"),
    a = find("sample"),
    b = find("duplicate");
  const failed = !!std && !passes(std.value),
    ready = !!std && !failed;
  const observed = s.entries.some(e => e.issue);
  const canPrepare = !!defect && observed;
  const allowed =
    !failed &&
    (s.selected === "standard"
      ? !std
      : ready && !find(s.selected) && !(s.selected === "sample" && canPrepare));
  return {
    trial,
    defect,
    std,
    a,
    b,
    failed,
    ready,
    canPrepare,
    allowed,
    complete: failed || !!(a && b),
  };
}
export function read(s: Session): Session {
  const { trial, defect, allowed } = status(s);
  if (!allowed) return s;
  const tube = s.selected;
  const issue = tube === "sample" ? defect : undefined;
  const entry = {
    tube,
    value: issue?.before ?? trial.readings[tube],
    issue: issue?.issue,
  };
  return { ...s, entries: [...s.entries, entry] };
}
export type Action =
  | { type: "choose"; tube: Tube }
  | { type: "start"; trial: Trial }
  | { type: "prepare" }
  | { type: "read" }
  | { type: "answer"; index: number };
export function update(s: Session, action: Action): Session {
  switch (action.type) {
    case "start":
      return initial(action.trial);
    case "read":
      return read(s);
    case "choose":
      return { ...s, selected: action.tube };
    case "prepare":
      return status(s).canPrepare
        ? { ...s, selected: "sample", prepared: true }
        : s;
    case "answer":
      return status(s).complete && [0, 1, 2].includes(action.index)
        ? { ...s, choice: action.index }
        : s;
  }
}
