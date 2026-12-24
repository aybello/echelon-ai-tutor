/**
 * Publishes complete new US practice banks from content/us-banks: questions, bank settings, mock topic mix and study notes.
 * Insert only. Every bank must be absent from the database. No customer table is read and no existing row is changed.
 * Used by scripts/california-grades-release.mjs and scripts/florida-classes-release.mjs.
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBank, lintSources, validateBank } from './usBank.mjs';
import { COLUMNS, digest, rawHash, mapRow, projectStored } from './pennsylvaniaRelease.mjs';
import { loadNotes } from '../push-us-overviews.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const TABLES = ['questions', 'question_bank_meta', 'module_overviews', 'question_content_snapshots'];
const slots = values => values.map(() => '?').join(',');
const ordered = value => JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))));

/** state names the release in messages and in the two CONFIRM_ settings that publish needs. */
export function newBanksRelease({ state, RELEASE_KEY, ACTOR, BANK_COUNT }) {
  const NAME = state.toUpperCase();
  const assert = (ok, message) => { if (!ok) throw new Error(`${state} new banks blocked: ${message}`); };

  function loadPackage() {
    const pin = JSON.parse(readFileSync(resolve(ROOT, `content/${RELEASE_KEY}.json`), 'utf8'));
    assert(pin.releaseKey === RELEASE_KEY && pin.reviewAttribution === ACTOR && pin.banks.length === BANK_COUNT, 'release record is not the expected one');
    const banks = pin.banks.map(({ key, count, mockCount, sha256, notesSha256, moduleTargets }) => {
      const dir = resolve(ROOT, 'content/us-banks', key), file = name => readFileSync(resolve(dir, name));
      const bytes = file(`questions/bank-${count}.json`), config = JSON.parse(file('config.json')), source = JSON.parse(bytes);
      assert(rawHash(bytes) === sha256, `${key} question file differs from the release record`);
      const texts = { 'conceptual.txt': file('source/conceptual.txt').toString('utf8'), 'calculations.txt': file('source/calculations.txt').toString('utf8') };
      assert(lintSources(config, texts).valid && validateBank(config, source).valid, `${key} does not pass the bank checks`);
      assert(JSON.stringify(buildBank(config, texts), null, 2) + '\n' === bytes.toString('utf8'), `${key} question file does not match its source`);
      assert(source.length === count && source.every((row, i) => row.bankKey === key && row.questionNum === i + 1), `${key} count mismatch`);
      const modules = [...new Set(source.map(row => row.module))];
      const [notes] = loadNotes([key]);
      assert(notes.sourceSha256 === notesSha256, `${key} study notes differ from the release record`);
      assert(JSON.stringify(Object.keys(moduleTargets).sort()) === JSON.stringify([...modules].sort()), `${key} topic mix does not match its topics`);
      assert(Object.entries(moduleTargets).every(([module, n]) => Number.isInteger(n) && n > 0 && n <= source.filter(row => row.module === module).length)
        && Object.values(moduleTargets).reduce((a, b) => a + b, 0) === mockCount, `${key} topic mix does not add up to its mock exam`);
      return { key, count, modules, moduleTargets, notes: notes.overviewsJson, itemIds: source.map(row => row.itemId), rows: source.map(mapRow) };
    });
    const total = banks.reduce((n, bank) => n + bank.count, 0);
    assert(total === pin.total, 'total mismatch');
    const body = { releaseKey: RELEASE_KEY, total, banks };
    return { ...body, packageSha256: digest(body) };
  }

  async function read(connection, keys, lock = false) {
    const suffix = lock ? ' FOR UPDATE' : '';
    const [questions] = await connection.execute(`SELECT id,${COLUMNS.map(c => `\`${c}\``).join(',')},reviewStatus,reviewedBy FROM questions WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey,questionNum${suffix}`, keys);
    const [meta] = await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${suffix}`, keys);
    const [notes] = await connection.execute(`SELECT bankKey,overviewsJson FROM module_overviews WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${suffix}`, keys);
    const [receipts] = await connection.execute(`SELECT questionId,bankKey,questionNum FROM question_content_snapshots WHERE releaseKey = ? ORDER BY questionId${suffix}`, [RELEASE_KEY]);
    return { questions, meta, notes, receipts };
  }
  /** Counts of everything this release must leave alone. */
  async function outside(connection, keys) {
    const [questions] = await connection.execute(`SELECT bankKey,reviewStatus,COUNT(*) AS n,MAX(id) AS lastId FROM questions WHERE bankKey NOT IN (${slots(keys)}) GROUP BY bankKey,reviewStatus ORDER BY bankKey,reviewStatus`, keys);
    const [meta] = await connection.execute(`SELECT bankKey,totalQuestions,contentVersion FROM question_bank_meta WHERE bankKey NOT IN (${slots(keys)}) ORDER BY bankKey`, keys);
    const [notes] = await connection.execute(`SELECT bankKey,LENGTH(overviewsJson) AS n FROM module_overviews WHERE bankKey NOT IN (${slots(keys)}) ORDER BY bankKey`, keys);
    return digest([questions, meta, notes].map(rows => rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v])))));
  }

  /** ready: nothing is there yet. already-published: everything is there and matches. Anything else is blocked. */
  function plan(pkg, { questions, meta, notes, receipts }) {
    const banks = pkg.banks.map(bank => ({ bank: bank.key, live: questions.filter(row => row.bankKey === bank.key).length, add: bank.count }));
    if (![questions, meta, notes, receipts].some(rows => rows.length)) return { state: 'ready', problems: [], banks };
    const problems = [];
    if (receipts.length !== pkg.total) problems.push(`found ${receipts.length} receipts of ${pkg.total}; an earlier run needs to be reconciled`);
    for (const bank of pkg.banks) {
      const rows = questions.filter(row => row.bankKey === bank.key), info = meta.filter(row => row.bankKey === bank.key), note = notes.filter(row => row.bankKey === bank.key);
      if (rows.length !== bank.count) problems.push(`${bank.key}: expected ${bank.count} questions, found ${rows.length}`);
      const differs = rows.find((row, i) => !bank.rows[i] || digest(projectStored(row)) !== digest(bank.rows[i]) || row.reviewStatus !== 'approved');
      if (differs) problems.push(`${bank.key} #${differs.questionNum}: stored question differs`);
      if (info.length !== 1 || info[0].modules !== JSON.stringify(bank.modules) || Number(info[0].totalQuestions) !== bank.count
        || ordered(JSON.parse(info[0].moduleTargets ?? '{}')) !== ordered(bank.moduleTargets)) problems.push(`${bank.key}: bank settings are missing or differ`);
      if (note.length !== 1 || note[0].overviewsJson !== bank.notes) problems.push(`${bank.key}: study notes are missing or differ`);
    }
    return { state: problems.length ? 'blocked' : 'already-published', problems, banks };
  }

  async function publish(connection, pkg, now = new Date()) {
    const { packageSha256, ...body } = pkg;
    assert(digest(body) === packageSha256, 'package changed after it was checked');
    const keys = pkg.banks.map(bank => bank.key), reviewedAt = new Date(Math.floor(now.getTime() / 1000) * 1000);
    const [lock] = await connection.execute('SELECT GET_LOCK(?, 0) AS acquired', [RELEASE_KEY]);
    assert(Number(lock[0]?.acquired) === 1, 'another run is in progress');
    let open = false;
    try {
      await connection.execute("SET SESSION time_zone = '+00:00'");
      const [engines] = await connection.execute(`SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND ENGINE = 'InnoDB' AND TABLE_NAME IN (${slots(TABLES)})`, TABLES);
      assert(engines.length === TABLES.length, 'a table is missing or cannot be rolled back');
      await connection.beginTransaction(); open = true;
      const outsideBefore = await outside(connection, keys);
      const ready = plan(pkg, await read(connection, keys, true));
      assert(ready.state !== 'blocked', ready.problems.slice(0, 20).join('; '));
      if (ready.state === 'already-published') { await connection.rollback(); open = false; return { state: 'already-published', inserted: 0, packageSha256 }; }
      const fields = [...COLUMNS, 'reviewStatus', 'reviewedBy', 'reviewedAt'];
      for (const bank of pkg.banks) {
        const [insert] = await connection.execute(`INSERT INTO questions (${fields.map(c => `\`${c}\``).join(',')}) VALUES ${bank.rows.map(() => `(${slots(fields)})`).join(',')}`,
          bank.rows.flatMap(row => [...COLUMNS.map(c => row[c]), 'approved', ACTOR, reviewedAt]));
        assert(insert.affectedRows === bank.count, `${bank.key}: insert count mismatch`);
        const [stored] = await connection.execute('SELECT id,questionNum FROM questions WHERE bankKey = ? ORDER BY questionNum', [bank.key]);
        assert(stored.length === bank.count && stored.every((row, i) => row.questionNum === i + 1), `${bank.key}: stored count or order mismatch`);
        await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${stored.map(() => '(?,?,?,?,?,?,?)').join(',')}`,
          stored.flatMap((row, i) => {
            const payload = { kind: 'additive-insert', before: null, packageSha256, sourceItemId: bank.itemIds[i], inserted: { id: row.id, ...bank.rows[i], reviewStatus: 'approved', reviewedBy: ACTOR, reviewedAt: reviewedAt.toISOString() } };
            return [RELEASE_KEY, bank.key, row.id, row.questionNum, 0, digest(payload), JSON.stringify(payload)];
          }));
        await connection.execute('INSERT INTO question_bank_meta (bankKey,modules,moduleTargets,totalQuestions,contentVersion,blueprintVersion) VALUES (?,?,?,?,1,1)', [bank.key, JSON.stringify(bank.modules), JSON.stringify(bank.moduleTargets), bank.count]);
        await connection.execute('INSERT INTO module_overviews (bankKey,overviewsJson) VALUES (?,?)', [bank.key, bank.notes]);
      }
      const done = plan(pkg, await read(connection, keys, true));
      assert(done.state === 'already-published', `read-back failed: ${done.problems.slice(0, 10).join('; ')}`);
      assert(await outside(connection, keys) === outsideBefore, 'a bank outside this release changed');
      await connection.commit(); open = false;
      return { state: 'published', inserted: pkg.total, packageSha256, reviewedAt: reviewedAt.toISOString(), banks: done.banks };
    } catch (error) {
      if (open) await connection.rollback();
      throw error;
    } finally {
      await connection.execute('SELECT RELEASE_LOCK(?)', [RELEASE_KEY]).catch(() => {});
    }
  }

  async function main() {
    const mode = process.argv.find(arg => arg.startsWith('--mode='))?.slice(7) ?? 'dry-run';
    assert(['dry-run', 'preflight', 'publish', 'verify'].includes(mode), 'unknown mode');
    const pkg = loadPackage();
    const summary = { mode, releaseKey: RELEASE_KEY, packageSha256: pkg.packageSha256, questions: pkg.total };
    if (mode === 'dry-run') return console.log(JSON.stringify({ ...summary, banks: pkg.banks.map(b => `${b.key}: ${b.count} questions, ${b.modules.length} study topics`) }, null, 1));
    const { activeScriptConnection } = await import('./activeScriptConnection.mjs');
    const target = activeScriptConnection();
    assert(target.external && target.options.ssl?.rejectUnauthorized === true && target.options.ssl?.verifyIdentity === true, 'the live external database with verified TLS is required');
    const targetSha256 = digest({ host: target.options.host, port: target.options.port, database: target.options.database });
    if (mode === 'publish') assert(process.env[`CONFIRM_${NAME}_PACKAGE`] === pkg.packageSha256 && process.env[`CONFIRM_${NAME}_TARGET`] === targetSha256, `set CONFIRM_${NAME}_PACKAGE and CONFIRM_${NAME}_TARGET to the values printed by preflight`);
    const { default: mysql } = await import('mysql2/promise');
    const connection = await mysql.createConnection({ ...target.options, timezone: 'Z', multipleStatements: false });
    try {
      if (mode === 'publish') return console.log(JSON.stringify({ ...summary, targetSha256, ...await publish(connection, pkg) }, null, 1));
      const result = plan(pkg, await read(connection, pkg.banks.map(b => b.key)));
      console.log(JSON.stringify({ ...summary, targetSha256, ...result }, null, 1));
      if (result.state !== (mode === 'verify' ? 'already-published' : 'ready')) process.exitCode = 1;
    } finally { await connection.end(); }
  }

  return { loadPackage, plan, publish, main };
}
