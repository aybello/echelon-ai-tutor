// Offline only. An export is not an import, review approval or visibility change.
import { constants, openSync, closeSync, realpathSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidationError } from './lib/quebec500.mjs';
import { reviewedPackage, reviewDelta, verifyReadback } from './lib/quebecTechnicalReview.mjs';

const [mode, target, ...extra] = process.argv.slice(2);
let stage = 'usage: --check | --export <private-file> | --verify < staging.json';
try {
  if (
    !['--check', '--export', '--verify'].includes(mode) ||
    extra.length ||
    (mode === '--export' ? !target : target !== undefined)
  )
    throw Error();
  stage = 'source review';
  const pkg = reviewedPackage();
  const delta = reviewDelta(pkg);
  if (mode === '--export') {
    stage = 'use a new private output file in an owner-only directory outside the repository';
    const parent = realpathSync(dirname(resolve(target)));
    const stat = statSync(parent);
    const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
    if (
      parent === root ||
      parent.startsWith(root + sep) ||
      !stat.isDirectory() ||
      stat.uid !== process.getuid() ||
      (stat.mode & 0o777) !== 0o700
    )
      throw Error();
    const fd = openSync(
      join(parent, basename(target)),
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
      0o600
    );
    try {
      writeFileSync(fd, JSON.stringify(delta) + '\n');
    } finally {
      closeSync(fd);
    }
  }
  if (mode === '--verify') {
    stage = 'private staging readback';
    verifyReadback(pkg, JSON.parse(readFileSync(0, 'utf8')));
  }
  console.log(
    JSON.stringify({
      mode,
      databaseConnected: false,
      status: delta.status,
      questionEdits: delta.questions.length,
      noteBanks: delta.notes.length,
      courses: pkg.reviewed.map(c => c.summary),
    })
  );
} catch (error) {
  console.error(
    JSON.stringify({
      blocked: true,
      stage,
      reason: error instanceof ValidationError ? error.message : undefined,
    })
  );
  process.exitCode = 1;
}
