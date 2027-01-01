#!/usr/bin/env node
/**
 * Loads the Texas Journeyman Electrician course from its private package: 500 practice questions (1001 to 1500), 255
 * reserved mock questions and 180 flashcards. No customer table is read and no other bank is changed.
 *
 * This repository is public, so the package is never committed. The owner supplies it as a zip file. Unzip it outside
 * this checkout and pass --package=<folder>. Without that option the script reads content/tx-journeyman-electrician-private,
 * which git ignores. The committed, answer-free record in content/tx-journeyman-electrician/release.json fixes which package
 * belongs to this commit.
 *
 *   node scripts/tx-journeyman-electrician-release.mjs                     check the package, no database connection
 *   node scripts/tx-journeyman-electrician-release.mjs --mode=preflight    read-only check that nothing is loaded yet
 *   node scripts/tx-journeyman-electrician-release.mjs --mode=stage        load everything, practice HIDDEN from learners
 *   node scripts/tx-journeyman-electrician-release.mjs --mode=publish      show practice, after the new site build is serving
 *   node scripts/tx-journeyman-electrician-release.mjs --mode=verify       read-only check after publishing
 *   node scripts/tx-journeyman-electrician-release.mjs --mode=hide         emergency switch: take every practice question off
 *                                                                          the site, even ones corrected since. Deletes
 *                                                                          nothing and works without the package.
 * Stage, publish and hide need CONFIRM_TX_ELECTRICIAN_PACKAGE and CONFIRM_TX_ELECTRICIAN_TARGET, which preflight and verify print.
 *
 * Mock questions and cards go into question_content_snapshots, one row each, under their own release key. No learner,
 * admin or export route returns that table's payload. Only server/texasElectrician.ts reads these rows, after an
 * access check. They stay in place when practice is hidden.
 *
 * Stage before the deploy and publish after it. Checkout stays closed until the practice questions are visible.
 */
import { privateCourseRelease, runIfMain } from './lib/privateCourseRelease.mjs';

export const RELEASE_KEY = 'tx-journeyman-electrician-20270101';
export const ACTOR = 'owner-authorized-ai-reviewed:2027-01-01';
export const BANK = 'tx-journeyman-electrician';
export const PRIVATE_FOLDER = 'content/tx-journeyman-electrician-private';

export const { PRIVATE_KEY, checkRows, readRecord, loadPackage, checkContent, plan, status, change, main } = privateCourseRelease({
  label: 'Texas electrician', releaseKey: RELEASE_KEY, actor: ACTOR, bank: BANK, privateFolder: PRIVATE_FOLDER,
  recordFile: 'content/tx-journeyman-electrician/release.json',
  // Keep in step with server/texasElectrician.ts, which reads these rows.
  sets: { mock: { bankKey: 'tx-journeyman-electrician-mock', first: 90001 }, cards: { bankKey: 'tx-journeyman-electrician-cards', first: 1 } },
  // 56 scored knowledge questions and 24 scored calculations.
  cardPrefix: 'TXE-F-', mixTotal: 80, confirm: 'CONFIRM_TX_ELECTRICIAN', packageCheck: 'scripts/txJourneymanElectricianPackageCheck.ts',
});

runIfMain(import.meta.url, main);
