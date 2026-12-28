// Builder and checker for the Quebec French exam-bank packages under content/qc-banks/<id>/.
// A French sibling of scripts/lib/usBank.mjs: same source-file grammar and same deterministic build,
// with French answer-cue wording, French-Canadian number formatting and French worked solutions.
// It never touches a database, and nothing here imports, activates or publishes a question.
//
// source/conceptual.txt   @Module|SOURCE|Sujet   (section header, applies to the rows below it)
//                         question|bonne réponse|mauvaise 1|mauvaise 2|mauvaise 3|explication|niveau   (niveau e, m ou h; optionnel, défaut e)
// source/calculations.txt @Module|SOURCE|Sujet
//                         question|formule|expression|unité|décimales|mauvaises valeurs séparées par des virgules|niveau   (niveau optionnel, défaut m)
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const banksRoot = fileURLToPath(new URL('../../content/qc-banks/', import.meta.url));
/** Accents are folded before comparison so that "débit" and "debit" count as one stem. */
export const normalise = text => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hash = text => createHash('sha256').update(text).digest('hex');
const shuffle = (items, seed) => items.map((value, i) => ({ value, key: hash(`${seed}:${i}`) }))
  .sort((a, b) => a.key.localeCompare(b.key)).map(item => item.value);
// difficulty and cognitiveLevel keep the English values the rest of the platform stores.
const LEVELS = { e: ['easy', 'recall'], m: ['medium', 'application'], h: ['hard', 'application'] };
// Formulations qui donnent la réponse, ou qu'on ne peut pas juger isolément.
export const GIVEAWAY = /\b(toujours|jamais|automatiquement|garanti[te]?s?|garantit|impossible|complètement|entièrement|uniquement|aucune?|rien)\b|toutes ces réponses|aucune de ces réponses|les réponses a et b|a et b/i;
// Mots-indices : si seules les mauvaises réponses les portent, l'item se devine.
export const SHORTCUT = /\b(sans|uniquement|seule?s?|seulement|chaque|tous|toutes|impossible|indépendamment|malgré|non vérifiée?s?)\b/i;

export const loadConfig = id => {
  const path = `${banksRoot}${id}/config.json`;
  if (!existsSync(path)) throw new Error(`Banque inconnue : ${id}`);
  return JSON.parse(readFileSync(path, 'utf8'));
};

// Le langage d'expression n'admet que des nombres et de l'arithmétique, jamais d'identifiant.
export function calculate(expression) {
  // `**` est de l'arithmétique valide en JavaScript mais pas dans la grammaire documentée :
  // on le refuse pour que la règle annoncée aux rédacteurs soit vraie.
  if (!expression || !/^[\d\s.()+*/-]+$/.test(expression) || /\/\/|\/\*|\*\*/.test(expression)) throw new Error(`Arithmétique non admise : ${expression}`);
  const result = Function(`"use strict"; return (${expression});`)();
  if (!Number.isFinite(result)) throw new Error('Résultat non fini');
  return result;
}
/** Format québécois : virgule décimale, espace insécable étroite comme séparateur de milliers. */
export const fmt = (value, places) => Number(value).toLocaleString('fr-CA', { minimumFractionDigits: places, maximumFractionDigits: places });

