import { strict as assert } from 'node:assert';
import test from 'node:test';
import { mapRow } from './lib/pennsylvaniaRelease.mjs';
import { verifiedCourses, verifyStaging } from './lib/quebec500.mjs';

const courses = verifiedCourses();
const fixture = courses.flatMap(({ base, pending }) => [
  ...base.map(q => ({...mapRow(q), reviewStatus: 'in_review', reviewedAt: null, reviewedBy: null})),
  ...pending,
]).map((row, index) => ({...row, id: 10000 + index}));

const before = fixture.filter(q => q.questionNum <= 250);

test('all 12 Québec banks extend the pinned base to 500, with 125 answers per position', () => {
  assert.equal(courses.length, 12);
  assert.equal(fixture.length, 6000);
  assert.equal(new Set([...courses.flatMap(c => [...c.base, ...c.added].map(q => q.itemId))]).size, 6000);
  for (const { id, base, added, pending } of courses) {
    const all = [...base,...added];
    assert.equal(all.length, 500, id);
    // No clue from selecting or rejecting the smallest or largest number.
    const rank = [0,0,0,0];
    for (const q of added.filter(q => q.isCalc === 'yes')) {
      const values = q.options.map(text => Number(text.slice(0, -q.unit.length).replace(/\s/g, '').replace(',', '.')));
      assert.ok(values.every(Number.isFinite) && new Set(values).size === 4, id);
      rank[values.filter(value => value < values[q.correctIndex]).length]++;
    }
    assert.ok(Math.max(...rank) - Math.min(...rank) <= 1, id);
    assert.deepEqual([0,1,2,3].map(k => all.filter(q => q.correctIndex === k).length), [125,125,125,125], id);
    assert.ok(pending.every((q,i) => q.questionNum === i+251 && q.reviewStatus === 'in_review' &&
      q.reviewedBy === null && q.reviewedAt === null && !Object.hasOwn(q, 'id')), id);
  }
});

test('staging accepts a reordered round trip, including an unchanged visible water base', () => {
  const data = fixture.slice().reverse();
  data[data.length-1] = { ...data.at(-1), reviewStatus: 'approved' };
  const prior = before.slice();
  prior[0] = { ...prior[0], reviewStatus: 'approved' };
  assert.equal(verifyStaging(courses, {before: prior, after: data}).reduce((n, item) => n + item.additionsHeld, 0), 3000);
});

test('readback rejects collisions, omissions, changed originals, altered content and premature release', () => {
  const reject = (index, changes) => {
    const data = fixture.slice();
    data[index] = { ...data[index], ...changes };
    assert.throws(() => verifyStaging(courses, {before, after: data}));
  };
  assert.throws(() => verifyStaging(courses, {before, after: fixture.slice(1)}));
  assert.throws(() => verifyStaging(courses, {before: before.slice(1), after: fixture}));
  reject(0, { id: 99999 });
  reject(0, { reviewStatus: 'approved' });
  reject(0, { reviewedBy: 'changed' });
  reject(0, { reviewedAt: '2026-12-28' });
  reject(0, { reviewStatus: 'invalid' });
  reject(250, { questionNum: 250 });
  reject(250, { id: fixture[0].id });
  reject(0, { explanation: 'stale' });
  reject(499, { correctIndex: -1 });
  reject(499, { bankKey: 'qc-opa' });
  reject(499, { steps: '[]' });
  reject(250, { reviewStatus: 'unreviewed' });
  reject(250, { reviewedBy: 'fixture' });
  reject(5000, { reviewStatus: 'approved' });
  reject(5999, { reviewStatus: 'approved' });
});
