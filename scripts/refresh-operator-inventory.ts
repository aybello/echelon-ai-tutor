// node --import tsx scripts/refresh-operator-inventory.ts --check
// Replace --check with --write to refresh the snapshot after all checks pass.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { z } from "zod";
import { operatorInventory } from "../shared/operatorInventory";
import snapshot from "../shared/operatorQuestionCounts.json";

const mode = process.argv[2];
assert(process.argv.length === 3 && (mode === "--check" || mode === "--write"), "Use --check or --write");

const ca = "https://echeloninstitute.ca/api/trpc/";
const us = "https://echelonpass.com/api/trpc/";
const positiveCount = z.number().int().positive();
const product = z.object({ key: z.string().min(1), questionCount: positiveCount });
const course = z.object({
  courseKey: z.string(),
  totalQuestions: positiveCount,
  calculationQuestions: positiveCount,
  conceptualCards: z.number().int().nonnegative(),
});

async function query(url: string) {
  const res = await fetch(url, { credentials: "omit", redirect: "error", signal: AbortSignal.timeout(15000) });
  assert(res.ok, `HTTP ${res.status} for ${url}`);
  return res.json();
}

async function availability(base: string) {
  const response = await query(base + "stripe.getCommercialAvailability");
  const products = z.array(product).nonempty().parse(response.result.data.json.products);
  const inventory = operatorInventory(products);
  assert(inventory.live && inventory.banks === products.length, `Unknown or duplicate operator bank at ${base}`);
  products.sort((a, b) => a.key.localeCompare(b.key));
  const counts = Object.fromEntries(products.map(p => [p.key, p.questionCount] as const));
  for (const key of Object.keys(snapshot.counts)) {
    assert(Object.hasOwn(counts, key), `Missing bank ${key} at ${base}`);
  }
  return counts;
}

const [counts, usCounts] = await Promise.all([availability(ca), availability(us)]);
assert.deepEqual(counts, usCounts, "Canadian and US availability feeds disagree");

// Math Practice is a subset of the bank totals. Query only its configured courses.
const keys = Object.keys(snapshot.calculations);
assert(keys.length, "No math courses configured");
const calculations: Record<string, number> = {};
for (let i = 0; i < keys.length; i += 6) {
  const batch = keys.slice(i, i + 6);
  const input = Object.fromEntries(batch.map((courseKey, j) => [j, { json: { courseKey } }]));
  const params = new URLSearchParams({ batch: "1", input: JSON.stringify(input) });
  const path = batch.map(() => "quiz.getCourseInventory").join(",");
  const results = await query(`${ca}${path}?${params}`);
  assert(Array.isArray(results) && results.length === batch.length, "Incomplete course inventory batch");
  for (const [j, key] of batch.entries()) {
    const data = course.parse(results[j].result.data.json);
    assert.equal(data.courseKey, key, "Unexpected course inventory");
    assert.equal(data.totalQuestions, counts[key], `Availability mismatch for ${key}`);
    assert.equal(data.calculationQuestions + data.conceptualCards, data.totalQuestions, `Invalid subsets for ${key}`);
    calculations[key] = data.calculationQuestions;
  }
}

if (mode === "--check") {
  assert.deepEqual(counts, snapshot.counts, "Bank counts have changed");
  assert.deepEqual(calculations, snapshot.calculations, "Math counts have changed");
} else {
  const file = new URL("../shared/operatorQuestionCounts.json", import.meta.url);
  const asOf = new Date().toISOString().slice(0, 10);
  await writeFile(file, JSON.stringify({ asOf, counts, calculations }, null, 2) + "\n");
}
const sum = (items: Record<string, number>) => Object.values(items).reduce((a, b) => a + b, 0);
console.log(`${sum(counts)} questions in ${Object.keys(counts).length} banks, including ${sum(calculations)} calculations in ${keys.length} courses.`);
