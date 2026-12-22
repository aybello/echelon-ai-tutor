import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { compareQuestions } from "../ny-grade/review-state.mjs";
import { loadCorrections, planQuestionCorrections } from "../apply-question-corrections.mjs";
import { prepareBatch, prepareDirectory } from "./prepare-corrections.mjs";
import { loadCorrections as readNotes, planCorrections } from "../apply-notes-corrections.mjs";
import { compareExports } from "./content.mjs";
import { releasePlans, verifyWastewaterPlan } from "./plans.mjs";

const id = e => e.bankKey + "#" + e.questionNum;
const project = (rows, plan) => {
  const updated = new Map(rows);
  for (const p of planQuestionCorrections(rows, plan)) updated.set(p.key, p.after);
  return updated;
};

for (const [family, count, upgradeCount] of [
  ["ny-operator", 32, 2], ["us-reference", 46, 1],
  ["nm-water", 1, 0], ["wpi-wastewater", 9, 9],
]) {
  test(family + " reaches one final state from the original and staged plans and reverses exactly", () => {
    const { forward, undo } = prepareBatch(family, "original");
    assert.equal(forward.length, count);
    const original = new Map(forward.map(e => [id(e), e.expected]));
    const final = project(original, forward);
    assert(isDeepStrictEqual(project(final, undo), original));
    assert.throws(() => project(final, forward), /changed since review/);
    assert.throws(() => project(original, undo), /changed since review/);
    const legacy = family === "wpi-wastewater" ? "question" : family;
    const earlier = loadCorrections(new URL("../../content/" + legacy + "-review-2026-12/corrections.json", import.meta.url))
      .filter(e => original.has(id(e)));
    const staged = new Map(earlier.map(e => [id(e), { ...original.get(id(e)), ...e.set }]));
    assert.equal(staged.size, count);
    if (upgradeCount) {
      const upgrade = prepareBatch(family, "staged");
      assert.equal(upgrade.forward.length, upgradeCount);
      assert(isDeepStrictEqual(project(staged, upgrade.forward), final));
      assert(isDeepStrictEqual(project(final, upgrade.undo), staged));
      assert.throws(() => project(original, upgrade.forward), /changed since review/);
      assert.throws(() => project(staged, forward), /changed since review/);
    } else {
      assert.throws(() => prepareBatch(family, "staged"));
      assert(isDeepStrictEqual(staged, final));
      assert.equal(final.get("nm-water-treatment#18").correctIndex, 2);
    }
    const visible = rows => forward.map(e => ({
      bankKey: e.bankKey, questionNum: e.questionNum, reviewStatus: "approved", ...rows.get(id(e)),
    }));
    assert.equal(compareQuestions(visible(final), forward).status, "corrected");
    assert.equal(compareQuestions(visible(staged), forward).counts.stale, upgradeCount);
    for (const [key, row] of original) {
      const drift = new Map(original);
      drift.set(key, { ...row, steps: [{ l: "new", c: "unreviewed" }] });
      assert.throws(() => project(drift, forward), /changed since review/);
    }
  });
}

test("five worked answers agree with independent unit calculations and all nine use original key positions", () => {
  const expected = new Map([
    [2291, [45 * 86400 / 1000, "m³"]],
    [2525, [(4800 + 2400) * 2.6 / 600, "kg/m²/day"]],
    [2612, [18 * 4200 / 1000 / 0.84 / 1.25, "L/day"]],
    [2294, [(6000 + 3000) * 3 / 600, "kg/m²/day"]],
    [2298, [8000 * 1.5 * 2.4 / 800, "kg/m²/day"]],
  ]);
  for (const edit of verifyWastewaterPlan()) {
    const item = { ...edit.expected, ...edit.set };
    assert.equal(item.correctIndex, edit.expected.correctIndex);
    if (!expected.has(edit.questionNum)) {
      assert.equal(item.steps, null);
      continue;
    }
    const [answer, units] = expected.get(edit.questionNum);
    const key = item.options[item.correctIndex];
    assert.equal(item.steps.at(-1).c, key);
    assert.equal(key.split(" ")[1], units);
    assert(Math.abs(Number(key.split(" ")[0].replaceAll(",", "")) - answer) < 1e-8);
    expected.delete(edit.questionNum);
  }
  assert.equal(expected.size, 0);
});

