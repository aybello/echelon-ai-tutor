import { assessmentActivityLimits } from "../shared/assessmentActivity";
import { canSnapshotMockSteps } from "./mockExamSession";

// The original WPI metadata uses short names. Later reviewed additions
// sometimes spell out the same area. Use the target's name for this draw.
const treatmentLabels = [
  ["Source Water", "Source Water Characteristics"],
  ["Equipment O&M", "Equipment Operation & Maintenance"],
  ["Safety & Admin", "Security, Safety & Administrative Procedures"],
];
const distributionLabels = [
  ["Water Quality Monitoring & Lab", "Water Quality Monitoring & Laboratory Analysis"],
];

type WaterItem = { module: string; question: string; options: string[]; steps?: unknown };

// For a blueprint with overlapping quotas, trimming by module alone can
// remove its last recall calculation. Retain enough of every classification
// for a known valid scored mix, then fill the remaining slots with the
// shortest complete reviews. The normal sampler still decides what counts.
export function compactClassifiedPool<T extends WaterItem & {
  cognitiveLevel?: string | null; isCalc?: boolean;
}>(rows: readonly T[], validDraw: readonly T[], count: number): T[] {
  const bucket = (item: T) => JSON.stringify([item.module, item.cognitiveLevel, item.isCalc]);
  const needed = new Map<string, number>();
  for (const item of validDraw) {
    const key = bucket(item);
    needed.set(key, (needed.get(key) ?? 0) + 1);
  }
  const ordered = rows.map(row => ({ row, size: Buffer.byteLength(JSON.stringify(row)) }))
    .sort((a, b) => a.size - b.size);
  const held: T[] = [], spare: T[] = [];
  for (const { row } of ordered) {
    const key = bucket(row);
    const remaining = needed.get(key) ?? 0;
    if (remaining > 0) {
      held.push(row);
      needed.set(key, remaining - 1);
    } else spare.push(row);
  }
  return [...held, ...spare.slice(0, Math.max(0, count - held.length))];
}

/** Applies only to the shared Class II–IV drinking-water mocks in Arizona and Missouri.
 * The two Class I banks use their own governed selectors. */
export function regionalWaterPool<T extends WaterItem>(
  courseKey: string, rows: T[], targets: Record<string, number>, count: number,
) {
  const labels = courseKey.endsWith("-dist") ? distributionLabels : treatmentLabels;
  const aliases = new Map<string, string>();
  for (const [short, long] of labels) {
    if (Object.hasOwn(targets, short) && !Object.hasOwn(targets, long)) aliases.set(long, short);
    if (Object.hasOwn(targets, long) && !Object.hasOwn(targets, short)) aliases.set(short, long);
  }
  const valid = rows.filter(row => canSnapshotMockSteps(row.steps)).map(row => {
    const module = aliases.get(row.module);
    return module ? { ...row, module } : row;
  });
  // Prefer complete activity records when we can still deliver the whole
  // exam. Never truncate an option or block a mock over optional tracking.
  const observable = valid.filter(row => row.question.length <= assessmentActivityLimits.prompt
    && row.options.every(option => option.length <= assessmentActivityLimits.optionText));
  if (observable.length < count || Object.entries(targets).some(([module, quota]) =>
    observable.filter(row => row.module === module).length < quota)) return valid;
  return observable;
}

/** One size retry. Keep a random draw within each area, excluding the longest
 * reviews where there is spare capacity. Preserve room for all ten pretests. */
export function compactWaterPool<T extends WaterItem>(rows: T[], targets: Record<string, number>, count: number) {
  const groups = new Map<string, { row: T; size: number }[]>();
  for (const row of rows) {
    const group = groups.get(row.module) ?? [];
    group.push({ row, size: JSON.stringify(row).length });
    groups.set(row.module, group);
  }
  const compact: T[] = [];
  for (const [module, group] of groups) {
    const keep = Math.max((targets[module] ?? 0) + 10, Math.ceil(group.length / 2));
    if (group.length > keep) group.sort((a, b) => a.size - b.size);
    compact.push(...group.slice(0, keep).map(item => item.row));
  }
  return compact.length >= count ? compact : rows;
}
