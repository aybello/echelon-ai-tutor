import assert from "node:assert/strict";
import { z } from "zod";
import { operatorInventory } from "../../shared/operatorInventory";
import { getReleasedUSProduct, REPLACED_US_COURSES } from "../../shared/usCommercialRelease";

const product = z.object({ key: z.string().min(1), questionCount: z.number().int().positive() });

export function validatedOperatorCounts(feed: unknown, previous: Readonly<Record<string, number>>, base: string) {
  const products = z.array(product).nonempty().parse(feed);
  const inventory = operatorInventory(products);
  assert(inventory.live && inventory.banks === products.length, `Unknown or duplicate operator bank at ${base}`);
  products.sort((a, b) => a.key.localeCompare(b.key));
  const counts = Object.fromEntries(products.map(p => [p.key, p.questionCount] as const));

  // Retired courses stay active for existing learners. Their public totals must
  // be replaced by every released successor, never counted alongside them.
  const required = new Set(Object.keys(previous));
  for (const [retired, { courses }] of Object.entries(REPLACED_US_COURSES)) {
    assert(!Object.hasOwn(counts, retired), `Retired bank ${retired} at ${base}`);
    assert(courses.length, `No replacement banks for ${retired}`);
    required.delete(retired);
    for (const key of courses) {
      assert(getReleasedUSProduct(key), `Unreleased replacement bank ${key}`);
      required.add(key);
    }
  }
  for (const key of required) {
    assert(Object.hasOwn(counts, key), `Missing bank ${key} at ${base}`);
  }
  return counts;
}
