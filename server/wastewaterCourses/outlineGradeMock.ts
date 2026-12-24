import type { OutlineGradeProfile } from "../../shared/outlineGradeMock";
import { makeRow, type WastewaterBank } from "./banks";
import { outlineDomain } from "./nyDomains";
import { nyTreatmentExtra } from "./nyTreatmentExtra";
import { nyNonactivatedExtra } from "./nyNonactivatedExtra";
import { nyActivatedExtra } from "./nyActivatedExtra";
import { nyCollectionExtra } from "./nyCollectionExtra";
import { selectScoredByTopic } from "./treatmentGradeMock";

type Row = WastewaterBank["mock"][number];

// Only technical questions from the reviewed reserves are shared. The two
// treatment outlines use different equipment groupings and subject orders.
function supplement(key: string) {
  if (key.endsWith("-collection")) return nyCollectionExtra;
  const [maintenance, operation, ...other] = nyTreatmentExtra;
  if (key === "us-ww-tn-treatment") {
    return [[...maintenance, ...operation], ...other].map((items, i) => [...items, ...nyActivatedExtra[i]]);
  }
  if (key === "us-ww-wy-treatment") {
    return [3, 0, 1, 2, 4].map(i => [...nyTreatmentExtra[i], ...nyNonactivatedExtra[i]]);
  }
  throw new Error("Unsupported wastewater outline");
}

export function outlineGradePool(bank: WastewaterBank, profile: OutlineGradeProfile) {
  const { key, topics } = profile;
  if (bank.metadata.key !== key) throw new Error("Wrong wastewater outline for this course");
  const core = bank.mock.flatMap(row => {
    const index = outlineDomain(row.id);
    return index === undefined ? [] : [{ ...row, area: topics[index].area }];
  });
  if (core.length !== 100) throw new Error("Unverified wastewater core mapping");
  const extra = supplement(key).flatMap((items, index) => {
    const { area } = topics[index];
    return items.map((item, i) => makeRow(item, area, area, "mock", `${key}.outline.${index}.mock.${i + 1}`));
  });
  return [...core, ...extra];
}

// The ABC reprints give a total calculation count. Reserve the minimum
// needed to fill each domain, then allocate the rest in random draw order.
// Tennessee's newer guide already specifies a split, including explicit zeros.
export function selectOutlineGrade(profile: OutlineGradeProfile, pool: readonly Row[], order: readonly number[]) {
  if (profile.math === undefined) {
    if (!profile.additionalPractice) return selectScoredByTopic(profile, pool, order);
    // NEWEA III gives no category for the last percentage point. The first
    // shuffled question is the additional one and counts in its own area.
    const extra = pool[order[0]]?.area;
    const topics = profile.topics.map(t => t.area === extra ? { ...t, count: t.count + 1 } : t);
    return selectScoredByTopic({ ...profile, topics }, pool, order);
  }
  const topics = profile.topics.map(({ area, count, math }) => {
    const nonMath = pool.filter(q => q.area === area && !q.calculation).length;
    return { area, count, math: math ?? Math.max(0, count - nonMath), fixed: math !== undefined };
  });
  let left = profile.math - topics.reduce((sum, t) => sum + t.math, 0);
  const available = new Map(topics.map(t => [t.area, 0]));
  for (const index of order) {
    if (!left) break;
    const row = pool[index];
    if (!row?.calculation) continue;
    const topic = topics.find(t => t.area === row.area);
    if (!topic || topic.fixed || topic.math >= topic.count) continue;
    const total = available.get(row.area)! + 1;
    available.set(row.area, total);
    if (total > topic.math) {
      topic.math++;
      left--;
    }
  }
  if (left !== 0) throw new Error("Incomplete wastewater calculation coverage");
  return selectScoredByTopic({ ...profile, topics }, pool, order);
}
