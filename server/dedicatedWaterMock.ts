import { utahDistributionD1 } from "../shared/dedicatedWater";
import { selectMappedMockQuestions } from "./mockExamSession";

// California State Water Board, Expected Range of Knowledge, page 1 in
// each PDF. Keep the columns in the printed order for direct comparison.
// https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/opcert/2016/treat_range_of_know.pdf
function treatment(source: number, processes: number, maintenance: number, lab: number, rules: number) {
  return {
    "Source water": source, "Water treatment processes": processes,
    "Operation and maintenance": maintenance, "Laboratory procedures": lab,
    "Regulations, administrative duties and safety": rules,
  };
}

// https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/opcert/2016/dist_range_of_know.pdf
function distribution(disinfection: number, design: number, equipment: number, rules: number, mains: number, quality: number) {
  return {
    Disinfection: disinfection, "Distribution system design and hydraulics": design,
    "Equipment operation, maintenance and inspections": equipment,
    "Drinking water regulations, management and safety": rules,
    "Water mains and piping": mains, "Water quality and water source": quality,
  };
}

const outlines = new Map<string, Readonly<Record<string, number>>>([
  ["ca-water-treatment-t1", treatment(25, 25, 20, 15, 15)],
  ["ca-water-treatment-t2", treatment(25, 25, 20, 15, 15)],
  ["ca-water-treatment-t3", treatment(20, 35, 15, 15, 15)],
  ["ca-water-treatment-t4", treatment(15, 20, 15, 15, 35)],
  ["ca-water-distribution-d1", distribution(15, 20, 20, 15, 20, 10)],
  ["ca-water-distribution-d2", distribution(20, 20, 20, 10, 20, 10)],
  ["ca-water-distribution-d3", distribution(20, 15, 25, 15, 15, 10)],
  ["ca-water-distribution-d4", distribution(15, 10, 20, 35, 5, 15)],
  ["ca-water-distribution-d5", distribution(10, 10, 15, 45, 5, 15)],
  ["ut-water-distribution-d1", utahDistributionD1],
]);

/** Full mocks in courses with a single grade. Only the existing learner-visible
 * pool is eligible. An older import without enough of a topic still allows a
 * disclosed general draw, exactly as for the regional wastewater profiles. */
export function dedicatedWaterDraw<T extends { id: number; module: string }>(
  courseKey: string, pool: readonly T[], count: number, random = Math.random,
): { missing: string[]; selected: T[] | null } | undefined {
  const targets = outlines.get(courseKey);
  if (!targets) return;
  // Only the first distribution bank capitalized Quality in its chapter label.
  const areaFor = (q: T) => q.module === "Water Quality and water source" ? "Water quality and water source" : q.module;
  const available = new Map<string, number>();
  for (const item of pool) {
    const area = areaFor(item);
    available.set(area, (available.get(area) ?? 0) + 1);
  }
  const missing = Object.entries(targets).filter(([area, n]) => (available.get(area) ?? 0) < n).map(([area]) => area);
  if (missing.length) return { missing, selected: null };
  return { missing, selected: selectMappedMockQuestions(pool, targets, count, areaFor, random) };
}
