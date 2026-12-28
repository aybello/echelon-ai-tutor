// Offline review only. The original 250-row packages and 500-row import remain immutable.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { banksRoot, buildBank, lintSources, loadConfig, normalise, validateBank } from './qcBank.mjs';
import { COLUMNS, digest, mapRow, projectStored, rawHash } from './pennsylvaniaRelease.mjs';
import { ValidationError, verifiedCourses, verifyStaging } from './quebec500.mjs';

const read = (id, name) => readFileSync(banksRoot + id + '/' + name, 'utf8');
const check = (value, label) => {
  if (!value) throw new ValidationError(label);
};
const shape = q => normalise(q.question.replace(/\d+(?:[., ]\d+)*/g, ' n '));
const hold = q => ({ ...q, reviewStatus: 'in_review', reviewedBy: null, reviewedAt: null });
const permitted = new Set(['question', 'explanation', 'options', 'correctAnswer']);
const priorities = new Set(['required', 'clarification', 'precision']);
const nonempty = v => typeof v === 'string' && v.trim().length > 0;
export const loadReview = id => JSON.parse(read(id, 'source/technical-review.json'));

function revisedItem(source, edit, label) {
  check(edit.expect === digest(source), label + ' source mismatch');
  const keys = Object.keys(edit.set);
  check(
    priorities.has(edit.priority) &&
      nonempty(edit.reason) &&
      nonempty(edit.evidence) &&
      keys.length &&
      keys.every(k => permitted.has(k) && !same(source[k], edit.set[k])),
    label + ' edit'
  );
  if (source.isCalc === 'yes')
    check(
      keys.every(k => k === 'question'),
      label + ' calculation'
    );
  const q = { ...source, ...edit.set };
  check(
    nonempty(q.question) &&
      q.question.length <= 400 &&
      nonempty(q.explanation) &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      q.options.every(nonempty) &&
      q.options[source.correctIndex] === q.correctAnswer,
    label + ' invalid key or fields'
  );
  for (const [j, value] of q.options.entries()) q['option' + 'ABCD'[j]] = value;
  return q;
}

