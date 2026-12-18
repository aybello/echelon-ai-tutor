#!/usr/bin/env node
// Usage: node scripts/us-bank.mjs <lint|build|check> <bank-id> [--staged]
//   lint   Check the source files only. Use while writing; works on a partial bank.
//   build  Build the full bank, validate it, and write questions/, manifest.json and REVIEW.md.
//   check  Rebuild in memory and fail if any generated file is stale.
// There is no database mode. Nothing here imports, activates or publishes a question.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { banksRoot, loadConfig, buildBank, validateBank, lintSources } from './lib/usBank.mjs';

const [mode, id, flag, ...extra] = process.argv.slice(2);
if (!['lint', 'build', 'check'].includes(mode) || !id || !/^[a-z0-9][a-z0-9-]*$/.test(id) || (flag !== undefined && flag !== '--staged') || extra.length) {
  console.error('Usage: node scripts/us-bank.mjs <lint|build|check> <bank-id> [--staged]');
  process.exit(1);
}
// Keep staged reads and writes together. Never fall back to a pinned source file.
const staged = flag === '--staged';
const root = staged
  ? fileURLToPath(new URL(`../content/us-banks-v2/${id}/`, import.meta.url))
  : `${banksRoot}${id}/`;
const config = staged ? JSON.parse(readFileSync(`${root}config.json`, 'utf8')) : loadConfig(id);
if (staged && config.id !== id) throw new Error('Staged bank ID does not match its directory');
const sources = staged ? Object.fromEntries(['conceptual.txt', 'calculations.txt'].map(
  file => [file, readFileSync(`${root}source/${file}`, 'utf8')],
)) : undefined;

if (mode === 'lint') {
  const report = lintSources(config, sources);
  console.log(JSON.stringify({ valid: report.valid, counts: report.counts }, null, 1));
  if (!report.valid) { console.error(report.problems.join('\n')); process.exit(1); }
  process.exit(0);
}

const lint = lintSources(config, sources);
if (!lint.valid) { console.error(lint.problems.join('\n')); process.exit(1); }
const questions = buildBank(config, sources);
const report = validateBank(config, questions);
if (!report.valid) { console.error(JSON.stringify(report, null, 2)); process.exit(1); }

const serialise = value => JSON.stringify(value, null, 2) + '\n';
const tally = key => questions.reduce((c, q) => (c[q[key]] = (c[q[key]] ?? 0) + 1, c), {});
const manifest = {
  version: config.version, status: 'validated-local-candidate-not-imported',
  bankKey: config.bankKey, state: config.state, stream: config.stream, label: config.label,
  numberRange: { start: config.startNumber, end: config.startNumber + config.count - 1, status: 'proposed-not-reserved-in-production' },
  purpose: config.purpose,
  file: `questions/bank-${config.count}.json`, count: questions.length, calculations: report.calculations,
  sha256: createHash('sha256').update(serialise(questions)).digest('hex'),
  modules: tally('module'), difficulty: tally('difficulty'), topics: tally('topic'),
  validation: report,
};
const review = [`# ${config.label}: ${config.count}-question review`, '', config.reviewIntro, '',
  'Correct answers are shown beneath each item. See README.md for scope, sources and limits.', ''];
for (const q of questions) {
  review.push(`### ${q.questionNum}: ${q.topic} (${q.difficulty})`, '', q.question, '',
    ...q.options.map((option, i) => `- **${'ABCD'[i]}.** ${option}`), '',
    `**Answer: ${'ABCD'[q.correctIndex]}. ${q.correctAnswer}**`, '', q.explanation, '');
}
// Some v2 reviews append a dated expansion note after the generated items.
// Preserve that section verbatim on rebuild without skipping any question checks.
const reviewPath = `${root}REVIEW.md`;
const previous = staged && existsSync(reviewPath) ? readFileSync(reviewPath, 'utf8') : '';
const note = previous.match(/\n## 500-question expansion \(\d{4}-\d{2}-\d{2}\)\n\n(?:- [^\n]+\n)+$/)?.[0] ?? '';
const outputs = [[`${root}questions/bank-${config.count}.json`, serialise(questions)], [`${root}manifest.json`, serialise(manifest)], [reviewPath, review.join('\n').trimEnd() + '\n' + note]];
if (mode === 'build') { mkdirSync(`${root}questions`, { recursive: true }); for (const [path, contents] of outputs) writeFileSync(path, contents); }
else for (const [path, contents] of outputs) if (readFileSync(path, 'utf8') !== contents) throw new Error(`Stale generated file: ${path}`);
console.log(serialise({ id, count: questions.length, calculations: report.calculations, answerPositions: report.answerPositions, cues: { longestRate: report.answerCues.longestRate, shortestRate: report.answerCues.shortestRate } }));
