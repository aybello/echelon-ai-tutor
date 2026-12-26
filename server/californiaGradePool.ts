import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { canSnapshotMockSteps, selectMappedMockQuestions, selectMockQuestions } from "./mockExamSession";
import { isStateMockReserve, type ReserveRow } from "./stateMockReserve";
import { californiaMockSupplement } from "./californiaMockSupplement";
import choiceVersions from "../content/us-choice-review-2026-12/california.json";
import correctedVersions from "../content/us-question-review-2026-12/california.json";
import { californiaVersions } from "./californiaQuestionVersions";
import { dedicatedCaliforniaPools } from "./californiaDedicatedPools";
import { californiaRule } from "../shared/municipalMock";

export { californiaMockSupplement, isCurrentCaliforniaSupplement } from "./californiaMockSupplement";

type Candidate = {
  id: number;
  module: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  isCalc?: boolean;
  steps?: unknown;
};

// The State Water Board defines subject lists, section counts and point values.
// Counts within each subject are Echelon's practice mix, not official weights.
// https://www.waterboards.ca.gov/water_issues/programs/operator_certification/docs/grade_ii.pdf
// https://www.waterboards.ca.gov/water_issues/programs/operator_certification/docs/grade_iii.pdf
const statements = {
  II: {
    "Certification and supervision": 4, "Plant safety": 5, "Sampling and analysis": 5,
    "Headworks and primary treatment": 5, "Stabilization ponds": 4, "Trickling filters": 4,
    "Activated sludge": 6, Disinfection: 5, "Anaerobic digestion": 4, "Sludge handling": 4,
    "Plant performance": 4,
  },
  III: {
    "Certification and supervision": 1, "Plant safety": 1, "Sampling and analysis": 2,
    "Headworks and primary treatment": 1, "Stabilization ponds": 1, "Trickling filters": 1,
    "Activated sludge": 2, Disinfection: 1, "Anaerobic digestion": 2, "Sludge handling": 2,
    "Plant performance": 1, "Process control": 4, "Activated sludge configurations": 3,
    "Tertiary treatment": 3,
  },
};
const cases = {
  "Case · Process control": 1, "Case · Biological treatment": 1, "Case · Tertiary treatment": 1,
  "Case · Solids management": 1, "Case · Effluent reliability": 1, "Case · Shift decisions": 1,
};

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset);
}

type Section = Record<string, [count: number, ids: number[]]>;
const choice: Record<"II" | "III", Section> = {
  II: {
    certification: [2, [1, 2, 4, 5, 7, 8, 12, 13, 15]],
    safety: [3, range(16, 33)],
    sampling: [3, range(34, 46)],
    headworks: [3, range(52, 67)],
    ponds: [2, range(68, 77)],
    filters: [2, range(78, 87)],
    activated: [4, [...range(88, 100), 106, 107, 109]],
    disinfection: [3, range(122, 135)],
    digestion: [3, range(136, 149)],
    sludge: [2, [150, 151, 153, 154, 158]],
    supervision: [3, [...range(162, 169), 171, 172, 173]],
  },
  III: {
    certification: [1, [4, 5, 7, 8, 12, 13, 15]],
    safety: [1, [21, 24, 29, 30, 31, 32, 33]],
    sampling: [2, range(41, 51)],
    headworks: [1, range(58, 67)],
    ponds: [1, range(71, 77)],
    filters: [1, range(82, 87)],
    configurations: [3, [101, 102, 103, 104, 105, 108]],
    control: [3, range(110, 121)],
    disinfection: [1, range(126, 135)],
    digestion: [2, range(140, 149)],
    tertiary: [2, [152, 155, 156, 157, 159, 160, 161, 170]],
    supervision: [2, [...range(164, 169), ...range(171, 175)]],
  },
};
const math: Record<"II" | "III", Section> = {
  II: {
    hydraulic: [1, [184, 185, 190, 205, 217, 232, 235, 244]],
    overflow: [1, [186, 188, 194, 207, 245]],
    loading: [1, [179, 187, 191, 195, 208, 211, 216, 243]],
    removal: [1, [180, 192, 197, 204, 223, 248]],
    foodToMicroorganisms: [1, [198, 212, 249]],
    sludgeVolumeIndex: [1, [199, 213, 247]],
    solidsAge: [1, [200, 214, 250]],
    nitrification: [1, [206, 222]],
    disinfection: [1, [181, 224, 225, 226, 227, 228, 229, 230, 231]],
    pumping: [1, [201, 215, 218, 238, 240]],
  },
  III: {
    analysisAndInventory: [1, [176, 177, 178, 182, 183, 193, 203, 210, 219]],
    loadingAndControl: [1, [180, 187, 195, 201, 206, 208, 211, 215, 216, 220, 222, 223, 241]],
    disinfectantUsage: [1, [225, 228, 230, 231]],
    pumpingEfficiency: [1, range(72009, 72012)],
    solidsHandling: [1, [239, 240]],
    wasting: [1, [200, 202, 214, 218, 250]],
    polymerUse: [1, range(72005, 72008)],
    foodToMicroorganisms: [1, [198, 212, 249]],
    digestion: [1, [232, 233, 234, 237]],
    nitrogenousBod: [1, range(72001, 72004)],
  },
};

