export const OIT_PREVIEW_LIMITS = {
  practice: 15,
  flashcards: 50,
  mock: 30,
} as const;

export const OIT_PREVIEW_CALC_MINIMUMS = {
  practice: 2,
  flashcards: 0,
  mock: 4,
} as const;

export type OitPreviewSurface = keyof typeof OIT_PREVIEW_LIMITS;

export type PreviewQuestionRow = {
  module: string;
  isCalc: string | null;
};

/**
 * The Ontario Water OIT bank retains historical wastewater modules and the
 * approved wastewater expansion mapped to question numbers 1601–1700 by
 * scripts/exam-bank-expansion-release.mjs. Keep those rows for full access,
 * but exclude them from the deliberately labelled Water OIT sales preview.
 */
export function previewRowsForBank<T extends { module: string; questionNum?: number }>(
  rows: T[],
  bankKey: string,
): T[] {
  if (bankKey !== "oit") return rows;
  return rows.filter(row =>
    !/wastewater|sewage|collection system/i.test(row.module) &&
    !(row.questionNum !== undefined && row.questionNum >= 1601 && row.questionNum <= 1700));
}

/**
 * Build a deterministic, module-balanced preview while reserving enough room
 * for calculation questions to demonstrate Echelon's worked-solution support.
 * Flashcards deliberately remain conceptual.
 */
export function buildPreviewSample<T extends PreviewQuestionRow>(
  rows: T[],
  limit: number,
  surface: OitPreviewSurface,
  minimumCalculations = 0,
): T[] {
  const eligible = surface === "flashcards"
    ? rows.filter(row => row.isCalc !== "yes")
    : rows;

  const byModule = new Map<string, T[]>();
  for (const row of eligible) {
    const moduleRows = byModule.get(row.module) ?? [];
    moduleRows.push(row);
    byModule.set(row.module, moduleRows);
  }

  const moduleArrays = Array.from(byModule.values());
  const sampled: T[] = [];
  let rowIndex = 0;
  while (sampled.length < limit && sampled.length < eligible.length) {
    let added = false;
    for (const moduleRows of moduleArrays) {
      if (sampled.length >= limit) break;
      const row = moduleRows[rowIndex];
      if (row) {
        sampled.push(row);
        added = true;
      }
    }
    if (!added) break;
    rowIndex++;
  }

  if (minimumCalculations <= 0 || surface === "flashcards") return sampled;

  const target = Math.min(
    minimumCalculations,
    limit,
    eligible.filter(row => row.isCalc === "yes").length,
  );
  let calculationCount = sampled.filter(row => row.isCalc === "yes").length;
  if (calculationCount >= target) return sampled;

  const selected = new Set(sampled);
  const candidates = eligible.filter(row => row.isCalc === "yes" && !selected.has(row));
  for (const candidate of candidates) {
    if (calculationCount >= target) break;

    const moduleCounts = new Map<string, number>();
    for (const row of sampled) {
      moduleCounts.set(row.module, (moduleCounts.get(row.module) ?? 0) + 1);
    }

    let replaceIndex = -1;
    for (let index = sampled.length - 1; index >= 0; index--) {
      const row = sampled[index];
      if (row.isCalc !== "yes" && (moduleCounts.get(row.module) ?? 0) > 1) {
        replaceIndex = index;
        break;
      }
    }
    if (replaceIndex < 0) {
      replaceIndex = sampled.findLastIndex(row => row.isCalc !== "yes");
    }
    if (replaceIndex < 0) break;

    selected.delete(sampled[replaceIndex]);
    sampled[replaceIndex] = candidate;
    selected.add(candidate);
    calculationCount++;
  }

  return sampled;
}
