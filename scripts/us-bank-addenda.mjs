#!/usr/bin/env node
// Usage: node scripts/us-bank-addenda.mjs <build|check> <bank-id|--all>
// Builds a staged addendum in content/us-banks-addenda/<id>/ on top of the live bank in content/us-banks/<id>/.
// The live source is read from the live folder, so the first N questions must rebuild byte-identical to the live file.
// Nothing here imports, activates or publishes a question.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { banksRoot, buildBank, validateBank, lintSources, normalise } from './lib/usBank.mjs';

const [mode, target, ...extra] = process.argv.slice(2);
if (!['build', 'check'].includes(mode) || !target || extra.length || !(target === '--all' || /^[a-z0-9][a-z0-9-]*$/.test(target))) {
  console.error('Usage: node scripts/us-bank-addenda.mjs <build|check> <bank-id|--all>');
  process.exit(1);
}
const addendaRoot = fileURLToPath(new URL('../content/us-banks-addenda/', import.meta.url));
const serialise = value => JSON.stringify(value, null, 2) + '\n';
const sha = text => createHash('sha256').update(text).digest('hex');
const read = path => (existsSync(path) ? readFileSync(path, 'utf8') : '');
const ids = target === '--all'
  ? readdirSync(addendaRoot, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort() : [target];
let failed = false;

for (const id of ids) {
  const live = `${banksRoot}${id}/`, root = `${addendaRoot}${id}/`;
  const liveConfig = JSON.parse(readFileSync(`${live}config.json`, 'utf8'));
  const liveText = readFileSync(`${live}questions/bank-${liveConfig.count}.json`, 'utf8');
  const liveQuestions = JSON.parse(liveText);
  const extraConfig = JSON.parse(readFileSync(`${root}addendum.json`, 'utf8'));
  const sources = {
    'conceptual.txt': read(`${live}source/conceptual.txt`), 'calculations.txt': read(`${live}source/calculations.txt`),
    'addendum-conceptual.txt': read(`${root}source/addendum-conceptual.txt`), 'addendum-calculations.txt': read(`${root}source/addendum-calculations.txt`),
  };
  const config = { ...liveConfig, sources: { ...liveConfig.sources, ...extraConfig.sources } };
  const problems = [];
  for (const [key, value] of Object.entries(extraConfig.sources ?? {})) {
    if (liveConfig.sources[key] && JSON.stringify(liveConfig.sources[key]) !== JSON.stringify(value)) problems.push(`source ${key} differs from the live source`);
  }
  // Only the new rows are this package's to fix. Live rows were released with their own review.
  const lint = lintSources(config, sources);
  problems.push(...lint.problems.filter(p => p.startsWith('addendum-') || !/^(conceptual|calculations)\.txt:/.test(p)));
  let questions = [];
  try { questions = buildBank(config, sources); } catch (e) { problems.push(e.message); }
  config.count = questions.length;
  config.calcCount = questions.filter(q => q.isCalc === 'yes').length;
  const report = validateBank(config, questions, { cues: false });
  problems.push(...report.errors);
  const added = questions.slice(liveQuestions.length);
  if (serialise(questions.slice(0, liveQuestions.length)) !== serialise(liveQuestions)) problems.push('the live questions do not rebuild unchanged');
  if (added.some(q => q.questionNum <= liveQuestions.at(-1).questionNum)) problems.push('a new question reuses a live number');
  const cues = validateBank({ ...config, count: added.length, calcCount: added.filter(q => q.isCalc === 'yes').length, startNumber: added[0]?.questionNum }, added).answerCues;
  if (cues.longTells.length || cues.shortTells.length || cues.qualifierTells.length || cues.longestRate > 0.35 || cues.shortestRate > 0.35) {
    problems.push(`answer cues in new questions: ${JSON.stringify({ long: cues.longTells, short: cues.shortTells, qualifier: cues.qualifierTells, longestRate: cues.longestRate, shortestRate: cues.shortestRate })}`);
  }
  if (problems.length) { console.error(`${id}\n  ${problems.join('\n  ')}`); failed = true; continue; }

  const first = added[0].questionNum, last = added.at(-1).questionNum, file = `questions/addendum-${first}-${last}.json`;
  const tally = key => added.reduce((c, q) => (c[q[key]] = (c[q[key]] ?? 0) + 1, c), {});
  const manifest = {
    status: 'validated-local-candidate-not-imported', bankKey: config.bankKey, label: config.label,
    live: { count: liveQuestions.length, sha256: sha(liveText) },
    file, numberRange: { start: first, end: last }, count: added.length, calculations: added.filter(q => q.isCalc === 'yes').length,
    fullBankCount: questions.length, sha256: sha(serialise(added)),
    modules: tally('module'), difficulty: tally('difficulty'), answerPositions: ['A', 'B', 'C', 'D'].map((_, i) => added.filter(q => q.correctIndex === i).length),
    cues: { longestRate: cues.longestRate, shortestRate: cues.shortestRate },
  };
  const review = [`# ${config.label}: new questions ${first} to ${last}`, '', `${added.length} questions to add after the ${liveQuestions.length} that are live. Not imported.`, ''];
  for (const q of added) review.push(`### ${q.questionNum}: ${q.topic} (${q.difficulty})`, '', q.question, '',
    ...q.options.map((o, i) => `- **${'ABCD'[i]}.** ${o}`), '', `**Answer: ${'ABCD'[q.correctIndex]}. ${q.correctAnswer}**`, '', q.explanation, '');
  const outputs = [[file, serialise(added)], ['manifest.json', serialise(manifest)], ['REVIEW.md', review.join('\n').trimEnd() + '\n']];
  const stale = readdirSync(root).includes('questions') ? readdirSync(`${root}questions`).filter(f => `questions/${f}` !== file) : [];
  if (stale.length) { console.error(`${id}: remove old files from questions/: ${stale.join(', ')}`); failed = true; continue; }
  if (mode === 'build') { mkdirSync(`${root}questions`, { recursive: true }); for (const [p, t] of outputs) writeFileSync(root + p, t); }
  else for (const [p, t] of outputs) if (read(root + p) !== t) { console.error(`${id}: stale generated file ${p}`); failed = true; }
  console.log(`${id}: live ${liveQuestions.length} + new ${added.length} (${manifest.calculations} math) = ${questions.length}`);
}

// Levels of one licence family must not share questions with each other.
const stems = new Map();
for (const id of ids) {
  const family = /^tx-(water-[abc]$|wastewater-collection-)/.exec(id)?.[1];
  if (!family) continue;
  const manifestPath = `${addendaRoot}${id}/manifest.json`;
  if (!existsSync(manifestPath)) continue;
  const group = family.startsWith('water-') ? 'water' : 'collection';
  for (const q of JSON.parse(readFileSync(`${addendaRoot}${id}/${JSON.parse(readFileSync(manifestPath, 'utf8')).file}`, 'utf8'))) {
    const key = `${group}:${normalise(q.question)}`;
    if (stems.has(key)) { console.error(`${id}#${q.questionNum}: same question as ${stems.get(key)}`); failed = true; } else stems.set(key, `${id}#${q.questionNum}`);
  }
}
process.exit(failed ? 1 : 0);
