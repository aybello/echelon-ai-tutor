// Offline only. Run with the safety preload and tsx as documented in TEXAS-BANK-CHECKS.md.
import safety from "./test-safety.cjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadPackage as treatmentPackage } from "./lib/allBanksActivation.mjs";
import { loadPackage as collectionPackage } from "./lib/usStateActivation.mjs";
import { buildBank, lintSources, normalise, validateBank } from "./lib/usBank.mjs";
import { rawHash } from "./lib/pennsylvaniaRelease.mjs";
import { getCourseByKey } from "../shared/courseRegistry.ts";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks.ts";
import { getReleasedUSProduct } from "../shared/usCommercialRelease.ts";
import { loadPackage as texasExpansion } from "./texas-expansion-release.mjs";
import inventory from "../shared/operatorQuestionCounts.json" with { type: "json" };

safety.assertPreloaded();
const text = path => readFileSync(new URL("../content/" + path, import.meta.url), "utf8");
const read = path => JSON.parse(text(path));
const courses = US_STATE_PRACTICE_BANKS.filter(c => c.stateCode === "TX" && c.track.startsWith("wastewater-"));

// Each existing loader verifies the release evidence and reconstructs every
// pinned question from source, including all numeric expressions and options.
const releases = {
  "wastewater-treatment": treatmentPackage(),
  "wastewater-collection": collectionPackage(),
};
const released = Object.values(releases).flatMap(p => p.banks.map(b => b.key))
  .filter(key => key.startsWith("tx-wastewater-"));
assert.equal(courses.length, 7);
assert.deepEqual(released.sort(), courses.map(c => c.courseKey).sort());

// Validate the original release independently of the pinned append-only
// expansion. The replacement V2 drafts below still contribute no rows.
const additions = texasExpansion().banks.filter(bank => bank.key.startsWith("tx-wastewater-"));
assert.deepEqual(additions.map(bank => bank.key).sort(), released);
const results = [];
const reviewed = [];
const candidates = [];
for (const { courseKey: key, track, count, conceptualCount } of courses) {
  const bank = releases[track].banks.find(b => b.key === key);
  const addition = additions.find(item => item.key === key);
  assert.ok(bank && bank.count === count && addition.live === count, key + " baseline mismatch");
  assert.equal(addition.total, 500, key + " expansion mismatch");
  assert.equal(bank.rows.length + addition.rows.length, addition.total, key + " row count mismatch");
  assert.equal(inventory.counts[key], addition.total, key + " inventory mismatch");
  const course = getCourseByKey(key);
  const product = getReleasedUSProduct(key);
  assert.ok(course?.track === track && course.questionBankKey === key && course.productKey === key, key);
  assert.deepEqual(product?.examTypes, [key], key + " missing USD offer or wrong entitlement");

  const notes = read("us-banks/" + key + "/overviews.json");
  assert.equal(bank.modules.length, track === "wastewater-treatment" ? 20 : 15, key);
  assert.deepEqual(Object.keys(notes).sort(), [...bank.modules].sort(), key + " topic notes mismatch");
  const calculations = bank.rows.filter(row => row.isCalc === "yes");
  assert.equal(calculations.length, count - conceptualCount, key);
  for (const row of calculations) {
    const answer = JSON.parse(row.options)[row.correctIndex];
    assert.ok(JSON.parse(row.steps).at(-1).c === answer && row.explanation.includes(answer),
      key + " inconsistent worked answer at " + row.questionNum);
  }
  results.push({ key, baseline: count, conceptsAtBaseline: conceptualCount, calculationsAtBaseline: calculations.length,
    additional: addition.rows.length, inventory: inventory.counts[key],
    modules: bank.modules.length, USD: product.priceUSD / 100 });
  reviewed.push(...bank.rows);

  // Compare staged material separately. It contributes nothing to release counts.
  const draft = "us-banks-v2/" + key + "/";
  const manifest = read(draft + "manifest.json");
  assert.equal(manifest.bankKey, key);
  assert.equal(manifest.status, "validated-local-candidate-not-imported");
  assert.equal(manifest.file, "questions/bank-500.json");
  const config = read(draft + "config.json");
  const source = {
    "conceptual.txt": text(draft + "source/conceptual.txt"),
    "calculations.txt": text(draft + "source/calculations.txt"),
  };
  const contents = text(draft + manifest.file);
  const rows = JSON.parse(contents);
  assert.equal(rawHash(contents), manifest.sha256, key + " draft checksum");
  assert.ok(rows.length === 500 && rows.every(row => row.bankKey === key), key + " draft identity");
  assert.ok(lintSources(config, source).valid && validateBank(config, rows).valid, key + " draft validation");
  assert.ok(JSON.stringify(buildBank(config, source), null, 2) + "\n" === contents, key + " draft rebuild");
  candidates.push(...rows);
}

// Compare all grades without printing any question, answer or explanation text.
function overlap(rows) {
  const stems = new Map();
  const complete = new Set();
  const explanations = new Set();
  for (const row of rows) {
    const stem = normalise(row.question);
    if (!stems.has(stem)) stems.set(stem, []);
    stems.get(stem).push(row.bankKey + "#" + row.questionNum);
    const choices = Array.isArray(row.options) ? row.options : JSON.parse(row.options);
    complete.add(JSON.stringify([stem, choices.map(normalise).sort()]));
    explanations.add(normalise(row.explanation));
  }
  return {
    rows: rows.length,
    distinctStems: stems.size,
    repeatedGroups: [...stems.values()].filter(ids => ids.length > 1).map(ids => ids.sort()),
    repeatedWithSameChoices: rows.length - complete.size,
    distinctExplanations: explanations.size,
  };
}

const review = overlap(reviewed);
// The D/C pump definition has distinct options and consistent explanations.
assert.deepEqual(review.repeatedGroups, [["tx-wastewater-d#148", "tx-wastewater-treatment-c#119"]]);
assert.equal(review.repeatedWithSameChoices, 0);
assert.equal(review.distinctExplanations, reviewed.length);
console.table(results);
console.log("Original packages before expansion", review);
console.log("Expanded entries in inventory snapshot", inventory.asOf, results.reduce((sum, item) => sum + item.inventory, 0));
const { repeatedGroups, ...draft } = overlap(candidates);
console.log("Excluded drafts", { ...draft, repeatedGroups: repeatedGroups.length });
