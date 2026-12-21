// Exercise only the pure planners. No connection, release rebuild or writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadCorrections as loadQuestions, planQuestionCorrections } from './apply-question-corrections.mjs';
import { loadCorrections as loadNotes, planCorrections as planNotes } from './apply-notes-corrections.mjs';
import { mapRow } from './lib/pennsylvaniaRelease.mjs';
import { rawHash, validateRows } from './lib/usStateActivation.mjs';
import { validateBank } from './lib/usBank.mjs';

const content = path => new URL(`../content/${path}`, import.meta.url);
const questions = loadQuestions(content('ny-operator-review-2026-12/corrections.json'));
const notes = loadNotes(content('ny-operator-review-2026-12/notes.json'));
const release = JSON.parse(readFileSync(content('us-state-activation-20261210.json')));
const streams = [
  { bankKey: 'ny-water-treatment', edits: 15, notesEdits: 5, purchasing: 4, smallSystem: 5 },
  { bankKey: 'ny-water-distribution', edits: 17, notesEdits: 6, purchasing: 5, smallSystem: 6 },
];

test('NY review is limited to the two drinking water banks', () => {
  assert.equal(questions.length, 32);
  assert.equal(notes.length, 11);
  assert.equal(questions.filter(c => c.keyChanged).length, 17);
  for (const correction of [...questions, ...notes]) {
    assert.ok(streams.some(s => s.bankKey === correction.bankKey));
    assert.match(correction.reason, /10 NYCRR/);
  }
});

// Source-only answer fields are derived from the four fields in the review.
function projectQuestion(source, after) {
  if (!after) return source;
  const [optionA, optionB, optionC, optionD] = after.options;
  return {
    ...source, ...after, optionA, optionB, optionC, optionD,
    correctAnswer: after.options[after.correctIndex],
  };
}

for (const { bankKey, edits, notesEdits, purchasing, smallSystem } of streams) {
  const read = name => readFileSync(content(`us-banks/${bankKey}/${name}`));
  const corrections = questions.filter(c => c.bankKey === bankKey);
  const replacements = notes.filter(c => c.bankKey === bankKey);

  test(`${bankKey} preserves every answer position and passes full bank validation`, () => {
    const pin = release.packages.find(p => p.key === bankKey);
    for (const name of ['questions/bank-250.json', 'config.json']) {
      assert.equal(rawHash(read(name)), pin.files[name], name);
    }
    const source = JSON.parse(read('questions/bank-250.json'));
    const config = JSON.parse(read('config.json'));
    const rows = new Map(source.map(row => [`${bankKey}#${row.questionNum}`, row]));
    const mapped = new Map([...rows].map(([key, row]) => [key, mapRow(row)]));
    const plan = planQuestionCorrections(mapped, corrections);
    assert.equal(plan.length, edits);
    assert.deepEqual(plan, planQuestionCorrections(rows, corrections));
    const changes = new Map(plan.map(item => [item.questionNum, item.after]));
    const projected = source.map(row => projectQuestion(row, changes.get(row.questionNum)));
    assert.deepEqual(projected.map(r => r.correctIndex), source.map(r => r.correctIndex));
    for (const correction of corrections) {
      const i = correction.questionNum - 1;
      assert.equal(correction.keyChanged, projected[i].correctAnswer !== source[i].correctAnswer);
      assert.notDeepEqual(projected[i], source[i]);
    }
    assert.equal(projected[purchasing - 1].correctAnswer, 'Grade D');
    assert.equal(projected[smallSystem - 1].correctAnswer, 'Grade C');
    validateRows(config, projected);
    assert.deepEqual(validateBank(config, projected).errors, []);

    // An unrelated edit to one target must block the entire batch.
    const stale = new Map(mapped);
    const { key } = plan.at(-1);
    stale.set(key, { ...mapped.get(key), explanation: 'Revised after review' });
    assert.throws(() => planQuestionCorrections(stale, corrections), /changed since review \(explanation\)/);
    const alreadyCorrected = new Map(projected.map(row => [`${bankKey}#${row.questionNum}`, mapRow(row)]));
    assert.throws(() => planQuestionCorrections(alreadyCorrected, corrections), /changed since review/);
  });

  test(`${bankKey} notes replace each target once and reject stale, duplicate or replayed edits`, () => {
    const source = JSON.parse(read('overviews.json'));
    const before = new Map([[bankKey, source]]);
    assert.equal(replacements.length, notesEdits);
    const after = planNotes(before, replacements);
    for (const c of replacements) {
      const moduleText = JSON.stringify(after.get(bankKey)[c.module]);
      assert.ok(!moduleText.includes(c.old));
      assert.equal(moduleText.split(c.new).length - 1, 1);
    }
    const { module, old } = replacements[0];
    const stale = new Map([[bankKey, { ...source, [module]: [] }]]);
    const duplicate = new Map([[bankKey, { ...source, [module]: [source[module], old] }]]);
    assert.throws(() => planNotes(stale, replacements), /found it 0 times/);
    assert.throws(() => planNotes(duplicate, replacements), /found it 2 times/);
    assert.throws(() => planNotes(after, replacements), /found it 0 times/);
    assert.deepEqual(source, JSON.parse(read('overviews.json')));
  });
}
