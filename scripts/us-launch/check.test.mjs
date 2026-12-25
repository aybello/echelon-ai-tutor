import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  loadCorrections as readNotes,
  planCorrections,
} from "../apply-notes-corrections.mjs";
import { releasePlans } from "./plans.mjs";
import { compareInventory, sourceCatalogue } from "./catalogue.mjs";
import { compareExports, readOnlyRequest } from "./content.mjs";
import { healthMatches } from "./check.mjs";
import {
  auditSnapshot,
  releaseSelectors,
  requireActiveTarget,
} from "./private-audit.mjs";

safety.assertPreloaded();

test("catalogue covers the full selection and the Missouri change on both sides of midnight", t => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T05:59:59Z"),
  });
  const before = sourceCatalogue();
  assert.equal(before.summary.links, 314);
  assert.deepEqual(before.summary.currencies, { usd: 155, cad: 0 });
  assert.equal(before.summary.distinctMockLinks, 310);
  assert.equal(before.summary.missouriGradeLinks, 0);
  assert.equal(before.summary.optionalExtended, 73);
  t.mock.timers.tick(1000);
  const after = sourceCatalogue();
  assert.equal(after.summary.links, 325);
  assert.equal(after.summary.distinctMockLinks, 321);
  assert.deepEqual(after.summary.currencies, { usd: 155, cad: 0 });
  assert.equal(after.summary.missouriGradeLinks, 11);
  assert.equal(after.summary.stateSubjects, 200);
  assert.equal(after.summary.editions, 35);
  assert.equal(after.summary.optionalExtended, 73);
});

test("every shared WPI placement shows the US tier for its class", () => {
  const { rows } = sourceCatalogue();
  const shared = rows.flatMap(row =>
    row.products.filter(p => p.key.startsWith("wpi-"))
  );
  assert.equal(new Set(shared.map(p => p.key)).size, 14);
  const prices = ["US$79", "US$129", "US$179", "US$229"];
  for (const { key, price } of shared) {
    const grade = /^wpi-class([1-4])-/.exec(key)?.[1];
    assert(grade, key);
    assert.equal(price, prices[Number(grade) - 1], key);
  }
});

test("a listed selection can hide a missing grade, a short mock pool or count drift", () => {
  const catalogue = sourceCatalogue();
  const inventory = new Map(
    [...catalogue.products.values()].map(p => [p.key, p.expected])
  );
  assert.deepEqual(
    compareInventory(catalogue, inventory).affectedSelections,
    []
  );
  inventory.delete("tx-wastewater-a");
  inventory.set("nm-water-treatment", 119);
  inventory.set("us-ww-treatment", inventory.get("us-ww-treatment") + 1);
  const report = compareInventory(catalogue, inventory);
  assert.equal(report.listed, 200);
  assert.deepEqual(report.missing, ["tx-wastewater-a"]);
  assert.deepEqual(report.insufficient, [
    { key: "nm-water-treatment", minimum: 120, actual: 119 },
  ]);
  assert.equal(report.countDrift[0].key, "us-ww-treatment");
  assert(report.affectedSelections.includes("TX/wastewater-treatment"));
  assert(report.affectedSelections.includes("NY/wastewater-treatment"));
  inventory.delete("us-ww-treatment");
  inventory.delete("us-ww-collection");
  assert.equal(compareInventory(catalogue, inventory).listed, 165);
});

