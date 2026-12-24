import { InsufficientBlueprintCoverageError, selectBlueprintQuestions, type ClassifiedQuestion } from "./mockBlueprint";
import { selectMappedMockQuestions } from "./mockExamSession";

// Page 4, WPI 2025 criteria (April 2026 files). Order matches each stream's
// scored topic table. These counts overlap within each topic. In particular,
// recall questions may also be calculations. See WPI-NY-ALIGNMENT.md.
const outlines = new Map<string, { math: number[]; recall: number[] }>([
  ["wpi-class1-wastewater", { math: [0,9,1,0], recall: [13,6,4,8] }],
  ["wpi-class2-wastewater", { math: [2,6,3,1], recall: [13,8,2,7] }],
  ["wpi-class3-wastewater", { math: [4,5,4,1], recall: [9,6,3,9] }],
  ["wpi-class4-wastewater", { math: [7,4,0,5], recall: [6,7,7,5] }],
  ["wpi-class1-water-coll", { math: [4,3,2,0,1], recall: [21,19,15,14,11] }],
  ["wpi-class2-water-coll", { math: [1,4,5,0,0], recall: [10,10,8,9,8] }],
  ["wpi-class3-water-coll", { math: [1,3,4,4,0], recall: [6,5,3,7,4] }],
  ["wpi-class4-water-coll", { math: [3,5,1,0,7], recall: [5,4,3,5,3] }],
  ["wpi-class2-water", { math: [5,1,4,0,0], recall: [8,8,8,7,4] }],
  ["wpi-class3-water", { math: [6,1,3,0,2], recall: [7,7,6,6,4] }],
  ["wpi-class4-water", { math: [6,2,5,1,1], recall: [5,11,4,7,3] }],
  ["wpi-class2-water-dist", { math: [6,3,1,1], recall: [11,12,11,6] }],
  ["wpi-class3-water-dist", { math: [4,3,4,1], recall: [4,11,11,7] }],
  ["wpi-class4-water-dist", { math: [4,8,3,1], recall: [5,6,12,5] }],
]);

type Profile = {
  edition: string;
  targets: Record<string, number>;
  calculations?: number;
  topicFor(item: { module: string }): string | null;
};

/** Ordinary practice only. Governed banks retain their separate strict draw.
 * Historical ABC tables supply a calculation total but no per-topic math split.
 * Preserve the subject totals even if an older import lacks classifications. */
export function wpiOutlineDraw<T extends ClassifiedQuestion>(
  courseKey: string, profile: Profile, pool: readonly T[], count: number, random = Math.random,
) {
  const detail = profile.edition === "2025 WPI" ? outlines.get(courseKey) : undefined;
  const groups = Object.entries(profile.targets).map(([module, total], index) => {
    const items = pool.filter(item => profile.topicFor(item) === module);
    const minimum = Math.max(0, total - items.filter(item => item.isCalc === false).length);
    const maximum = Math.min(total, items.filter(item => item.isCalc === true).length);
    const wanted = detail?.math[index] ?? 0;
    return { module, total, items, minimum, maximum, calculations: Math.max(minimum, Math.min(maximum, wanted)) };
  });
  const missing = groups.filter(g => g.items.length < g.total).map(g => g.module);
  if (missing.length) return { missing, selected: null };
  const math = profile.calculations ?? detail?.math.reduce((sum, n) => sum + n, 0);
  if (math === undefined || groups.some(g => g.minimum > g.maximum)
    || groups.reduce((sum, g) => sum + g.minimum, 0) > math
    || groups.reduce((sum, g) => sum + g.maximum, 0) < math) {
    return { missing, selected: selectMappedMockQuestions(pool, profile.targets, count, profile.topicFor, random) };
  }
  // Where a topic lacks math coverage, move only the shortfall. Historical
  // outlines start with the minimum forced by each topic and rotate the rest.
  let difference = math - groups.reduce((sum, g) => sum + g.calculations, 0);
  while (difference) {
    const available = groups.filter(g => difference > 0 ? g.calculations < g.maximum : g.calculations > g.minimum);
    available[Math.floor(random() * available.length)].calculations += Math.sign(difference);
    difference -= Math.sign(difference);
  }
  if (detail) {
    const blueprint = groups.map(({ module, total, calculations }, i) => ({
      module, total, calculations, recall: detail.recall[i],
    }));
    // Keep the issued module and item identity. The topic alias is local to
    // selection and must never change the signed snapshot or a review record.
    const candidates = pool.map(item => ({ ...item, module: profile.topicFor(item) ?? "", item }));
    try {
      const selected = selectBlueprintQuestions(candidates, blueprint, count, random).map(q => q.item);
      return { missing, selected };
    } catch (error) {
      if (!(error instanceof InsufficientBlueprintCoverageError)) throw error;
    }
  }
  const targets: Record<string, number> = {};
  for (const { module, total, calculations } of groups) {
    targets[module + ":true"] = calculations;
    targets[module + ":false"] = total - calculations;
  }
  const selected = selectMappedMockQuestions(pool, targets, count, item => {
    const area = profile.topicFor(item);
    return area && typeof item.isCalc === "boolean" ? area + ":" + item.isCalc : null;
  }, random);
  return { missing, selected };
}
