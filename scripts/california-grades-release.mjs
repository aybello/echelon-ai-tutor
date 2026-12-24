#!/usr/bin/env node
/**
 * Adds the 14 remaining California grades: treatment T2-T5, distribution D2-D5, wastewater I, IV and V, and collection 2-4.
 * Each bank gets 500 questions, its mock exam topic mix and its study notes. Insert only; see scripts/lib/newBanksRelease.mjs.
 *
 *   node scripts/california-grades-release.mjs                    check the files, no database connection
 *   node scripts/california-grades-release.mjs --mode=preflight   read-only check that the banks are not there yet
 *   node scripts/california-grades-release.mjs --mode=publish     insert, in one transaction
 *   node scripts/california-grades-release.mjs --mode=verify      read-only check after publishing
 * Publish needs CONFIRM_CALIFORNIA_GRADES_PACKAGE and CONFIRM_CALIFORNIA_GRADES_TARGET, which preflight prints.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newBanksRelease } from './lib/newBanksRelease.mjs';

export const RELEASE_KEY = 'california-grades-20261224';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-24';
export const { loadPackage, plan, publish, main } = newBanksRelease({ state: 'California_grades', RELEASE_KEY, ACTOR, BANK_COUNT: 14 });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
