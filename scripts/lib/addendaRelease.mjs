/**
 * Adds reviewed questions from content/us-banks-addenda to US banks that are already live.
 * Insert only: no question that is already in the database is changed or deleted, and no customer table is read.
 * The only update is question_bank_meta.totalQuestions and contentVersion for the banks in the release record.
 * Used by the texas, california and florida expansion-release scripts.
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { COLUMNS, digest, rawHash, mapRow, projectStored } from './pennsylvaniaRelease.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const VISIBLE = ['approved', 'unreviewed'];
const normalise = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slots = values => values.map(() => '?').join(',');
const json = path => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));

/** state names the release in messages and in the two CONFIRM_ settings that publish needs. */
export function addendaRelease({ state, RELEASE_KEY, ACTOR, BANK_COUNT }) {
  const assert = (ok, message) => { if (!ok) throw new Error(`${state} expansion blocked: ${message}`); };

  function loadPackage() {
    const pin = json(`content/${RELEASE_KEY}.json`);
    assert(pin.releaseKey === RELEASE_KEY && pin.reviewAttribution === ACTOR && pin.banks.length === BANK_COUNT, 'release record is not the expected one');
    const check = spawnSync(process.execPath, [resolve(ROOT, 'scripts/us-bank-addenda.mjs'), 'check', '--all'], { encoding: 'utf8' });
    assert(check.status === 0, `file check failed: ${(check.stderr || check.stdout).slice(-2000)}`);
    const banks = pin.banks.map(({ key, live, added, total, sha256 }) => {
      const bytes = readFileSync(resolve(ROOT, `content/us-banks-addenda/${key}/questions/addendum-${live + 1}-${total}.json`));
      assert(rawHash(bytes) === sha256, `${key} question file differs from the release record`);
      const source = JSON.parse(bytes);
      assert(source.length === added && live + added === total, `${key} count mismatch`);
      source.forEach((row, i) => assert(row.bankKey === key && row.questionNum === live + 1 + i && row.options[row.correctIndex] === row.correctAnswer, `${key} #${row.questionNum} is not valid`));
      return { key, live, added, total, itemIds: source.map(row => row.itemId), rows: source.map(mapRow), modules: [...new Set(source.map(row => row.module))] };
    });
    const total = banks.reduce((n, bank) => n + bank.added, 0);
    assert(total === pin.total, 'total mismatch');
    const body = { releaseKey: RELEASE_KEY, total, banks };
    return { ...body, packageSha256: digest(body) };
  }

  return insertOnlyRelease({ state, RELEASE_KEY, ACTOR, loadPackage });
}

/** Share the existing transaction, read-back and confirmation gates with other
 * pinned local sources. Their loader is responsible for validating the package. */