/** Lit les deux fichiers source. Retourne les lignes brutes et les problèmes de format; ne lève jamais sur une mauvaise ligne. */
export function parseSources(config, sourceFiles) {
  const raw = [], problems = [];
  const read = file => sourceFiles !== undefined
    ? String(sourceFiles[file] ?? '').split(/\r?\n/)
    : existsSync(`${banksRoot}${config.id}/source/${file}`) ? readFileSync(`${banksRoot}${config.id}/source/${file}`, 'utf8').split(/\r?\n/) : [];
  for (const [file, calc] of [['conceptual.txt', false], ['calculations.txt', true]]) {
    let module, source, topic;
    read(file).forEach((line, n) => {
      if (!line.trim() || line.startsWith('#')) return;
      const where = `${file}:${n + 1}`;
      if (line.startsWith('@')) {
        if (/[‘’–—]/.test(line)) problems.push(`${where} : en-tête avec apostrophe ou tiret typographique; utilisez ' et -`);
        [module, source, topic] = line.slice(1).split('|').map(s => s.trim());
        if (!module || !config.sources[source] || !topic) problems.push(`${where} : en-tête de section invalide (source inconnue ou partie manquante)`);
        else if (module.length > 128 || topic.length > 128) problems.push(`${where} : nom de module ou de sujet de plus de 128 caractères`);
        return;
      }
      if (!module) return problems.push(`${where} : ligne avant tout en-tête de section`);
      // Une seule graphie de l'apostrophe et du tiret, sinon « réseau d'aqueduc » et « réseau d’aqueduc »
      // deviennent deux sujets distincts dans les totaux et dans la recherche.
      if (/[‘’–—]/.test(line)) return problems.push(`${where} : utilisez l'apostrophe droite ' et le trait d'union -, pas ’ ni — ni –`);
      const f = line.split('|').map(s => s.trim());
      if (f.length !== 6 && f.length !== 7) return problems.push(`${where} : 6 ou 7 champs attendus, ${f.length} trouvé(s)`);
      if (!calc) {
        if (f.slice(0, 6).some(v => !v)) return problems.push(`${where} : champ vide`);
        const level = f[6] || 'e';
        if (!LEVELS[level]) return problems.push(`${where} : niveau « ${level} » invalide`);
        raw.push({ module, topic, source, question: f[0], correctAnswer: f[1], wrong: f.slice(2, 5), explanation: f[5], level, isCalc: 'no', formula: '', where });
      } else {
        const [question, formula, expression, unit, placesText, wrongText] = f;
        const level = f[6] || 'm';
        const places = Number(placesText);
        if (!question || !formula || !expression || !unit || !wrongText) return problems.push(`${where} : champ vide`);
        if (!Number.isInteger(places) || places < 0 || places > 3) return problems.push(`${where} : nombre de décimales invalide`);
        if (!LEVELS[level]) return problems.push(`${where} : niveau « ${level} » invalide`);
        let value;
        try { value = calculate(expression); } catch (e) { return problems.push(`${where} : ${e.message}`); }
        const wrongNumbers = wrongText.split(',').map(v => v.trim());
        if (wrongNumbers.length !== 3 || wrongNumbers.some(v => v === '' || !Number.isFinite(Number(v)))) return problems.push(`${where} : exactement 3 valeurs numériques erronées sont requises`);
        const correctAnswer = `${fmt(value, places)} ${unit}`;
        const wrong = wrongNumbers.map(v => `${fmt(Number(v), places)} ${unit}`);
        const substitution = expression.replaceAll('*', ' × ').replaceAll('/', ' ÷ ');
        raw.push({ module, topic, source, question, correctAnswer, wrong, level, isCalc: 'yes', formula, calculationExpression: expression, decimalPlaces: places, unit,
          explanation: `${formula}. On remplace par les valeurs données : ${substitution} = ${correctAnswer}. On arrondit seulement le résultat final à ${places} décimale(s). Le résultat suppose les conditions énoncées dans la question.`,
          steps: JSON.stringify([{ l: 'Relation', c: formula }, { l: 'Remplacement des valeurs', c: substitution }, { l: 'Réponse finale', c: correctAnswer }]), where });
      }
    });
  }
  return { raw, problems };
}

