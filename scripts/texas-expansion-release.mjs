#!/usr/bin/env node
/**
 * Adds the reviewed Texas questions in content/us-banks-addenda to the 16 Texas banks that are already live.
 * Insert only. The rules are in scripts/lib/addendaRelease.mjs.
 *
 *   node scripts/texas-expansion-release.mjs                    check the files, no database connection
 *   node scripts/texas-expansion-release.mjs --mode=preflight   read-only check of the live banks
 *   node scripts/texas-expansion-release.mjs --mode=publish     insert, in one transaction
 *   node scripts/texas-expansion-release.mjs --mode=verify      read-only check after publishing
 * Publish needs CONFIRM_TEXAS_PACKAGE and CONFIRM_TEXAS_TARGET, which preflight prints.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addendaRelease } from './lib/addendaRelease.mjs';

export const RELEASE_KEY = 'texas-expansion-20261223';
export const ACTOR = 'owner-authorized-ai-reviewed:2026-12-23';
export const { loadPackage, plan, publish, main } = addendaRelease({ state: 'Texas', RELEASE_KEY, ACTOR, BANK_COUNT: 16 });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1; });
