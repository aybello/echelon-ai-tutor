#!/usr/bin/env node
/**
 * Apply reviewed corrections to live exam questions.
 *
 * Each correction names a question by bankKey + questionNum, records the exact
 * question, options, correct answer and explanation it was reviewed against
 * (`expected`), and the fields to change (`set`). Optionally, `expected.steps`
 * guards the `steps` JSON/null column and `set.steps` updates it (`null` or an
 * array of `{ l, c }` objects with nonblank strings). Core-only entries without
 * `expected.steps` / `set.steps` leave `steps` untouched.
 *
 * If any live question no longer matches its `expected` values, the whole run
 * stops and nothing is written.
 *
 * Dry run is the default and prints a plan digest; apply needs that digest:
 *   node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/questions.json
 *   node scripts/apply-question-corrections.mjs --file ... --evidence ... --apply --plan <sha256 printed by the dry run>
 */
import mysql from "mysql2/promise";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";

const assert = (ok, message) => { if (!ok) throw new Error(message); };
const sha = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const CORE_FIELDS = ["question", "options", "correctIndex", "explanation"];
const ALL_FIELDS = [...CORE_FIELDS, "steps"];

function serializeError(error) {
  return {
    message: error?.message ?? String(error),
    ...(error?.code ? { code: error.code } : {}),
  };
}

function validateSteps(steps, label) {
  if (steps === null) return;
  assert(Array.isArray(steps), `Invalid steps for ${label}`);
  for (const step of steps) {
    assert(step && typeof step === "object" && !Array.isArray(step), `Invalid steps entry for ${label}`);
    const keys = Object.keys(step);
    assert(keys.length === 2 && keys.includes("l") && keys.includes("c"), `Invalid steps keys for ${label}`);
    assert(typeof step.l === "string" && step.l.trim().length > 0, `Invalid steps label for ${label}`);
    assert(typeof step.c === "string" && step.c.trim().length > 0, `Invalid steps content for ${label}`);
  }
}

function validateCoreShape(shape, label) {
  assert(Array.isArray(shape.options) && shape.options.length >= 2 && shape.options.every(o => typeof o === "string" && o.trim()), `Invalid options for ${label}`);
  assert(new Set(shape.options.map(o => o.trim().toLowerCase())).size === shape.options.length, `Duplicate options for ${label}`);
  assert(Number.isInteger(shape.correctIndex) && shape.correctIndex >= 0 && shape.correctIndex < shape.options.length, `Answer key out of range for ${label}`);
  assert(typeof shape.question === "string" && shape.question.trim() && typeof shape.explanation === "string" && shape.explanation.trim(), `Blank text for ${label}`);
}

function validateCorrections(list) {
  assert(Array.isArray(list) && list.length > 0, "Corrections must be a non-empty array");
  const seen = new Set();
  for (const c of list) {
    assert(c && typeof c === "object" && !Array.isArray(c), "Correction entry must be an object");
    const id = `${c?.bankKey}#${c?.questionNum}`;
    assert(/^[a-z0-9-]+$/.test(c?.bankKey ?? "") && Number.isSafeInteger(c.questionNum), `Invalid question identity ${id}`);
    assert(!seen.has(id), `Duplicate correction ${id}`);
    seen.add(id);
    assert(c.expected && typeof c.expected === "object" && !Array.isArray(c.expected), `Invalid expected shape for ${id}`);
    const expectedKeys = Object.keys(c.expected);
    assert(CORE_FIELDS.every(f => f in c.expected) && expectedKeys.every(k => ALL_FIELDS.includes(k)), `Invalid expected fields for ${id}`);
    validateCoreShape(c.expected, `${id} expected`);
    if ("steps" in c.expected) validateSteps(c.expected.steps, `${id} expected`);
    assert(c.set && typeof c.set === "object" && !Array.isArray(c.set), `Invalid set shape for ${id}`);
    const setKeys = Object.keys(c.set);
    assert(setKeys.length > 0 && setKeys.every(k => ALL_FIELDS.includes(k)), `Invalid fields to change for ${id}`);
    if ("steps" in c.set) {
      assert("steps" in c.expected, `Changing steps requires expected.steps for ${id}`);
      validateSteps(c.set.steps, `${id} set`);
    }
    const after = { ...c.expected, ...c.set };
    validateCoreShape(after, id);
    if ("steps" in after) validateSteps(after.steps, `${id} after`);
  }
}

export function loadCorrections(path) {
  const list = JSON.parse(fs.readFileSync(path, "utf8"));
  validateCorrections(list);
  return list;
}

/** A live row in the shape the review used: options (and optional steps) parsed from JSON. */
export function reviewedShape(row, includeSteps = false) {
  const shape = {
    question: row.question,
    options: typeof row.options === "string" ? JSON.parse(row.options) : row.options,
    correctIndex: Number(row.correctIndex),
    explanation: row.explanation,
  };
  if (includeSteps) {
    shape.steps = row.steps == null ? null : (typeof row.steps === "string" ? JSON.parse(row.steps) : row.steps);
  }
  return shape;
}

