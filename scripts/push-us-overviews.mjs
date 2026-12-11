#!/usr/bin/env node
/**
 * push-us-overviews.mjs
 *
 * Seeds / updates module topic-notes (study-note overviews) for every US state
 * practice bank. Reads each bank's authored overviews from
 *   content/us-banks/<bankKey>/overviews.json   ( { moduleName: ModuleOverview } )
 * and upserts the JSON into the module_overviews table keyed by bankKey.
 *
 * Idempotent. Safe to re-run. Only touches rows for US bank keys present on disk.
 *
 * Run from project root with DATABASE_URL set:
 *   node scripts/push-us-overviews.mjs
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

dotenv.config();
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL not set");
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const banksDir = join(root, "content", "us-banks");

function collect() {
  const out = [];
  for (const bankKey of readdirSync(banksDir)) {
    const file = join(banksDir, bankKey, "overviews.json");
    if (!existsSync(file)) continue;
    let data;
    try {
      data = JSON.parse(readFileSync(file, "utf8"));
    } catch (err) {
      console.error(`⚠️  skipping ${bankKey}: malformed overviews.json (${err.message})`);
      continue;
    }
    const moduleCount = Object.keys(data).length;
    if (moduleCount === 0) continue;
    out.push({ bankKey, overviewsJson: JSON.stringify(data), moduleCount });
  }
  return out;
}

async function main() {
  const rows = collect();
  if (rows.length === 0) {
    console.log("No US bank overviews.json files found — nothing to do.");
    return;
  }
  const conn = await mysql.createConnection(DATABASE_URL);
  console.log(`Connected. Seeding ${rows.length} US bank overview sets.\n`);
  let inserted = 0, updated = 0;
  for (const { bankKey, overviewsJson, moduleCount } of rows) {
    const [res] = await conn.execute(
      `UPDATE module_overviews SET overviewsJson = ? WHERE bankKey = ?`,
      [overviewsJson, bankKey]
    );
    if (res.affectedRows === 0) {
      await conn.execute(
        `INSERT INTO module_overviews (bankKey, overviewsJson) VALUES (?, ?)`,
        [bankKey, overviewsJson]
      );
      inserted++;
      console.log(`✅ Inserted  ${bankKey}  (${moduleCount} modules)`);
    } else {
      updated++;
      console.log(`✅ Updated   ${bankKey}  (${moduleCount} modules)`);
    }
  }
  await conn.end();
  console.log(`\n🎉 Done. ${inserted} inserted, ${updated} updated.`);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});