// Replay the actual French authoring grammar and deterministic shuffle. This also
// catches answer cues, new duplicate prompts and disagreement with worked steps.
function rebuild(id, config, folder, original, expected) {
  const files = {};
  let index = 0;
  for (const file of ['conceptual.txt', 'calculations.txt']) {
    files[file] = read(id, folder + '/' + file)
      .split('\n')
      .map(line => {
        if (!line.trim() || /^[@#]/.test(line.trim())) return line;
        const prior = original[index],
          next = expected[index++];
        if (next === prior) return line;
        const cols = line.split('|');
        check(cols[0].trim() === prior.question, id + ' authoring order');
        cols[0] = next.question;
        if (next.isCalc === 'no') {
          for (let j = 1; j <= 4; j++) cols[j] = next.options[prior.options.indexOf(cols[j].trim())];
          cols[5] = next.explanation;
        }
        return cols.join('|');
      })
      .join('\n');
  }
  check(index === 250 && lintSources(config, files).valid, id + ' source lint');
  check(same(buildBank(config, files), expected) && validateBank(config, expected).valid, id + ' rebuild');
}

export function reviewCourse(course, review = loadReview(course.id)) {
  const { id, bankKey, base, added } = course;
  const original = [...base, ...added],
    config = loadConfig(id);
  const edits = new Map(review.questions.map(e => [e.questionNum, e]));
  check(
    review.id === id &&
      edits.size === review.questions.length &&
      edits.size > 0 &&
      [...edits.keys()].every(n => Number.isInteger(n) && n >= 1 && n <= 500),
    id + ' review targets'
  );
  const rows = original.map(q =>
    edits.has(q.questionNum) ? revisedItem(q, edits.get(q.questionNum), id + ' ' + q.questionNum) : q
  );
  rebuild(id, config, 'source', base, rows.slice(0, 250));
  rebuild(id, { ...config, startNumber: 251 }, 'expansion', added, rows.slice(250));
  check(
    validateBank({ ...config, count: 500, calcCount: config.calcCount * 2 }, rows).valid,
    id + ' combined'
  );
  const notes = JSON.parse(read(id, 'overviews.json'));
  const beforeNotes = structuredClone(notes);
  const paths = new Set();
  for (const { module, path, expect, set, reason, evidence } of review.notes) {
    const key = JSON.stringify([module, path]);
    check(
      Object.hasOwn(notes, module) &&
        !paths.has(key) &&
        nonempty(reason) &&
        nonempty(evidence) &&
        Array.isArray(path) &&
        (same(path, ['formulaHint']) ||
          (Number.isInteger(path[1]) &&
            path[1] >= 0 &&
            (same(path, ['examTips', path[1]]) || same(path, ['keyPoints', path[1], 'body'])))),
      id + ' note path'
    );
    paths.add(key);
    let entry = notes[module];
    for (const field of path.slice(0, -1)) {
      check(Object.hasOwn(entry, field), id + ' note field');
      entry = entry[field];
    }
    const field = path.at(-1);
    check(
      nonempty(entry[field]) && rawHash(entry[field]) === expect && nonempty(set) && set !== entry[field],
      id + ' note mismatch'
    );
    entry[field] = set;
  }
  check(Buffer.byteLength(JSON.stringify(notes)) <= 65535, id + ' oversized lessons');
  const changes = rows.flatMap((q, i) =>
    q === original[i] ? [] : [{ before: mapRow(original[i]), candidate: hold(mapRow(q)) }]
  );
  return {
    id,
    bankKey,
    rows,
    changes,
    notes,
    beforeNotes,
    summary: {
      id,
      changes: changes.length,
      originalRange: changes.filter(c => c.before.questionNum <= 250).length,
      priority: review.questions.filter(q => q.priority === 'required').length,
      noteFields: paths.size,
      reviewedSha256: digest(rows.map(mapRow)),
      notesSha256: digest(notes),
    },
  };
}

export function reviewedPackage() {
  const courses = verifiedCourses();
  const reviewed = courses.map(course => reviewCourse(course));
  // Legacy overlap is allowed only between rows that already shared a stem.
  // Compare identities as well as counts so a newly shared pair cannot be hidden
  // by another pair being removed in the same review.
  for (const keyOf of [q => normalise(q.question), shape]) {
    const seen = new Map();
    for (const [i, { id, rows }] of reviewed.entries()) {
      const original = [...courses[i].base, ...courses[i].added];
      for (const [j, q] of rows.entries()) {
        const key = keyOf(q);
        const prior = keyOf(original[j]);
        check(
          key && (!seen.has(key) || (j < 250 && seen.get(key) === prior)),
          id + ' new overlap ' + q.questionNum
        );
        seen.set(key, prior);
      }
    }
  }
  return { courses, reviewed };
}

// Compare independent staging snapshots. The separate candidate is never
// substituted for the baseline, and an old review cannot approve a new row.
export function verifyReadback({ courses, reviewed }, data) {
  verifyStaging(courses, data);
  const { after, candidate, beforeNotes, candidateNotes } = data;
  check(Array.isArray(candidate) && candidate.length === after.length, 'candidate count');
  const byId = new Map(candidate.map(q => [q.id, q]));
  check(byId.size === after.length, 'candidate identities');
  for (const list of [beforeNotes, candidateNotes]) {
    check(
      Array.isArray(list) &&
        list.length === courses.length &&
        new Set(list.map(n => n.bankKey)).size === courses.length,
      'note identities'
    );
  }
  for (const bank of reviewed) {
    const edits = new Map(bank.changes.map(c => [c.before.questionNum, c.candidate]));
    for (const old of after.filter(q => q.bankKey === bank.bankKey)) {
      const q = byId.get(old.id),
        edit = edits.get(old.questionNum);
      const target = edit || old;
      check(
        q &&
          COLUMNS.every(k => Object.hasOwn(q, k)) &&
          same(projectStored(q), projectStored(target)) &&
          ['reviewStatus', 'reviewedBy', 'reviewedAt'].every(k => Object.hasOwn(q, k) && q[k] === target[k]),
        bank.id + ' candidate mismatch ' + old.questionNum
      );
    }
    for (const [list, expected] of [
      [beforeNotes, bank.beforeNotes],
      [candidateNotes, bank.notes],
    ]) {
      const row = list.find(r => r.bankKey === bank.bankKey);
      check(
        row && typeof row.overviewsJson === 'string' && same(JSON.parse(row.overviewsJson), expected),
        bank.id + ' note readback'
      );
    }
  }
}

// A private change set for a separate, access-controlled rehearsal. No SQL and
// no approved status are generated. Retain the exact original for comparison.
export function reviewDelta({ reviewed }) {
  return {
    status: 'candidate-in-review',
    questions: reviewed.flatMap(c => c.changes),
    notes: reviewed
      .filter(c => c.summary.noteFields)
      .map(c => ({
        bankKey: c.bankKey,
        before: c.beforeNotes,
        candidate: c.notes,
      })),
  };
}
