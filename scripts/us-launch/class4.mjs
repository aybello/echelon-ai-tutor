// Explicit Manus operation, scoped to two metadata rows. Read-only by default.
import assert from "node:assert/strict";
import {
  closeSync,
  constants,
  fstatSync,
  fsyncSync,
  openSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { requireActiveTarget } from "./private-audit.mjs";
import { banks, class4Plan, digest } from "./class4-plan.mjs";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const hash = /^[0-9a-f]{64}$/;
const metadataSQL = `SELECT id, bankKey, modules, moduleTargets, formulaLinks, totalQuestions,
  contentVersion, blueprintVersion, minCalcPerMock, recallTargetPct
  FROM question_bank_meta WHERE bankKey IN (?, ?) ORDER BY bankKey`;
const questionsSQL = `SELECT id, bankKey, questionNum, module, difficulty, question, options, correctIndex,
  explanation, steps, tip, isCalc, topic, cognitiveLevel, reviewStatus
  FROM questions WHERE bankKey IN (?, ?) AND reviewStatus IN ('approved', 'unreviewed')
  ORDER BY bankKey, questionNum, id`;
const updateSQL = `UPDATE question_bank_meta SET modules = ?, moduleTargets = ?, blueprintVersion = ?,
  minCalcPerMock = ?, recallTargetPct = ?, contentVersion = contentVersion + 1
  WHERE id = ? AND bankKey = ? AND blueprintVersion = ? AND contentVersion = ?`;

function privateParent(path) {
  assert(isAbsolute(path) && resolve(path) === path);
  const dir = dirname(path);
  assert(
    dir === realpathSync(dir) && dir !== root && !dir.startsWith(root + sep)
  );
  const stat = statSync(dir);
  assert(
    stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o077)
  );
  return dir;
}

