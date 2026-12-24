#!/usr/bin/env node
/**
 * Adds the reviewed Florida questions in content/us-banks-addenda to two Florida banks that are already live (Water Class C and Distribution Level 3).
 * Insert only. The rules are in scripts/lib/addendaRelease.mjs.
 *
 *   node scripts/florida-expansion-release.mjs                    check the files, no database connection
 *   node scripts/florida-expansion-release.mjs --mode=preflight   read-only check of the live banks
 *   node scripts/florida-expansion-release.mjs --mode=publish     insert, in one transaction
 *   node scripts/florida-expansion-release.mjs --mode=verify      read-only check after publishing
 * Publish needs CONFIRM_FLORIDA_EXPANSION_PACKAGE and CONFIRM_FLORIDA_EXPANSION_TARGET, which preflight prints.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addendaRelease } from './lib/addendaRelease.mjs';

export const RELEASE_KEY = 'florida-expansion-20261224';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-24';
export const { loadPackage, plan, publish, main } = addendaRelease({ state: 'Florida_expansion', RELEASE_KEY, ACTOR, BANK_COUNT: 2 });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
