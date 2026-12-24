import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { canSnapshotMockSteps, selectMappedMockQuestions } from "./mockExamSession";
import { indiana, indianaVersions } from "./indianaGradePlans";
import { indianaMockSupplement } from "./indianaMockSupplement";
import { miMockSupplement } from "./miMockSupplement";
import { ncMockSupplement } from "./ncMockSupplement";
import { michigan, miVersions, northCarolina, ncVersions } from "./stateGradePlans";
import { isStateMockReserve, type ReserveRow } from "./stateMockReserve";

type Candidate = {
  id: number;
  module: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  isCalc?: boolean;
  steps?: unknown;
};

function matchesReviewedVersion(row: Candidate, expected: string) {
  const digest = createHash("sha256").update(JSON.stringify([
    row.id, row.module, row.question, row.options, row.correctIndex, row.isCalc === true,
  ]), "utf8").digest("hex");
  return digest === expected && canSnapshotMockSteps(row.steps);
}

/** Draw only from the learner-visible rows sent by the router and the private
 * supplement for this course. A row can occupy at most one slot on a form.
 * Both Michigan sections shuffle independently to preserve their point values. */
export function selectStateGradeQuestions<T extends Candidate>(
  courseKey: string, grade: string, pool: readonly T[], random = Math.random,
): (T | ReserveRow)[] {
  const mi = courseKey === "mi-wastewater-treatment";
  const isIndiana = courseKey === "in-wastewater-treatment";
  const forms = mi ? michigan : isIndiana ? indiana : northCarolina;
  if ((!mi && !isIndiana && courseKey !== "nc-water-treatment") || !Object.hasOwn(forms, grade)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Unsupported grade for this course." });
  }
  try {
    const versions = mi ? miVersions : isIndiana ? indianaVersions : ncVersions;
    const seen = new Set<number>();
    const eligible: (T | ReserveRow)[] = [];
    for (const row of pool) {
      if (!Number.isSafeInteger(row.id) || row.id < 1 || seen.has(row.id) || isStateMockReserve(courseKey, row.id)) {
        throw new Error("Duplicate, invalid or reserved question number");
      }
      seen.add(row.id);
      if (versions[row.id] && matchesReviewedVersion(row, versions[row.id])) eligible.push(row);
    }
    eligible.push(...(mi ? miMockSupplement() : isIndiana ? indianaMockSupplement() : ncMockSupplement()));

    const used = new Set<number>();
    const sizes = mi ? [50, 25] : isIndiana ? [100] : [grade.startsWith("A-") ? 70 : 45];
    const sections = forms[grade];
    if (sections.length !== sizes.length) throw new Error("Invalid section count");
    return sections.flatMap((section, i) => {
      const targets: Record<string, number> = {};
      const topics = new Map<number, string>();
      for (const [area, count, ids] of section) {
        if (Object.hasOwn(targets, area)) throw new Error("Duplicate topic");
        targets[area] = count;
        for (const id of ids) {
          if (used.has(id)) throw new Error("Question mapped more than once");
          used.add(id);
          topics.set(id, area);
        }
      }
      return selectMappedMockQuestions(eligible, targets, sizes[i], row => topics.get(row.id) ?? null, random);
    });
  } catch (cause) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "A complete mock exam for this grade is temporarily unavailable.",
      cause,
    });
  }
}
