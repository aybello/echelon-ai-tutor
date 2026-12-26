// Fictional bench comparisons, not a plant dose predictor. These targets apply
// only to the simulated settled samples, never to regulatory compliance.
export const NTU_LIMIT = 5;
export const PH_MIN = 6.5;
export const PH_MAX = 8.5;

export type Water = "clear" | "river" | "storm";
export type JarSettings = {
  water: Water;
  doses: number[]; // mg/L as dry alum equivalent, beginning with a control
  rapid: number; // rpm
  slow: number; // rpm
  settle: number; // minutes
};

type Sample = {
  id: Water;
  name: string;
  description: string;
  ntu: number;
  ph: number;
  doses: number[];
};

export const waters: Sample[] = [
  {
    id: "clear",
    name: "Clear lake",
    description:
      "Few particles and little buffering. Watch the pH even when a jar looks clear.",
    ntu: 9,
    ph: 7.25,
    doses: [0, 6, 12, 18, 30, 42],
  },
  {
    id: "river",
    name: "River water",
    description:
      "Moderate turbidity. Compare the clearest jar with the lowest dose that meets both targets.",
    ntu: 44,
    ph: 7.6,
    doses: [0, 12, 21, 30, 39, 66],
  },
  {
    id: "storm",
    name: "Storm runoff",
    description:
      "A heavy particle load and stronger buffering. Compare the same jars at different settling times.",
    ntu: 120,
    ph: 7.85,
    doses: [0, 21, 39, 51, 60, 78],
  },
];

// Invented settled NTU readings every 6 mg/L from 0 to 78 at the default
// mixing and settling settings. The rebound at high doses illustrates a
// possible loss of clarification. pH loss is also scenario-specific and
// linear here purely for comparison. There is no alkalinity balance.
const curves: Record<Water, { ntu: number[]; phLoss: number }> = {
  clear: {
    ntu: [8.2, 6.4, 4.5, 2.5, 2.1, 2.6, 3.8, 4.9, 5.8, 6.4, 6.8, 7.3, 7.6, 7.9],
    phLoss: 0.025,
  },
  river: {
    ntu: [38, 31, 22, 14, 8, 4.3, 2.2, 1.8, 3.4, 5, 8.4, 12.5, 17, 21],
    phLoss: 0.018,
  },
  storm: {
    ntu: [102, 90, 79, 67, 54, 38, 23, 13, 6.3, 3.2, 2.9, 4.4, 7.8, 14],
    phLoss: 0.014,
  },
};

function sample(water: Water) {
  const source = waters.find(w => w.id === water);
  if (!source) throw new RangeError("Unknown jar test sample.");
  return source;
}

export function defaults(water: Water = "river"): JarSettings {
  return {
    water,
    doses: [...sample(water).doses],
    rapid: 140,
    slow: 30,
    settle: 15,
  };
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export function evaluate(settings: JarSettings) {
  const source = sample(settings.water);
  const curve = curves[settings.water];
  const { doses, rapid, slow, settle } = settings;
  if (
    doses.length !== 6 ||
    ![rapid, slow, settle, ...doses].every(Number.isFinite)
  ) {
    throw new RangeError(
      "Six jar doses and finite control values are required."
    );
  }

  // In this apparatus, poor initial dispersion limits capture. The second
  // stage needs enough collisions to build floc, but fast paddles shear it.
  const dispersion = Math.min(1, clamp(rapid, 60, 200) / 140);
  const rpm = clamp(slow, 10, 80);
  const growth = rpm < 30 ? rpm / 30 : 1 - 0.8 * ((rpm - 30) / 50) ** 2;
  const mixing = dispersion * growth;
  const minutes = clamp(settle, 5, 30);
  const progress = Math.min(1, Math.sqrt(minutes / 15));
  const extra = Math.max(0, (minutes - 15) / 15);
  const control = curve.ntu[0];
  const maxGain = control - Math.min(...curve.ntu);

  const jars = doses.map((value, index) => {
    const dose = index === 0 ? 0 : 3 * Math.round(clamp(value, 0, 78) / 3);
    const ml = dose / 10; // 1 L sample, 10 mg/mL teaching stock on the same basis
    const point = dose / 6;
    const reference =
      (curve.ntu[Math.floor(point)] + curve.ntu[Math.ceil(point)]) / 2;
    const gain = (control - reference) * mixing;

    // Natural settling also occurs in the blank. Only the additional gain
    // depends on mixing. Later settling gives diminishing improvement.
    const baseline = source.ntu - progress * (source.ntu - control + gain);
    const ntu = Number((baseline * (1 - 0.15 * extra)).toFixed(1));
    const ph = Number((source.ph - dose * curve.phLoss).toFixed(2));

    return {
      dose,
      ml,
      ntu,
      ph,
      // Relative visual cues for floc size and clarification, not solids mass.
      floc: (gain / maxGain) ** 2,
      settled: 1 - ntu / source.ntu,
      passes: ntu <= NTU_LIMIT && ph >= PH_MIN && ph <= PH_MAX,
    };
  });

  // Compare the displayed readings, keeping the first jar on equal doses.
  let best: number | null = null;
  for (const [index, jar] of jars.entries()) {
    if (jar.passes && (best === null || jar.dose < jars[best].dose)) {
      best = index;
    }
  }
  return { jars, best };
}
