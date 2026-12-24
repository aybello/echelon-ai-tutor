import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadCorrections, planQuestionCorrections, reviewedShape } from './apply-question-corrections.mjs';
import { mapRow } from './lib/pennsylvaniaRelease.mjs';

// Check the generated learner material, including the Class C addendum.
// These reviews preserve each question's original answer position.
const banks = new Map();
function reviewedItem(key, number, index) {
  if (!banks.has(key)) {
    const path = key === 'fl-water-treatment-c'
      ? 'us-banks-addenda/' + key + '/questions/addendum-151-500.json'
      : 'us-banks/' + key + '/questions/bank-500.json';
    banks.set(key, JSON.parse(readFileSync(new URL('../content/' + path, import.meta.url), 'utf8')));
  }
  const matches = banks.get(key).filter(row => row.questionNum === number);
  assert.equal(matches.length, 1, key + ' #' + number);
  const [row] = matches;
  assert.equal(row.bankKey, key);
  assert.equal(row.correctIndex, index);
  assert.deepEqual(row.options, [row.optionA, row.optionB, row.optionC, row.optionD]);
  assert.equal(row.options[index], row.correctAnswer);
  assert.equal(new Set(row.options).size, 4);
  return row;
}

function safetyItem(key, number, index, title, prompt, answer, explanation) {
  test(key + ' #' + number + ' — ' + title, () => {
    const row = reviewedItem(key, number, index);
    assert.equal(row.isCalc, 'no');
    assert.match(row.question, prompt);
    for (const fact of answer) assert.match(row.correctAnswer, fact);
    for (const fact of explanation) assert.match(row.explanation, fact);
    assert.doesNotMatch(row.correctAnswer, /ammonia vapor|repair kit|approach (the|with)|enter (the|at once)|ventilate it/i);
  });
}

const wastewaterD = 'fl-wastewater-treatment-d';
const wastewaterC = 'fl-wastewater-treatment-c';
const distribution2 = 'fl-water-distribution-l2';

safetyItem(wastewaterD, 10, 0, 'a routine operator leaves suspected chlorine releases to designated responders',
  /chlorine.*no emergency response assignment/i,
  [/move clear/i, /warn others/i, /activate.*plan/i],
  [/stay out/i, /investigation.*designated.*trained responders/i]);

safetyItem(wastewaterD, 28, 0, 'report location and missing people from safety',
  /safe location.*chlorine/i,
  [/suspected release location/i, /unaccounted for/i],
  [/people at risk/i, /stay out/i, /rescue.*designated responders/i]);

safetyItem(wastewaterC, 26, 3, 'a chlorine alarm can signal a hazardous atmosphere',
  /chlorine gas detector.*alarm/i,
  [/dangerous.*airborne/i],
  [/move clear/i, /warn others/i, /notification plan/i, /designated emergency responders/i]);

safetyItem(wastewaterC, 30, 2, 're-entry requires clearance even after the alarm stops',
  /chlorine.*alarm has stopped/i,
  [/clearance/i, /authority.*emergency plan/i],
  [/silence.*do not establish/i, /outside.*until/i, /designated authority.*cleared re-entry/i]);

safetyItem(wastewaterC, 153, 2, 'keep clear of a digester gas alarm and avoid ignition sources',
  /combustible gas detector.*alarm.*digester/i,
  [/stay clear/i, /warn others/i, /activate.*plan/i],
  [/explosion/i, /do not enter or operate switches/i, /authorized clearance/i]);

safetyItem(wastewaterC, 162, 0, 'SCBA supplies separate breathing air and cannot authorize entry',
  /designated.*positive-pressure.*SCBA/i,
  [/breathing air/i, /separate source/i],
  [/own supply/i, /does not.*monitor.*protect.*skin.*authorize entry/i, /designated personnel.*training/i]);

safetyItem(wastewaterC, 164, 3, 'a potential atmospheric hazard qualifies an existing confined space',
  /bodily entry.*restricted.*not designed for continuous occupancy/i,
  [/can develop.*hazardous atmosphere/i],
  [/actual or potential.*hazardous atmosphere/i, /permit-required/i, /engulfment/i, /trapping|asphyxiating/i]);

safetyItem(wastewaterC, 165, 3, 'an unassigned coworker summons rescue and stays outside',
  /unconscious.*wet well.*no rescue/i,
  [/summon.*rescue/i, /stay outside/i],
  [/immediately.*rescue/i, /keep others out/i, /designated.*trained.*equipped/i, /does not qualify/i]);

