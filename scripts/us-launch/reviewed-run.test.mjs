import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import mysql from "mysql2/promise";
import safety from "../test-safety.cjs";
import { assertAuditIntegrationDatabaseTarget } from "../../server/auditIntegrationGuard.ts";
import { loadPrivateSnapshot } from "./class4.mjs";
import { rolloutPlan } from "./plans.mjs";
import { reviewedArgs, reviewStatus, runReviewed } from "./reviewed-run.mjs";

safety.assertPreloaded();
const target = "e".repeat(64);
function fixture() {
  const { questions, documents } = rolloutPlan();
  return {
    questions: questions.map(({ bankKey, questionNum, expected }, i) => ({
      id: i + 1,
      bankKey,
      questionNum,
      reviewStatus: "approved",
      ...expected,
      options: JSON.stringify(expected.options, null, 1),
      steps: expected.steps === null ? null : JSON.stringify(expected.steps),
    })),
    notes: [...documents].map(([bankKey, doc], i) => ({
      id: i + 1,
      bankKey,
      overviewsJson: JSON.stringify(doc, null, 1),
    })),
  };
}

test("only the 88 pinned items and two original NY documents qualify", () => {
  const rows = fixture();
  assert.deepEqual(reviewStatus(rows), {
    questions: "pending",
    notes: "pending",
  });
  for (const mutate of [
    r => r.questions.pop(),
    r => {
      r.questions[1] = r.questions[0];
    },
    r => {
      r.questions[0].reviewStatus = "in_review";
    },
    r => {
      r.questions[0].correctIndex = null;
    },
    r => {
      r.questions[0].steps = "[]";
    },
    r => {
      r.questions[0].question = "Synthetic change";
    },
    r => {
      r.questions.at(-1).steps = "[]";
    },
    r => {
      r.notes[0].overviewsJson = "{}";
    },
    r => r.notes.pop(),
    r => {
      r.notes[1] = r.notes[0];
    },
  ]) {
    const copy = structuredClone(rows);
    mutate(copy);
    assert.throws(() => reviewStatus(copy));
  }
});

test("approval is specific to transaction, action and digest", () => {
  const args = [
    "--active",
    "--kind",
    "questions",
    "--apply",
    target,
    "--evidence",
    "/private/a",
  ];
  const env = {
    NODE_ENV: "production",
    ECHELON_CONTENT_APPROVAL: "approved-questions-forward-" + target,
  };
  assert.equal(reviewedArgs(args, env).apply, target);
  for (const invalid of [
    undefined,
    "approved-notes-forward-" + target,
    "approved-questions-rollback-" + target,
  ])
    assert.throws(() =>
      reviewedArgs(args, { ...env, ECHELON_CONTENT_APPROVAL: invalid })
    );
  assert.throws(() => reviewedArgs([...args, "--active"], env));
  assert.throws(() => reviewedArgs(args, { ...env, NODE_ENV: "test" }));
});

test(
  "disposable MySQL rehearses independent forward writes, bad digests, replay and exact rollback",
  {
    skip: process.env.ECHELON_REHEARSE_PINNED !== "1",
  },
  async t => {
    const url = assertAuditIntegrationDatabaseTarget(
      process.env.DATABASE_URL,
      () => false
    );
    const db = await mysql.createConnection({
      uri: url.toString(),
      multipleStatements: false,
    });
    t.after(() => db.end());
    const dir = mkdtempSync(join(tmpdir(), "synthetic-pinned-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const rows = fixture();
    for (const [table, records] of [
      ["questions", rows.questions],
      ["module_overviews", rows.notes],
    ]) {
      // Temporary tables shadow the schema until the connection closes.
      const [[ddl]] = await db.query("SHOW CREATE TABLE " + table);
      const sql = ddl["Create Table"].replace(
        /^CREATE TABLE/,
        "CREATE TEMPORARY TABLE"
      );
      assert(sql.startsWith("CREATE TEMPORARY TABLE"));
      await db.query(sql);
      const data = records.map(r =>
        table === "questions" ? { ...r, module: "Synthetic" } : r
      );
      const columns = Object.keys(data[0]);
      await db.query(
        "INSERT INTO " +
          table +
          " (" +
          columns.map(k => "`" + k + "`").join(",") +
          ") VALUES ?",
        [data.map(r => columns.map(k => r[k]))]
      );
    }
    let sequence = 0;
    const run = args => runReviewed(db, target, "echelon_ci", args);
    const dry = async (kind, restore) => {
      const evidence = join(dir, String(sequence++));
      const report = await run({ kind, restore, evidence });
      assert(!report.committed);
      return loadPrivateSnapshot(evidence, report.plan);
    };
    const execute = async (kind, plan, restore) => {
      const write = apply =>
        run({ kind, apply, restore, evidence: join(dir, String(sequence++)) });
      await assert.rejects(write("0".repeat(64)));
      const report = await write(plan.original);
      assert(report.committed);
      await assert.rejects(write(plan.original));
      assert((await run({ verify: plan })).verified);
      return report.status;
    };
    const q = await dry("questions");
    const n = await dry("notes");
    assert.deepEqual(await execute("questions", q), {
      questions: "corrected",
      notes: "pending",
    });
    assert.deepEqual(await execute("notes", n), {
      questions: "corrected",
      notes: "corrected",
    });
    for (const [kind, original] of [
      ["notes", n],
      ["questions", q],
    ]) {
      const reversal = await dry(kind, original);
      assert.deepEqual(reversal.snapshot.after, original.snapshot.before);
      await execute(kind, reversal, original);
      assert.equal((await dry(kind)).original, original.original);
    }
    assert.deepEqual((await run()).status, {
      questions: "pending",
      notes: "pending",
    });
  }
);
