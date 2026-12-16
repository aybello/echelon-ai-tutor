import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyCorrections, loadCorrections, planCorrections } from './apply-notes-corrections.mjs';

const notes = () => new Map([['bank-a', { 'Pumps': { title: 'Pumps', intro: 'Head is measured in metres.', keyPoints: [{ heading: 'Head', body: 'One psi equals 2.31 m of water.' }], examTips: ['Know head.'] } }]]);
const fix = { bankKey: 'bank-a', module: 'Pumps', old: 'One psi equals 2.31 m of water.', new: 'One psi equals about 0.703 m (2.31 ft) of water.', reason: 'unit' };

test('replaces only the listed text inside the named module', () => {
  const out = planCorrections(notes(), [fix]).get('bank-a');
  assert.equal(out.Pumps.keyPoints[0].body, fix.new);
  assert.equal(out.Pumps.intro, 'Head is measured in metres.');
});

test('refuses the whole run when any listed text is missing, repeated or in an unknown module', () => {
  assert.throws(() => planCorrections(notes(), [fix, { ...fix, old: 'Not in the note at all.' }]), /found it 0 times/);
  const doubled = notes(); doubled.get('bank-a').Pumps.examTips.push(fix.old);
  assert.throws(() => planCorrections(doubled, [fix]), /found it 2 times/);
  assert.throws(() => planCorrections(notes(), [{ ...fix, module: 'Valves' }]), /no module "Valves"/);
  assert.throws(() => planCorrections(notes(), [{ ...fix, bankKey: 'bank-b' }]), /no live notes/);
});

test('validates the corrections file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'notes-fix-'));
  const file = join(dir, 'c.json');
  writeFileSync(file, JSON.stringify([fix, fix]));
  assert.throws(() => loadCorrections(file), /Duplicate correction/);
  writeFileSync(file, JSON.stringify([{ ...fix, new: fix.old }]));
  assert.throws(() => loadCorrections(file), /Invalid replacement/);
});

function fakeConn(rows) {
  const calls = [];
  return { calls, beginTransaction: async () => calls.push('begin'), rollback: async () => calls.push('rollback'), commit: async () => calls.push('commit'),
    execute: async (sql, params) => { calls.push(sql.split(' ')[0]); if (sql.startsWith('SELECT')) return [rows.has(params[0]) ? [{ overviewsJson: rows.get(params[0]) }] : []]; return [{ affectedRows: 1 }]; } };
}

test('dry run writes nothing; apply needs the dry-run plan and then writes once', async () => {
  const rows = new Map([['bank-a', JSON.stringify(Object.fromEntries(notes().get('bank-a') ? [['Pumps', notes().get('bank-a').Pumps]] : []))]]);
  const dir = mkdtempSync(join(tmpdir(), 'notes-fix-'));
  const dry = fakeConn(rows);
  const receipt = await applyCorrections({ conn: dry, corrections: [fix], evidencePath: join(dir, 'dry.json') });
  assert.equal(receipt.mode, 'dry-run'); assert.ok(!dry.calls.includes('UPDATE')); assert.ok(dry.calls.includes('rollback'));
  const wrong = fakeConn(rows);
  await assert.rejects(applyCorrections({ conn: wrong, corrections: [fix], apply: true, expectedPlan: '0'.repeat(64), evidencePath: join(dir, 'bad.json') }), /changed since the dry run/);
  assert.ok(!wrong.calls.includes('UPDATE'));
  const real = fakeConn(rows);
  const done = await applyCorrections({ conn: real, corrections: [fix], apply: true, expectedPlan: receipt.plan, evidencePath: join(dir, 'apply.json') });
  assert.equal(done.mode, 'committed'); assert.equal(real.calls.filter(c => c === 'UPDATE').length, 1); assert.ok(existsSync(join(dir, 'apply.json.committed.json')));
});

test('committed update remains committed if post-commit evidence disk fails', async () => {
  const rows = new Map([['bank-a', JSON.stringify(notes().get('bank-a'))]]);
  const dry = await applyCorrections({ conn: fakeConn(rows), corrections: [fix], evidencePath: 'dry', persist: () => {} });
  const conn = fakeConn(rows);
  const result = await applyCorrections({ conn, corrections: [fix], apply: true, expectedPlan: dry.plan, evidencePath: 'apply', persist: path => {
    if (path.endsWith('.committed.json')) throw new Error('ENOSPC');
  } });
  assert.equal(result.mode, 'committed');
  assert.equal(result.evidenceStatus, 'post-commit-write-failed');
  assert.equal(result.evidenceError, 'ENOSPC');
  assert.ok(!conn.calls.includes('rollback'));
  assert.ok(result.after['bank-a']);
});

test('failed COMMIT acknowledgement is explicitly uncertain and not safe to retry', async () => {
  const rows = new Map([['bank-a', JSON.stringify(notes().get('bank-a'))]]);
  const dry = await applyCorrections({ conn: fakeConn(rows), corrections: [fix], evidencePath: 'dry', persist: () => {} });
  const conn = fakeConn(rows);
  conn.commit = async () => { conn.calls.push('commit'); throw new Error('connection lost'); };
  await assert.rejects(applyCorrections({ conn, corrections: [fix], apply: true, expectedPlan: dry.plan, evidencePath: 'apply', persist: () => {} }), error => {
    assert.equal(error.code, 'NOTES_COMMIT_OUTCOME_UNKNOWN');
    assert.equal(error.receipt.mode, 'commit-outcome-unknown');
    assert.equal(error.receipt.plan, dry.plan);
    assert.ok(error.receipt.after['bank-a']);
    return /Do not retry/.test(error.message);
  });
  assert.ok(!conn.calls.includes('rollback'));
});
