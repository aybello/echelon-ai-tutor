#!/usr/bin/env node
/**
 * Apply reviewed corrections to live exam questions.
 *
 * Each correction names a question by bankKey + questionNum, records the exact
 * question, options, correct answer and explanation it was reviewed against
 * (`expected`), and the fields to change (`set`). If any live question no
 * longer matches its `expected` text, the whole run stops and nothing is
 * written, so a question edited after the review is never overwritten.
 *
 * Dry run is the default and prints a plan digest; apply needs that digest:
 *   node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/questions.json
 *   node scripts/apply-question-corrections.mjs --file ... --evidence ... --apply --plan <sha256 printed by the dry run>
 */
import mysql from "mysql2/promise";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, openSync, fsyncSync, closeSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";

const assert = (ok, message) => { if (!ok) throw new Error(message); };
const sha = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const FIELDS = ["question", "options", "correctIndex", "explanation"];

export function loadCorrections(path) {
  const list = JSON.parse(readFileSync(path, "utf8"));
  assert(Array.isArray(list) && list.length > 0, "Corrections must be a non-empty array");
  const seen = new Set();
  for (const c of list) {
    const id = `${c?.bankKey}#${c?.questionNum}`;
    assert(/^[a-z0-9-]+$/.test(c?.bankKey ?? "") && Number.isSafeInteger(c.questionNum), `Invalid question identity ${id}`);
    assert(!seen.has(id), `Duplicate correction ${id}`);
    seen.add(id);
    assert(c.expected && FIELDS.every(f => f in c.expected), `Missing expected fields for ${id}`);
    const keys = Object.keys(c.set ?? {});
    assert(keys.length > 0 && keys.every(k => FIELDS.includes(k)), `Invalid fields to change for ${id}`);
    const after = { ...c.expected, ...c.set };
    assert(Array.isArray(after.options) && after.options.length >= 2 && after.options.every(o => typeof o === "string" && o.trim()), `Invalid options for ${id}`);
    assert(new Set(after.options.map(o => o.trim().toLowerCase())).size === after.options.length, `Duplicate options for ${id}`);
    assert(Number.isInteger(after.correctIndex) && after.correctIndex >= 0 && after.correctIndex < after.options.length, `Answer key out of range for ${id}`);
    assert(typeof after.question === "string" && after.question.trim() && typeof after.explanation === "string" && after.explanation.trim(), `Blank text for ${id}`);
  }
  return list;
}

/** A live row in the shape the review used: options parsed from their JSON text. */
export function reviewedShape(row) {
  return { question: row.question, options: JSON.parse(row.options), correctIndex: Number(row.correctIndex), explanation: row.explanation };
}

/** Pure check: every live row must equal its reviewed `expected` value exactly. */
export function planQuestionCorrections(liveRows, corrections) {
  const problems = [];
  for (const c of corrections) {
    const row = liveRows.get(`${c.bankKey}#${c.questionNum}`);
    if (!row) { problems.push(`${c.bankKey}#${c.questionNum}: not found`); continue; }
    const live = reviewedShape(row);
    const differs = FIELDS.filter(f => JSON.stringify(live[f]) !== JSON.stringify(c.expected[f]));
    if (differs.length) problems.push(`${c.bankKey}#${c.questionNum}: changed since review (${differs.join(", ")})`);
  }
  assert(problems.length === 0, `Corrections do not match the live questions:\n${problems.join("\n")}`);
  return corrections.map(c => ({ bankKey: c.bankKey, questionNum: c.questionNum, after: { ...c.expected, ...c.set } }));
}

function durableJson(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const fd = openSync(path, "wx", 0o600);
  try { writeFileSync(fd, JSON.stringify(value, null, 2) + "\n"); fsyncSync(fd); } finally { closeSync(fd); }
}

export async function applyQuestionCorrections({ conn, corrections, apply = false, expectedPlan, evidencePath, persist = durableJson }) {
  await conn.beginTransaction();
  let committed = false;
  try {
    const live = new Map();
    for (const c of corrections) {
      const [rows] = await conn.execute(`SELECT id, bankKey, questionNum, question, options, correctIndex, explanation FROM questions WHERE bankKey = ? AND questionNum = ?${apply ? " FOR UPDATE" : ""}`, [c.bankKey, c.questionNum]);
      assert(rows.length <= 1, `Duplicate live question ${c.bankKey}#${c.questionNum}`);
      if (rows[0]) live.set(`${c.bankKey}#${c.questionNum}`, rows[0]);
    }
    const planned = planQuestionCorrections(live, corrections);
    const plan = sha({ corrections, before: [...live.values()].map(r => [r.id, sha(reviewedShape(r))]) });
    const receipt = { schemaVersion: 1, mode: apply ? "prepared" : "dry-run", createdAt: new Date().toISOString(), plan, count: corrections.length };
    persist(evidencePath, { ...receipt, preimage: [...live.values()] });
    if (!apply) { await conn.rollback(); return receipt; }
    assert(expectedPlan === plan, "The live questions or corrections changed since the dry run. Run the dry run again and review it.");
    for (const p of planned) {
      const row = live.get(`${p.bankKey}#${p.questionNum}`);
      const [result] = await conn.execute("UPDATE questions SET question = ?, options = ?, correctIndex = ?, explanation = ? WHERE id = ?",
        [p.after.question, JSON.stringify(p.after.options), p.after.correctIndex, p.after.explanation, row.id]);
      assert(result.affectedRows === 1, `Update did not apply to ${p.bankKey}#${p.questionNum}`);
    }
    await conn.commit();
    committed = true;
    const complete = { ...receipt, mode: "committed" };
    persist(`${evidencePath}.committed.json`, complete);
    return complete;
  } catch (error) {
    if (!committed) await conn.rollback();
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
    console.log(JSON.stringify({ target: target.description, mode: receipt.mode, plan: receipt.plan, corrections: receipt.count }));
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
