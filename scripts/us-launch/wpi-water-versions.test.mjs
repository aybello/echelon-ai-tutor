import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { compareWaterVersions } from "./wpi-water-versions.mjs";

safety.assertPreloaded();
const file = new URL("../../content/question-review-2026-12/corrections.json", import.meta.url);
const edits = JSON.parse(readFileSync(file)).filter(edit => /^wpi-class[23]-water(-dist)?$/.test(edit.bankKey));
function fixture(proposed = true) {
  return edits.map(({ bankKey, questionNum, expected, set }) => ({
    bankKey, questionNum, ...expected, ...(proposed ? set : {}), steps: null, topic: null, tip: null, isCalc: "no",
  }));
}
const compare = rows => compareWaterVersions(rows.map(row => JSON.stringify(row)));

test("compares the 31 exact water versions, including 29 key corrections, in parsed and SQL form", async () => {
  assert.equal(edits.filter(e => "correctIndex" in e.set && e.set.correctIndex !== e.expected.correctIndex).length, 29);
  assert.equal((await compare(fixture())).allProposed, true);
  const sql = fixture().map(row => ({ ...row, options: JSON.stringify(row.options), steps: "[]" }));
  assert.equal((await compare([{ bankKey: "unrelated", questionNum: 1 }, ...sql])).allProposed, true);
  const originals = await compare(fixture(false));
  assert.equal(originals.original, 31);
  assert.equal(originals.allProposed, false);
});

test("detects a single original spill item even when every other version matches", async () => {
  const rows = fixture();
  const n = rows.findIndex(q => q.bankKey === "wpi-class3-water" && q.questionNum === 2572);
  assert.ok(n >= 0);
  rows[n] = fixture(false)[n];
  const result = await compare(rows);
  assert.equal(result.original, 1);
  assert.equal(result.proposed, 30);
  assert.equal(result.allProposed, false);
});

test("rejects conflicting learning material, missing records and duplicate positions", async () => {
  const rows = fixture();
  for (const changes of [
    { question: "other" }, { options: [...rows[0].options].reverse() },
    { correctIndex: (rows[0].correctIndex + 1) % 4 }, { explanation: "other" },
    { steps: [{ l: "Step", c: "New" }] }, { tip: "Extra information" }, { isCalc: true },
  ]) {
    const result = await compare([{ ...rows[0], ...changes }, ...rows.slice(1)]);
    assert.equal(result.other, 1);
    assert.equal(result.allProposed, false);
  }
  assert.equal((await compare(rows.slice(1))).missing, 1);
  const duplicate = await compare([...rows, rows[0]]);
  assert.equal(duplicate.duplicates, 1);
  assert.equal(duplicate.allProposed, false);
});

test("fails closed on malformed input and returns only aggregate counts", async () => {
  const rows = fixture();
  const lines = ["{private", "null", ...rows.map(row => JSON.stringify(row))];
  const result = await compareWaterVersions(lines);
  assert.deepEqual(result, {
    expected: 31, proposed: 31, original: 0, other: 0, missing: 0,
    duplicates: 0, malformed: 2, allProposed: false,
  });
  for (const changes of [{ steps: "{" }, { options: "{" }, { isCalc: null }, { steps: undefined }]) {
    assert.equal((await compare([{ ...rows[0], ...changes }])).malformed, 1);
  }
});

test("requires a nullable text topic on each target without comparing unpinned labels", async () => {
  const rows = fixture();
  assert.equal((await compare(rows.map(row => ({ ...row, topic: "Module" })))).allProposed, true);
  for (const topic of [undefined, false, 0, {}, []]) {
    const result = await compare([{ ...rows[0], topic }, ...rows.slice(1)]);
    assert.equal(result.allProposed, false);
    assert.equal(result.malformed, 1);
    assert.equal(result.proposed, 30);
  }
});

test("only accepts visible review states when an export supplies status", async () => {
  for (const reviewStatus of ["unreviewed", "approved"]) {
    const result = await compare(fixture().map(row => ({ ...row, reviewStatus })));
    assert.equal(result.allProposed, true);
  }
  for (const reviewStatus of ["in_review", "rejected", "draft", null]) {
    const rows = fixture();
    rows[0].reviewStatus = reviewStatus;
    const result = await compare(rows);
    assert.equal(result.allProposed, false);
    assert.equal(result.proposed, 30);
  }
});
