// Unit tests for the Quebec French bank builder. Sources are injected, so nothing here reads
// content/qc-banks/ or touches a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBank, calculate, fmt, lintSources, normalise, parseSources, validateBank, analyseQcAnswerCues } from './lib/qcBank.mjs';

const config = {
  id: 'essai', bankKey: 'qc-essai', itemPrefix: 'QC-ESSAI', startNumber: 1, count: 4, calcCount: 1,
  sources: { GUIDE: ['Guide d\'apprentissage', 'https://example.invalid/guide'] },
};
const header = '@Reseau d\'aqueduc|GUIDE|Vannes';
const conceptual = [
  header,
  'Pourquoi fermer une vanne lentement?|Pour eviter un coup de belier dans la conduite|Pour limiter la perte de charge a la sortie|Pour garder la vanne bien lubrifiee|Pour reduire la turbidite mesuree|Une fermeture brusque arrete la colonne d\'eau et provoque une surpression.|m',
  'Ou prend-on un echantillon representatif?|A un robinet alimente directement par le reseau|Au bout d\'un boyau d\'arrosage deja enroule|Dans un reservoir prive situe dans l\'immeuble|Apres un adoucisseur installe chez le client|Un point alimente directement evite les effets de la plomberie privee.|e',
  'Que mesure-t-on sur place a chaque prelevement?|Le chlore residuel libre de l\'eau prelevee|La durete totale de l\'eau prelevee|La conductivite de l\'eau prelevee|La couleur apparente de l\'eau prelevee|Le chlore residuel libre se degrade; il se mesure au moment du prelevement.|e',
].join('\n');
const calculations = [
  '@Hydraulique|GUIDE|Volume',
  'Quel volume contient une conduite de 200 mm sur 300 m?|Volume = 3,1416 x rayon au carre x longueur|3.1416 * 0.1 * 0.1 * 300|m3|2|4.71, 18.85, 0.94|m',
].join('\n');
const sources = { 'conceptual.txt': conceptual, 'calculations.txt': calculations };

test('builds a complete bank with balanced answers and a French worked solution', () => {
  const lint = lintSources(config, sources);
  assert.deepEqual(lint.problems, []);
  const questions = buildBank(config, sources);
  const report = validateBank(config, questions);
  assert.deepEqual(report.errors, []);
  assert.equal(report.count, 4);
  assert.equal(report.calculations, 1);
  assert.ok(Math.max(...report.answerPositions) - Math.min(...report.answerPositions) <= 1);
  const calc = questions.at(-1);
  assert.equal(calc.correctAnswer, '9,42 m3');
  assert.ok(calc.explanation.includes('On remplace par les valeurs donnees') || calc.explanation.includes('On remplace par les valeurs données'));
  assert.equal(JSON.parse(calc.steps).length, 3);
  assert.equal(calc.locale, 'fr-CA');
  assert.ok(calc.blueprintObjective.startsWith('Hydraulique : '));
});

test('every item carries the French locale so the study screens can switch language', () => {
  for (const question of buildBank(config, sources)) assert.equal(question.locale, 'fr-CA');
  const wrongLocale = buildBank(config, sources).map(q => ({ ...q, locale: 'en-CA' }));
  assert.ok(validateBank(config, wrongLocale).errors.some(e => e.includes('locale')));
});

test('numbers are written the Quebec way: decimal comma, no period', () => {
  assert.equal(fmt(1234.5, 1), '1 234,5');
  assert.equal(fmt(0.75, 2), '0,75');
  assert.equal(fmt(12, 0), '12');
});

test('accents are folded when stems are compared, so one question cannot be asked twice', () => {
  assert.equal(normalise('Quel est le débit?'), normalise('Quel est le debit?'));
  const doubled = [header,
    'Quel est le debit maximal admissible dans cette conduite principale?|Reponse A juste ici|Reponse B ici aussi|Reponse C ici encore|Reponse D ici enfin|Explication assez longue pour passer le seuil.|e',
    'Quel est le débit maximal admissible dans cette conduite principale?|Reponse E juste ici|Reponse F ici aussi|Reponse G ici encore|Reponse H ici enfin|Explication assez longue pour passer le seuil.|e',
  ].join('\n');
  const report = lintSources(config, { 'conceptual.txt': doubled, 'calculations.txt': '' });
  assert.ok(report.problems.some(p => p.includes('identique')), report.problems.join('\n'));
});

test('typographic apostrophes and dashes are refused so module names stay one string', () => {
  for (const bad of ['@Reseau d’aqueduc|GUIDE|Vannes', `${header}\nQuestion avec l’apostrophe courbe ici?|Reponse A ici|Reponse B ici|Reponse C ici|Reponse D ici|Explication assez longue pour passer.|e`]) {
    const report = lintSources(config, { 'conceptual.txt': bad, 'calculations.txt': '' });
    assert.ok(report.problems.some(p => p.includes('apostrophe')), `attendu un refus pour : ${bad}`);
  }
});

