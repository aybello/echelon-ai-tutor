#!/usr/bin/env node
/**
 * Apply reviewed text corrections to live module notes (module_overviews).
 *
 * Each correction names a bank, a module and an exact sentence to replace.
 * The script never rewrites a whole note: it replaces only the listed text, and
 * refuses the whole run if any listed text is missing or appears more than once
 * in its module, so a note edited since the review is never overwritten.
 *
 * Dry run is the default. It locks nothing, writes nothing, and prints the
 * plan digest. Apply needs that digest, so what is applied is exactly what was
 * reviewed:
 *   node scripts/apply-notes-corrections.mjs --file content/notes-review-2026-12/corrections.json --evidence /private/notes.json
 *   node scripts/apply-notes-corrections.mjs --file ... --evidence ... --apply --plan <sha256 printed by the dry run>
 */
import mysql from "mysql2/promise";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, openSync, fsyncSync, closeSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";

const assert = (ok, message) => { if (!ok) throw new Error(message); };
const sha = value => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");

/** Validate the corrections file: [{ bankKey, module, old, new, reason }]. */
export function loadCorrections(path) {
  const list = JSON.parse(readFileSync(path, "utf8"));
  assert(Array.isArray(list) && list.length > 0, "Corrections must be a non-empty array");
  const seen = new Set();
  for (const c of list) {
    assert(c && /^[a-z0-9-]+$/.test(c.bankKey ?? ""), "Invalid bank key");
    assert(typeof c.module === "string" && c.module.trim(), `Missing module for ${c.bankKey}`);
    assert(typeof c.old === "string" && c.old.length >= 4, `Replaced text too short in ${c.bankKey} / ${c.module}`);
    assert(typeof c.new === "string" && c.new.trim() && c.new !== c.old, `Invalid replacement in ${c.bankKey} / ${c.module}`);
    const key = `${c.bankKey}\u0000${c.module}\u0000${c.old}`;
    assert(!seen.has(key), `Duplicate correction in ${c.bankKey} / ${c.module}`);
    seen.add(key);
  }
  return list;
}

/** Replace `old` with `new` in every string inside a note, requiring exactly one occurrence overall. */
function replaceInNote(note, old, replacement) {
  let hits = 0;
  const walk = value => {
    if (typeof value === "string") {
      const n = value.split(old).length - 1;
      hits += n;
      return n ? value.split(old).join(replacement) : value;
    }
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
    return value;
  };
  return { note: walk(note), hits };
}

/** Pure planning step: current notes by bank + corrections -> updated notes, or an error listing every mismatch. */
export function planCorrections(current, corrections) {
  const updated = new Map();
  const problems = [];
  for (const c of corrections) {
    const notes = updated.get(c.bankKey) ?? current.get(c.bankKey);
    if (!notes) { problems.push(`${c.bankKey}: no live notes`); continue; }
    if (!Object.prototype.hasOwnProperty.call(notes, c.module)) { problems.push(`${c.bankKey}: no module "${c.module}"`); continue; }
    const { note, hits } = replaceInNote(notes[c.module], c.old, c.new);
    if (hits !== 1) { problems.push(`${c.bankKey} / ${c.module}: expected the text once, found it ${hits} times: "${c.old.slice(0, 80)}"`); continue; }
    updated.set(c.bankKey, { ...notes, [c.module]: note });
  }
  assert(problems.length === 0, `Corrections do not match the live notes:\n${problems.join("\n")}`);
  for (const [bankKey, notes] of updated) {
    assert(Buffer.byteLength(JSON.stringify(notes), "utf8") <= 65535, `Notes exceed TEXT capacity: ${bankKey}`);
  }
  return updated;
}

function durableJson(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const fd = openSync(path, "wx", 0o600);
  try { writeFileSync(fd, JSON.stringify(value, null, 2) + "\n"); fsyncSync(fd); } finally { closeSync(fd); }
}

export async function applyCorrections({ conn, corrections, apply = false, expectedPlan, evidencePath, persist = durableJson }) {
  const banks = [...new Set(corrections.map(c => c.bankKey))].sort();
  await conn.beginTransaction();
  let committed = false;
  try {
    const current = new Map();
    const before = {};
    for (const bankKey of banks) {
      const [rows] = await conn.execute(`SELECT overviewsJson FROM module_overviews WHERE bankKey = ?${apply ? " FOR UPDATE" : ""}`, [bankKey]);
      assert(rows.length === 1, `Expected one notes row for ${bankKey}, found ${rows.length}`);
      current.set(bankKey, JSON.parse(rows[0].overviewsJson));
      before[bankKey] = sha(rows[0].overviewsJson);
    }
    const updated = planCorrections(current, corrections);
    const plan = sha({ corrections, before });
    const receipt = { schemaVersion: 1, mode: apply ? "prepared" : "dry-run", createdAt: new Date().toISOString(), plan, banks, correctionCount: corrections.length, before };
    persist(evidencePath, { ...receipt, preimage: Object.fromEntries(current) });
    if (!apply) { await conn.rollback(); return receipt; }
    assert(expectedPlan === plan, "The live notes or corrections changed since the dry run. Run the dry run again and review it.");
    for (const [bankKey, notes] of updated) {
      const [result] = await conn.execute("UPDATE module_overviews SET overviewsJson = ? WHERE bankKey = ?", [JSON.stringify(notes), bankKey]);
      assert(result.affectedRows === 1, `Update did not apply to ${bankKey}`);
    }
    await conn.commit();
    committed = true;
    const complete = { ...receipt, mode: "committed", after: Object.fromEntries([...updated].map(([k, v]) => [k, sha(JSON.stringify(v))])) };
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
    const receipt = await applyCorrections({ conn, corrections, apply, expectedPlan: arg("--plan"), evidencePath: resolve(arg("--evidence")) });
    console.log(JSON.stringify({ target: target.description, mode: receipt.mode, plan: receipt.plan, banks: receipt.banks.length, corrections: receipt.correctionCount }));
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
