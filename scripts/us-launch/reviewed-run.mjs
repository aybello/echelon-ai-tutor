// Two independent transactions. Only the pinned December release is accepted.
// Receipts contain protected material. Never print them or database errors.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import {
  planQuestionCorrections,
  reviewedShape,
} from "../apply-question-corrections.mjs";
import { planCorrections } from "../apply-notes-corrections.mjs";
import { class4Target, loadPrivateSnapshot, saveSnapshot } from "./class4.mjs";
import { digest } from "./class4-plan.mjs";
import { rolloutPlan } from "./plans.mjs";
import { requireActiveTarget } from "./private-audit.mjs";

const release = rolloutPlan();
const nextNotes = planCorrections(release.documents, release.notes);
const key = q => q.bankKey + "#" + q.questionNum;
const edits = new Map(release.questions.map(q => [key(q), q]));
const keys = release.questions.flatMap(q => [q.bankKey, q.questionNum]);
const questionsSQL = `SELECT id, bankKey, questionNum, reviewStatus, question, options, correctIndex, explanation, steps
  FROM questions WHERE (bankKey, questionNum) IN (${release.questions.map(() => "(?, ?)").join(",")})
  ORDER BY bankKey, questionNum, id`;
const notesSQL =
  "SELECT id, bankKey, overviewsJson FROM module_overviews WHERE bankKey IN (?, ?) ORDER BY bankKey, id";

function uniform(states) {
  assert(states.every(s => s === states[0]) && states[0]);
  return states[0];
}

function compare(actual, before, after) {
  if (isDeepStrictEqual(actual, before)) return "pending";
  assert(isDeepStrictEqual(actual, after));
  return "corrected";
}

export function reviewStatus({ questions, notes }) {
  for (const [rows, identity, size] of [
    [questions, key, 88],
    [notes, q => q.bankKey, 2],
  ]) {
    assert(rows.length === size && new Set(rows.map(identity)).size === size);
    assert(rows.every(r => Number.isSafeInteger(r.id) && r.id > 0));
    assert(new Set(rows.map(r => r.id)).size === size);
  }
  return {
    questions: uniform(
      questions.map(q => {
        const edit = edits.get(key(q));
        assert(
          edit &&
            Number.isInteger(q.questionNum) &&
            Number.isInteger(q.correctIndex)
        );
        assert(
          ["approved", "unreviewed"].includes(q.reviewStatus) &&
            q.steps !== undefined
        );
        return compare(reviewedShape(q, true), edit.expected, {
          ...edit.expected,
          ...edit.set,
        });
      })
    ),
    notes: uniform(
      notes.map(n => {
        assert(release.documents.has(n.bankKey));
        return compare(
          JSON.parse(n.overviewsJson),
          release.documents.get(n.bankKey),
          nextNotes.get(n.bankKey)
        );
      })
    ),
  };
}

function forward(kind, rows) {
  if (kind === "notes")
    return rows.map(n => ({
      ...n,
      overviewsJson: JSON.stringify(nextNotes.get(n.bankKey)),
    }));
  const planned = planQuestionCorrections(
    new Map(rows.map(q => [key(q), q])),
    release.questions
  );
  assert(planned.every(q => q.guardSteps));
  return rows.map(q => {
    const after = { ...q };
    for (const [field, value] of Object.entries(edits.get(key(q)).set))
      after[field] =
        ["options", "steps"].includes(field) && value !== null
          ? JSON.stringify(value)
          : value;
    return after;
  });
}

async function readRows(db, lock) {
  const [questions] = await db.execute(questionsSQL + lock, keys);
  const [notes] = await db.execute(notesSQL + lock, [
    ...release.documents.keys(),
  ]);
  return { questions, notes };
}

async function update(db, kind, rows) {
  for (const r of rows) {
    const [result] =
      kind === "questions"
        ? await db.execute(
            "UPDATE questions SET question=?, options=?, correctIndex=?, explanation=?, steps=? WHERE id=? AND bankKey=? AND questionNum=? AND reviewStatus=?",
            [
              r.question,
              r.options,
              r.correctIndex,
              r.explanation,
              r.steps,
              r.id,
              r.bankKey,
              r.questionNum,
              r.reviewStatus,
            ]
          )
        : await db.execute(
            "UPDATE module_overviews SET overviewsJson=? WHERE id=? AND bankKey=?",
            [r.overviewsJson, r.id, r.bankKey]
          );
    assert(result.affectedRows === 1 && !result.warningStatus);
  }
}