export function insertOnlyRelease({ state, RELEASE_KEY, ACTOR, loadPackage, validateBaseline }) {
  const NAME = state.toUpperCase();
  const assert = (ok, message) => { if (!ok) throw new Error(`${state} expansion blocked: ${message}`); };
  const stable = row => ({ ...projectStored(row), id: row.id, reviewStatus: row.reviewStatus, reviewedBy: row.reviewedBy ?? null, reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null });
  const metaIdentity = ({ totalQuestions, contentVersion, ...rest }) => rest;

  async function read(connection, keys, lock) {
    const suffix = lock ? ' FOR UPDATE' : '';
    const [questions] = await connection.execute(`SELECT id,${COLUMNS.map(c => `\`${c}\``).join(',')},reviewStatus,reviewedBy,reviewedAt FROM questions WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey,questionNum${suffix}`, keys);
    const [meta] = await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey IN (${slots(keys)}) ORDER BY bankKey${suffix}`, keys);
    const [receipts] = await connection.execute(`SELECT questionId,bankKey,questionNum,contentHash FROM question_content_snapshots WHERE releaseKey = ? ORDER BY bankKey,questionNum${suffix}`, [RELEASE_KEY]);
    return { questions, meta, receipts };
  }
  async function outside(connection, keys) {
    const [rows] = await connection.execute(`SELECT bankKey,reviewStatus,COUNT(*) AS n,MAX(id) AS lastId FROM questions WHERE bankKey NOT IN (${slots(keys)}) GROUP BY bankKey,reviewStatus ORDER BY bankKey,reviewStatus`, keys);
    return digest(rows.map(row => ({ ...row, n: Number(row.n) })));
  }

  /** Decide from the live rows whether the banks are ready, already done, or need a person to look. */
  function plan(pkg, { questions, meta, receipts }) {
    const problems = [], banks = [];
    if (receipts.length && receipts.length !== pkg.total) problems.push(`found ${receipts.length} receipts of ${pkg.total}; an earlier run needs to be reconciled`);
    for (const bank of pkg.banks) {
      const rows = questions.filter(row => row.bankKey === bank.key), info = meta.find(row => row.bankKey === bank.key);
      const byNumber = new Map(rows.map(row => [row.questionNum, row]));
      banks.push({ bank: bank.key, live: rows.length, add: bank.added, after: bank.total });
      if (byNumber.size !== rows.length) problems.push(`${bank.key}: duplicate question numbers`);
      if (!info) { problems.push(`${bank.key}: no question_bank_meta row`); continue; }
      if (validateBaseline) problems.push(...validateBaseline(bank, rows, info, receipts));
      if (receipts.length === pkg.total) {
        for (const item of bank.rows) {
          const row = byNumber.get(item.questionNum);
          if (!row || digest(projectStored(row)) !== digest(item) || row.reviewStatus !== 'approved') { problems.push(`${bank.key} #${item.questionNum}: published row differs`); break; }
        }
        if (rows.length !== bank.total) problems.push(`${bank.key}: expected ${bank.total} questions, found ${rows.length}`);
        if (Number(info.totalQuestions) !== rows.filter(row => VISIBLE.includes(row.reviewStatus)).length) problems.push(`${bank.key}: stored total is wrong`);
        continue;
      }
      if (rows.length !== bank.live) problems.push(`${bank.key}: expected ${bank.live} live questions, found ${rows.length}`);
      if (rows.some(row => row.questionNum > bank.live)) problems.push(`${bank.key}: a new question number is already used`);
      const modules = JSON.stringify(JSON.parse(info.modules));
      for (const module of bank.modules) if (!modules.includes(JSON.stringify(module))) problems.push(`${bank.key}: section "${module}" is not in the live bank`);
      const stems = new Set(rows.map(row => normalise(row.question)));
      for (const item of bank.rows) if (stems.has(normalise(item.question))) problems.push(`${bank.key} #${item.questionNum}: question text is already live`);
    }
    return { state: problems.length ? 'blocked' : receipts.length ? 'already-published' : 'ready', problems, banks };
  }

  async function publish(connection, pkg, now = new Date()) {
    const { packageSha256, ...body } = pkg;
    assert(digest(body) === packageSha256, 'package changed after it was checked');
    const keys = pkg.banks.map(bank => bank.key);
    const reviewedAt = new Date(Math.floor(now.getTime() / 1000) * 1000);
    const [lock] = await connection.execute('SELECT GET_LOCK(?, 0) AS acquired', [RELEASE_KEY]);
    assert(Number(lock[0]?.acquired) === 1, 'another run is in progress');
    let open = false;
    try {
      await connection.execute("SET SESSION time_zone = '+00:00'");
      await connection.beginTransaction(); open = true;
      const outsideBefore = await outside(connection, keys);
      const before = await read(connection, keys, true), ready = plan(pkg, before);
      assert(ready.state !== 'blocked', ready.problems.slice(0, 20).join('; '));
      if (ready.state === 'already-published') { await connection.rollback(); open = false; return { state: 'already-published', inserted: 0, packageSha256 }; }
      const fields = [...COLUMNS, 'reviewStatus', 'reviewedBy', 'reviewedAt'];
      for (const bank of pkg.banks) {
        const [insert] = await connection.execute(`INSERT INTO questions (${fields.map(c => `\`${c}\``).join(',')}) VALUES ${bank.rows.map(() => `(${slots(fields)})`).join(',')}`,
          bank.rows.flatMap(row => [...COLUMNS.map(c => row[c]), 'approved', ACTOR, reviewedAt]));
        assert(insert.affectedRows === bank.added, `${bank.key}: insert count mismatch`);
        const [stored] = await connection.execute('SELECT id,questionNum FROM questions WHERE bankKey = ? AND questionNum > ? ORDER BY questionNum', [bank.key, bank.live]);
        assert(stored.length === bank.added, `${bank.key}: stored count mismatch`);
        const receipts = stored.flatMap((row, i) => {
          const item = bank.rows[i];
          assert(row.questionNum === item.questionNum, `${bank.key}: stored order mismatch`);
          const payload = { kind: 'additive-insert', before: null, packageSha256, sourceItemId: bank.itemIds[i], inserted: { id: row.id, ...item, reviewStatus: 'approved', reviewedBy: ACTOR, reviewedAt: reviewedAt.toISOString() } };
          return [RELEASE_KEY, bank.key, row.id, row.questionNum, 0, digest(payload), JSON.stringify(payload)];
        });
        await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${stored.map(() => '(?,?,?,?,?,?,?)').join(',')}`, receipts);
        const visible = bank.added + before.questions.filter(row => row.bankKey === bank.key && VISIBLE.includes(row.reviewStatus)).length;
        const [update] = await connection.execute('UPDATE question_bank_meta SET totalQuestions = ?, contentVersion = contentVersion + 1 WHERE bankKey = ?', [visible, bank.key]);
        assert(update.affectedRows === 1, `${bank.key}: total not updated`);
      }
      const after = await read(connection, keys, true), done = plan(pkg, after);
      assert(done.state === 'already-published', `read-back failed: ${done.problems.slice(0, 10).join('; ')}`);
      const byId = new Map(after.questions.map(row => [row.id, row]));
      assert(after.questions.length === before.questions.length + pkg.total && before.questions.every(row => byId.has(row.id) && digest(stable(row)) === digest(stable(byId.get(row.id)))), 'an existing question changed');
      for (const row of before.meta) {
        const next = after.meta.find(item => item.bankKey === row.bankKey);
        assert(JSON.stringify(metaIdentity(row)) === JSON.stringify(metaIdentity(next)) && Number(next.contentVersion) === Number(row.contentVersion) + 1, `${row.bankKey}: bank settings changed`);
      }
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
    if (mode === 'dry-run') return console.log(JSON.stringify({ ...summary, banks: pkg.banks.map(b => `${b.key}: ${b.live} + ${b.added} = ${b.total}`) }, null, 1));
    const { activeScriptConnection } = await import('./activeScriptConnection.mjs');
    const target = activeScriptConnection();
    assert(target.external && target.options.ssl?.rejectUnauthorized === true && target.options.ssl?.verifyIdentity === true, 'the live external database with verified TLS is required');
    const targetSha256 = digest({ host: target.options.host, port: target.options.port, database: target.options.database });
    if (mode === 'publish') assert(process.env[`CONFIRM_${NAME}_PACKAGE`] === pkg.packageSha256 && process.env[`CONFIRM_${NAME}_TARGET`] === targetSha256, `set CONFIRM_${NAME}_PACKAGE and CONFIRM_${NAME}_TARGET to the values printed by preflight`);
    const { default: mysql } = await import('mysql2/promise');
    const connection = await mysql.createConnection({ ...target.options, timezone: 'Z', multipleStatements: false });
    try {
      if (mode === 'publish') return console.log(JSON.stringify({ ...summary, targetSha256, ...await publish(connection, pkg) }, null, 1));
      const result = plan(pkg, await read(connection, pkg.banks.map(b => b.key), false));
      console.log(JSON.stringify({ ...summary, targetSha256, ...result }, null, 1));
      if (result.state !== (mode === 'verify' ? 'already-published' : 'ready')) process.exitCode = 1;
    } finally { await connection.end(); }
  }

  return { loadPackage, plan, publish, main };
}
