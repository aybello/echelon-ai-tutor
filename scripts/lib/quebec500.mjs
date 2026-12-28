// Offline, append-only preparation. No importer, approval, access grant or release flag.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { banksRoot, buildBank, lintSources, loadConfig, normalise, validateBank } from './qcBank.mjs';
import { COLUMNS, digest, mapRow, projectStored, rawHash } from './pennsylvaniaRelease.mjs';
import { isLearnerVisibleReviewStatus } from '../../shared/questionVisibility.mjs';

export const ids = Object.freeze(['opa', 'ord', 'ost', 'otufd', 'otund', 'oschv', 'ouca', 'odci', 'ocare', 'ocare-uv', 'ow1', 'ow2']);
export const manifestFile = banksRoot + 'qc-500.json';
export class ValidationError extends Error {}
const check = (ok, message) => { if (!ok) throw new ValidationError(message); };
const shape = q => normalise(q.question.replace(/\d+(?:[., ]\d+)*/g, ' n '));
const tally = (rows, modules) => modules.map(m => rows.filter(q => q.module === m).length);
const read = (id, name) => readFileSync(banksRoot + id + '/' + name, 'utf8');

export function buildCourse(id) {
  check(ids.includes(id), 'Unknown course');
  const config = loadConfig(id);
  const { bankKey, itemPrefix, calcCount } = config;
  check(config.id === id && config.count === 250 && config.startNumber === 1 &&
    config.locale === 'fr-CA' && config.province === 'QC' &&
    calcCount === (['ow1', 'ow2', 'ocare', 'ocare-uv'].includes(id) ? 50 : 75), id + ' configuration');
  const manifest = JSON.parse(read(id, 'manifest.json'));
  const original = read(id, 'questions/bank-250.json');
  const base = JSON.parse(original);
  check(manifest.sha256 === rawHash(original) && manifest.bankKey === bankKey && manifest.count === 250 &&
    isDeepStrictEqual(base, buildBank(config)) && validateBank(config, base).valid, id + ' original bank');
  const modules = [...new Set(base.map(q => q.module))];
  const notes = JSON.parse(read(id, 'overviews.json'));
  check(modules.every(m => notes[m]?.title === m), id + ' study notes');
  const supplement = { ...config, startNumber: 251 };
  const files = Object.fromEntries(['conceptual.txt', 'calculations.txt'].map(file => [file, read(id, 'expansion/' + file)]));
  check(lintSources(supplement, files).valid, id + ' supplement lint');
  const added = buildBank(supplement, files);
  const rows = [...base, ...added];
  check(validateBank(supplement, added).valid && validateBank({ ...config, count: 500, calcCount: calcCount * 2 }, rows).valid,
    id + ' question, answer, calculation or cue check');
  const counts = tally(rows, modules);
  const expected = id.startsWith('ocare') ? [65, 100, 100, 85, 35, 115] : tally(base, modules).map(n => 2 * n);
  check(isDeepStrictEqual(counts, expected) && counts.reduce((a,b) => a+b, 0) === 500 &&
    isDeepStrictEqual(tally(added.filter(q => q.isCalc === 'yes'), modules), tally(base.filter(q => q.isCalc === 'yes'), modules)),
    id + ' module mix');
  check(rows.every((q,i) => q.itemId === itemPrefix + '-' + String(i + 1).padStart(3, '0') &&
    q.questionNum === i + 1 && q.bankKey === bankKey && q.options.every(v => normalise(v)) &&
    q.question.length <= 400 && q.explanation.trim().length >= 25), id + ' numbering or fields');
  // Source status "unreviewed" is visible in the legacy database. Never project it for staging.
  const pending = added.map(q => ({ ...mapRow(q), reviewStatus: 'in_review', reviewedBy: null, reviewedAt: null }));
  const summary = {
    id, bankKey, originalSha256: manifest.sha256, supplementSha256: digest(pending),
    combinedContentSha256: digest(rows.map(mapRow)), total: rows.length, calculations: calcCount * 2,
    modules: Object.fromEntries(modules.map((m, i) => [m, counts[i]])),
  };
  return { id, bankKey, base, added, pending, summary };
}

export function buildCourses() {
  const courses = ids.map(buildCourse);
  check(new Set(courses.map(c => c.bankKey)).size === ids.length, 'Duplicate bank key');
  // Some old questions are shared between qualifications. Do not extend that overlap.
  const stems = new Set(courses.flatMap(c => c.base.map(shape)));
  const items = new Set(courses.flatMap(c => c.base.map(q => q.itemId)));
  for (const { id, added } of courses) for (const q of added) {
    const key = shape(q);
    check(key && !stems.has(key) && !items.has(q.itemId), id + ' duplicate ' + q.questionNum);
    stems.add(key);
    items.add(q.itemId);
  }
  return courses;
}

export const summaryOf = courses => ({
  status: 'candidate-in-review', firstAdded: 251, lastAdded: 500,
  courses: courses.map(c => c.summary),
});

export function verifiedCourses() {
  const courses = buildCourses();
  check(isDeepStrictEqual(summaryOf(courses), JSON.parse(readFileSync(manifestFile, 'utf8'))), 'Candidate fingerprint mismatch');
  return courses;
}

// Compare two private staging snapshots. The existing water rows may already
// be approved, but neither their IDs nor their review history may change.
function sameContent(row, expected) {
  return COLUMNS.every(k => Object.hasOwn(row, k)) && isDeepStrictEqual(projectStored(row), expected);
}

function indexSnapshot(courses, rows, size) {
  check(Array.isArray(rows) && rows.length === courses.length * size, 'Staging row count');
  check(rows.every(q => Number.isSafeInteger(q?.id) && q.id > 0) &&
    new Set(rows.map(q => q.id)).size === rows.length, 'Staging identities');
  return new Map(courses.map(({ id, bankKey }) => {
    const cohort = rows.filter(q => q.bankKey === bankKey).sort((a,b) => a.questionNum - b.questionNum);
    check(cohort.length === size && cohort.every((q,i) => q.questionNum === i + 1), id + ' staging coverage');
    return [bankKey, cohort];
  }));
}

export function verifyStaging(courses, { before, after }) {
  const prior = indexSnapshot(courses, before, 250);
  const current = indexSnapshot(courses, after, 500);
  return courses.map(({ id, bankKey, base, pending }) => {
    const cohort = current.get(bankKey);
    for (const [i,q] of cohort.entries()) {
      const original = i < 250;
      const expected = original ? mapRow(base[i]) : projectStored(pending[i - 250]);
      check(sameContent(q, expected), id + ' staging mismatch ' + (i+1));
      if (original) {
        const old = prior.get(bankKey)[i];
        check(sameContent(old, expected) &&
          ['approved', 'in_review', 'unreviewed', 'rejected'].includes(old.reviewStatus) &&
          ['id', 'reviewStatus', 'reviewedBy', 'reviewedAt'].every(field =>
            Object.hasOwn(old, field) && Object.hasOwn(q, field) && old[field] === q[field]),
          id + ' original changed ' + (i+1));
      }
      if (!original || id === 'ow1' || id === 'ow2') {
        check(q.reviewStatus === 'in_review' && !isLearnerVisibleReviewStatus(q.reviewStatus) &&
          q.reviewedBy === null && q.reviewedAt === null, id + ' staging hold ' + (i+1));
      }
    }
    return { id, checked: cohort.length, additionsHeld: pending.length };
  });
}