safetyItem('fl-water-treatment-d', 39, 2, 'lack of odor outside cannot establish safety inside',
  /chlorine.*odor/i,
  [/lack of odor.*does not establish/i],
  [/odor is not.*reliable/i, /stay clear/i, /authorized responders/i]);

safetyItem(distribution2, 134, 2, 'evacuate away from the release without crossing the plume',
  /chlorine.*evacuation route/i,
  [/away from.*release/i, /upwind/i],
  [/avoid.*plume.*low areas/i, /do not.*toward.*source.*cross/i]);

safetyItem(distribution2, 321, 0, 'a fit test cannot confer an emergency assignment',
  /fit testing.*SCBA/i,
  [/assigned emergency role/i, /training.*protection/i],
  [/does not qualify.*entry/i, /stay clear/i, /designated responders.*training.*equipment.*support/i]);

safetyItem('fl-water-treatment-c', 207, 2, 'oxygen limits alone cannot authorize confined-space entry',
  /oxygen.*neither.*deficient.*nor.*enriched/i,
  [/19\.5 to 23\.5 percent/i],
  [/below 19\.5.*deficient/i, /above 23\.5.*enriched/i, /does not establish.*safe/i, /authorization.*rescue/i]);

test('fl-water-distribution-l1 #444 — retain the hydraulic grade formula and round only to hundredths', () => {
  const row = reviewedItem('fl-water-distribution-l1', 444, 1);
  assert.equal(row.isCalc, 'yes');
  assert.match(row.question, /230 ft.*at least 35 psi.*ground level.*2\.31 ft per psi.*two decimal places/i);
  assert.equal(row.calculationExpression.replace(/\s/g, ''), '230-35*2.31');
  assert.equal(row.decimalPlaces, 2);
  assert.equal(row.unit, 'ft');

  // Integer hundredths avoid the binary floating-point boundary at 149.15.
  const hundredths = 230 * 100 - 35 * 231;
  const expected = (hundredths / 100).toFixed(2) + ' ft';
  assert.equal(row.correctAnswer, expected);
  for (const option of row.options) assert.match(option, /^\d+\.\d{2} ft$/);
  const steps = JSON.parse(row.steps);
  assert.match(steps[0].c, /grade.*[−-].*pressure.*2\.31/i);
  assert.equal(steps[1].c.replace(/\s/g, ''), '230-35×2.31');
  assert.equal(steps[2].c, expected);
  assert.ok(row.explanation.includes(expected));
  assert.match(row.explanation, /round.*final.*2 decimal/i);
});

// Existing imports need an exact correction, separate from the insert-only
// installers. Run both pure planners without opening a database connection.
for (const [name, count] of [['classes', 12], ['expansion', 1]]) {
  test(name + ' corrections reproduce the new package and reject drift or a repeat', () => {
    const changes = loadCorrections(new URL('../content/florida-review-2026-12/' + name + '.json', import.meta.url));
    assert.equal(changes.length, count);
    const before = new Map();
    const after = new Map();
    for (const change of changes) {
      const { bankKey, questionNum, expected } = change;
      assert.equal(bankKey === 'fl-water-treatment-c', name === 'expansion');
      if (name === 'expansion') assert.equal(questionNum, 207);
      const id = bankKey + '#' + questionNum;
      const row = reviewedItem(bankKey, questionNum, expected.correctIndex);
      const fresh = mapRow(row);
      before.set(id, { ...fresh, ...expected, options: JSON.stringify(expected.options),
        steps: expected.steps === null ? null : JSON.stringify(expected.steps) });
      after.set(id, fresh);
    }
    for (const plan of planQuestionCorrections(before, changes)) {
      assert.equal(plan.guardSteps, true);
      assert.equal(plan.setSteps, plan.key === 'fl-water-distribution-l1#444');
      assert.deepEqual(plan.after, reviewedShape(after.get(plan.key), true));
    }
    assert.throws(() => planQuestionCorrections(after, changes), /changed since review/);
    const first = before.keys().next().value;
    const mixed = new Map(before);
    mixed.set(first, after.get(first));
    assert.throws(() => planQuestionCorrections(mixed, changes), /changed since review/);
    mixed.delete(first);
    assert.throws(() => planQuestionCorrections(mixed, changes), /not found/);
  });
}
