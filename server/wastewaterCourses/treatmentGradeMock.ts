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

/** The signed engine shuffles the whole pool once. Keep that order across
 * categories, including calculations, while enforcing every section count. */
export function selectTreatmentGradeMock(profile: TreatmentMockProfile, pool: readonly Row[], shuffled: readonly number[]) {
  const remaining = new Map(profile.topics.map(({ area, count }) => [area, count]));
  const unique = new Set<string>();
  const ids = new Set<string>();
  for (const row of pool) {
    const stem = row.stem.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
    if (!stem || unique.has(stem) || ids.has(row.id) || row.pool !== "mock" || !remaining.has(row.area))
      throw new Error("Invalid treatment grade reserve");
    unique.add(stem);
    ids.add(row.id);
  }
  const selected = shuffled.filter(index => {
    const area = pool[index].area;
    const left = remaining.get(area)!;
    if (left <= 0) return false;
    remaining.set(area, left - 1);
    return true;
  });
  if (selected.length !== profile.questions || new Set(selected).size !== profile.questions
    || [...remaining.values()].some(left => left !== 0)) throw new Error("Incomplete treatment grade coverage");
  return selected;
}
