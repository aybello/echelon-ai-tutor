import type { NYExamProfile, NYTrack } from "../../shared/nyExamPrep";
import type { Item } from "./module";
import { makeRow, type WastewaterBank } from "./banks";
import { withWorkedSteps } from "./workedCalculations";
import { nyDomain } from "./nyDomains";
import { nyTreatmentExtra } from "./nyTreatmentExtra";
import { nyCollectionExtra } from "./nyCollectionExtra";
import { nyActivatedExtra } from "./nyActivatedExtra";
import { nyNonactivatedExtra } from "./nyNonactivatedExtra";

type Row = WastewaterBank["mock"][number];

// A supplemental prompt keeps its original ID and answer order on every form.
// Never reclassify training, local eligibility or public guide questions as mock items.
function supplement(groups: Item[][], id: string, profile: NYExamProfile, combine = false): Row[] {
  return groups.flatMap((items, index) => {
    const area = profile.topics[combine ? Math.max(index - 1, 0) : index].area;
    return items.map((item, i) => makeRow(item, area, area, "mock", `ny.${id}.${index}.mock.${i + 1}`));
  });
}

// Only authorized, non-reserved practice IDs are exposed with the open book.
// Never include calculation expressions, answer keys or reserved IDs.
export function nyPracticeTopics(bank: WastewaterBank) {
  const topics: Partial<Record<NYTrack, { id: string; section: number; math: boolean }[]>> = {};
  const tracks: NYTrack[] = bank.metadata.key === "us-ww-ny-treatment" ? ["activated", "nonactivated"]
    : bank.metadata.key === "us-ww-ny-collection" ? ["collection"] : [];
  for (const track of tracks) {
    topics[track] = bank.practice.flatMap(q => {
      const section = nyDomain(track, q.id);
      return section === undefined ? [] : [{ id: q.id, section, math: withWorkedSteps(q).steps.length > 0 }];
    });
  }
  return topics;
}

export function nyMockPool(bank: WastewaterBank, profile: NYExamProfile): Row[] {
  const { track, topics } = profile;
  if (bank.metadata.key !== "us-ww-ny-" + (track === "collection" ? "collection" : "treatment")) {
    throw new Error("Grade profile does not belong to this course");
  }
  const core = bank.mock.flatMap(row => {
    const area = nyDomain(track, row.id);
    return area === undefined ? [] : [{ ...row, area: topics[area].area }];
  });
  if (core.length !== (track === "nonactivated" ? 91 : 100)) throw new Error("Unverified New York core mapping");
  const extra = track === "collection" ? supplement(nyCollectionExtra, "sewer", profile) : [
    ...supplement(nyTreatmentExtra, "plant", profile, track === "activated"),
    ...supplement(track === "activated" ? nyActivatedExtra : nyNonactivatedExtra, track, profile),
  ];
  return [...core, ...extra];
}

// Select after shuffling. A small preference shifts toward demanding scenarios
// at higher grades, without inventing a match to the issuer's cognitive ratings.
export function selectNYMock(profile: NYExamProfile, pool: readonly Row[], shuffled: readonly number[]) {
  const chosen = new Set<number>();
  const stems = new Set<string>();
  const ids = new Set<string>();
  for (const row of pool) {
    const normalized = row.stem.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
    if (ids.has(row.id) || stems.has(normalized) || row.pool !== "mock") throw new Error("Invalid NY mock pool");
    ids.add(row.id);
    stems.add(normalized);
  }
  for (const { area, count, math } of profile.topics) {
    for (const calculated of [false, true]) {
      const target = calculated ? math : count - math;
      const eligible = shuffled.filter(i => pool[i].area === area && Boolean(pool[i].calculation) === calculated);
      if (!Number.isInteger(target) || target < 0 || eligible.length < target) {
        throw new Error("Insufficient New York coverage for " + area);
      }
      const preference = (profile.level - 2.5) / 5;
      const ranked = eligible.map((i, n) => {
        const difficulty = { e: -1, m: 0, h: 1 }[pool[i].difficulty];
        return { i, priority: n - difficulty * preference * eligible.length };
      });
      ranked.sort((a, b) => a.priority - b.priority).slice(0, target).forEach(({ i }) => chosen.add(i));
    }
  }
  if (chosen.size !== 100) throw new Error("Incomplete New York practice exam");
  return shuffled.filter(i => chosen.has(i));
}
