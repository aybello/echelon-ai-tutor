// Offline content regressions. The server mock and entitlement tests are separate.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { banksRoot, buildBank, lintSources, loadConfig, normalise, validateBank } from './lib/qcBank.mjs';

const ids = ['otufd', 'otund', 'ost', 'oschv', 'ouca', 'odci', 'ocare', 'ocare-uv'];
const text = (id, file) => readFileSync(banksRoot + id + '/' + file, 'utf8');
const banks = Object.fromEntries(ids.map(id => [id, JSON.parse(text(id, 'questions/bank-250.json'))]));
const item = (id, number) => banks[id].find(q => q.questionNum === number);
const notes = id => JSON.parse(text(id, 'overviews.json'));

for (const id of ids) {
  test(id + ': standalone questions, fresh bank, linked study notes and distinct numeric cases', () => {
    const config = loadConfig(id);
    const bank = banks[id];
    const manifest = JSON.parse(text(id, 'manifest.json'));
    assert.equal(bank.length, 250);
    assert.equal(config.calcCount, id.startsWith('ocare') ? 50 : 75);
    assert.deepEqual(lintSources(config).problems, []);
    assert.deepEqual(validateBank(config, bank).errors, []);
    assert.deepEqual(bank, buildBank(config));
    assert.equal(manifest.sha256, createHash('sha256').update(text(id, manifest.file)).digest('hex'));
    assert.equal(manifest.version, config.version);
    const modules = [...new Set(bank.map(q => q.module))].sort();
    const overview = notes(id);
    assert.deepEqual(Object.keys(overview).sort(), modules);
    for (const name of modules) {
      assert.equal(overview[name].title, name);
      assert.ok(overview[name].keyPoints.length >= 3);
      assert.ok(overview[name].examTips.length >= 2);
      assert.equal(manifest.modules[name], bank.filter(q => q.module === name).length);
    }
    const forms = new Map();
    for (const q of bank) {
      assert.doesNotMatch(q.question, /question (précédente|suivante)|[ée]nonc[ée] (ci-dessus|précédent)/i);
      const shape = normalise(q.question.replace(/\d+(?:[., ]\d+)*/g, ' n '));
      if (forms.has(shape)) {
        // Article 39: these pairs deliberately test two different population bands.
        const first = forms.get(shape);
        assert.match(q.question, /reprise/);
        assert.match(first.question, /(?:380|420) personnes/);
        assert.match(q.question, /(?:3 200|2 800) personnes/);
        const days = q.question.includes('deux jours') ? 2 : 1;
        assert.equal(parseInt(first.correctAnswer), 2 * days);
        assert.equal(parseInt(q.correctAnswer), 4 * days);
      }
      forms.set(shape, q);
      if (/Quelle hauteur la pompe fournit-elle/.test(q.question)) {
        assert.match(q.question, /même altitude.*vitesses .*égales/);
      }
    }
  });
}

test('filter head, dilutions and elapsed time include their own givens', () => {
  const filter = item('otufd', 197);
  assert.match(filter.question, /charges piézométriques.*même repère.*vitesses sont égales/);
  assert.equal(filter.correctAnswer, '1,7 m');
  for (const [id, n, from, to, volume, answer] of [
    ['otund', 229, 50, 5, 150, '135 L'],
    ['oschv', 234, 25, 5, 300, '240 L'],
    ['odci', 191, 12, 0.5, 20, '19,17 L'],
  ]) {
    const q = item(id, n);
    for (const token of [from + ' %', String(to).replace('.', ',') + ' %', volume + ' L']) {
      assert.ok(q.question.includes(token), q.itemId + ' missing ' + token);
    }
    assert.equal(q.correctAnswer, answer);
    assert.equal(parseFloat(answer.replace(',', '.')), Number((volume * (1 - to / from)).toFixed(q.decimalPlaces)));
  }
  const trip = item('odci', 238);
  assert.match(trip.question, /15 résidences.*12 minutes.*6 minutes entre/);
  assert.equal(trip.correctAnswer, (15 * 12 + 14 * 6) + ' min');
});

test('RQEP article 44: routine municipal sampling is separate from supervised construction work', () => {
  for (const [id, n] of [['ouca', 38], ['otund', 15]]) {
    const q = item(id, n);
    assert.match(q.question, /municipalit.*résidence.*routine/i);
    assert.match(q.correctAnswer, /reconnu[e]? compétent/);
    assert.doesNotMatch(q.correctAnswer, /supervis/);
    assert.doesNotMatch(JSON.stringify(notes(id)), /compétente ou sous sa supervision/);
  }
});

test('RQEP annexes 1 and 4: separate microbiology from lead and copper sampling', () => {
  for (const id of ['ocare', 'ocare-uv']) {
    assert.equal(item(id, 2).correctAnswer, "À l'annexe 1");
    assert.match(item(id, 43).correctAnswer, /autre robinet sans accessoire/);
    assert.match(item(id, 57).correctAnswer, /30 minutes.*premier litre/);
    const overview = notes(id);
    const sampling = overview["Prélèvements d'échantillons"];
    const body = sampling.keyPoints.map(p => p.body).join(' ');
    assert.match(body, /autre robinet sans accessoire/);
    assert.match(body, /plomb et le cuivre.*aérateur en place.*5 minutes.*30 minutes.*premier litre/);
    assert.match(sampling.examTips.join(' '), /5 minutes.*30 minutes.*premier litre/);
    assert.doesNotMatch(JSON.stringify(overview), /annexes 1 et 2|aérateur si possible|premier jet/);
  }
  assert.match(item('ouca', 6).explanation, /autre robinet sans accessoire/);
  assert.match(item('ouca', 46).correctAnswer, /annexe 1/);
});

test('shared foundation remains measurable and UV has distinct applied cases', () => {
  const base = new Set(banks.ocare.map(q => normalise(q.question)));
  const unique = banks['ocare-uv'].filter(q => !base.has(normalise(q.question)));
  assert.ok(unique.length >= 42);
  assert.ok(unique.filter(q => /\bUV\b|transmittance/i.test(q.question)).length >= 25);
  assert.equal(item('ocare-uv', 217).correctAnswer, '27 min');
  assert.equal(item('ocare-uv', 237).correctAnswer, '720 L');
});
