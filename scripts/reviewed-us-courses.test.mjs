// Exercise the final learner view in addition to checking the pinned import.
// Run with node --require ./scripts/test-safety.cjs --test scripts/reviewed-us-courses.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { tsImport } from 'tsx/esm/api';
import { banksRoot, loadConfig, validateBank } from './lib/usBank.mjs';

const { reviewedExamRow } = await tsImport('../server/examFormatClarifications.ts', import.meta.url);
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const review = {
  ...read(new URL('../content/final-us-review-2026-12/edits.json', import.meta.url)),
  ...read(new URL('../content/nm-ok-ut-review-2026-12/edits.json', import.meta.url)),
  ...read(new URL('../content/de-ne-wv-review-2026-12/edits.json', import.meta.url)),
};

for (const key of Object.keys(review)) {
  test(key + ' retains valid calculations, distinct choices and balanced answer cues after review', () => {
    const dir = banksRoot + key + '/';
    const rows = read(dir + read(dir + 'manifest.json').file);
    const projected = rows.map(raw => {
      const id = key + ' #' + raw.questionNum;
      const row = reviewedExamRow(key, raw.questionNum, { ...raw, options: JSON.stringify(raw.options) });
      const options = JSON.parse(row.options);
      const correctAnswer = options[row.correctIndex];
      assert.ok(row.question.length <= 400, id + ' exceeds the bank authoring limit');
      assert.ok(options.every(o => o.trim().length > 0), id);
      if (row.isCalc === 'yes') {
        const steps = JSON.parse(row.steps);
        assert.equal(steps.at(-1).c, correctAnswer, id);
        assert.ok(row.explanation.includes(correctAnswer), id + ' missing result or units');
        for (const s of [row.explanation, ...steps.map(step => step.c)]) {
          assert.doesNotMatch(s, /×\s*×|\.\.\s*Substitute|\bNaN\b|\bInfinity\b/, id);
        }
      }
      // The import validator also checks the denormalized option fields, which
      // are never used for scoring by the learner API. Project them for this check.
      // The pre-existing reference correction reverses the repeated velocity
      // problem. The import-only fields describe the old question in ft/s.
      const flow = key === 'abc-water-distribution' && raw.questionNum === 208;
      if (flow) {
        assert.match(row.question, /8-inch.*3 ft\/s/);
        assert.equal(correctAnswer, Math.round(0.785 * (8 / 12) ** 2 * 3 * 7.48 * 60) + ' gpm');
      }
      // These corrected cases have new inputs. Recalculate from the actual
      // worked steps, including where the original answer happened to match.
      const revised = key === 'abc-water-distribution' && [207, 210, 229, 235].includes(raw.questionNum)
        || key === 'mn-water-supply' && [230, 231, 236, 241, 245].includes(raw.questionNum);
      const calculation = {};
      if (flow || revised) {
        const [formula, expression] = JSON.parse(row.steps);
        const [, decimals = '', unit] = /^[0-9,]+(?:\.(\d+))? (.+)$/.exec(correctAnswer);
        calculation.calculationExpression = flow ? '0.785*(8/12)*(8/12)*3*7.48*60'
          : expression.c.replaceAll('×', '*').replaceAll('÷', '/');
        Object.assign(calculation, { unit, decimalPlaces: decimals.length, formula: formula.c });
      }
      return { ...row, ...calculation, options, correctAnswer, optionA: options[0], optionB: options[1],
        optionC: options[2], optionD: options[3] };
    });
    const { errors, answerCues } = validateBank(loadConfig(key), projected);
    assert.deepEqual(errors, [], key + ' ' + JSON.stringify(answerCues));
  });
}

// Older imports rendered an exponent as two multiplication signs. Check every
// pinned US bank so a new copy cannot reintroduce that mistake in another state.
test('every displayed US power expression keeps the exponent and numerical key', () => {
  for (const bank of readdirSync(banksRoot, { withFileTypes: true })) {
    if (!bank.isDirectory()) continue;
    const dir = banksRoot + bank.name + '/';
    const rows = read(dir + read(dir + 'manifest.json').file);
    for (const raw of rows) {
      if (raw.isCalc !== 'yes' || !raw.calculationExpression?.includes('**')) continue;
      const id = raw.bankKey + ' #' + raw.questionNum;
      const row = reviewedExamRow(raw.bankKey, raw.questionNum, raw);
      const steps = JSON.parse(row.steps);
      assert.equal(steps.at(-1).c, raw.correctAnswer, id);
      assert.equal(row.options[row.correctIndex], raw.correctAnswer, id);
      for (const s of [row.explanation, steps[1].c]) {
        assert.doesNotMatch(s, /×\s*×/, id);
        if (/\*\*\s*2\b/.test(raw.calculationExpression)) assert.match(s, /²|\^2/, id);
      }
    }
  }
});
