// Fictional readings from undiluted 1 L samples. The curves represent
// different samples at each MLSS, not a prediction for a treatment plant.
export type CaseId = "normal" | "bulking" | "pin" | "rising";
export const minutes = [0, 5, 10, 15, 20, 25, 30, 45, 60] as const;

type SettlingCase = {
  name: string;
  mlss: number; // mg/L
  brief: string;
  interpretation: string;
  evidence: string;
  next: string;
  question: string;
  options: [string, string, string];
  correct: 0 | 1 | 2;
  why: string;
};

export const cases: Record<CaseId, SettlingCase> = {
  normal: {
    name: "Steady settling",
    mlss: 3000,
    brief:
      "A distinct blanket forms. Watch how its descent slows as the solids pack together.",
    interpretation:
      "The blanket compacts and leaves clear water above it. This is the reference pattern for these comparisons.",
    evidence:
      "The interface drops farther in the first ten minutes than in the last ten before the 30-minute reading.",
    next: "Compare the reference with the clarifier’s blanket depth and effluent solids over the same period.",
    question:
      "The sample settles well. Which record would best show whether solids are escaping the clarifier?",
    options: [
      "The 30-minute volume in this cylinder",
      "The suspended solids trend in clarifier effluent",
      "The concentration of solids entering the clarifier",
    ],
    correct: 1,
    why: "Effluent suspended solids measure what leaves. A still cylinder cannot reproduce the flow and loading in a full clarifier.",
  },
  bulking: {
    name: "Bulky blanket",
    mlss: 3000,
    brief:
      "The water above the blanket clears, but the blanket stays high. Compare it with steady settling at the same MLSS.",
    interpretation:
      "The solids occupy more volume per gram than in the steady pattern at equal MLSS. That pattern is consistent with poor compaction.",
    evidence:
      "Clear water can sit above a bulky blanket. Clarity and the volume occupied by the solids tell different stories.",
    next: "Look for a change from the site’s usual settling curve at comparable MLSS. The curve alone cannot identify the cause.",
    question:
      "If two samples both read 300 mL/L at 30 minutes, what else do you need to compare the settled volume per gram?",
    options: [
      "The appearance of the water above each blanket",
      "The final depth of each clarifier blanket",
      "The mixed liquor suspended solids in each sample",
    ],
    correct: 2,
    why: "At 3 g/L, 300 mL/L gives 100 mL/g. At 1.5 g/L, the same volume gives 200 mL/g. The second sample holds half the solids mass per liter.",
  },
  pin: {
    name: "Pin floc",
    mlss: 3000,
    brief:
      "The interface falls quickly. Watch the fine particles that stay behind in the water above it.",
    interpretation:
      "Larger flocs settle into a compact layer while fine particles remain suspended. A low index can coexist with cloudy water.",
    evidence:
      "The 30-minute volume describes the settled layer. It cannot tell you how many particles remain above it.",
    next: "Compare the cloudy upper layer with the recorded effluent turbidity and suspended solids trends.",
    question:
      "Which observation challenges the idea that the smallest settled volume always means the best separation?",
    options: [
      "Fine particles remain visible above the blanket",
      "The blanket settles quickly in the first few minutes",
      "The settled layer is thinner than the reference",
    ],
    correct: 0,
    why: "Visible fines show that some solids remain in the water. The speed and thickness of the settling blanket leave that part of the picture out.",
  },
  rising: {
    name: "Rising sludge",
    mlss: 3000,
    brief:
      "The first half hour looks familiar. Follow the same sample to 60 minutes and watch the surface.",
    interpretation:
      "Part of the settled material lifts to the surface after the index reading. Gas attached to floc is one possible explanation.",
    evidence:
      "A steady sample and this sample have identical 30-minute readings at equal MLSS. Only this sample develops a floating layer later.",
    next: "Compare the timing with clarifier surface observations. A floating layer alone cannot establish which gas or process was involved.",
    question:
      "Which observation distinguishes this case from steady settling at the same MLSS?",
    options: [
      "A different sludge volume index at 30 minutes",
      "A surface layer that appears after 30 minutes",
      "A different interface height after 10 minutes",
    ],
    correct: 1,
    why: "The two curves agree through minute 30. The later rise is a separate observation. Keep the original 30-minute volume for SVI.",
  },
};

