import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  loadCorrections as readNotes,
  planCorrections,
} from "../apply-notes-corrections.mjs";
import { releasePlans } from "./plans.mjs";
import {
  compareInventory,
  projectPracticeCount,
  sourceCatalogue,
} from "./catalogue.mjs";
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

test("only project Class I from reviewed stages and preserve higher snapshots", () => {
  const key = "us-class1-water-dist";
  const stages = [
    { live: 198, total: 250 },
    { live: 250, total: 500 },
  ];
  for (const observed of [198, 250, 500]) {
    assert.equal(projectPracticeCount(key, observed, stages), 500);
  }
  assert.equal(projectPracticeCount(key, 750, stages), 750);
  assert.equal(projectPracticeCount(key, 198, stages.slice(0, 1)), 250);
  assert.equal(projectPracticeCount("other", 390), 390);
  assert.throws(() => projectPracticeCount(key, 198, stages.slice(1)));
  for (const n of [undefined, null, "250", 197, 199, 249, 251, 499, 500.1, NaN]) {
    assert.throws(() => projectPracticeCount(key, n, stages));
  }
});

test("counts each short practice bank once even when every selection has a full mock", t => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T05:59:59.999Z"),
  });
  const catalogue = sourceCatalogue();
  const counts = new Map([...catalogue.products.values()].map(p => [p.key, p.expected]));
  const original = [
    ["us-texas-class-d-water", 120, 500],
    ["us-class1-water", 200, 500],
    ["us-class1-water-dist", 198, 500],
    ["pa-wastewater-treatment-part1-general", 122, 500],
  ];
  assert.equal(catalogue.summary.practiceTarget, 250);
  assert.deepEqual(catalogue.summary.practiceTargetOverrides, {
    "us-texas-class-d-water": 500,
    "pa-wastewater-treatment-part1-general": 500,
    "us-class1-water": 500,
    "us-class1-water-dist": 500,
    "il-water-supply": 500,
    "ks-water-supply": 500,
    "mn-water-supply": 500,
    "abc-water-distribution": 500,
  });
  assert.equal(
    catalogue.summary.practicePackageSha256,
    "440a02579e88225ddd619ea6f6f8ef554daebd93c396744f326c38b3c637e900"
  );
  assert.equal(catalogue.summary.ilKsCandidatePackageSha256,
    "785f6679008c282e58bf4e3f6987239d2a5ac7a05df6f2680a9a8c871b7e4300");
  assert.equal(Object.hasOwn(catalogue.summary, "ilKsPackageSha256"), false);
  const waiting = new Map(counts);
  waiting.set("il-water-supply", 250);
  waiting.set("ks-water-supply", 250);
  const independent = compareInventory(catalogue, waiting);
  assert.equal(independent.practiceShortfall, 500);
  assert.deepEqual(independent.affectedSelections.sort(), [
    "IL/water-distribution", "IL/water-treatment",
    "KS/water-distribution", "KS/water-treatment",
  ]);
  assert.equal(catalogue.summary.mnAbcDistributionCandidatePackageSha256,
    "6491d2289eb60b7404d52d38dc17331481a8cea58fd1b057d6414cffe0177cc9");
  assert.equal(Object.hasOwn(catalogue.summary, "mnAbcDistributionPackageSha256"), false);
  const partial = new Map(counts);
  partial.set("mn-water-supply", 250);
  partial.set("abc-water-distribution", 250);
  const pending = compareInventory(catalogue, partial);
  assert.equal(pending.practiceShortfall, 500);
  assert.deepEqual(pending.affectedSelections.sort(), [
    "MN/water-distribution", "MN/water-treatment",
    "NH/water-distribution", "VA/water-distribution",
  ]);
  assert.match(catalogue.summary.texasPaPackageSha256, /^[a-f0-9]{64}$/);
  assert.match(catalogue.summary.class1PackageSha256, /^[a-f0-9]{64}$/);
  for (const [key, count, target] of original) {
    assert.equal(catalogue.products.get(key).target, target);
    assert.equal(catalogue.products.get(key).expected, target);
    counts.set(key, count);
  }
  const report = compareInventory(catalogue, counts);
  assert.equal(report.listed, 200);
  assert.deepEqual(report.insufficient, []);
  assert.equal(report.practiceShortfall, 1360);
  assert.deepEqual(
    new Map(report.belowPracticeTarget.map(p => [p.key, p.shortfall])),
    new Map(original.map(([key, count, target]) => [key, target - count]))
  );
  assert(report.affectedSelections.includes("TX/water-treatment"));
  assert(report.affectedSelections.includes("PA/wastewater-treatment"));
  assert.equal(report.affectedSelections.length, 47);
  assert(!report.affectedSelections.includes("MO/water-treatment"));

  // Missouri adds the shared Class I treatment bank for Drinking Water D.
  // One more selection depends on it, but the same 300 additions cover it.
  t.mock.timers.tick(1);
  const january = sourceCatalogue();
  const after = compareInventory(january, counts);
  assert.deepEqual(after.affectedSelections.slice().sort(),
    [...report.affectedSelections, "MO/water-treatment"].sort());
  assert.equal(after.practiceShortfall, 1360);

  // All four banks share a 250 stage. The two independent pairs can then
  // be imported in either order, without crediting work on the other pair.
  for (const [key] of original) counts.set(key, 250);
  const intermediate = compareInventory(january, counts);
  assert.equal(intermediate.practiceShortfall, 1000);
  assert.deepEqual(new Map(intermediate.belowPracticeTarget.map(p => [p.key, p.shortfall])),
    new Map(original.map(([key]) => [key, 250])));
  assert(intermediate.affectedSelections.includes("MO/water-treatment"));
  for (const classFirst of [true, false]) {
    for (const [key] of original) counts.set(key, key.startsWith("us-class1-") === classFirst ? 500 : 250);
    const half = compareInventory(january, counts);
    assert.equal(half.practiceShortfall, 500);
    assert.equal(half.affectedSelections.includes("MO/water-treatment"), !classFirst);
    assert.equal(half.affectedSelections.includes("TX/water-treatment"), classFirst);
    assert.equal(half.affectedSelections.includes("PA/wastewater-treatment"), classFirst);
  }
  for (const [key] of original) counts.set(key, 500);
  for (const [key] of original) {
    counts.set(key, 499);
    assert.equal(compareInventory(january, counts).practiceShortfall, 1);
    counts.set(key, 500);
  }
  for (const snapshot of [catalogue, january]) {
    const complete = compareInventory(snapshot, counts);
    assert.equal(complete.practiceShortfall, 0);
    assert.deepEqual(complete.affectedSelections, []);
  }
  counts.set("us-class1-water", 501);
  const extra = compareInventory(catalogue, counts);
  assert.equal(extra.practiceShortfall, 0);
  assert.deepEqual(extra.countDrift, [
    { key: "us-class1-water", actual: 501, expected: 500 },
  ]);
  counts.delete("us-class1-water");
  const missing = compareInventory(january, counts);
  assert.deepEqual(missing.missing, ["us-class1-water"]);
  assert.equal(missing.practiceShortfall, 0);
  assert(missing.affectedSelections.includes("MO/water-treatment"));
  for (const invalid of [undefined, null, "500", 0, -1, NaN, 500.1]) {
    counts.set("us-class1-water", invalid);
    assert.throws(() => compareInventory(january, counts), /Invalid inventory/);
  }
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

test("health freshness requires the server's exact UTC timestamp, including at date boundaries", () => {
  const release = "b".repeat(40);
  const now = Date.parse("2027-03-01T00:05:00.000Z");
  const matches = ts => healthMatches(
    { status: "ok", releaseKind: "git-commit", release, ts }, undefined, now, release
  );
  assert(matches(new Date(now - 15 * 60000).toISOString()));
  assert(matches(new Date(now + 60000).toISOString()));
  assert(!matches(new Date(now - 15 * 60000 - 1).toISOString()));
  assert(!matches(new Date(now + 60001).toISOString()));
  for (const ts of ["2027-03-01", "2027-03-01T00:03:00", "2027-02-29T00:03:00.000Z", "bad", null]) {
    assert.equal(matches(ts), false, "Reject incomplete, normalized or invalid timestamps");
  }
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