export function buildBank(config, sourceFiles) {
  const { raw, problems } = parseSources(config, sourceFiles);
  if (problems.length) throw new Error(`Problèmes dans les fichiers source :\n${problems.join('\n')}`);
  // Les positions de réponse sont équilibrées par blocs de quatre, et chaque bloc ne dépend que de son
  // propre numéro. Ajouter des questions à la fin des fichiers source ne déplace donc aucune réponse existante.
  const blockOrder = block => shuffle([0, 1, 2, 3], `${config.bankKey}:block:${block}`);
  // A supplement starts at its actual question number, even in the middle of a block.
  const offset = config.startNumber - 1;
  const positions = raw.map((_, i) => blockOrder(Math.floor((offset + i) / 4))[(offset + i) % 4]);
  return raw.map((item, i) => {
    const { wrong, source, level, where, ...content } = item;
    const options = shuffle(wrong, `${config.bankKey}:${offset + i}:wrong`);
    options.splice(positions[i], 0, item.correctAnswer);
    return {
      questionNum: config.startNumber + i, bankKey: config.bankKey, itemId: `${config.itemPrefix}-${String(config.startNumber + i).padStart(3, '0')}`,
      ...content, options, ...Object.fromEntries(options.map((value, j) => [`option${'ABCD'[j]}`, value])),
      correctIndex: positions[i], difficulty: LEVELS[level][0], cognitiveLevel: LEVELS[level][1],
      locale: 'fr-CA',
      sourceTitle: config.sources[source][0], sourceUrl: config.sources[source][1],
      sourceReference: `Référence de soutien sur le sujet : ${item.topic}. Voir le README pour la portée des sources et les limites.`,
      blueprintObjective: `${item.module} : ${item.topic}`, reviewStatus: 'unreviewed',
      evidenceStatus: 'original-practice-item-with-supporting-topic-reference',
    };
  });
}

/** Repère les indices de longueur, pas l'exactitude du contenu. Version française de analyseOitAnswerCues. */
export function analyseQcAnswerCues(questions) {
  const conceptual = questions.filter(question => question.isCalc === 'no');
  const longest = [], shortest = [], longTells = [], shortTells = [], qualifierTells = [];
  for (const question of conceptual) {
    const correctLength = question.correctAnswer.length;
    const wrongOptions = question.options.filter((_, i) => i !== question.correctIndex);
    const wrongLengths = wrongOptions.map(value => value.length);
    if (!SHORTCUT.test(question.correctAnswer) && wrongOptions.every(value => SHORTCUT.test(value))) qualifierTells.push(question.questionNum);
    const maxWrong = Math.max(...wrongLengths), minWrong = Math.min(...wrongLengths);
    if (correctLength > maxWrong) {
      longest.push(question.questionNum);
      if (correctLength - maxWrong >= 12 || correctLength >= maxWrong * 1.25) longTells.push(question.questionNum);
    }
    if (correctLength < minWrong) {
      shortest.push(question.questionNum);
      if (correctLength < minWrong * 0.65 && minWrong - correctLength >= 20) shortTells.push(question.questionNum);
    }
  }
  return { conceptualCount: conceptual.length, longestRate: longest.length / conceptual.length, shortestRate: shortest.length / conceptual.length, longTells, shortTells, qualifierTells };
}

/** Vérifications au niveau des sources, utilisables pendant la rédaction. */
export function lintSources(config, sourceFiles) {
  const { raw, problems } = parseSources(config, sourceFiles);
  let longest = 0, shortest = 0, conceptual = 0;
  const stems = new Map();
  for (const r of raw) {
    const stem = normalise(r.question);
    if (stems.has(stem)) problems.push(`${r.where} : énoncé identique à ${stems.get(stem)}`); else stems.set(stem, r.where);
    const all = [r.correctAnswer, ...r.wrong];
    if (new Set(all.map(normalise)).size !== 4) problems.push(`${r.where} : choix de réponse identiques ou vides`);
    if (r.isCalc === 'no') {
      for (const o of all) if (GIVEAWAY.test(o)) problems.push(`${r.where} : formulation qui donne la réponse : « ${o} »`);
      if (r.explanation.length < 25) problems.push(`${r.where} : explication trop courte`);
      const correct = r.correctAnswer.length, wl = r.wrong.map(o => o.length), maxW = Math.max(...wl), minW = Math.min(...wl);
      if (correct > maxW) { longest++; if (correct - maxW >= 12 || correct >= maxW * 1.25) problems.push(`${r.where} : la bonne réponse est bien plus longue que toutes les mauvaises`); }
      if (correct < minW) { shortest++; if (correct < minW * 0.65 && minW - correct >= 20) problems.push(`${r.where} : la bonne réponse est bien plus courte que toutes les mauvaises`); }
      conceptual++;
      if (!SHORTCUT.test(r.correctAnswer) && r.wrong.every(o => SHORTCUT.test(o))) problems.push(`${r.where} : toutes les mauvaises réponses portent un mot-indice que la bonne n'a pas`);
    }
    if (r.question.length > 400) problems.push(`${r.where} : question de plus de 400 caractères`);
  }
  if (conceptual >= 20) {
    if (longest / conceptual > 0.35) problems.push(`La bonne réponse est la plus longue dans ${(100 * longest / conceptual).toFixed(0)} % des questions conceptuelles (limite 35 %)`);
    if (shortest / conceptual > 0.35) problems.push(`La bonne réponse est la plus courte dans ${(100 * shortest / conceptual).toFixed(0)} % des questions conceptuelles (limite 35 %)`);
  }
  const counts = { total: raw.length, calculations: raw.filter(r => r.isCalc === 'yes').length };
  for (const r of raw) { counts[r.module] = (counts[r.module] ?? 0) + 1; counts[`level:${r.level}`] = (counts[`level:${r.level}`] ?? 0) + 1; }
  return { valid: !problems.length, problems, counts };
}

