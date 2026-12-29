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

// U.S. learner responses use course keys, including the four collection
// aliases. These counts are independent of the commercial snapshot.
const shared = [
  ["wpi-class1-wastewater", 953, 178, 100],
  ["wpi-class1-water-coll", 970, 188, 100],
  ["wpi-class2-wastewater", 960, 180, 100],
  ["wpi-class2-water-coll", 734, 132, 100],
  ["wpi-class2-water", 942, 170, 100],
  ["wpi-class2-water-dist", 931, 179, 100],
  ["wpi-class3-wastewater", 931, 191, 100],
  ["wpi-class3-water-coll", 773, 101, 100],
  ["wpi-class3-water", 927, 201, 100],
  ["wpi-class3-water-dist", 930, 143, 100],
  ["wpi-class4-wastewater", 1072, 197, 110],
  ["wpi-class4-water-coll", 701, 104, 100],
  ["wpi-class4-water", 940, 137, 100],
  ["wpi-class4-water-dist", 909, 117, 100],
].map(([courseKey, totalQuestions, calculationQuestions, mockQuestions]) => ({
  courseKey,
  totalQuestions,
  calculationQuestions,
  conceptualCards: totalQuestions - calculationQuestions,
  mockQuestions,
}));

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
  for (const course of shared) write(course);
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

test("a commercial count cannot clear a short US practice set on a shared course", t => {
  const { write, report, counts } = fixture(t);
  write(treatment);
  write(collection);
  const course = shared.find(c => c.courseKey === "wpi-class4-water-coll");
  assert.equal(counts.get(course.courseKey), 1000);
  assert.equal(deployedChecksPass(report()), true);
  write(course, { totalQuestions: 499, conceptualCards: 395 });
  const short = report();
  assert.deepEqual(short.inventory.affectedSelections, []);
  assert.equal(deployedChecksPass(short), false);
  assert(short.quizInventory.affectedSelections.length > 0);
  assert.deepEqual(short.quizInventory.belowPracticeTarget, [
    { key: course.courseKey, actual: 499, shortfall: 1 },
  ]);
  write(course, { totalQuestions: 1000, conceptualCards: 896 });
  const raw = report();
  assert.equal(deployedChecksPass(raw), false);
  assert.deepEqual(raw.quizInventory.belowPracticeTarget, []);
  assert.deepEqual(raw.quizInventory.mismatches, [
    { key: course.courseKey, fields: ["totalQuestions", "conceptualCards"] },
  ]);
  write(course, { courseKey: "wpi-class4-wastewater-coll" });
  assert.throws(report);
});

test("all fourteen fresh shared responses must match the reviewed US split and default mocks", t => {
  const { write, report, file } = fixture(t);
  write(treatment);
  write(collection);
  assert.equal(shared.length, 14);
  for (const course of shared) {
    write(course, {
      calculationQuestions: course.calculationQuestions + 1,
      conceptualCards: course.conceptualCards - 1,
      mockQuestions: course.mockQuestions - 1,
    });
    const result = report();
    assert.equal(deployedChecksPass(result), false);
    assert.deepEqual(result.quizInventory.mismatches, [{
      key: course.courseKey,
      fields: ["calculationQuestions", "mockQuestions", "conceptualCards"],
    }]);
    write(course);
  }
  const course = shared[0];
  utimesSync(file(course), 1, 1);
  assert.throws(report);
  write(course, { totalQuestions: "953" });
  assert.throws(report);
  rmSync(file(course));
  assert.throws(report, { code: "ENOENT" });
});