test('French giveaway wording in an option is refused', () => {
  const giveaway = [header,
    'Que fait-on avant de remettre la conduite en service?|On purge et on rince la section reparee|On ouvre toujours la vanne au maximum|On attend la fin du quart de travail|On avise le service des incendies|Explication assez longue pour passer le seuil.|e',
  ].join('\n');
  const report = lintSources(config, { 'conceptual.txt': giveaway, 'calculations.txt': '' });
  assert.ok(report.problems.some(p => p.includes('donne la reponse') || p.includes('donne la réponse')), report.problems.join('\n'));
});

test('the qualifier trap is refused when only the wrong options carry the cue', () => {
  const trap = [header,
    'Qui peut effectuer le prelevement reglementaire?|Une personne reconnue competente par le Reglement|Chaque employe de la municipalite au besoin|Tous les sous-traitants presents sur le chantier|Seulement le laboratoire mandate par la ville|Explication assez longue pour passer le seuil.|e',
  ].join('\n');
  const report = lintSources(config, { 'conceptual.txt': trap, 'calculations.txt': '' });
  assert.ok(report.problems.some(p => p.includes('mot-indice')), report.problems.join('\n'));
});

test('an answer that is much longer than every distractor is refused', () => {
  const unbalanced = [header,
    'Quelle est la cause la plus probable de cette eau rouge?|La remise en suspension des depots de fer par un changement brusque de vitesse dans la conduite|Un bris de conduite|Une vanne fermee|Un compteur use|Explication assez longue pour passer le seuil.|e',
  ].join('\n');
  const report = lintSources(config, { 'conceptual.txt': unbalanced, 'calculations.txt': '' });
  assert.ok(report.problems.some(p => p.includes('plus longue')), report.problems.join('\n'));
});

test('arithmetic admits numbers only, never an identifier or a comment', () => {
  assert.equal(calculate('(2 + 3) * 4'), 20);
  for (const bad of ['process.exit(1)', '2 ** 10', '1 / 0', '5 // 2']) assert.throws(() => calculate(bad));
});

test('a calculation row needs exactly three distinct numeric distractors', () => {
  const dup = '@Hydraulique|GUIDE|Volume\nQuel volume?|Volume = aire x longueur|2 * 3|m3|0|6, 7, 7|m';
  const report = lintSources(config, { 'conceptual.txt': '', 'calculations.txt': dup });
  assert.ok(report.problems.some(p => p.includes('identiques') || p.includes('3 valeurs')), report.problems.join('\n'));
});

test('a section header naming an unknown source is reported, not silently accepted', () => {
  const { problems } = parseSources(config, { 'conceptual.txt': '@Reseau|INCONNUE|Vannes', 'calculations.txt': '' });
  assert.ok(problems.some(p => p.includes('en-tete') || p.includes('en-tête')), problems.join('\n'));
});

test('validation catches an answer whose arithmetic no longer matches', () => {
  const questions = buildBank(config, sources);
  const tampered = questions.map(q => q.isCalc === 'yes' ? { ...q, correctAnswer: '1,00 m3', options: q.options.map((o, i) => i === q.correctIndex ? '1,00 m3' : o), [`option${'ABCD'[q.correctIndex]}`]: '1,00 m3' } : q);
  assert.ok(validateBank(config, tampered, { cues: false }).errors.some(e => e.includes('arithmetique') || e.includes('arithmétique')));
});

test('the answer-cue analyser reads French qualifiers, not English ones', () => {
  const cues = analyseQcAnswerCues([{
    isCalc: 'no', questionNum: 1, correctIndex: 0,
    correctAnswer: 'Une personne reconnue competente le fait',
    options: ['Une personne reconnue competente le fait', 'Chaque employe le fait au besoin', 'Tous les employes le font ensemble', 'Seulement le contremaitre le fait'],
  }]);
  assert.deepEqual(cues.qualifierTells, [1]);
});

test('an appended Québec batch has the same identities and permutations as continuous numbering', () => {
  const first = buildBank(config, sources);
  const added = buildBank({ ...config, startNumber: 251 }, sources);
  const prefix = Array.from({ length: 250 }, () => conceptual.split('\n')[1]).join('\n');
  const continuous = buildBank(config, { ...sources, 'conceptual.txt': [conceptual.split('\n')[0], prefix, conceptual].join('\n') });
  assert.equal(added[0].itemId, 'QC-ESSAI-251');
  assert.deepEqual(added, continuous.slice(250));
  assert.equal(first[0].itemId, 'QC-ESSAI-001');
});