test("offline output is private, exclusive and restricted to reviewed batches", () => {
  const dir = mkdtempSync(join(tmpdir(), "correction-check-"));
  try {
    const args = { family: "wpi-wastewater", baseline: "staged", out: join(dir, "pair") };
    assert.throws(() => prepareDirectory({ ...args, family: "question" }));
    assert.throws(() => prepareDirectory({ ...args, baseline: "unknown" }));
    assert.throws(() => prepareDirectory({ ...args, out: "./inside-checkout" }), /outside/);
    assert.equal(prepareDirectory(args), 9);
    assert.equal(statSync(args.out).mode & 0o077, 0);
    for (const name of ["undo.json", "forward.json"]) {
      const path = join(args.out, name);
      assert.equal(statSync(path).mode & 0o077, 0);
      assert.equal(loadCorrections(path).length, 9);
    }
    assert.throws(() => prepareDirectory(args), /EEXIST/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("the private report identifies a complete earlier batch but holds partial or stale rows", () => {
  const plans = releasePlans();
  const rows = plans.flatMap(({ edits, upgrades }) => edits.map(e => ({
    bankKey: e.bankKey, questionNum: e.questionNum, reviewStatus: "approved",
    ...(upgrades.find(u => id(u) === id(e))?.expected ?? { ...e.expected, ...e.set }),
  })));
  const documents = new Map(["ny-water-treatment", "ny-water-distribution"].map(key => [
    key, JSON.parse(readFileSync("content/us-banks/" + key + "/overviews.json")),
  ]));
  const notes = readNotes("content/ny-operator-review-2026-12/notes.json");
  const exportNotes = map => [...map].map(([bankKey, overviewsJson]) => ({ bankKey, overviewsJson }));
  const final = exportNotes(planCorrections(documents, notes));
  const report = compareExports(rows, final);
  assert(!report.matched);
  assert.equal(report.checks["ny-operator"].status, "staged");
  assert.equal(report.checks["ny-operator"].counts.staged, 2);
  assert.equal(report.checks["us-reference"].counts.staged, 1);
  assert.equal(report.checks["nm-water"].status, "corrected");
  assert.match(report.action, /staged/);
  assert.match(compareExports(rows, exportNotes(documents)).action, /conflicting/);
  const first = plans.find(p => p.family === "ny-operator").upgrades[0];
  const row = rows.find(r => id(r) === id(first));
  Object.assign(row, first.set);
  assert.match(compareExports(rows, final).action, /conflicting/);
  row.steps = "invalid";
  assert.equal(compareExports(rows, final).checks["ny-operator"].status, "blocked");
});

test("NM draft checks lesser included duties separately from the pinned release", () => {
  const bank = "nm-water-treatment";
  // This mode rebuilds all staged outputs in memory and checks hashes and review text.
  execFileSync(process.execPath, [
    "--require", "./scripts/test-safety.cjs", "scripts/us-bank.mjs", "check", bank, "--staged",
  ], { stdio: "pipe" });
  const read = file => JSON.parse(readFileSync("content/us-banks-v2/" + bank + "/" + file));
  const manifest = read("manifest.json");
  assert.equal(manifest.status, "validated-local-candidate-not-imported");
  assert.equal(manifest.numberRange.status, "proposed-not-reserved-in-production");
  const rows = read("questions/bank-500.json");
  assert.equal(rows.length, 500);
  assert(rows.every(row => row.reviewStatus === "unreviewed"));
  const rules = rows.filter(row => /\bWS3\b/.test(row.question) && /\bDS2\b/.test(row.question));
  assert.deepEqual(rules.map(row => row.questionNum), [18, 29]);
  for (const row of rules) {
    assert.equal(row.sourceUrl, "https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.14");
    assert.match(row.explanation, /20\.7\.4\.14/);
    assert.equal(row.options[row.correctIndex], row.correctAnswer);
  }
  assert.match(rules[0].correctAnswer, /^Both the WS2 and DS2 assignments$/);
  assert.match(rules[1].correctAnswer, /^Only the WS3 operator’s certificate$/);
  // The release correction must never apply to the differently ordered draft.
  const { forward } = prepareBatch("nm-water", "original");
  assert.throws(() => project(new Map([[id(rules[0]), rules[0]]]), forward), /changed since review/);
});
