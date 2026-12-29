import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compareInventory, sourceCatalogue } from "./catalogue.mjs";
import { compareQuizInventory, deployedChecksPass } from "./check.mjs";

safety.assertPreloaded();

const treatment = {
  courseKey: "us-ww-treatment",
  totalQuestions: 572,
  calculationQuestions: 148,
  conceptualCards: 424,
  mockQuestions: 100,
};
const collection = {
  courseKey: "us-ww-collection",
  totalQuestions: 617,
  calculationQuestions: 129,
  conceptualCards: 488,
  mockQuestions: 100,
};

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "quiz-inventory-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = course => join(directory, course.courseKey + ".json");
  const write = (course, overrides = {}) =>
    writeFileSync(
      file(course),
      JSON.stringify({
        result: { data: { json: { ...course, ...overrides } } },
      })
    );
  const catalogue = sourceCatalogue();
  const counts = new Map(
    [...catalogue.products].map(([key, p]) => [key, p.expected])
  );
  const report = () => ({
    sourceAndTimeMatch: true,
    inventory: compareInventory(catalogue, counts),
    quizInventory: compareQuizInventory(directory, catalogue),
  });
  return { file, write, report, counts };
}

test("a complete US catalogue cannot clear two empty learner quizzes", t => {
  const { write, report, counts } = fixture(t);
  for (const course of [treatment, collection]) {
    write(course, {
      totalQuestions: 0,
      calculationQuestions: 0,
      conceptualCards: 0,
    });
  }
  const empty = report();
  assert.equal(empty.inventory.listed, 200);
  assert.deepEqual(empty.inventory.affectedSelections, []);
  assert.equal(empty.quizInventory.affectedSelections.length, 35);
  assert.equal(deployedChecksPass(empty), false);
  write(treatment);
  assert.deepEqual(
    report().quizInventory.mismatches.map(m => m.key),
    [collection.courseKey]
  );
  assert.equal(deployedChecksPass(report()), false);
  write(collection);
  assert.equal(deployedChecksPass(report()), true);
  assert.equal(
    deployedChecksPass({ ...report(), sourceAndTimeMatch: false }),
    false
  );
  counts.delete(treatment.courseKey);
  assert.equal(deployedChecksPass(report()), false);
});

test("drift in each learner count holds even with a valid product listing", t => {
  const { write, report } = fixture(t);
  write(collection);
  for (const field of [
    "totalQuestions",
    "calculationQuestions",
    "conceptualCards",
    "mockQuestions",
  ]) {
    write(treatment, { [field]: treatment[field] + 1 });
    const result = report();
    assert.equal(deployedChecksPass(result), false);
    assert.deepEqual(result.quizInventory.mismatches, [
      { key: treatment.courseKey, fields: [field] },
    ]);
  }
});

test("missing, stale, wrong-course or malformed captures cannot be verified", t => {
  const { write, file, report } = fixture(t);
  write(treatment);
  assert.throws(report, { code: "ENOENT" });
  write(collection);
  utimesSync(file(collection), 1, 1);
  assert.throws(report);
  write(collection, { courseKey: treatment.courseKey });
  assert.throws(report);
  for (const value of [
    null,
    "617",
    -1,
    0.1,
    Number.MAX_SAFE_INTEGER + 1,
    undefined,
  ]) {
    write(collection, { totalQuestions: value });
    assert.throws(report);
  }
  for (const invalid of [
    "{",
    "[]",
    "{}",
    JSON.stringify({
      error: {},
      result: { data: { json: collection } },
    }),
  ]) {
    writeFileSync(file(collection), invalid);
    assert.throws(report);
  }
});
