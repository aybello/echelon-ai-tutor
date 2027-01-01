#!/usr/bin/env node
/**
 * Loads Ontario 309A from its private package: 500 practice questions (1001 to 1500), 300 reserved mock questions and
 * 168 flashcards. No customer table is read and no other bank is changed.
 *
 * This repository is public, so the package is never committed. The owner supplies it as a zip file. Unzip it outside
 * this checkout and pass --package=<folder>. Without that option the script reads content/electrician-309a-private,
 * which git ignores. The committed, answer-free record in content/electrician-309a/release.json fixes which package
 * belongs to this commit.
 *
 *   node scripts/electrician-309a-release.mjs                     check the package, no database connection
 *   node scripts/electrician-309a-release.mjs --mode=preflight    read-only check that nothing is loaded yet
 *   node scripts/electrician-309a-release.mjs --mode=stage        load everything, practice HIDDEN from learners
 *   node scripts/electrician-309a-release.mjs --mode=publish      show practice, after the new site build is serving
 *   node scripts/electrician-309a-release.mjs --mode=verify       read-only check after publishing
 *   node scripts/electrician-309a-release.mjs --mode=hide         emergency switch: take every practice question off the
 *                                                                 site, even ones corrected since. Deletes nothing and
 *                                                                 works without the package.
 * Stage, publish and hide need CONFIRM_309A_PACKAGE and CONFIRM_309A_TARGET, which preflight and verify print.
 *
 * Mock questions and cards go into question_content_snapshots, one row each, under their own release key. No learner,
 * admin or export route returns that table's payload. Only server/electrician309aPrivate.ts reads these rows, after an
 * access check. They stay in place when practice is hidden.
 *
 * Stage before the deploy and publish after it. The build that was live before this release treats the course as free,
 * so visible questions would be handed out without a pass.
 */
import { privateCourseRelease, runIfMain } from './lib/privateCourseRelease.mjs';

export const RELEASE_KEY = 'electrician-309a-20270101';
export const ACTOR = 'owner-authorized-ai-reviewed:2027-01-01';
export const BANK = 'electrician-309a';
export const PRIVATE_FOLDER = 'content/electrician-309a-private';

export const { PRIVATE_KEY, checkRows, readRecord, loadPackage, checkContent, plan, status, change, main } = privateCourseRelease({
  label: '309A', releaseKey: RELEASE_KEY, actor: ACTOR, bank: BANK, privateFolder: PRIVATE_FOLDER,
  recordFile: 'content/electrician-309a/release.json',
  // Keep in step with server/electrician309aPrivate.ts, which reads these rows.
  sets: { mock: { bankKey: 'electrician-309a-mock', first: 90001 }, cards: { bankKey: 'electrician-309a-cards', first: 1 } },
  cardPrefix: '309A-F-', mixTotal: 100, confirm: 'CONFIRM_309A', packageCheck: 'scripts/electrician309aPackageCheck.ts',
});

runIfMain(import.meta.url, main);
