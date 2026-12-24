#!/usr/bin/env node
/**
 * Adds nine Florida courses: water treatment Classes D, B and A, distribution Levels 2 and 1, and wastewater Classes D, C, B and A.
 * Each bank gets 500 questions, its mock exam topic mix and its study notes. Insert only; see scripts/lib/newBanksRelease.mjs.
 *
 *   node scripts/florida-classes-release.mjs                    check the files, no database connection
 *   node scripts/florida-classes-release.mjs --mode=preflight   read-only check that the banks are not there yet
 *   node scripts/florida-classes-release.mjs --mode=publish     insert, in one transaction
 *   node scripts/florida-classes-release.mjs --mode=verify      read-only check after publishing
 * Publish needs CONFIRM_FLORIDA_CLASSES_PACKAGE and CONFIRM_FLORIDA_CLASSES_TARGET, which preflight prints.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newBanksRelease } from './lib/newBanksRelease.mjs';

export const RELEASE_KEY = 'florida-classes-20261224';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-24';
export const { loadPackage, plan, publish, main } = newBanksRelease({ state: 'Florida_classes', RELEASE_KEY, ACTOR, BANK_COUNT: 9 });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
