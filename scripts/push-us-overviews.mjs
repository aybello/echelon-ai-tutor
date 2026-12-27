#!/usr/bin/env node
/** Targeted notes release. Dry-run is default; apply requires its exact receipt. */
import mysql from "mysql2/promise";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, openSync, fsyncSync, closeSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";

export const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const parse = value => typeof value === "string" ? JSON.parse(value) : value;
const same = (a, b) => digest(a) === digest(b);

// Quebec banks keep their source under content/qc-banks/<certificate>; notes there are written in French.
export const QUEBEC_SOURCE_DIRS = Object.freeze({
  "qc-opa-aqueduc": "opa",
  "qc-ord-distribution": "ord",
  "qc-ost-eau-surface": "ost",
  "qc-otufd-souterraine-filtration": "otufd",
  "qc-otund-souterraine-sans-filtration": "otund",
  "qc-oschv-surface-chlore-uv": "oschv",
  "qc-ouca-captage-souterraine": "ouca",
  "qc-odci-vehicule-citerne": "odci",
  "qc-ocare-captage-reseau-elementaires": "ocare",
  "qc-ocare-uv-captage-reseau-elementaires-uv": "ocare-uv",
});
// Ontario banks built with the same tooling keep their source under content/on-banks/<bankKey>.
export const ONTARIO_SOURCE_KEYS = Object.freeze(["limited-surface-water"]);

export function loadNotes(bankKeys, sourceRoot = root) {
  assert(bankKeys.length > 0 && new Set(bankKeys).size === bankKeys.length, "Select distinct bank keys");
  return [...bankKeys].sort().map(bankKey => {
    assert(/^[a-z0-9-]+$/.test(bankKey), "Invalid bank key");
    const dir = QUEBEC_SOURCE_DIRS[bankKey] ? resolve(sourceRoot, "content/qc-banks", QUEBEC_SOURCE_DIRS[bankKey])
      : ONTARIO_SOURCE_KEYS.includes(bankKey) ? resolve(sourceRoot, "content/on-banks", bankKey)
      : resolve(sourceRoot, "content/us-banks", bankKey);
    const bytes = readFileSync(resolve(dir, "overviews.json"));
    const notes = JSON.parse(bytes);
    const manifest = JSON.parse(readFileSync(resolve(dir, "manifest.json"), "utf8"));
    assert(typeof manifest.file === "string" && !manifest.file.includes("..") && !manifest.file.startsWith("/"), "Invalid manifest file");
    const questions = JSON.parse(readFileSync(resolve(dir, manifest.file), "utf8"));
    const modules = [...new Set(questions.map(q => q.module))].sort();
    assert(same(Object.keys(notes).sort(), modules), `Question module mismatch: ${bankKey}`);
    for (const [name, note] of Object.entries(notes)) {
      assert(name && typeof note.title === "string" && note.title.trim(), "Invalid note title");
      assert(typeof note.intro === "string" && note.intro.trim().length > 20, "Invalid note introduction");
      assert(Array.isArray(note.keyPoints) && note.keyPoints.length >= 3 && note.keyPoints.every(p => typeof p.heading === "string" && p.heading.trim() && typeof p.body === "string" && p.body.trim()), "Invalid teaching points");
      assert(Array.isArray(note.examTips) && note.examTips.length >= 2 && note.examTips.every(t => typeof t === "string" && t.trim()), "Invalid note tips");
      assert(note.formulaHint === undefined || typeof note.formulaHint === "string", "Invalid formula hint");
    }
    const overviewsJson = JSON.stringify(notes);
    assert(Buffer.byteLength(overviewsJson, "utf8") <= 65535, `Notes exceed TEXT capacity: ${bankKey}`);
    return { bankKey, modules, overviewsJson, sourceSha256: createHash("sha256").update(bytes).digest("hex") };
  });
}

async function readState(conn, banks, lock = false) {
  const state = [];
  for (const bank of banks) {
    const [meta] = await conn.execute(`SELECT * FROM question_bank_meta WHERE bankKey = ?${lock ? " FOR UPDATE" : ""}`, [bank.bankKey]);
    const [notes] = await conn.execute(`SELECT * FROM module_overviews WHERE bankKey = ?${lock ? " FOR UPDATE" : ""}`, [bank.bankKey]);
    assert(meta.length === 1 && notes.length <= 1, `Missing or duplicate metadata: ${bank.bankKey}`);
    assert(same([...parse(meta[0].modules)].sort(), bank.modules), `Live module mismatch: ${bank.bankKey}`);
    assert(Number.isSafeInteger(meta[0].contentVersion) && meta[0].contentVersion >= 1, "Invalid content version");
    state.push({ bankKey: bank.bankKey, meta: meta[0], notes: notes[0] ?? null });
  }
  return state;
}