export function saveSnapshot(path, snapshot) {
  const dir = privateParent(path);
  const json = JSON.stringify(snapshot);
  assert(Buffer.byteLength(json) < 1024 * 1024);
  const fd = openSync(path, "wx", 0o600);
  try {
    writeFileSync(fd, json);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  const parent = openSync(dir, "r");
  try {
    fsyncSync(parent);
  } finally {
    closeSync(parent);
  }
}

export function loadPrivateSnapshot(path, original) {
  privateParent(path);
  const fd = openSync(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
  );
  try {
    const info = fstatSync(fd);
    assert(
      info.isFile() &&
        info.nlink === 1 &&
        info.uid === process.getuid() &&
        !(info.mode & 0o077) &&
        info.size < 1024 * 1024
    );
    const snapshot = JSON.parse(readFileSync(fd, "utf8"));
    assert(digest(snapshot) === original);
    return { snapshot, original };
  } finally {
    closeSync(fd);
  }
}

export function loadSnapshot(path, original) {
  const restore = loadPrivateSnapshot(path, original);
  assert(restore.snapshot.action === "upgrade");
  return restore;
}

export function class4Args(args, env) {
  requireActiveTarget(env);
  const options = {
    active: { type: "boolean" },
    apply: { type: "string" },
    backup: { type: "string" },
    restore: { type: "string" },
    original: { type: "string" },
  };
  const { values, tokens } = parseArgs({ args, options, tokens: true });
  assert(values.active && tokens.length === Object.keys(values).length);
  const { apply, backup, restore, original } = values;
  assert(
    (apply === undefined && backup === undefined) ||
      (hash.test(apply) && backup && isAbsolute(backup))
  );
  assert(
    (restore === undefined && original === undefined) ||
      (hash.test(original) && restore && isAbsolute(restore))
  );
  if (apply) {
    const action = restore ? "rollback" : "upgrade";
    assert(env.ECHELON_CLASS4_APPROVAL === `approved-${action}-${apply}`);
    // A metadata preimage cannot replace the operator's verified recovery point.
    assert(env.ECHELON_CLASS4_BACKUP_REFERENCE?.trim());
  }
  return {
    apply,
    backup,
    backupReference: apply
      ? env.ECHELON_CLASS4_BACKUP_REFERENCE.trim()
      : undefined,
    restore: restore ? loadSnapshot(restore, original) : undefined,
  };
}

export function class4Target(options) {
  assert(
    options.ssl?.rejectUnauthorized === true &&
      options.ssl.verifyIdentity === true
  );
  const { host, port, database } = options;
  assert(
    host &&
      port &&
      database &&
      !/^(echelon_(upgrade_|standalone_)?ci|exam_dates_test_.*)$/i.test(
        database
      )
  );
  return digest({ host, port, database });
}

export async function runClass4(
  db,
  options,
  { apply, backup, restore, backupReference } = {}
) {
  const target = class4Target(options);
  const lock = apply ? " FOR UPDATE" : "";
  if (apply) assert(backupReference?.trim());
  let committing = false;
  await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
  await db.query(
    apply
      ? "START TRANSACTION READ WRITE"
      : "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY"
  );
  try {
    const [selected] = await db.execute("SELECT DATABASE() AS selectedSchema");
    assert(
      selected.length === 1 && selected[0].selectedSchema === options.database
    );
    if (apply) {
      const [tables] =
        await db.execute(`SELECT ENGINE AS storageEngine FROM information_schema.tables
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('question_bank_meta','questions')`);
      assert(
        tables.length === 2 && tables.every(t => t.storageEngine === "InnoDB")
      );
    }
    const [metadata] = await db.execute(metadataSQL + lock, banks);
    const [questions] = await db.execute(questionsSQL + lock, banks);
    const { report, snapshot } = class4Plan(
      target,
      metadata,
      questions,
      restore
    );
    if (!apply) {
      await db.rollback();
      return { ...report, committed: false };
    }
    assert(report.eligible && report.plan === apply);
    saveSnapshot(backup, snapshot);
    if (!restore) loadSnapshot(backup, apply);
    for (const [index, after] of snapshot.after.entries()) {
      const prior = snapshot.before[index];
      const [result] = await db.execute(updateSQL, [
        after.modules,
        after.moduleTargets,
        after.blueprintVersion,
        after.minCalcPerMock,
        after.recallTargetPct,
        prior.id,
        banks[index],
        prior.blueprintVersion,
        prior.contentVersion,
      ]);
      assert(result.affectedRows === 1 && !result.warningStatus);
    }
    const [actual] = await db.execute(metadataSQL + lock, banks);
    assert.deepEqual(actual, snapshot.after);
    const [unchanged] = await db.execute(questionsSQL + lock, banks);
    assert(digest(unchanged) === snapshot.questions);
    committing = true;
    await db.commit();
    const receipt = {
      action: report.action,
      committed: true,
      plan: report.plan,
      banks: actual.map(m => ({
        bank: m.bankKey,
        blueprintVersion: m.blueprintVersion,
        contentVersion: m.contentVersion,
      })),
    };
    saveSnapshot(backup + ".committed.json", {
      ...receipt,
      backupReference,
      checkedUtc: new Date().toISOString(),
    });
    return receipt;
  } catch (error) {
    if (!committing) await db.rollback();
    throw error;
  }
}

async function main() {
  assert(realpathSync(process.cwd()) === root);
  const args = class4Args(process.argv.slice(2), process.env);
  const { activeDatabaseSettings } = await import("../../server/db.ts");
  const { databasePoolOptions } =
    await import("../../server/_core/databaseTls.ts");
  const { default: mysql } = await import("mysql2/promise");
  const settings = activeDatabaseSettings();
  const { connectionLimit, queueLimit, waitForConnections, ...options } =
    databasePoolOptions(settings.connectionString, settings);
  class4Target(options);
  const db = await mysql.createConnection({
    ...options,
    multipleStatements: false,
  });
  try {
    const report = await runClass4(db, options, args);
    console.log(JSON.stringify(report, null, 2));
    if (!report.committed && !report.eligible) process.exitCode = 1;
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
      "HOLD. Class IV operation incomplete. Verify the selected target, approval, snapshot and current metadata before any retry."
    );
    process.exitCode = 2;
  });
}