/** Share the planner's exact field comparison with read-only content audits. */
export function differingReviewedFields(row, expected) {
  const guardSteps = "steps" in expected;
  const live = reviewedShape(row, guardSteps);
  const fields = guardSteps ? ALL_FIELDS : CORE_FIELDS;
  return fields.filter(f => JSON.stringify(live[f]) !== JSON.stringify(expected[f]));
}

/** Pure check: every live row must equal its reviewed `expected` value exactly. */
export function planQuestionCorrections(liveRows, corrections) {
  const problems = [];
  for (const c of corrections) {
    const key = `${c.bankKey}#${c.questionNum}`;
    const row = liveRows.get(key);
    if (!row) { problems.push(`${key}: not found`); continue; }
    const differs = differingReviewedFields(row, c.expected);
    if (differs.length) problems.push(`${key}: changed since review (${differs.join(", ")})`);
  }
  assert(problems.length === 0, `Corrections do not match the live questions:\n${problems.join("\n")}`);
  return corrections.map(c => ({
    bankKey: c.bankKey,
    questionNum: c.questionNum,
    key: `${c.bankKey}#${c.questionNum}`,
    guardSteps: "steps" in c.expected,
    setSteps: "steps" in c.set,
    after: { ...c.expected, ...c.set },
  }));
}

export function durableJson(path, value, io = fs) {
  const dir = dirname(path);
  io.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const fd = io.openSync(path, "wx", 0o600);
  try {
    io.writeFileSync(fd, JSON.stringify(value, null, 2) + "\n");
    io.fsyncSync(fd);
  } finally {
    io.closeSync(fd);
  }
  const dirFd = io.openSync(dir, "r");
  try {
    io.fsyncSync(dirFd);
  } finally {
    io.closeSync(dirFd);
  }
}

