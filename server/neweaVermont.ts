import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { newea } from "../shared/outlineGradeMock";
import { canSnapshotMockSteps, selectMappedMockQuestions } from "./mockExamSession";
import { expansionEquipment, expansionLift, vermontCollectionVersions } from "./neweaVermontVersions";

// The voluntary regional exam supplies weights only. These assignments are
// teaching decisions across a shared bank, with no grade-specific difficulty
// or timing claim. Omit the seven questions about certification itself.
// Source numbers refer to the 250-item bank after the December review.
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const groups = [
  // Equipment includes pump components, power, cleaning and inspection tools.
  [25, 26, 53, 54, 56, 57, 59, 63, 71, 93, 95, 99, 103, 108, 112, 141, ...range(145, 152), 163, 164, 167, 181, 224, 225, ...range(227, 232)],
  // Collection operation, maintenance and restoration.
  [...range(8, 12), ...range(14, 24), 30, 31, ...range(37, 42), 45, 51, 52, 55, 58, 60, 62, 79, 80, 97, 98, ...range(123, 129), ...range(136, 140), 143, 165, 168, 182],
  // Station operation, alarms, controls, wet wells and pumping rates.
  [13, ...range(82, 92), 94, 144, 185, ...range(215, 223), 226, 233, 234],
  // Inspection results, inflow and infiltration, flow and capacity.
  [27, 28, 29, ...range(33, 36), 43, 44, 64, 65, 66, 68, 69, 70, ...range(73, 78), 81, 96, 100, ...range(131, 134), ...range(157, 162), 166, 179, 180, 183, 186, 187, ...range(235, 242), 249, 250],
  // Applied calculations, safety and administration.
  [32, ...range(46, 50), 61, 67, 72, 101, 102, ...range(104, 107), 109, 110, 111, ...range(113, 122), 130, 135, 142, ...range(153, 156), ...range(169, 178), 184, ...range(188, 214), ...range(243, 248)],
];
const profiles = newea("vt");
const byVersion = new Map<string, number>();
groups.forEach((group, i) => group.forEach(n => byVersion.set(vermontCollectionVersions[n], i)));
expansionEquipment.forEach(hash => byVersion.set(hash, 0));
expansionLift.forEach(hash => byVersion.set(hash, 2));

type Candidate = {
  id: number; module: string; question: string; options: readonly string[]; correctIndex: number;
  isCalc?: boolean; explanation: string | null; steps?: unknown;
};

// The 500-question edition renumbers the original questions and shuffles
// their choices. Compare full reviewed content including the keyed answer
// and worked solution. Always retain the actual learner-visible row ID.
function version(row: Candidate) {
  const steps = Array.isArray(row.steps) ? row.steps.map(s => [s.l, s.c]) : null;
  return createHash("sha256").update(JSON.stringify([
    row.module, row.question, [...row.options].sort(), row.options[row.correctIndex],
    row.isCalc, row.explanation, steps,
  ])).digest("hex");
}

export function selectVermontCollection<T extends Candidate>(grade: string, pool: readonly T[], random = Math.random): T[] {
  const profile = profiles.find(p => "VT-" + p.grade === grade);
  if (!profile) throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a Vermont collection grade." });
  try {
    const assigned = new Map<number, string>();
    const seen = new Set<string>();
    const ids = new Set<number>();
    const rows = pool.filter(row => {
      if (!Number.isSafeInteger(row.id) || row.id <= 0 || ids.has(row.id)) throw new Error("Invalid Vermont item number");
      ids.add(row.id);
      if (!canSnapshotMockSteps(row.steps)) return false;
      const hash = version(row);
      const index = byVersion.get(hash);
      if (index === undefined || seen.has(hash)) return false;
      seen.add(hash);
      assigned.set(row.id, profile.topics[index].area);
      return true;
    });
    const targets = Object.fromEntries(profile.topics.map(t => [t.area, t.count]));
    // Grade III's published column sums to 99. Allocate the remaining
    // practice question only to an area with at least one extra item.
    if (profile.additionalPractice) {
      const surplus = profile.topics.filter(t => rows.filter(r => assigned.get(r.id) === t.area).length > t.count);
      if (!surplus.length) throw new Error("Missing additional Vermont item");
      targets[surplus[Math.floor(random() * surplus.length)].area]++;
    }
    const draw = selectMappedMockQuestions(rows, targets, 100, q => assigned.get(q.id) ?? null, random);
    return draw.map(q => ({ ...q, module: assigned.get(q.id)! }));
  } catch (cause) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", cause,
      message: "This Vermont grade’s topic mix is unavailable. Choose general practice or try again later." });
  }
}