function durableJson(path, value) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const fd = openSync(path, "wx", 0o600);
  try { writeFileSync(fd, JSON.stringify(value, null, 2) + "\n"); fsyncSync(fd); } finally { closeSync(fd); }
}

export async function releaseNotes({ conn, banks, targetSha256, apply = false, baseline, evidencePath, persist = durableJson }) {
  const packageSha256 = digest(banks);
  assert(evidencePath, "A private evidence path is required");
  await conn.beginTransaction();
  let committed = false;
  try {
    const before = await readState(conn, banks, apply);
    const identity = { targetSha256, packageSha256, before };
    const baselineSha256 = digest(identity);
    if (apply) {
      assert(baseline?.mode === "dry-run" && baseline.targetSha256 === targetSha256 && baseline.packageSha256 === packageSha256, "Dry-run target or package mismatch");
      assert(baseline.baselineSha256 === baselineSha256, "Live notes or metadata changed since dry-run");
    }
    const changes = banks.filter((b, i) => !same(before[i].notes ? parse(before[i].notes.overviewsJson) : null, parse(b.overviewsJson)));
    const receipt = { schemaVersion: 1, mode: apply ? "prepared" : "dry-run", createdAt: new Date().toISOString(), ...identity, baselineSha256, changedBanks: changes.map(b => b.bankKey) };
    // Full locked preimage and a prepared receipt are durable before the first write.
    persist(evidencePath, receipt);
    if (!apply) { await conn.rollback(); return receipt; }
    for (const bank of changes) {
      const old = before.find(b => b.bankKey === bank.bankKey);
      if (old.notes) {
        const [result] = await conn.execute("UPDATE module_overviews SET overviewsJson = ? WHERE id = ? AND bankKey = ?", [bank.overviewsJson, old.notes.id, bank.bankKey]);
        assert(result.affectedRows === 1, "Notes update lost its target");
      } else {
        await conn.execute("INSERT INTO module_overviews (bankKey, overviewsJson) VALUES (?, ?)", [bank.bankKey, bank.overviewsJson]);
      }
      const [result] = await conn.execute("UPDATE question_bank_meta SET contentVersion = contentVersion + 1 WHERE id = ? AND contentVersion = ?", [old.meta.id, old.meta.contentVersion]);
      assert(result.affectedRows === 1, "Version update lost its target");
    }
    const after = await readState(conn, banks, true);
    for (let i = 0; i < banks.length; i++) {
      assert(same(parse(after[i].notes.overviewsJson), parse(banks[i].overviewsJson)), "Notes readback mismatch");
      assert(after[i].meta.contentVersion === before[i].meta.contentVersion + (changes.some(b => b.bankKey === banks[i].bankKey) ? 1 : 0), "Version readback mismatch");
      const withoutVersion = ({ contentVersion, ...rest }) => rest;
      assert(same(withoutVersion(before[i].meta), withoutVersion(after[i].meta)), "Unrelated bank metadata changed");
      if (before[i].notes) assert(before[i].notes.id === after[i].notes.id, "Existing notes identity changed");
    }
    persist(`${evidencePath}.verified.json`, { ...receipt, mode: "verified-before-commit", after });
    await conn.commit();
    committed = true;
    const complete = { ...receipt, mode: "committed", after };
    persist(`${evidencePath}.committed.json`, complete);
    return complete;
  } catch (error) {
    if (!committed) await conn.rollback();
    else throw new Error("Notes committed; final receipt write failed. Inspect prepared and verified evidence before retrying.", { cause: error });
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const value = flag => args[args.indexOf(flag) + 1];
  assert(args.includes("--banks") && args.includes("--evidence"), "Usage: --banks key,key --evidence /private/receipt.json [--apply --baseline dry-run.json]");
  const banks = loadNotes(value("--banks").split(","));
  const target = activeScriptConnection();
  assert(target.external && typeof target.options === "object", "Authoritative external target must be explicitly selected");
  const targetSha256 = digest([target.options.host, target.options.port, target.options.database]);
  const apply = args.includes("--apply");
  assert(!apply || args.includes("--baseline"), "Apply requires the dry-run baseline");
  const baseline = apply ? JSON.parse(readFileSync(value("--baseline"), "utf8")) : undefined;
  const evidencePath = resolve(value("--evidence"));
  assert(!evidencePath.startsWith(`${root}/`), "Keep private evidence outside the repository");
  const conn = await mysql.createConnection(target.options);
  try {
    const receipt = await releaseNotes({ conn, banks, targetSha256, apply, baseline, evidencePath });
    console.log(JSON.stringify({ mode: receipt.mode, bankCount: banks.length, changedBanks: receipt.changedBanks, packageSha256: receipt.packageSha256 }));
  } finally { await conn.end(); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
