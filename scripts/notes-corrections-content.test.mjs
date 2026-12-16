import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const corrections = JSON.parse(readFileSync(new URL('../content/notes-review-2026-12/corrections.json', import.meta.url)));
const replacement = (bank, fragment) => {
  const rows = corrections.filter(c => c.bankKey === bank && c.old.includes(fragment));
  assert.equal(rows.length, 1, `Unique correction for ${bank}: ${fragment}`);
  return rows[0].new;
};

test('Ontario H2S limits are not universal alarms or entry permission', () => {
  const s = replacement('class1-wastewater-coll', 'H2S IDLH');
  assert.match(s, /TWA[^\d]*10|10 ppm.*TWA/);
  assert.match(s, /STEL[^\d]*15|15 ppm.*STEL/);
  assert.doesNotMatch(s, /TWA \/ low alarm|STEL \/ high alarm|odour threshold/);
  assert.match(s, /site-specific|site plan/);
  assert.match(s, /never rely on smell/i);
});

test('sewage facility logs use the actual two-year statutory minimum', () => {
  const s = replacement('class1-wastewater-coll', 'Records must be retained');
  assert.match(s, /2 years/);
  assert.doesNotMatch(s, /minimum of 5 years/);
});

test('Ontario microbiological holding times are consistent and subordinate to the licensed method', () => {
  for (const [bank, fragment] of [['class4-water', 'All microbiological samples'], ['wqa', 'Key holding times: microbiological']]) {
    const s = replacement(bank, fragment);
    assert.match(s, /48 hours/);
    assert.match(s, /laboratory|licensed method/);
    assert.doesNotMatch(s, /6 hours for non-potable/);
  }
});

test('pump cycle and volatile solids arithmetic state their input assumptions', () => {
  assert.match(replacement('class1-wastewater-coll', 't ='), /0 < Qin < Qpump/);
  assert.match(replacement('oit-ww', 'Volatile Solids Reduction'), /fractions.*0.*1|fractions between 0 and 1/);
});

test('Ontario design pressure is guidance, with a 700 kPa maximum, not a universal operating law', () => {
  const s = replacement('oit', "Ontario's O. Reg. 170/03 requires a minimum residual pressure");
  assert.match(s, /350.*480/);
  assert.match(s, /700/);
  assert.match(s, /guidance|guidelines/i);
  assert.doesNotMatch(s, /550.690/);
});
