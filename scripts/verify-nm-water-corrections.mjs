// Run offline with node --require ./scripts/test-safety.cjs scripts/verify-nm-water-corrections.mjs.
// No connection, release rebuild or apply. Optional rollback output must be private.
import safety from "./test-safety.cjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { durableJson, loadCorrections, planQuestionCorrections } from "./apply-question-corrections.mjs";
import { mapRow } from "./lib/pennsylvaniaRelease.mjs";
import { validateBank } from "./lib/usBank.mjs";
import { ROOT, rawHash, validateRows } from "./lib/usStateActivation.mjs";

safety.assertPreloaded();
const args = process.argv.slice(2);
assert(!args.length || (args.length === 2 && args[0] === "--prepare-rollback" && args[1]),
  "Use --prepare-rollback NEW_PRIVATE_DIRECTORY or no arguments");
const bank = "nm-water-treatment";
const key = bank + "#18";
const content = join(ROOT, "content");
const read = name => readFileSync(join(content, "us-banks", bank, name));
const release = JSON.parse(readFileSync(join(content, "us-state-activation-20261210.json")));
const { files } = release.packages.find(p => p.key === bank);
for (const [name, hash] of Object.entries(files)) assert.equal(rawHash(read(name)), hash, name);
const config = JSON.parse(read("config.json"));
const source = JSON.parse(read("questions/bank-250.json"));
assert.equal(source[17].itemId, "NM-WT-018");
const file = join(content, "nm-water-review-2026-12", "corrections.json");
assert.equal(rawHash(readFileSync(file)), "2356c4a6f9c5b87f4f9ea73034433bce85b07bea3afc8e39480e0b9b3a221e39");
const edits = loadCorrections(file);
assert.equal(edits.length, 1);
const [{ expected, set, ...meta }] = edits;
assert.equal(meta.bankKey, bank);
assert.equal(meta.questionNum, 18);
assert.equal(expected.correctIndex, 0);
assert.equal(expected.steps, null);
assert.deepEqual(Object.keys(set).sort(), ["correctIndex", "explanation"]);
assert.equal(set.correctIndex, 2);
assert.equal(expected.options[set.correctIndex], "WS2 is covered; DS2 is also covered");
assert.match(set.explanation, /20\.7\.4\.14\(E\) NMAC/);
const undo = [{
  ...meta, expected: { ...expected, ...set },
  set: { correctIndex: expected.correctIndex, explanation: expected.explanation },
  reason: "Rollback only. Restores the prior incorrect answer for NM-WT-018.",
}];

// Check the authored form and the exact serialized fields used by the planner.
const projected = structuredClone(source);
Object.assign(projected[17], set, { correctAnswer: expected.options[set.correctIndex] });
for (const rows of [source, projected]) {
  validateRows(config, rows);
  assert.deepEqual(validateBank(config, rows).errors, []);
}
function project(rows, plan) {
  const copy = structuredClone(rows);
  const target = copy[17];
  assert(["approved", "unreviewed"].includes(target.reviewStatus), "Missing or withheld status");
  const [change] = planQuestionCorrections(new Map([[key, target]]), plan);
  assert.equal(change.key, key);
  assert.equal(change.guardSteps, true);
  assert.equal(change.setSteps, false);
  Object.assign(target, { correctIndex: change.after.correctIndex, explanation: change.after.explanation });
  return copy;
}
const mapped = rows => rows.map(q => ({ ...mapRow(q), reviewStatus: q.reviewStatus }));
const before = mapped(source);
const after = project(before, edits);
assert.deepEqual(after, mapped(projected));
assert.deepEqual(project(after, undo), before);
assert.throws(() => project(after, edits), /changed since review/);
assert.throws(() => project(before, undo), /changed since review/);
for (const change of [{ correctIndex: 1 }, { explanation: "Changed" }, { steps: "[]" }, { options: "[]" }]) {
  const stale = before.slice();
  stale[17] = { ...before[17], ...change };
  assert.throws(() => project(stale, edits), /changed since review/);
}
if (args.length) {
  const out = resolve(args[1]);
  const parent = relative(realpathSync(ROOT), realpathSync(dirname(out)));
  assert(parent === ".." || parent.startsWith(".." + sep), "Choose a directory outside the checkout");
  mkdirSync(out, { mode: 0o700 });
  const target = join(out, "undo.json");
  durableJson(target, undo);
  assert.deepEqual(loadCorrections(target), undo);
}
console.log("Offline NM-WT-018 check passed. Verified all 250 rows, answer C, drift rejection and exact rollback.");