export async function applyQuestionCorrections({ conn, corrections, apply = false, expectedPlan, evidencePath, persist = durableJson }) {
  validateCorrections(corrections);
  if (apply) {
    assert(typeof expectedPlan === "string" && /^[0-9a-f]{64}$/.test(expectedPlan), "--apply requires --plan with the 64-hex sha256 digest from the dry run");
  }

  await conn.beginTransaction();
  let commitStarted = false;
  let rollbackAttempted = false;
  let plan;
  let ids;
  let beforeHashes;
  let afterHashes;

  try {
    const live = new Map();
    for (const c of corrections) {
      const [rows] = await conn.execute(
        `SELECT id, bankKey, questionNum, question, options, correctIndex, explanation, steps FROM questions WHERE bankKey = ? AND questionNum = ?${apply ? " FOR UPDATE" : ""}`,
        [c.bankKey, c.questionNum]
      );
      assert(rows.length <= 1, `Duplicate live question ${c.bankKey}#${c.questionNum}`);
      if (rows[0]) live.set(`${c.bankKey}#${c.questionNum}`, rows[0]);
    }
    const planned = planQuestionCorrections(live, corrections);
    ids = Object.fromEntries(planned.map(p => [p.key, live.get(p.key).id]));
    beforeHashes = Object.fromEntries(planned.map(p => [p.key, sha(reviewedShape(live.get(p.key), p.guardSteps))]));
    afterHashes = Object.fromEntries(planned.map(p => [p.key, sha(reviewedShape(p.after, p.guardSteps))]));
    plan = sha({
      corrections,
      ids: planned.map(p => [p.key, ids[p.key]]),
      before: beforeHashes,
    });

    if (apply) {
      assert(expectedPlan === plan, "The live questions or corrections changed since the dry run. Run the dry run again and review it.");
    }

    const preimage = planned.map(p => ({
      key: p.key,
      ...live.get(p.key),
    }));
    const baseReceipt = {
      schemaVersion: 2,
      mode: apply ? "prepared" : "dry-run",
      createdAt: new Date().toISOString(),
      plan,
      count: corrections.length,
      ids,
      before: beforeHashes,
      after: afterHashes,
    };
    const preparedReceipt = { ...baseReceipt, evidenceStatus: "persisted" };
    persist(evidencePath, { ...preparedReceipt, preimage });

    if (!apply) {
      rollbackAttempted = true;
      try {
        await conn.rollback();
      } catch (rollbackError) {
        const err = new Error(
          `Dry-run rollback failed; outcome is unknown. DO NOT retry without inspecting live state. Cause: ${rollbackError.message}`,
          { cause: rollbackError }
        );
        err.code = "QUESTIONS_ROLLBACK_OUTCOME_UNKNOWN";
        err.rollbackError = serializeError(rollbackError);
        err.receipt = {
          ...baseReceipt,
          mode: "rollback-outcome-unknown",
          evidenceStatus: "persisted",
          instruction: "DO NOT retry blindly. Inspect session/database state before taking further action.",
          rollbackError: err.rollbackError,
        };
        throw err;
      }
      return preparedReceipt;
    }

    for (const p of planned) {
      const row = live.get(p.key);
      const [result] = p.setSteps
        ? await conn.execute(
            "UPDATE questions SET question = ?, options = ?, correctIndex = ?, explanation = ?, steps = ? WHERE id = ?",
            [
              p.after.question,
              JSON.stringify(p.after.options),
              p.after.correctIndex,
              p.after.explanation,
              p.after.steps === null ? null : JSON.stringify(p.after.steps),
              row.id,
            ]
          )
        : await conn.execute(
            "UPDATE questions SET question = ?, options = ?, correctIndex = ?, explanation = ? WHERE id = ?",
            [p.after.question, JSON.stringify(p.after.options), p.after.correctIndex, p.after.explanation, row.id]
          );
      assert(result.affectedRows === 1, `Update did not apply to ${p.key}`);
    }

    commitStarted = true;
    try {
      await conn.commit();
    } catch (commitError) {
      const unknownReceipt = {
        ...baseReceipt,
        mode: "commit-outcome-unknown",
        evidenceStatus: "unknown",
        instruction: "DO NOT retry. Perform a read-only query of live questions and compare hashes against before/after.",
        cause: serializeError(commitError),
      };
      try {
        persist(`${evidencePath}.unknown.json`, { ...unknownReceipt, preimage });
        unknownReceipt.evidenceStatus = "persisted";
      } catch (unknownWriteError) {
        unknownReceipt.evidenceStatus = "unknown-write-failed";
        unknownReceipt.evidenceError = serializeError(unknownWriteError);
      }
      const err = new Error(
        `Commit acknowledgement failed; outcome is unknown. DO NOT retry. Perform a read-only compare of live hashes against before/after. Cause: ${commitError.message}`,
        { cause: commitError }
      );
      err.code = "QUESTIONS_COMMIT_OUTCOME_UNKNOWN";
      err.receipt = unknownReceipt;
      throw err;
    }

    const complete = { ...baseReceipt, mode: "committed", evidenceStatus: "persisted" };
    try {
      persist(`${evidencePath}.committed.json`, complete);
      return complete;
    } catch (writeError) {
      return {
        ...baseReceipt,
        mode: "committed",
        evidenceStatus: "post-commit-write-failed",
        evidenceError: serializeError(writeError),
      };
    }
  } catch (error) {
    if (!commitStarted && !rollbackAttempted) {
      rollbackAttempted = true;
      try {
        await conn.rollback();
      } catch (rollbackError) {
        error.rollbackError = rollbackError;
        error.receipt = {
          schemaVersion: 2,
          mode: "rollback-outcome-unknown",
          createdAt: new Date().toISOString(),
          ...(plan ? { plan } : {}),
          count: corrections.length,
          ...(ids ? { ids } : {}),
          ...(beforeHashes ? { before: beforeHashes } : {}),
          ...(afterHashes ? { after: afterHashes } : {}),
          instruction: "DO NOT retry blindly. Rollback failed; inspect live state before taking further action.",
          rollbackError: serializeError(rollbackError),
        };
      }
    }
    if (!commitStarted) {
      const failed = error.receipt ?? {
        schemaVersion: 2,
        mode: "rolled-back",
        createdAt: new Date().toISOString(),
        plan,
        count: corrections.length,
        ids,
        before: beforeHashes,
        after: afterHashes,
      };
      failed.error = serializeError(error);
      error.receipt = failed;
      try {
        persist(`${evidencePath}.failed.json`, failed);
        failed.evidenceStatus = "persisted";
      } catch (writeError) {
        failed.evidenceStatus = "failure-write-failed";
        failed.evidenceError = serializeError(writeError);
      }
    }
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const arg = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  assert(arg("--file") && arg("--evidence"), "Usage: --file corrections.json --evidence /private/receipt.json [--apply --plan <sha256>]");
  const apply = args.includes("--apply");
  assert(!apply || /^[0-9a-f]{64}$/.test(arg("--plan") ?? ""), "--apply requires --plan with the digest from the dry run");
  const corrections = loadCorrections(resolve(arg("--file")));
  const target = activeScriptConnection();
  const conn = await mysql.createConnection(target.options);
  try {
    const receipt = await applyQuestionCorrections({ conn, corrections, apply, expectedPlan: arg("--plan"), evidencePath: resolve(arg("--evidence")) });
    console.log(JSON.stringify({
      target: target.description,
      mode: receipt.mode,
      evidenceStatus: receipt.evidenceStatus,
      ...(receipt.evidenceError ? { evidenceError: receipt.evidenceError } : {}),
      plan: receipt.plan,
      corrections: receipt.count,
    }));
  } finally {
    try {
      await conn.end();
    } catch (endError) {
      console.error(JSON.stringify({ warning: "conn.end failed", ...serializeError(endError) }));
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(JSON.stringify({
      error: error.message,
      ...(error.code ? { code: error.code } : {}),
      ...(error.receipt ? { receipt: error.receipt } : {}),
      ...(error.rollbackError ? { rollbackError: serializeError(error.rollbackError) } : {}),
    }));
    process.exitCode = 1;
  });
}
