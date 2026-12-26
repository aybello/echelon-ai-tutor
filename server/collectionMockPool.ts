import { createHash } from "node:crypto";
import choiceVersions from "../content/us-choice-review-2026-12/collection-mock.json";
import reviewed from "./collectionMockReview.json";
import {
  WPI_COLLECTION_BLUEPRINT,
  type ClassifiedQuestion,
} from "./mockBlueprint";

type Item = ClassifiedQuestion & {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
  steps?: { l: string; c: string }[] | null;
  topic?: string | null;
};

// The two expansion packages use practice categories that cut across the
// five exam areas. Only project a reviewed task onto its exact source item.
// Never relabel a practice module wholesale or use difficulty to infer level.
const areas = new Map(
  ["E", "C", "L", "M", "S"].map((code, i) => [
    code,
    WPI_COLLECTION_BLUEPRINT[i].module,
  ])
);
const canonical = new Set<string>(areas.values());
const pins = new Map(
  Object.entries(reviewed).map(([id, fields]) => [Number(id), fields])
);
export const collectionReviewDigest = createHash("sha256")
  .update(JSON.stringify(reviewed))
  .digest("hex");

// A wording revision can keep an existing classification only when the
// complete revised row also matches its independently reviewed fingerprint.
const revised: Readonly<Record<number, string>> = choiceVersions;

function matches(q: Item, hash: string) {
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        q.id,
        q.module,
        q.question,
        q.options,
        q.correctIndex,
        q.explanation,
        q.steps ?? null,
        q.topic ?? null,
        q.isCalc,
      ])
    )
    .digest("hex");
  return digest === hash || digest === revised[q.id];
}

export function projectCollection<T extends Item>(pool: T[]) {
  let matched = 0;
  let changed = 0;
  const projected: T[] = [];
  for (const q of pool) {
    const pin = pins.get(q.id);
    if (!pin) {
      // Pretest questions use the same eligible areas and levels. An unrelated
      // practice label on a regional form would identify an unscored item.
      if (
        canonical.has(q.module) &&
        (q.cognitiveLevel === "application" || q.cognitiveLevel === "recall")
      )
        projected.push(q);
      continue;
    }
    const [task, level, hash] = pin;
    const module = areas.get(task[0]);
    if (
      !module ||
      !matches(q, hash) ||
      (q.cognitiveLevel != null && q.cognitiveLevel !== level)
    ) {
      // Do not let a changed row enter a strict form under another label.
      changed++;
      continue;
    }
    matched++;
    projected.push({ ...q, module, cognitiveLevel: level });
  }
  return {
    projected,
    review: {
      expected: pins.size,
      matched,
      changed,
      missing: pins.size - matched - changed,
    },
  };
}

export function collectionMockPool<T extends Item>(pool: T[]): T[] {
  return projectCollection(pool).projected;
}