export async function runReviewed(
  db,
  target,
  database,
  { kind, apply, evidence, restore, verify } = {}
) {
  assert(/^[0-9a-f]{64}$/.test(target));
  assert(!kind || ["questions", "notes"].includes(kind));
  assert(kind ? evidence && !verify : !apply && !restore && !evidence);
  await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
  await db.query(
    apply
      ? "START TRANSACTION READ WRITE"
      : "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY"
  );
  let committing = false;
  try {
    const [[selected]] = await db.execute(
      "SELECT DATABASE() AS selectedSchema"
    );
    assert.equal(selected.selectedSchema, database);
    if (apply) {
      const [engines] =
        await db.execute(`SELECT ENGINE AS engine FROM information_schema.tables
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('questions','module_overviews')`);
      assert(engines.length === 2 && engines.every(e => e.engine === "InnoDB"));
    }
    const all = await readRows(db, apply ? " FOR UPDATE" : "");
    const status = reviewStatus(all);
    const checkedUtc = new Date().toISOString();
    if (!kind) {
      if (verify) {
        const { snapshot, original } = verify;
        assert(digest(snapshot) === original && snapshot.target === target);
        assert(["questions", "notes"].includes(snapshot.kind));
        assert.deepEqual(all[snapshot.kind], snapshot.after);
      }
      await db.rollback();
      return { checkedUtc, status, verified: !!verify };
    }
    assert.equal(status[kind], restore ? "corrected" : "pending");
    const before = all[kind];
    const action = restore ? "rollback" : "forward";
    const after = restore ? restore.snapshot.before : forward(kind, before);
    if (restore) {
      const { snapshot, original } = restore;
      assert(digest(snapshot) === original && snapshot.target === target);
      assert(snapshot.kind === kind && snapshot.action === "forward");
      assert.deepEqual(snapshot.after, before);
      assert.equal(reviewStatus({ ...all, [kind]: after })[kind], "pending");
      assert.deepEqual(forward(kind, after), before);
    }
    // Bind both sides, including original JSON whitespace, identity and status.
    // A completed sibling transaction does not invalidate the remaining plan.
    const snapshot = {
      format: "us-reviewed-v1",
      target,
      kind,
      action,
      before,
      after,
    };
    const plan = digest(snapshot);
    if (apply) assert.equal(apply, plan);
    saveSnapshot(evidence, snapshot);
    loadPrivateSnapshot(evidence, plan);
    const report = {
      checkedUtc,
      status,
      kind,
      action,
      plan,
      before: digest(before),
      after: digest(after),
    };
    if (!apply) {
      await db.rollback();
      return { ...report, committed: false };
    }
    await update(db, kind, after);
    const actual = await readRows(db, " FOR UPDATE");
    assert.deepEqual(actual, { ...all, [kind]: after });
    assert.equal(reviewStatus(actual)[kind], restore ? "pending" : "corrected");
    committing = true;
    await db.commit();
    const result = { ...report, committed: true, status: reviewStatus(actual) };
    saveSnapshot(evidence + ".committed.json", result);
    return result;
  } catch (error) {
    if (!committing) await db.rollback();
    throw error;
  }
}

export function reviewedArgs(args, env) {
  requireActiveTarget(env);
  const strings = [
    "kind",
    "apply",
    "evidence",
    "restore",
    "verify",
    "original",
  ];
  const options = Object.fromEntries(strings.map(k => [k, { type: "string" }]));
  const { values, tokens } = parseArgs({
    args,
    tokens: true,
    options: { ...options, active: { type: "boolean" } },
  });
  const { active, kind, evidence, apply, restore, verify, original } = values;
  assert(
    active &&
      tokens.length === Object.keys(values).length &&
      Object.values(values).every(Boolean)
  );
  assert(!restore || !verify);
  assert(Boolean(restore || verify) === Boolean(original));
  if (apply) {
    assert(/^[a-f0-9]{64}$/.test(apply));
    assert(
      env.ECHELON_CONTENT_APPROVAL ===
        `approved-${kind}-${restore ? "rollback" : "forward"}-${apply}`
    );
  }
  return {
    kind,
    evidence,
    apply,
    restore: restore && loadPrivateSnapshot(restore, original),
    verify: verify && loadPrivateSnapshot(verify, original),
  };
}

async function main() {
  const args = reviewedArgs(process.argv.slice(2), process.env);
  const { activeDatabaseSettings } = await import("../../server/db.ts");
  const { databasePoolOptions } =
    await import("../../server/_core/databaseTls.ts");
  const { default: mysql } = await import("mysql2/promise");
  const settings = activeDatabaseSettings();
  const { connectionLimit, queueLimit, waitForConnections, ...options } =
    databasePoolOptions(settings.connectionString, settings);
  const target = class4Target(options);
  const db = await mysql.createConnection({
    ...options,
    multipleStatements: false,
  });
  try {
    console.log(
      JSON.stringify(await runReviewed(db, target, options.database, args))
    );
  } finally {
    await db.end();
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch(() => {
    console.error(
      "HOLD. Inspect private evidence and current hashes before retry. An interrupted commit may have succeeded."
    );
    process.exitCode = 2;
  });
}
