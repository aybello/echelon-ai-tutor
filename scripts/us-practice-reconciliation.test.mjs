import safety from './test-safety.cjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildState } from './us-practice-extensions.mjs';
import { inspect, requiredRows } from './us-practice-import.mjs';
import { digest } from './lib/pennsylvaniaRelease.mjs';
import { pattern } from './lib/usPracticeExpansion.mjs';
import * as plains from './us-il-ks-500.mjs';
import * as north from './us-mn-abc-dist-500.mjs';

safety.assertPreloaded();

// Repository originals and pinned extension mappings only: no production exports.
// Receipt IDs, review identity and timestamp below are synthetic local fixtures.
const pins = {
  IL: '7e577ebf9ef9c2e8cf082d4964454b78cbe903a358129284193eb05b69d8996a',
  KS: 'd43686a209a8dda82f13d65a404efa036106448f833a3bd7b38e7db682aed26c',
  MN: 'dca7110e96c4af44ab42807bfe5c9200ebccbd533046cdf084e6f218149cfc6e',
  US: 'b1092e81de57e50bedd2c6c8d63c1d67298c85fb51cc3659af49e26a4e629f2f',
};
function completed(code) {
  const bundle = buildState(code);
  if (code === 'US') {
    assert.equal(bundle.pkg.packageSha256, '6e4029e739f54fc5f62e9ae1fbade6dc8d38bb069124629177cbf70daee10c2a');
    const banks = bundle.pkg.banks.filter(b => ['abc-water-treatment', 'abc-water-distribution'].includes(b.key));
    const body = { releaseKey: 'us-practice-us-water-remainder-20261226', total: banks.reduce((n, b) => n + b.added, 0), banks };
    bundle.pkg = { ...body, packageSha256: digest(body) };
    bundle.courses = bundle.courses.filter(c => banks.some(b => b.key === c.key));
  }
  assert.equal(bundle.pkg.packageSha256, pins[code]);
  const snapshot = { questions: [], meta: [], receipts: [] };
  for (const course of bundle.courses) {
    const bank = bundle.pkg.banks.find(b => b.key === course.key);
    for (const row of requiredRows(course)) snapshot.questions.push({ ...row, id: snapshot.questions.length + 1, reviewStatus: 'approved' });
    for (const [i, row] of bank.rows.entries()) {
      const inserted = { id: snapshot.questions.length + 1, ...row, reviewStatus: 'approved', reviewedBy: 'synthetic-reconciliation-fixture', reviewedAt: '2026-12-26T00:00:00.000Z' };
      const payload = { kind: 'additive-insert', before: null, packageSha256: bundle.pkg.packageSha256, sourceItemId: bank.itemIds[i], inserted };
      snapshot.questions.push(inserted);
      snapshot.receipts.push({ releaseKey: bundle.pkg.releaseKey, bankKey: bank.key, questionNum: row.questionNum,
        questionId: inserted.id, sourceContentVersion: 0, contentHash: digest(payload), payload: JSON.stringify(payload) });
    }
    snapshot.meta.push({ bankKey: bank.key, modules: JSON.stringify(bank.modules), totalQuestions: 500,
      contentVersion: 3, blueprintVersion: 1, moduleTargets: null });
  }
  assert.equal(inspect(bundle, snapshot).state, 'already-published');
  return snapshot;
}
const completedStates = Object.fromEntries(Object.keys(pins).map(code => [code, completed(code)]));

for (const [api, codes] of [[plains, ['IL', 'KS']], [north, ['MN', 'US']]]) {
  const candidate = api.loadPackage();
  test(candidate.releaseKey + ' rejects completed 500-row banks without mutating rows, metadata, receipts or package', () => {
    const keys = new Set(candidate.banks.map(b => b.key));
    const installed = Object.fromEntries(['questions', 'meta', 'receipts'].map(field =>
      [field, codes.flatMap(code => completedStates[code][field]).filter(r => keys.has(r.bankKey))]));
    for (const bank of candidate.banks) {
      const rows = installed.questions.filter(q => q.bankKey === bank.key);
      assert.equal(rows.length, 500);
      assert.equal(rows.filter(q => q.isCalc === 'yes').length, 150);
      assert.deepEqual(rows.filter(q => q.questionNum <= 250).map(({ id, reviewStatus, ...row }) => row), api.originalRows(bank.key));
    }
    // The reader selects candidate-key receipts, so the real installed receipts
    // remain outside that set. Also prove old receipts cannot authorize a replay.
    for (const receipts of [[], installed.receipts]) {
      const input = { ...installed, receipts, previousReceipts: installed.receipts };
      const before = structuredClone({ candidate, input });
      const result = api.plan(candidate, input);
      assert.equal(result.state, 'blocked');
      for (const bank of candidate.banks) {
        assert.ok(result.problems.some(p => p.includes(bank.key)), bank.key);
      }
      if (!receipts.length) {
        for (const bank of candidate.banks) assert.ok(result.problems.includes(bank.key + ': expected 250 live questions, found 500'));
      }
      assert.deepEqual({ candidate, input }, before);
    }
  });
}

test('Illinois candidate retains the known 21 duplicate prompts against the full completed bank', () => {
  const candidate = plains.loadPackage().banks.find(b => b.key === 'il-water-supply');
  const stems = new Set(completedStates.IL.questions.map(q => pattern(q.question)));
  assert.deepEqual(candidate.rows.filter(q => stems.has(pattern(q.question))).map(q => q.questionNum),
    [256, 259, 266, 270, 322, 350, 353, 359, 368, 369, 372, 376, 408, 409, 420, 429, 431, 433, 436, 460, 465]);
});
