/**
 * Loads one electrician course from its private package: 500 practice questions, a reserved mock pool and written
 * flashcards. Each course has a small script of its own that names its package and calls this engine.
 *
 * No customer table is read and no other bank is changed. The repository is public, so a package is never committed.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLUMNS, digest, rawHash, mapRow, projectStored } from './pennsylvaniaRelease.mjs';


const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const FIRST = 1001, COUNT = 500, HIDDEN = 'in_review', VISIBLE = 'approved';
const TABLES = ['questions', 'question_bank_meta', 'question_content_snapshots'];
const ordered = value => JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))));
const text = value => typeof value === 'string' && value.trim() === value && value.length > 0;

/**
 * label        name used in every message
 * sets         stored bank key and first number of the mock questions and the cards
 * mixTotal     what the topic counts in the release record must add up to
 * confirm      prefix of the two environment variables that confirm a change
 * packageCheck content rules run with the server's own code
 */
export function privateCourseRelease({ label, releaseKey: RELEASE_KEY, actor: ACTOR, bank: BANK, privateFolder: PRIVATE_FOLDER, recordFile, sets: PRIVATE_SETS, cardPrefix, mixTotal, confirm, packageCheck }) {
  const PRIVATE_KEY = `${RELEASE_KEY}-private`;
  const assert = (ok, message) => { if (!ok) throw new Error(`${label} release blocked: ${message}`); };

  function checkRows(rows, moduleTargets) {
    assert(Array.isArray(rows) && rows.length === COUNT, `expected ${COUNT} questions`);
    const stems = new Set(), ids = new Set();
    rows.forEach((row, i) => {
      const where = `question ${row.questionNum}`;
      assert(row.bankKey === BANK && row.questionNum === FIRST + i, `${where}: wrong bank or number`);
      assert(text(row.itemId) && !ids.has(row.itemId), `${where}: missing or repeated item id`); ids.add(row.itemId);
      for (const field of ['module', 'topic', 'question', 'explanation', 'sourceTitle', 'sourceReference', 'sourceUrl', 'blueprintObjective']) assert(text(row[field]), `${where}: ${field} is missing`);
      assert(row.topic.length <= 128 && row.blueprintObjective.length <= 255, `${where}: text too long`);
      assert(Object.hasOwn(moduleTargets, row.module), `${where}: unknown module`);
      assert(['easy', 'medium', 'hard'].includes(row.difficulty) && ['recall', 'application'].includes(row.cognitiveLevel) && ['yes', 'no'].includes(row.isCalc), `${where}: bad classification`);
      assert(Array.isArray(row.options) && row.options.length === 4 && row.options.every(text) && new Set(row.options.map(o => o.toLowerCase())).size === 4, `${where}: needs four different options`);
      assert(Number.isInteger(row.correctIndex) && row.correctIndex >= 0 && row.correctIndex <= 3, `${where}: bad answer key`);
      const steps = row.steps === null ? null : JSON.parse(row.steps);
      assert(row.isCalc === 'yes' ? steps?.length >= 3 && steps.every(step => text(step.l) && text(step.c) && Object.keys(step).length === 2) : steps === null, `${where}: bad worked steps`);
      const stem = row.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      assert(!stems.has(stem), `${where}: repeated question`); stems.add(stem);
    });
  }

  const readRecord = () => JSON.parse(readFileSync(resolve(ROOT, recordFile), 'utf8'));

  function checkRecord(record) {
    const { packageSha256, ...pinned } = record;
    assert(digest(pinned) === packageSha256 && record.releaseKey === RELEASE_KEY && record.reviewAttribution === ACTOR, 'the committed release record is not the expected one');
    return record;
  }

  /** Read the private folder and accept it only if it is exactly the package named in the committed record. */
  function loadPackage({ folder = resolve(ROOT, PRIVATE_FOLDER), record = readRecord() } = {}) {
    assert(existsSync(folder), `there is no ${label} package at ${folder}. Ask the owner for the ${label} package, unzip it outside this checkout and add --package=<folder>. Never commit it`);
    const { packageSha256, moduleTargets } = checkRecord(record);
    const bytes = name => {
      assert(existsSync(resolve(folder, name)), `${name} is missing from ${folder}. Ask the owner for the complete ${label} package`);
      return readFileSync(resolve(folder, name));
    };
    assert(ordered(JSON.parse(bytes('release.json'))) === ordered(record), `this ${label} package belongs to a different version of the code. Ask the owner for the package that matches this commit`);
    const files = Object.fromEntries(['practice', 'mock', 'cards'].map(set => {
      const content = bytes(record[set].file);
      assert(rawHash(content) === record[set].sha256, `${record[set].file} differs from the release record`);
      return [set, JSON.parse(content)];
    }));
    checkRows(files.practice, moduleTargets);
    assert(Object.values(moduleTargets).reduce((a, b) => a + b, 0) === mixTotal, `topic mix must add up to ${mixTotal}`);
    assert(files.mock.version === record.mock.version, 'mock version differs from the release record');
    const privateRows = Object.entries(PRIVATE_SETS).flatMap(([set, { bankKey, first }]) => {
      const items = set === 'mock' ? files.mock.questions : files.cards;
      assert(items.length === record[set].count, `expected ${record[set].count} ${set} items`);
      const rows = items.map((item, i) => {
        assert(set === 'mock' ? item.num === first + i : item.id === `${cardPrefix}${String(i + 1).padStart(3, '0')}`, `${set} item ${i + 1} is out of order`);
        const payload = JSON.stringify(item);
        return { bankKey, questionNum: first + i, contentHash: rawHash(payload), payload };
      });
      assert(rawHash(rows.map(row => `${row.questionNum}:${row.contentHash}`).join('\n')) === record[set].rowsSha256, `${set} rows differ from the release record`);
      return rows;
    });
    const body = { releaseKey: RELEASE_KEY, packageSha256, total: COUNT, modules: Object.keys(moduleTargets), moduleTargets, itemIds: files.practice.map(row => row.itemId), rows: files.practice.map(mapRow), privateRows };
    return { ...body, contentSha256: digest(body) };
  }

  /** Content rules and 300 trial mocks, run with the server's own code in a process that holds no credentials. */
  function checkContent(folder = resolve(ROOT, PRIVATE_FOLDER)) {
    const run = spawnSync(process.execPath, ['--import', 'tsx', resolve(ROOT, packageCheck), folder], { cwd: ROOT, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME } });
    const reason = run.stderr?.split('\n').find(line => line.startsWith(`${label} package check failed`));
    assert(run.status === 0, reason ?? 'the content checks could not run. Run pnpm install, then try again');
    return JSON.parse(run.stdout);
  }

  async function read(connection, lock = false) {
    const suffix = lock ? ' FOR UPDATE' : '';
    const [questions] = await connection.execute(`SELECT id,${COLUMNS.map(c => `\`${c}\``).join(',')},reviewStatus FROM questions WHERE bankKey = ? ORDER BY questionNum${suffix}`, [BANK]);
    const [meta] = await connection.execute(`SELECT * FROM question_bank_meta WHERE bankKey = ?${suffix}`, [BANK]);
    const [receipts] = await connection.execute(`SELECT questionId FROM question_content_snapshots WHERE releaseKey = ?${suffix}`, [RELEASE_KEY]);
    const [privateRows] = await connection.execute(`SELECT bankKey,questionId,questionNum,contentHash,payload FROM question_content_snapshots WHERE releaseKey = ? ORDER BY bankKey DESC,questionNum${suffix}`, [PRIVATE_KEY]);
    return { questions, meta, receipts, privateRows };
  }
  /** Counts of everything this release must leave alone. */
  async function outside(connection) {
    const [questions] = await connection.execute('SELECT bankKey,reviewStatus,COUNT(*) AS n,MAX(id) AS lastId FROM questions WHERE bankKey <> ? GROUP BY bankKey,reviewStatus ORDER BY bankKey,reviewStatus', [BANK]);
    const [meta] = await connection.execute('SELECT bankKey,totalQuestions,contentVersion FROM question_bank_meta WHERE bankKey <> ? ORDER BY bankKey', [BANK]);
    const [snapshots] = await connection.execute('SELECT releaseKey,bankKey,COUNT(*) AS n,MAX(id) AS lastId FROM question_content_snapshots WHERE releaseKey NOT IN (?,?) GROUP BY releaseKey,bankKey ORDER BY releaseKey,bankKey', [RELEASE_KEY, PRIVATE_KEY]);
    return digest([questions, meta, snapshots].map(rows => rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v])))));
  }

  /** absent: nothing stored. hidden or visible: all 500 match and share that state, and every mock question and card matches. Anything else is blocked. */
  function plan(pkg, { questions, meta, receipts, privateRows }) {
    if (!questions.length && !meta.length && !receipts.length && !privateRows.length) return { state: 'absent', problems: [] };
    const problems = [];
    if (questions.length !== COUNT) problems.push(`expected ${COUNT} questions, found ${questions.length}`);
    if (receipts.length !== COUNT || !questions.every(row => receipts.some(r => r.questionId === row.id))) problems.push('receipts do not match the stored questions');
    const differs = questions.find((row, i) => !pkg.rows[i] || digest(projectStored(row)) !== digest(pkg.rows[i]));
    if (differs) problems.push(`question ${differs.questionNum}: stored text differs`);
    const expected = new Map(pkg.privateRows.map(row => [`${row.bankKey}:${row.questionNum}`, row]));
    if (privateRows.length !== expected.size) problems.push(`expected ${expected.size} mock questions and cards, found ${privateRows.length}`);
    const altered = privateRows.find(row => {
      const wanted = expected.get(`${row.bankKey}:${row.questionNum}`);
      return !wanted || row.questionId !== row.questionNum || row.contentHash !== wanted.contentHash || row.payload !== wanted.payload;
    });
    if (altered) problems.push(`${altered.bankKey} item ${altered.questionNum}: stored text differs`);
    const states = new Set(questions.map(row => row.reviewStatus));
    if (states.size !== 1 || ![HIDDEN, VISIBLE].some(s => states.has(s))) problems.push(`mixed or unexpected status: ${[...states].join(', ')}`);
    if (meta.length !== 1 || meta[0].modules !== JSON.stringify(pkg.modules) || Number(meta[0].totalQuestions) !== COUNT
      || ordered(JSON.parse(meta[0].moduleTargets ?? '{}')) !== ordered(pkg.moduleTargets)) problems.push('bank settings are missing or differ');
    return problems.length ? { state: 'blocked', problems } : { state: states.has(VISIBLE) ? 'visible' : 'hidden', problems };
  }

  /** Read-only answer for preflight and verify. */
  const status = async (connection, pkg) => plan(pkg, await read(connection));

  const STEPS = { stage: { from: 'absent', to: 'hidden' }, publish: { from: 'hidden', to: 'visible' }, hide: {} };

  /** One change in one transaction. Running the same step twice changes nothing the second time. Hide needs no package. */
  async function change(connection, pkg, mode, now = new Date()) {
    const step = STEPS[mode]; assert(step, 'unknown change');
    if (mode !== 'hide') {
      const { contentSha256, ...body } = pkg;
      assert(digest(body) === contentSha256, 'package changed after it was checked');
    }
    const reviewedAt = new Date(Math.floor(now.getTime() / 1000) * 1000);
    const [lock] = await connection.execute('SELECT GET_LOCK(?, 0) AS acquired', [RELEASE_KEY]);
    assert(Number(lock[0]?.acquired) === 1, 'another run is in progress');
    let open = false;
    try {
      await connection.execute("SET SESSION time_zone = '+00:00'");
      const [engines] = await connection.execute(`SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND ENGINE = 'InnoDB' AND TABLE_NAME IN (?,?,?)`, TABLES);
      assert(engines.length === TABLES.length, 'a table is missing or cannot be rolled back');
      await connection.beginTransaction(); open = true;
      const before = await outside(connection);
      if (mode === 'hide') {
        // Later corrections must never stop the emergency switch, so this step does not compare text.
        const [update] = await connection.execute('UPDATE questions SET reviewStatus = ? WHERE bankKey = ? AND reviewStatus NOT IN (?,?)', [HIDDEN, BANK, HIDDEN, 'rejected']);
        await connection.execute('UPDATE question_bank_meta SET contentVersion = contentVersion + 1 WHERE bankKey = ?', [BANK]);
        const [left] = await connection.execute('SELECT COUNT(*) AS n FROM questions WHERE bankKey = ? AND reviewStatus NOT IN (?,?)', [BANK, HIDDEN, 'rejected']);
        assert(Number(left[0].n) === 0 && await outside(connection) === before, 'read-back failed');
        await connection.commit(); open = false;
        return { state: 'hidden', changed: update.affectedRows };
      }
      const current = plan(pkg, await read(connection, true));
      assert(current.state !== 'blocked', current.problems.join('; '));
      if (current.state === step.to) { await connection.rollback(); open = false; return { state: current.state, changed: 0 }; }
      assert(current.state === step.from, `${mode} needs the bank to be ${step.from}, but it is ${current.state}`);
      if (mode === 'stage') {
        const fields = [...COLUMNS, 'reviewStatus', 'reviewedBy', 'reviewedAt'];
        const [insert] = await connection.execute(`INSERT INTO questions (${fields.map(c => `\`${c}\``).join(',')}) VALUES ${pkg.rows.map(() => `(${fields.map(() => '?').join(',')})`).join(',')}`,
          pkg.rows.flatMap(row => [...COLUMNS.map(c => row[c]), HIDDEN, ACTOR, reviewedAt]));
        assert(insert.affectedRows === COUNT, 'insert count mismatch');
        const [stored] = await connection.execute('SELECT id,questionNum FROM questions WHERE bankKey = ? ORDER BY questionNum', [BANK]);
        assert(stored.length === COUNT && stored.every((row, i) => row.questionNum === FIRST + i), 'stored count or order mismatch');
        await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${stored.map(() => '(?,?,?,?,?,?,?)').join(',')}`,
          stored.flatMap((row, i) => {
            const payload = { kind: 'additive-insert', before: null, packageSha256: pkg.packageSha256, sourceItemId: pkg.itemIds[i], inserted: { id: row.id, ...pkg.rows[i], reviewedBy: ACTOR, reviewedAt: reviewedAt.toISOString() } };
            return [RELEASE_KEY, BANK, row.id, row.questionNum, 0, digest(payload), JSON.stringify(payload)];
          }));
        const [stock] = await connection.execute(`INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ${pkg.privateRows.map(() => '(?,?,?,?,0,?,?)').join(',')}`,
          pkg.privateRows.flatMap(row => [PRIVATE_KEY, row.bankKey, row.questionNum, row.questionNum, row.contentHash, row.payload]));
        assert(stock.affectedRows === pkg.privateRows.length, 'mock question and card count mismatch');
        await connection.execute('INSERT INTO question_bank_meta (bankKey,modules,moduleTargets,totalQuestions,contentVersion,blueprintVersion) VALUES (?,?,?,?,1,1)', [BANK, JSON.stringify(pkg.modules), JSON.stringify(pkg.moduleTargets), COUNT]);
      } else {
        const [update] = await connection.execute('UPDATE questions SET reviewStatus = ? WHERE bankKey = ? AND reviewStatus = ?', [VISIBLE, BANK, HIDDEN]);
        assert(update.affectedRows === COUNT, 'status change count mismatch');
        // Browsers compare this number with their cached copy of the bank.
        await connection.execute('UPDATE question_bank_meta SET contentVersion = contentVersion + 1 WHERE bankKey = ?', [BANK]);
      }
      const done = plan(pkg, await read(connection, true));
      assert(done.state === step.to, `read-back failed: ${done.problems.join('; ') || done.state}`);
      assert(await outside(connection) === before, 'another bank changed');
      await connection.commit(); open = false;
      return { state: done.state, changed: COUNT, ...(mode === 'stage' && { privateRows: pkg.privateRows.length }) };
    } catch (error) {
      if (open) await connection.rollback();
      throw error;
    } finally {
      await connection.execute('SELECT RELEASE_LOCK(?)', [RELEASE_KEY]).catch(() => {});
    }
  }

  async function main() {
    const mode = process.argv.find(arg => arg.startsWith('--mode='))?.slice(7) ?? 'dry-run';
    assert(['dry-run', 'preflight', 'verify', ...Object.keys(STEPS)].includes(mode), 'unknown mode');
    const folder = resolve(process.argv.find(arg => arg.startsWith('--package='))?.slice(10) || resolve(ROOT, PRIVATE_FOLDER));
    const record = checkRecord(readRecord());
    // The emergency switch must work after the package has been deleted, and it compares no text.
    const pkg = mode === 'hide' ? null : loadPackage({ folder, record });
    const summary = { mode, releaseKey: RELEASE_KEY, packageSha256: record.packageSha256, questions: record.practice.count, mockQuestions: record.mock.count, flashcards: record.cards.count };
    if (mode === 'dry-run') return console.log(JSON.stringify({ ...summary, contentChecks: checkContent(folder), result: 'passed' }, null, 1));
    const { activeScriptConnection } = await import('./activeScriptConnection.mjs');
    const target = activeScriptConnection();
    assert(target.external && target.options.ssl?.rejectUnauthorized === true && target.options.ssl?.verifyIdentity === true, 'the live external database with verified TLS is required');
    const targetSha256 = digest({ host: target.options.host, port: target.options.port, database: target.options.database });
    if (STEPS[mode]) assert(process.env[`${confirm}_PACKAGE`] === record.packageSha256 && process.env[`${confirm}_TARGET`] === targetSha256, `set ${confirm}_PACKAGE and ${confirm}_TARGET to the values printed by preflight or verify`);
    const { default: mysql } = await import('mysql2/promise');
    const connection = await mysql.createConnection({ ...target.options, timezone: 'Z', multipleStatements: false });
    try {
      const result = STEPS[mode] ? await change(connection, pkg, mode) : await status(connection, pkg);
      console.log(JSON.stringify({ ...summary, targetSha256, ...result }, null, 1));
      if ((mode === 'preflight' && result.state !== 'absent') || (mode === 'verify' && result.state !== 'visible')) process.exitCode = 1;
    } finally { await connection.end(); }
  }

  return { PRIVATE_KEY, checkRows, readRecord, loadPackage, checkContent, plan, status, change, main };
}

/** Run a course script only when it was started directly, never when a test imports it. */
export function runIfMain(moduleUrl, main) {
  if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(moduleUrl)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
