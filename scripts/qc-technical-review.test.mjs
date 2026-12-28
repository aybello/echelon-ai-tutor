import { strict as assert } from 'node:assert';
import test from 'node:test';
import { mapRow } from './lib/pennsylvaniaRelease.mjs';
import {
  loadReview,
  reviewCourse,
  reviewedPackage,
  reviewDelta,
  verifyReadback,
} from './lib/quebecTechnicalReview.mjs';

const pkg = reviewedPackage(),
  delta = reviewDelta(pkg);
const { courses, reviewed } = pkg;
const byId = id => reviewed.find(c => c.id === id);
const item = (id, n) => byId(id).rows[n - 1];

test('12 banks, 6000 placements, 1600 calculations, no scoring or profile drift', () => {
  assert.equal(courses.length, 12);
  assert.equal(delta.questions.length, 110);
  assert.equal(delta.questions.filter(q => q.before.questionNum <= 250).length, 76);
  assert.equal(
    reviewed.reduce((n, c) => n + c.summary.noteFields, 0),
    44
  );
  assert.equal(
    reviewed.reduce((n, c) => n + c.summary.priority, 0),
    35
  );
  assert.equal(delta.notes.length, 9);
  let numeric = 0;
  for (const bank of courses) {
    const { rows } = byId(bank.id);
    assert.equal(rows.length, 500);
    for (const [i, q] of [...bank.base, ...bank.added].entries()) {
      const revised = rows[i];
      for (const key of [
        'questionNum',
        'itemId',
        'bankKey',
        'correctIndex',
        'module',
        'topic',
        'isCalc',
        'formula',
        'steps',
        'difficulty',
      ]) {
        assert.ok(q[key] === revised[key], bank.id + ' ' + (i + 1) + ' ' + key);
      }
      if (q.isCalc === 'yes') {
        numeric++;
        assert.ok(q.correctAnswer === revised.correctAnswer);
      }
    }
  }
  assert.equal(numeric, 1600);
  assert.ok(
    delta.questions.every(
      ({ candidate: q }) => q.reviewStatus === 'in_review' && q.reviewedBy === null && q.reviewedAt === null
    )
  );
});

test('ORD 22 limits the municipal competency question to systems covered by Chapter V', () => {
  const q = item('ord', 22);
  assert.match(q.question, /^Un réseau municipal assujetti au chapitre V du RQEP dessert des résidences\./);
  assert.match(q.question, /suivi de routine/);
  assert.equal(q.correctIndex, 2);
});

test('OW-1 382 asks the learner to infer concentration from the change in mixed COD', () => {
  const q = item('ow1', 382);
  assert.match(q.question, /faible débit/);
  assert.match(q.question, /DCO du mélange augmente/);
  assert.doesNotMatch(q.question, /forte DCO|très chargé|concentré/i);
  assert.equal(q.correctIndex, 3);
  assert.equal(q.options[3], 'Un apport concentré');
  assert.doesNotMatch(q.options.join(' '), /charge croissante|dilution dominante/i);
  assert.match(q.explanation, /concentration/);
});

test('municipal sampling, prior cargo, school fountains, UV fallback and gas response', () => {
  assert.match(item('ord', 22).correctAnswer, /lui-même reconnu compétent/);
  assert.match(item('ord', 93).correctAnswer, /supervision immédiate/);
  assert.match(item('odci', 76).explanation, /impropres?/i);
  for (const id of ['ocare', 'ocare-uv']) assert.match(JSON.stringify(item(id, 71)), /fontaine/i);
  assert.match(item('oschv', 116).correctAnswer, /empêcher la distribution/);
  assert.match(item('oschv', 116).explanation, /sans délai au ministre/);
  assert.match(item('otufd', 161).correctAnswer, /alerte/);
  assert.match(item('otund', 165).correctAnswer, /fabricant.*procédure/);
  assert.match(item('otund', 165).explanation, /plan d'urgence.*alerter/);
  assert.notEqual(item('odci', 14).question, item('ocare', 30).question);
  assert.match(item('ow1', 427).explanation, /production interne/);
  assert.match(item('ow2', 428).question, /masses entrante et sortante/);
  for (const id of ['ow1', 'ow2']) assert.ok(byId(id).changes.length >= 10);
});

test('refuse drift, duplicate changes, scoring changes and invalid note paths', () => {
  const course = courses.find(c => c.id === 'oschv');
  for (const mutate of [
    r => (r.questions[0].expect = 'old'),
    r => r.questions.push(r.questions[0]),
    r => (r.questions[0].set.correctIndex = 1),
    r => (r.questions[0].set.options = ['1', '2', '3', '4']),
    r => (r.notes[0].path = ['__proto__']),
    r => (r.notes[0].set = 'é'.repeat(33000)),
    r => (r.notes[0].expect = 'other'),
    r => r.notes.push(r.notes[0]),
  ]) {
    const r = loadReview(course.id);
    mutate(r);
    assert.throws(() => reviewCourse(course, r));
  }
});

// Synthetic identities and review fields only, never production data.
function fixture() {
  const after = courses
    .flatMap(c => [...c.base.map(mapRow), ...c.pending])
    .map((q, i) => ({
      ...q,
      id: i + 1,
      reviewStatus: q.bankKey.startsWith('qc-ow') || q.questionNum > 250 ? 'in_review' : 'approved',
      reviewedBy: null,
      reviewedAt: null,
    }));
  const changes = new Map(
    delta.questions.map(q => [q.before.bankKey + ':' + q.before.questionNum, q.candidate])
  );
  const candidate = after.map(q => ({ ...q, ...changes.get(q.bankKey + ':' + q.questionNum) }));
  const lessons = name => reviewed.map(c => ({ bankKey: c.bankKey, overviewsJson: JSON.stringify(c[name]) }));
  return {
    before: after.filter(q => q.questionNum <= 250),
    after,
    candidate,
    beforeNotes: lessons('beforeNotes'),
    candidateNotes: lessons('notes'),
  };
}
test('validate both revisions and all note banks against separate readback', () => {
  const input = fixture();
  input.candidate.reverse();
  verifyReadback(pkg, input);
  for (const mutate of [
    d => d.before.pop(),
    d => (d.after[260].reviewStatus = 'approved'),
    d => (d.candidate[0].id = d.candidate[1].id),
    d => (d.candidate[0].question = 'unexpected'),
    d => (d.candidate[17].reviewStatus = 'approved'),
    d => (d.candidate[17].reviewedBy = 'fixture'),
    d => (d.candidate[19].reviewStatus = 'in_review'),
    d => d.beforeNotes.pop(),
    d => (d.candidateNotes[0].overviewsJson = '{}'),
    d => (d.candidateNotes[0] = d.candidateNotes[1]),
  ]) {
    const data = fixture();
    mutate(data);
    assert.throws(() => verifyReadback(pkg, data));
  }
});
