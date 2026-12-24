import { selectMappedMockQuestions } from "./mockExamSession";

// NEWEA voluntary collection exam, June 2026, exam criteria after §10.6.
// https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf
const combined = "Applied math, safety and administrative procedures";
const targets = {
  "Equipment operation, evaluation and maintenance": 28,
  "Collection system operation, maintenance and restoration": 20,
  "Lift station operation and maintenance": 14,
  "Collection system monitoring, evaluation and adjustment": 19,
  [combined]: 19,
};

// This dedicated bank splits the last category across two chapters. The
// brochure gives them one combined weight, with no separate math quota.
function areaFor({ module }: { module: string }) {
  if (module === "Applied math" || module === "Safety and administrative procedures") return combined;
  return module === combined ? null : module;
}

export function neweaGradeOneDraw<T extends { id: number; module: string }>(
  courseKey: string, pool: readonly T[], count: number, random = Math.random,
): { missing: string[]; selected: T[] | null } | undefined {
  if (courseKey !== "newea-collection-grade-1") return;
  const available = new Map<string, number>();
  for (const item of pool) {
    const area = areaFor(item);
    if (area) available.set(area, (available.get(area) ?? 0) + 1);
  }
  const missing = Object.entries(targets).filter(([area, n]) => (available.get(area) ?? 0) < n).map(([area]) => area);
  if (missing.length) return { missing, selected: null };
  return { missing, selected: selectMappedMockQuestions(pool, targets, count, areaFor, random) };
}
