import type { TreatmentMockProfile } from "../../shared/treatmentGradeMock";
import { makeRow, type WastewaterBank } from "./banks";
import { maTreatmentExtra } from "./maTreatmentExtra";
import { md5aEquipment } from "./md5aEquipment";
import { md5aProcesses } from "./md5aProcesses";
import { md5aSolids } from "./md5aSolids";

type Row = WastewaterBank["mock"][number];
const maryland = { ...md5aEquipment, ...md5aProcesses, ...md5aSolids };

// MA recommendations group municipal Grades 1–2, municipal Grades 3–4
// and combined Grades 5C–6C. The allocations are Echelon study choices.
const section = new Map([
  ["collection", 0], ["inlet", 0], ["biological", 1], ["control", 1],
  ["solids", 2], ["residuals", 2], ["hydraulics", 3], ["equipment", 3],
  ["monitoring", 4], ["disinfection", 4], ["laboratory", 4],
  ["stewardship", 5], ["safety", 5], ["nutrients", 6], ["industrial", 7],
]);

function massachusettsPool(bank: WastewaterBank, profile: TreatmentMockProfile) {
  const introductory = profile.grade === "1" || profile.grade === "2";
  const rows = bank.mock.flatMap(row => {
    const [, chapter, , number] = row.id.split(".");
    // Exclude eligibility and paperwork questions. Retain two quantitative
    // pretreatment scenarios only on combined forms.
    if (chapter === "local" && number !== "3" && number !== "4") return [];
    const index = section.get(chapter === "local" ? "industrial" : chapter);
    if (index === undefined) throw new Error("Unmapped Massachusetts chapter");
    const topic = profile.topics[index];
    if (!topic) return [];
    // Basic municipal practice omits advanced nutrient removal, the hardest
    // control calculations, hybrid media, solids age and instrument scaling.
    if (introductory && (row.difficulty === "h" ||
      (chapter === "biological" && number === "6") || (chapter === "control" && number === "6"))) return [];
    return [{ ...row, area: topic.area }];
  });
  for (const [unit, items] of Object.entries(maTreatmentExtra)) {
    const index = section.get(unit);
    if (index === undefined) throw new Error("Unmapped Massachusetts supplement");
    const topic = profile.topics[index];
    if (!topic) continue;
    items.forEach((item, i) => rows.push(makeRow(item, topic.area, topic.area, "mock", `ma.${unit}.mock.${i+1}`)));
  }
  return rows;
}

export function treatmentGradePool(bank: WastewaterBank, profile: TreatmentMockProfile): Row[] {
  if (bank.metadata.key !== profile.key) throw new Error("Treatment grade does not belong to this course");
  if (profile.key === "us-ww-ma-treatment") return massachusettsPool(bank, profile);
  if (profile.key !== "us-ww-md-treatment" || profile.grade !== "5A") throw new Error("Unsupported treatment form");
  return profile.topics.flatMap(({ area }, index) =>
    maryland[index + 1].map((item, i) => makeRow(item, area, area, "mock", `md.5a.${index+1}.mock.${i+1}`)));
}

type ScoredOutline = {
  questions: number;
  unscored?: number;
  topics: readonly { area: string; count: number; math?: number }[];
};

/** Return the scored outline in shuffled order. The signed engine alone mixes
 * hidden items from the remaining eligible questions into their positions. */
export function selectScoredByTopic(profile: ScoredOutline, pool: readonly Row[], shuffled: readonly number[]) {
  const scored = profile.questions - (profile.unscored ?? 0);
  const remaining = new Map(profile.topics.map(({ area, count, math }) => [area, { count, math }]));
  if (pool.length < profile.questions || remaining.size !== profile.topics.length
    || shuffled.length !== pool.length || new Set(shuffled).size !== pool.length
    || shuffled.some(index => !Number.isInteger(index) || index < 0 || index >= pool.length))
    throw new Error("Incomplete grade reserve or invalid draw order");
  const unique = new Set<string>();
  const ids = new Set<string>();
  for (const row of pool) {
    const stem = row.stem.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
    if (!stem || unique.has(stem) || ids.has(row.id) || row.pool !== "mock" || !remaining.has(row.area))
      throw new Error("Invalid wastewater grade reserve");
    unique.add(stem);
    ids.add(row.id);
  }
  const selected = shuffled.filter(index => {
    const { area, calculation } = pool[index];
    const left = remaining.get(area)!;
    if (left.count <= 0) return false;
    if (left.math !== undefined) {
      if (calculation ? left.math <= 0 : left.count <= left.math) return false;
      if (calculation) left.math--;
    }
    left.count--;
    return true;
  });
  if (selected.length !== scored || new Set(selected).size !== scored
    || [...remaining.values()].some(left => left.count !== 0 || (left.math ?? 0) !== 0))
    throw new Error("Incomplete wastewater grade coverage");
  return selected;
}