test("counts each short practice bank once even when every selection has a full mock", t => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T05:59:59.999Z"),
  });
  const catalogue = sourceCatalogue();
  const counts = new Map([...catalogue.products.values()].map(p => [p.key, p.expected]));
  const original = [
    ["us-texas-class-d-water", 120],
    ["us-class1-water", 200],
    ["us-class1-water-dist", 198],
    ["pa-wastewater-treatment-part1-general", 122],
  ];
  for (const [key, count] of original) counts.set(key, count);
  const report = compareInventory(catalogue, counts);
  assert.equal(report.listed, 200);
  assert.deepEqual(report.insufficient, []);
  assert.equal(report.practiceShortfall, 360);
  assert.deepEqual(
    new Map(report.belowPracticeTarget.map(p => [p.key, p.shortfall])),
    new Map(original.map(([key, count]) => [key, 250 - count]))
  );
  assert(report.affectedSelections.includes("TX/water-treatment"));
  assert(report.affectedSelections.includes("PA/wastewater-treatment"));
  assert.equal(report.affectedSelections.length, 47);
  assert(!report.affectedSelections.includes("MO/water-treatment"));

  // Missouri adds the shared Class I treatment bank for Drinking Water D.
  // One more selection depends on it, but the same 50 additions cover it.
  t.mock.timers.tick(1);
  const january = sourceCatalogue();
  const after = compareInventory(january, counts);
  assert.deepEqual(after.affectedSelections.slice().sort(),
    [...report.affectedSelections, "MO/water-treatment"].sort());
  assert.equal(after.practiceShortfall, 360);

  for (const [key] of original) counts.set(key, 250);
  assert.deepEqual(compareInventory(january, counts).affectedSelections, []);
  const complete = compareInventory(catalogue, counts);
  assert.equal(complete.practiceShortfall, 0);
  assert.deepEqual(complete.affectedSelections, []);
  counts.set("us-class1-water", 251);
  assert.deepEqual(compareInventory(catalogue, counts).countDrift, [
    { key: "us-class1-water", actual: 251, expected: 250 },
  ]);
});

test("deployment identity requires a recent healthy response with the matching source digest", () => {
  const now = Date.parse("2027-02-01T00:00:00Z");
  const digest = "a".repeat(64);
  const health = {
    release: digest,
    releaseKind: "source-sha256",
    status: "ok",
    ts: new Date(now).toISOString(),
  };
  assert(healthMatches(health, digest, now));
  const git = { ...health, releaseKind: "git-commit", release: "c".repeat(40) };
  assert(healthMatches(git, digest, now, git.release));
  assert(!healthMatches(git, digest, now));
  assert(
    !healthMatches(
      { ...health, releaseKind: "git-commit" },
      digest,
      now,
      git.release
    )
  );
  assert(!healthMatches(health, digest, now + 16 * 60000));
  assert(!healthMatches(health, digest, now - 2 * 60000));
  assert(!healthMatches(health, "b".repeat(64), now));
  assert(!healthMatches({ ...health, status: "error" }, digest, now));
  assert(!healthMatches({ ...health, releaseKind: "other" }, digest, now));
  assert(!healthMatches({ ...health, ts: "" }, digest, now));
});

test("two read-only queries request only the pinned banks", () => {
  const sql = readOnlyRequest();
  assert.equal(sql.match(/^SELECT /gm).length, 2);
  assert.doesNotMatch(
    sql,
    /\b(update|delete|insert|drop|create|purchases|users|emails)\b/i
  );
  const filters = [...sql.matchAll(/questionNum IN \(([^)]+)\)/g)];
  assert.equal(filters.length, 5);
  assert.equal(filters.flatMap(match => match[1].split(",")).length, 79);
});

function reviewedFixtures() {
  const edits = releasePlans().flatMap(({ edits }) => edits);
  const questions = edits.map(({ bankKey, questionNum, expected }) => ({
    bankKey,
    questionNum,
    reviewStatus: "approved",
    ...expected,
  }));
  const noteEdits = readNotes("content/ny-operator-review-2026-12/notes.json");
  const before = new Map(
    ["ny-water-treatment", "ny-water-distribution"].map(key => [
      key,
      JSON.parse(
        readFileSync("content/us-banks/" + key + "/overviews.json", "utf8")
      ),
    ])
  );
  const notes = map =>
    [...map].map(([bankKey, overviewsJson]) => ({ bankKey, overviewsJson }));
  const after = notes(planCorrections(before, noteEdits));
  const applied = questions.map((q, i) => ({ ...q, ...edits[i].set }));
  return { questions, before: notes(before), after, applied };
}

