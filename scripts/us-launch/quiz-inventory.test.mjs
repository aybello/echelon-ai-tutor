import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compareInventory, sourceCatalogue } from "./catalogue.mjs";
import { compareDeploymentHealth, compareQuizInventory, deployedChecksPass } from "./check.mjs";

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

// The default pool retains Canadian content. The water treatment calculation
// counts in Classes II and III also differ from the U.S. practice pools.
const canadian = shared.map(course => {
  const totalQuestions = course.courseKey === "wpi-class4-wastewater" ? 1107 : 1000;
  const calculationQuestions = {
    "wpi-class2-water": 173,
    "wpi-class3-water": 203,
  }[course.courseKey] ?? course.calculationQuestions;
  return {
    ...course,
    totalQuestions,
    calculationQuestions,
    conceptualCards: totalQuestions - calculationQuestions,
  };
});

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "quiz-inventory-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = (course, prefix = "") =>
    join(directory, prefix + course.courseKey + ".json");
  const write = (course, overrides = {}, prefix = "") =>
    writeFileSync(
      file(course, prefix),
      JSON.stringify({
        result: { data: { json: { ...course, ...overrides } } },
      })
    );
  for (const course of shared) write(course);
  const writeCanadian = (course, overrides) => write(course, overrides, "ca-");
  for (const course of canadian) writeCanadian(course);
  const catalogue = sourceCatalogue();
  const counts = new Map(
    [...catalogue.products].map(([key, p]) => [key, p.expected])
  );
  const commit = "a".repeat(40);
  const writeHealth = (prefix, overrides = {}) => {
    writeFileSync(join(directory, prefix + "health.json"), JSON.stringify({
      status: "ok", releaseKind: "git-commit", release: commit,
      ts: new Date().toISOString(), ...overrides,
    }));
  };
  writeHealth("");
  writeHealth("ca-");
  const report = () => ({
    ...compareDeploymentHealth(directory, "b".repeat(64), commit),
    inventory: compareInventory(catalogue, counts),
    quizInventory: compareQuizInventory(directory, catalogue),
    canadianQuizInventory: compareQuizInventory(directory, catalogue, "CA"),
  });
  return { file, write, writeCanadian, writeHealth, report, counts, catalogue };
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

test("a complete catalogue still holds unexpected offers without exposing unknown keys", t => {
  const { write, report, counts } = fixture(t);
  write(treatment);
  write(collection);
  // Canadian-only offerings can appear on the same endpoint.
  counts.set("oit", 500);
  counts.set("class1-ww", 100); // different storage key
  assert.equal(deployedChecksPass(report()), true);
  for (const key of [
    "fl-wastewater-treatment", // retired but previous buyers can still study
    "us-path-tx-water", // bundle held out of checkout
    "electrician-309a", // non-commercial course
    "unrecognized-private-value",
  ]) {
    counts.set(key, 500);
    const result = report();
    assert.equal(deployedChecksPass(result), false, key);
    assert.equal(result.inventory.unexpectedOffers, 1);
    assert.equal(JSON.stringify(result.inventory).includes(key), false);
    counts.delete(key);
  }
  counts.set("class1-ww", 99);
  assert.equal(deployedChecksPass(report()), false);
});

for (const course of [treatment, collection]) {
  test(`a shared source cannot redefine the reviewed ${course.courseKey} total`, t => {
    const { catalogue, counts, write, report } = fixture(t);
    write(treatment);
    write(collection);
    assert.equal(deployedChecksPass(report()), true);

    // A missing non-calculation question can reduce the source catalogue,
    // commercial inventory and learner counters together.
    const key = course.courseKey;
    const totalQuestions = course.totalQuestions - 1;
    catalogue.summary.wastewaterInventory[key] = totalQuestions;
    catalogue.products.get(key).expected = totalQuestions;
    counts.set(key, totalQuestions);
    write(course, { totalQuestions, conceptualCards: course.conceptualCards - 1 });
    assert.throws(report, /reviewed wastewater inventory/);
  });
}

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

