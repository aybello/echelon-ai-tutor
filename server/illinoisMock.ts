import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { illinoisGrades, illinoisTargets, type IllinoisGrade } from "../shared/illinoisMock";
import correctedVersions from "../content/us-question-review-2026-12/illinois.json";
import { illinoisItemVersions } from "./illinoisItemVersions";
import { illinoisTechnical } from "./illinoisTechnical";
import { illinoisOperations } from "./illinoisOperations";
import { illinoisProcess } from "./illinoisProcess";
import { canSnapshotMockSteps, selectMappedMockQuestions } from "./mockExamSession";
import { isStateMockReserve, reserve, type ReserveRow } from "./stateMockReserve";

const revised: Readonly<Record<number, string>> = correctedVersions;
const supplement = reserve([...illinoisTechnical, ...illinoisOperations, ...illinoisProcess]);
export const isCurrentIllinois = supplement.isCurrent;
type Candidate = {
  id: number; module: string; question: string; options: string[]; correctIndex: number;
  isCalc?: boolean; steps?: unknown;
};

const between = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);
// Split broad study modules into the guide's test categories. A concept
// cannot count twice. In particular a digester calculation is math only.
// Leave 121 and 136 out of this draw. Their scenarios recur in 50 and 59.
const topics: Record<string, number[]> = {
  "Activated Sludge": [41, 42, 43, 44, 45, 46, 48, ...between(51, 59), ...between(61, 64), ...between(110, 111), ...between(113, 118), 120, 122, 150],
  "Chemical Addition": [112, 130],
  "Digesters": [127, 133, 134, 135, 140, 141],
  "Disinfection": between(93, 109),
  "General Information": [2, 3, 5, 6, 8, 10, 11, 14, 15, 16, 19, 20, 25, 34, 39, 119, 153, 157],
  "Laboratory": [142, 146, 147, 148, 156, ...between(159, 173)],
  "Lagoons": between(80, 92),
  "Preliminary Treatment": [21, 22, 27, 28, 29, 30, 37],
  "Primary Treatment": [23, 24, 26, 31, 32, 33, 35, 36, 38],
  "RBCs (rotating biological contactors)": [66, 67, 71, 74, 75, 76, 77, 79],
  "Recordkeeping": [143, 144, 145, 149, 152, 154, 155, 158],
  "Rule and Regulations": [1, 4, 7, 9, 12, 13, 17, 18],
  "Safety and Health": between(174, 188),
  "Secondary Clarifiers": [40, 47, 49, 50, 60, 151],
  "Sludge Handling": [123, 124, 125, 126, 128, 129, 131, 132, 137, 138, 139],
  "Trickling Filters": [65, 68, 69, 70, 72, 73, 78],
};
const concepts = new Map<number, string>();
for (const [area, ids] of Object.entries(topics)) for (const id of ids) {
  if (concepts.has(id)) throw new Error("Overlapping Illinois test categories");
  concepts.set(id, area);
}

// Six calculations emphasize the class focus. Four rotate through related
// work. These are Echelon allocations inside the ten published math slots.
const math = {
  "IL-4": [between(217, 222), [189, 190, 192, 193, 223, 224, 243, 244, 245, 250]],
  "IL-3": [between(211, 216), [191, 194, 195, 196, 225, 227, 228, 235, 238, 247, 248]],
  "IL-2": [[...between(197, 204), 206], [207, 208, 209, 210, 231, 232, 235, 236, 247, 249]],
  "IL-1": [[201, 202, 203, 204, 206, 207, 208, 209, 210, 249], [226, 231, 232, 233, 234, 239, 242, 246, 248]],
} satisfies Record<IllinoisGrade, number[][]>;

export function selectIllinoisMock<T extends Candidate>(requested: string, pool: readonly T[], random = Math.random) {
  try {
    const grade = illinoisGrades.find(g => g === requested);
    if (!grade) throw new Error("Unknown Illinois grade");
    const { Mathematics, ...topics } = illinoisTargets(grade);
    const [primary, related] = math[grade];
    const reviewed: (T | ReserveRow)[] = [];
    for (const q of pool) {
      if (isStateMockReserve("il-wastewater-treatment", q.id)) throw new Error("Reserved Illinois number");
      const version = createHash("sha256").update(JSON.stringify([q.question, q.options, q.correctIndex, q.isCalc])).digest("hex");
      if ((version === illinoisItemVersions[q.id] || version === revised[q.id]) && canSnapshotMockSteps(q.steps)) reviewed.push(q);
    }
    reviewed.push(...supplement.questions());
    const selected = selectMappedMockQuestions(reviewed, { ...topics, primary: 6, related: Mathematics - 6 }, 100, q => {
      if (q.isCalc) return primary.includes(q.id) ? "primary" : related.includes(q.id) ? "related" : null;
      return concepts.get(q.id) ?? (q.id >= 85001 ? q.module : null);
    }, random);
    return selected.map(q => ({ ...q, module: q.isCalc ? "Mathematics" : concepts.get(q.id) ?? q.module }));
  } catch (cause) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", cause,
      message: "The reviewed Illinois class mix is unavailable. Choose general practice or try again later." });
  }
}