test("private comparisons reject partial, inconsistent, duplicate, malformed and withheld results without exposing text", () => {
  const { questions, before, after, applied } = reviewedFixtures();
  assert(!compareExports(questions, before).matched);
  assert.equal(
    compareExports(questions, after).action,
    "Reconcile conflicting exports"
  );
  assert(compareExports(applied, after).matched);
  assert.throws(() => compareExports(applied.slice(1), after));
  assert.throws(() => compareExports(applied, after.slice(1)));
  for (const bad of [
    applied[1],
    { ...applied[0], reviewStatus: "held" },
    { ...applied[0], options: "PRIVATE_MARKER" },
  ]) {
    const report = compareExports([bad, ...applied.slice(1)], after);
    assert(!report.matched);
    assert.equal(report.action, "Reconcile conflicting exports");
    assert.doesNotMatch(
      JSON.stringify(report),
      /PRIVATE_MARKER|questionNum|options|explanation|correctIndex/
    );
  }
});

test("the Manus reader requires production, refuses ambiguous cutover settings and reports exact revisions", () => {
  const prod = { NODE_ENV: "production" };
  requireActiveTarget(prod);
  for (const flags of [
    { NODE_ENV: "test" },
    { CI: "1" },
    { DEPLOYMENT_ENV: "preview" },
    { DATABASE_CUTOVER_USE_EXTERNAL_TARGET: "TRUE" },
  ]) {
    assert.throws(() => requireActiveTarget({ ...prod, ...flags }));
  }
  const expected = releaseSelectors({});
  assert.equal(expected.ny, "disabled");
  assert.equal(expected.match, false);
  const enabled = {
    NY_GRADE_PRACTICE_RELEASE: expected.nyRevision,
    US_WASTEWATER_RELEASE: expected.wastewaterVersion,
  };
  assert(releaseSelectors(enabled).match);
  assert(
    !releaseSelectors({ ...enabled, NY_GRADE_PRACTICE_RELEASE: "previous" })
      .match
  );
});

function snapshotFixture(fault) {
  const calls = [];
  const { after, applied } = reviewedFixtures();
  const db = {
    async query(sql) {
      calls.push(sql);
    },
    async execute(sql) {
      assert.match(sql, /^SELECT /);
      assert.doesNotMatch(
        sql,
        /;|\b(join|email|users|orders|purchases|update|insert|delete|reviewedBy)\b/i
      );
      calls.push(sql);
      if (sql.includes("DATABASE()"))
        return [
          [{ selectedSchema: fault === "target" ? "other" : "test_schema" }],
        ];
      if (sql.includes("FROM module_overviews")) {
        if (fault === "read") throw new Error("fixture");
        return [after];
      }
      if (sql.startsWith("SELECT bankKey, questionNum,"))
        return [fault === "partial" ? applied.slice(1) : applied];
      return [[]];
    },
    async rollback() {
      calls.push("ROLLBACK");
      if (fault === "rollback") throw new Error("fixture");
    },
  };
  return { calls, db };
}

test("one read-only snapshot and no private files, with held banks even when all 79 reviewed rows match", async () => {
  const { calls, db } = snapshotFixture();
  const report = await auditSnapshot(db, "test_schema");
  assert.deepEqual(calls.slice(0, 2), [
    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
    "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY",
  ]);
  assert.equal(calls.at(-1), "ROLLBACK");
  assert.equal(calls.length, 8);
  assert(report.content.matched);
  assert.equal(report.wastewater.checked, 17);
  assert.equal(report.wastewater.heldBanks.length, 17);
  assert.equal(report.wastewater.regionalDraws, 33);
  assert(!report.fieldsAndBanksMatch);
  assert.doesNotMatch(
    JSON.stringify(report),
    /test_schema|questionNum|options|explanation|correctIndex/
  );
});

test("wrong target, incomplete reads and failed rollback all block success", async () => {
  for (const fault of ["target", "read", "partial", "rollback"]) {
    const { calls, db } = snapshotFixture(fault);
    await assert.rejects(auditSnapshot(db, "test_schema"));
    assert.equal(calls.at(-1), "ROLLBACK");
    if (fault === "target") assert.equal(calls.length, 4);
  }
});