export function validateBank(config, questions, { cues = true } = {}) {
  const errors = [];
  const counts = [0, 0, 0, 0];
  const stems = new Set();
  if (questions.length !== config.count) errors.push(`${config.count} questions attendues, ${questions.length} trouvées`);
  if (questions.filter(q => q.isCalc === 'yes').length !== config.calcCount) errors.push(`${config.calcCount} calculs attendus`);
  questions.forEach((q, i) => {
    const label = `${config.id}#${q.questionNum}`;
    if (q.bankKey !== config.bankKey || q.questionNum !== config.startNumber + i) errors.push(`${label} : identité incohérente`);
    const stem = normalise(q.question);
    if (stems.has(stem)) errors.push(`${label} : énoncé en double`);
    stems.add(stem);
    if (q.options.length !== 4 || new Set(q.options.map(normalise)).size !== 4) errors.push(`${label} : choix de réponse en double ou manquants`);
    if (q.correctIndex < 0 || q.correctIndex > 3 || q.correctAnswer !== q.options[q.correctIndex]) errors.push(`${label} : réponse incohérente`);
    if (q.locale !== 'fr-CA') errors.push(`${label} : locale incorrecte`);
    counts[q.correctIndex]++;
    for (const [field, limit] of Object.entries({ module: 128, topic: 128, sourceTitle: 255, sourceReference: 512, sourceUrl: 1024, blueprintObjective: 255 })) {
      if (!q[field] || q[field].length > limit) errors.push(`${label} : champ ${field} invalide`);
    }
    for (let j = 0; j < 4; j++) if (q[`option${'ABCD'[j]}`] !== q.options[j]) errors.push(`${label} : champ option incohérent`);
    if (!q.explanation || q.reviewStatus !== 'unreviewed') errors.push(`${label} : explication manquante ou statut incorrect`);
    if (!['recall', 'application'].includes(q.cognitiveLevel)) errors.push(`${label} : niveau cognitif invalide`);
    if (q.isCalc === 'yes') {
      const answer = `${fmt(calculate(q.calculationExpression), q.decimalPlaces)} ${q.unit}`;
      if (answer !== q.correctAnswer) errors.push(`${label} : résultat arithmétique incohérent`);
      if (!q.formula || !q.steps || JSON.parse(q.steps).length < 3) errors.push(`${label} : solution détaillée manquante`);
    }
  });
  if (Math.max(...counts) - Math.min(...counts) > 1) errors.push('Positions de réponse déséquilibrées');
  const answerCues = analyseQcAnswerCues(questions);
  // Les taux globaux ne veulent rien dire sur une poignée d'items : même seuil de 20 que lintSources.
  const rateTell = answerCues.conceptualCount >= 20 && (answerCues.longestRate > 0.35 || answerCues.shortestRate > 0.35);
  if (cues && (answerCues.longTells.length || answerCues.shortTells.length || answerCues.qualifierTells.length || rateTell)) errors.push('Révision des indices de réponse requise');
  return { valid: !errors.length, errors, count: questions.length, calculations: questions.filter(q => q.isCalc === 'yes').length, answerPositions: counts, answerCues };
}
