// No database connection or publication. Only --manifest writes a tracked file.
// Export is intentionally restricted to a new file outside the repository.
import { constants, openSync, closeSync, realpathSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidationError, buildCourses, manifestFile, summaryOf, verifiedCourses, verifyStaging } from './lib/quebec500.mjs';

const [mode, target, ...extra] = process.argv.slice(2);
let stage = 'usage: --check | --manifest | --export <private-file> | --verify < staging.json';
try {
  if (!['--check', '--manifest', '--export', '--verify'].includes(mode) || extra.length ||
      (mode === '--export' ? !target : target !== undefined)) throw Error();
  stage = 'source validation';
  const courses = mode === '--manifest' ? buildCourses() : verifiedCourses();
  const summary = summaryOf(courses);
  if (mode === '--manifest') {
    stage = 'manifest';
    writeFileSync(manifestFile, JSON.stringify(summary, null, 2) + '\n');
  }
  if (mode === '--export') {
    stage = 'use a new private output file in an owner-only directory outside the repository';
    const parent = realpathSync(dirname(resolve(target)));
    const stat = statSync(parent);
    const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
    if (parent === root || parent.startsWith(root + sep) || !stat.isDirectory() ||
        stat.uid !== process.getuid() || (stat.mode & 0o777) !== 0o700) throw Error();
    const fd = openSync(join(parent, basename(target)), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try { writeFileSync(fd, JSON.stringify(courses.flatMap(c => c.pending)) + '\n'); }
    finally { closeSync(fd); }
  }
  stage = 'private staging readback';
  const results = mode === '--verify' ? verifyStaging(courses, JSON.parse(readFileSync(0, 'utf8'))) : undefined;
  console.log(JSON.stringify({ mode, courses: courses.length, additions: courses.reduce((n,c) => n+c.pending.length,0),
    questions: summary.courses.reduce((n,c) => n+c.total,0), databaseConnected: false, results }));
} catch (error) {
  console.error(JSON.stringify({ blocked: true, stage, reason: error instanceof ValidationError ? error.message : undefined }));
  process.exitCode = 1;
}
