// Offline rehearsal only. Never resolve a database target or run an apply.
import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { durableJson, loadCorrections as readQuestions, planQuestionCorrections } from "../apply-question-corrections.mjs";
import { loadCorrections as readNotes, planCorrections as planNotes } from "../apply-notes-corrections.mjs";
import { correctionBatch } from "../us-launch/plans.mjs";
import { mapRow } from "../lib/pennsylvaniaRelease.mjs";
import { ROOT, rawHash, validateRows } from "../lib/usStateActivation.mjs";
import { validateBank } from "../lib/usBank.mjs";
import { projectNYWaterNotes, projectNYWaterQuestions } from "../../server/nyGrade/waterCorrections.ts";

safety.assertPreloaded();
const args = process.argv.slice(2);
assert(!args.length || (args.length === 2 && args[0] === "--prepare-rollback" && args[1]),
  "Usage: verify-water-corrections.mjs [--prepare-rollback NEW_PRIVATE_DIRECTORY]");
const path = (...parts) => join(ROOT, "content", ...parts);
const release = JSON.parse(readFileSync(path("us-state-activation-20261210.json")));
const review = "ny-operator-review-2026-12";
const questions = correctionBatch("ny-operator", "original");
const notes = readNotes(path(review, "notes.json"));
assert.equal(questions.length, 32);
assert.equal(notes.length, 11);

const undoQuestions = questions.map(({ expected, set, ...meta }) => ({
  ...meta,
  expected: { ...expected, ...set },
  set: Object.fromEntries(Object.keys(set).map(field => [field, expected[field]])),
  reason: `Rollback only. ${meta.reason}`,
}));
const undoNotes = notes.map(edit => ({
  ...edit, old: edit.new, new: edit.old, reason: `Rollback only. ${edit.reason}`,
}));

// Compare at the same boundary the release scripts use, including options
// stored as JSON strings and auxiliary columns outside the correction plan.
function planRows(rows, edits) {
  const mapped = rows.map(mapRow);
  const byKey = new Map(mapped.map(row => [`${row.bankKey}#${row.questionNum}`, row]));
  for (const { key, after } of planQuestionCorrections(byKey, edits)) {
    Object.assign(byKey.get(key), after, { options: JSON.stringify(after.options) });
  }
  return mapped;
}

const packages = [
  ["ny-water-treatment", 15, 5, 7],
  ["ny-water-distribution", 17, 6, 10],
];
const results = [];
for (const [key, questionEdits, noteEdits, answers] of packages) {
  const inBank = edit => edit.bankKey === key;
  const read = name => readFileSync(path("us-banks", key, name));
  const { files } = release.packages.find(bank => bank.key === key);
  for (const name of ["config.json", "manifest.json", "REVIEW-RESULT.md",
    "source/conceptual.txt", "source/calculations.txt", "questions/bank-250.json"]) {
    assert.equal(rawHash(read(name)), files[name], `Activation pin mismatch for ${key}/${name}`);
  }
  const config = JSON.parse(read("config.json"));
  const rows = JSON.parse(read("questions/bank-250.json"));
  const original = JSON.parse(read("overviews.json"));
  const corrected = projectNYWaterQuestions(key, rows);
  const projected = projectNYWaterNotes(key, original);
  assert.equal(questions.filter(inBank).length, questionEdits);
  assert.equal(notes.filter(inBank).length, noteEdits);
  assert.equal(corrected.filter((r, i) => rows[i].correctAnswer !== r.correctAnswer).length, answers);
  assert(corrected.every((r, i) => r.correctIndex === rows[i].correctIndex));
  validateRows(config, corrected);
  assert(validateBank(config, corrected).valid, `${key} failed bank validation`);

  for (const [from, to, edits] of [[rows, corrected, questions], [corrected, rows, undoQuestions]]) {
    assert(isDeepStrictEqual(planRows(from, edits.filter(inBank)), to.map(mapRow)),
      `${key} question plan mismatch`);
  }
  for (const [from, to, edits] of [[original, projected, notes], [projected, original, undoNotes]]) {
    const plan = planNotes(new Map([[key, from]]), edits.filter(inBank));
    assert(isDeepStrictEqual(plan.get(key), to), `${key} notes plan mismatch`);
  }
  results.push({ key, rows: corrected.length, modules: Object.keys(projected).length,
    questionEdits, noteEdits, changedAnswerTexts: answers });
}

// Optional local files contain the inverse of the reviewed fields only. These
// still require independent dry runs and live preimage checks before any use.
if (args.length) {
  const dir = resolve(args[1]);
  const parent = relative(realpathSync(ROOT), realpathSync(dirname(dir)));
  assert(parent === ".." || parent.startsWith(".." + sep), "Choose a private path outside this checkout");
  mkdirSync(dir, { mode: 0o700 });
  const q = join(dir, "questions.json");
  const n = join(dir, "notes.json");
  durableJson(q, undoQuestions);
  durableJson(n, undoNotes);
  assert(isDeepStrictEqual(readQuestions(q), undoQuestions));
  assert(isDeepStrictEqual(readNotes(n), undoNotes));
}

console.log(JSON.stringify({ mode: "offline", forwardAndReverseVerified: true,
  rollbackFilesPrepared: Boolean(args.length), results }, null, 2));