const revisedChoices: Readonly<Record<string, Record<number, string>>> = choiceVersions;
const revised: Readonly<Record<string, Record<number, string>>> = correctedVersions;

function reviewed<T extends Candidate>(courseKey: string, pool: readonly T[], versions: Readonly<Record<number, string>>) {
  const seen = new Set<number>();
  return pool.filter(row => {
    if (!Number.isSafeInteger(row.id) || row.id < 1 || seen.has(row.id) || isStateMockReserve(courseKey, row.id)) {
      throw new Error("Duplicate, invalid or reserved question number");
    }
    seen.add(row.id);
    const expected = versions[row.id];
    if (!expected || !canSnapshotMockSteps(row.steps)) return false;
    const digest = createHash("sha256").update(JSON.stringify([
      row.id, row.module, row.question, row.options, row.correctIndex, row.isCalc === true,
    ]), "utf8").digest("hex");
    return expected === digest || revised[courseKey]?.[row.id] === digest || revisedChoices[courseKey]?.[row.id] === digest;
  });
}

function draw<T extends Candidate>(rows: T[], section: Section, size: number, random: () => number) {
  const targets: Record<string, number> = {};
  const topics = new Map<number, string>();
  for (const [area, [count, ids]] of Object.entries(section)) {
    targets[area] = count;
    for (const id of ids) {
      if (topics.has(id)) throw new Error("Duplicate California topic mapping");
      topics.set(id, area);
    }
  }
  return selectMappedMockQuestions(rows, targets, size, row => topics.get(row.id) ?? null, random);
}

// Two distinct approved IDs can present the same problem with new numbers.
// Rotate the representative before drawing each exam. Compare across topics
// as well, since the same calculation can occur in two different chapters.
function drawCalculations<T extends Candidate>(rows: T[], section: Section, count: number, random: () => number) {
  const eligible = new Set(Object.values(section).flatMap(([, ids]) => ids));
  const candidates = rows.filter(row => row.isCalc && eligible.has(row.id));
  const seen = new Set<string>();
  const distinct = selectMockQuestions(candidates, {}, candidates.length, random).filter(row => {
    const template = row.question.normalize("NFKC").toLowerCase().replace(/\d+(?:[.,]\d+)*/g, "#").replace(/\s+/g, " ").trim();
    if (seen.has(template)) return false;
    seen.add(template);
    return true;
  });
  // The usual quota check still rejects incomplete sections.
  return draw(distinct, section, count, random);
}

/** Preserve the published section order. Grading uses the original slot, even
 * when a learner submits answers in a different order. */
export function selectCaliforniaGradeQuestions<T extends Candidate>(
  courseKey: string, grade: string, pool: readonly T[], random = Math.random,
): (T | ReserveRow)[] {
  const rule = californiaRule(courseKey, grade);
  if (!rule) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Unsupported grade for this course." });
  }
  try {
    if (grade === "I" || grade === "IV" || grade === "V") {
      const form = dedicatedCaliforniaPools[grade];
      const rows = reviewed(courseKey, pool, form.versions);
      const ordinary = rows.filter(row => !row.isCalc);
      const selected = [
        ...(form.statements ? draw(californiaMockSupplement(), form.statements, rule.statements, random) : []),
        ...draw(ordinary, form.choice, 25, random),
        ...(form.cases ? draw(ordinary, form.cases, rule.count - rule.mathCount - 25, random) : []),
        ...drawCalculations(rows, form.math, rule.mathCount, random),
      ];
      if (new Set(selected.map(row => row.id)).size !== rule.count)
        throw new Error("Incomplete California practice form");
      return selected;
    }
    if (grade !== "II" && grade !== "III") throw new Error("Unsupported California grade");
    const rows = reviewed(courseKey, pool, californiaVersions);
    const extra = californiaMockSupplement();
    const advanced = grade === "III";
    return [
      ...selectMappedMockQuestions(extra, statements[grade], advanced ? 25 : 50, row => row.module, random),
      ...draw(rows.filter(row => !row.isCalc), choice[grade], advanced ? 20 : 30, random),
      ...(advanced ? selectMappedMockQuestions(extra, cases, 6, row => row.module, random) : []),
      ...draw([...rows, ...(advanced ? extra : [])].filter(row => row.isCalc), math[grade], 10, random),
    ];
  } catch (cause) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "A complete mock exam for this grade is temporarily unavailable.",
      cause,
    });
  }
}