// Each row follows the time marks above. Interpolate between neighbouring
// concentrations and times so readings stay inside the observed envelope.
// The MLSS dependence is illustrative. SVI need not be constant with MLSS.
type Curve = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
type Profile = readonly [Curve, Curve, Curve]; // 1500, 3000 and 4500 mg/L
const reference: Profile = [
  [1000, 625, 354, 228, 176, 150, 135, 119, 110],
  [1000, 733, 521, 408, 344, 315, 300, 274, 261],
  [1000, 865, 742, 645, 574, 535, 515, 479, 458],
];

const profiles: Record<CaseId, Profile> = {
  normal: reference,
  bulking: [
    [1000, 819, 648, 503, 394, 335, 300, 265, 245],
    [1000, 927, 845, 764, 690, 637, 600, 539, 503],
    [1000, 986, 969, 951, 935, 921, 910, 881, 858],
  ],
  pin: [
    [1000, 370, 160, 109, 87, 76, 70, 62, 59],
    [1000, 495, 274, 204, 172, 158, 150, 138, 132],
    [1000, 631, 411, 327, 288, 268, 257, 238, 229],
  ],
  rising: [
    [1000, 625, 354, 228, 176, 150, 135, 104, 78],
    [1000, 733, 521, 408, 344, 315, 300, 240, 185],
    [1000, 865, 742, 645, 574, 535, 515, 419, 336],
  ],
};

// Separate surface layer thickness, never a replacement for the bottom reading.
const floating: Profile = [
  [0, 0, 0, 0, 0, 0, 0, 16, 34],
  [0, 0, 0, 0, 0, 0, 0, 38, 78],
  [0, 0, 0, 0, 0, 0, 0, 64, 124],
];

function interpolate(profile: Profile, mlss: number, minute: number) {
  const low = mlss < 3000 ? 0 : 1;
  const blend = (mlss - (low + 1) * 1500) / 1500;
  const at = (i: number) =>
    profile[low][i] + blend * (profile[low + 1][i] - profile[low][i]);
  const end = minutes.findIndex(t => t >= minute);
  if (end === 0) return at(0);
  const start = end - 1;
  const progress = (minute - minutes[start]) / (minutes[end] - minutes[start]);
  return Math.round(at(start) + progress * (at(end) - at(start)));
}

/** Bottom interface in mL/L. A floating layer spans 1000 − float to 1000. */
export function reading(id: CaseId, mlss: number, minute: number) {
  if (
    !Object.hasOwn(profiles, id) ||
    !Number.isFinite(mlss) ||
    mlss < 1500 ||
    mlss > 4500 ||
    !Number.isFinite(minute) ||
    minute < 0 ||
    minute > 60
  ) {
    throw new RangeError("Outside the settling comparison.");
  }
  const volume = interpolate(profiles[id], mlss, minute);
  const float =
    id === "rising" && minute > 30 ? interpolate(floating, mlss, minute) : 0;
  const clarity =
    volume === 1000
      ? "Mixed"
      : id === "pin"
        ? "Cloudy with fines"
        : float > 0
          ? "Clear below float"
          : minute < 10
            ? "Clearing"
            : "Clear";
  return { volume, clarity, float };
}

/** SV30 (mL/L) divided by MLSS (g/L). Round only for display. */
export function svi(volume: number, mlss: number) {
  if (
    !Number.isFinite(volume) ||
    volume < 0 ||
    volume > 1000 ||
    !Number.isFinite(mlss) ||
    mlss <= 0
  ) {
    throw new RangeError(
      "Expected a 30-minute volume in mL/L and positive MLSS in mg/L."
    );
  }
  const index = (volume * 1000) / mlss;
  if (!Number.isFinite(index))
    throw new RangeError("Invalid sludge volume index.");
  return index;
}