test("a green US result cannot clear a filtered or unverified Canadian pool", t => {
  const { write, writeCanadian, report } = fixture(t);
  write(treatment);
  write(collection);
  const good = report();
  assert.equal(deployedChecksPass(good), true);
  assert.equal(deployedChecksPass({ ...good, canadianSourceAndTimeMatch: false }), false);
  assert.equal(deployedChecksPass({ ...good, canadianQuizInventory: undefined }), false);
  assert.equal(good.canadianQuizInventory.checked, 14);
  assert.equal(deployedChecksPass({
    ...good, canadianQuizInventory: { ...good.canadianQuizInventory, checked: 13 },
  }), false);
  for (const course of shared) {
    writeCanadian(course);
    const filtered = report();
    assert.equal(deployedChecksPass(filtered), false);
    assert.deepEqual(filtered.quizInventory.mismatches, []);
    assert.deepEqual(filtered.inventory.affectedSelections, []);
    assert.deepEqual(filtered.canadianQuizInventory.mismatches.map(m => m.key), [course.courseKey]);
    writeCanadian(canadian.find(c => c.courseKey === course.courseKey));
  }
});

test("Canadian quiz evidence must be complete, fresh and for the public course key", t => {
  const { write, writeCanadian, report, file } = fixture(t);
  write(treatment);
  write(collection);
  const course = canadian.find(c => c.courseKey === "wpi-class2-water");
  writeCanadian(course, { calculationQuestions: 170, conceptualCards: 830, mockQuestions: 99 });
  const wrong = report();
  assert.equal(deployedChecksPass(wrong), false);
  assert.deepEqual(wrong.canadianQuizInventory.mismatches, [{
    key: course.courseKey,
    fields: ["calculationQuestions", "mockQuestions", "conceptualCards"],
  }]);
  const alias = canadian.find(c => c.courseKey === "wpi-class4-water-coll");
  writeCanadian(alias, { courseKey: "wpi-class4-wastewater-coll" });
  assert.throws(report);
  writeCanadian(alias);
  const path = file(alias, "ca-");
  utimesSync(path, 1, 1);
  assert.throws(report);
  writeFileSync(path, JSON.stringify({ error: {}, result: { data: { json: alias } } }));
  assert.throws(report);
  rmSync(path);
  assert.throws(report);
});

test("both hosts must serve the same recent release", t => {
  const { write, writeHealth, report } = fixture(t);
  write(treatment);
  write(collection);
  assert.equal(deployedChecksPass(report()), true);
  for (const overrides of [
    { release: "c".repeat(40) },
    { releaseKind: "source-sha256", release: "b".repeat(64) },
    { ts: new Date(Date.now() - 16 * 60000).toISOString() },
    { status: "error" },
  ]) {
    writeHealth("ca-", overrides);
    const result = report();
    assert.equal(result.sourceAndTimeMatch, true);
    assert.equal(result.canadianSourceAndTimeMatch, false);
    assert.equal(deployedChecksPass(result), false);
  }
  const archive = { releaseKind: "source-sha256", release: "b".repeat(64) };
  writeHealth("", archive);
  writeHealth("ca-", archive);
  assert.equal(deployedChecksPass(report()), true);
});

test("a health response reporting an error cannot verify either host", t => {
  const { write, writeHealth, report } = fixture(t);
  write(treatment);
  write(collection);
  for (const prefix of ["", "ca-"]) {
    writeHealth(prefix, { error: "unavailable" });
    const result = report();
    assert.equal(prefix ? result.canadianSourceAndTimeMatch : result.sourceAndTimeMatch, false);
    assert.equal(deployedChecksPass(result), false);
    writeHealth(prefix, { capabilities: ["synthetic-feature-v1"] });
    assert.equal(deployedChecksPass(report()), true);
  }
});
