// Offline only. Prove both directions using the same shape as the SQL planner.
import safety from "./test-safety.cjs";
import assert from "node:assert/strict";
import { readFileSync, realpathSync, mkdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { durableJson, loadCorrections, planQuestionCorrections, reviewedShape } from "./apply-question-corrections.mjs";
import { ROOT, rawHash, validateRows } from "./lib/usStateActivation.mjs";
import { mapRow } from "./lib/pennsylvaniaRelease.mjs";
import { correctionBatch } from "./us-launch/plans.mjs";
import { compareQuestions } from "./ny-grade/review-state.mjs";

safety.assertPreloaded();
const args = process.argv.slice(2);
assert(!args.length || (args.length === 2 && args[0] === "--prepare-rollback" && args[1]),
  "Use --prepare-rollback NEW_PRIVATE_DIRECTORY or no arguments");
const content = join(ROOT, "content");
const plan = join(content, "us-reference-review-2026-12", "corrections.json");
assert.equal(rawHash(readFileSync(plan)), "ec0fa368d9544f2fe0a3b7e0f8370616cc26bd1c1692de4a64f33253f2333ec2");
const edits = correctionBatch("us-reference", "original");
const undo = edits.map(({expected, set, ...meta}) => ({
  ...meta, expected: { ...expected, ...set },
  set: Object.fromEntries(Object.keys(set).map(k => [k, expected[k]])),
  reason: "Rollback only. " + meta.reason,
}));
const release = JSON.parse(readFileSync(join(content, "us-state-activation-20261210.json")));
const originals = [];
for (const [key, count] of [["abc-water-treatment", 25], ["abc-water-distribution", 21]]) {
  const { files } = release.packages.find(p => p.key === key);
  const read = name => readFileSync(join(content, "us-banks", key, name));
  for (const [name, hash] of Object.entries(files)) assert.equal(rawHash(read(name)), hash, key + "/" + name);
  const rows = JSON.parse(read("questions/bank-250.json"));
  validateRows(JSON.parse(read("config.json")), rows);
  assert.equal(edits.filter(e => e.bankKey === key).length, count);
  originals.push(...rows.map(row => ({ ...mapRow(row), reviewStatus: row.reviewStatus })));
}
assert.equal(edits.length, 46);
assert.equal(edits.filter(e => e.set.options).length, 2);
assert.equal(edits.filter(e => e.set.steps).length, 43);
assert(edits.every(e => !("correctIndex" in e.set) && "steps" in e.expected));
function project(rows, plan) {
  const copy = structuredClone(rows);
  const live = new Map(copy.map(row => [row.bankKey + "#" + row.questionNum, row]));
  for (const { key, after } of planQuestionCorrections(live, plan)) {
    const row = live.get(key);
    assert.equal(row.correctIndex, after.correctIndex);
    assert.equal(new Set(after.options).size, 4);
    assert.equal(after.options.length, 4);
    Object.assign(row, after, {
      options: JSON.stringify(after.options),
      steps: after.steps === null ? null : JSON.stringify(after.steps),
    });
  }
  return copy;
}
const revised = project(originals, edits);
assert.equal(compareQuestions(originals, edits).status, "pending");
assert.equal(compareQuestions(revised, edits).status, "corrected");
assert.deepEqual(project(revised, undo), originals);
const flow = reviewedShape(revised[250 + 208 - 1], true);
assert.equal(flow.options[flow.correctIndex], Math.round(0.785 * (8 / 12) ** 2 * 3 * 7.48 * 60) + " gpm");
assert.equal(new Set(revised.map(row => row.question.trim().toLowerCase())).size, 500);
const drift = structuredClone(originals);
drift[138].question += " changed";
assert.throws(() => project(drift, edits), /changed since review/);
assert.equal(compareQuestions(drift, edits).status, "blocked");
if (args.length) {
  const out = resolve(args[1]);
  const parent = relative(realpathSync(ROOT), realpathSync(dirname(out)));
  assert(parent === ".." || parent.startsWith(".." + sep), "Choose a directory outside the repository");
  mkdirSync(out, { mode: 0o700 });
  const target = join(out, "undo.json");
  durableJson(target, undo);
  assert.deepEqual(loadCorrections(target), undo);
}
console.log("Verified 500 source rows, 46 corrections, answer positions, flow calculation, drift rejection and exact rollback.");
