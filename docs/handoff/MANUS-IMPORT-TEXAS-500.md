# Manus: load the new Texas questions (3,573)

Owner instruction (2026-12-23): "Get Texas loaded first". This covers the import below. It does not cover any other content, price or access change.

## What it does
Adds questions to the 16 Texas banks that are already live, so each has 500. Existing questions keep their numbers and text. No app deploy is needed for the import, because the site reads questions and counts from the database.

| Bank | Live now | Added | After |
|---|---|---|---|
| tx-wastewater-a | 302 | 198 | 500 |
| tx-wastewater-b | 302 | 198 | 500 |
| tx-wastewater-d | 400 | 100 | 500 |
| tx-wastewater-treatment-c | 402 | 98 | 500 |
| tx-water-a | 271 | 229 | 500 |
| tx-wastewater-collection-i, -ii, -iii | 250 each | 250 each | 500 each |
| tx-water-b, tx-water-c | 250 each | 250 each | 500 each |
| tx-water-b-distribution, -groundwater, -surface | 250 each | 250 each | 500 each |
| tx-water-c-distribution, -groundwater, -surface | 250 each | 250 each | 500 each |

## Steps
Run from an up-to-date `main`, with the same environment as the live app (external database settings).

1. `node scripts/texas-expansion-release.mjs`
   Must print 3,573 questions. No database connection.
2. `node scripts/texas-expansion-release.mjs --mode=preflight`
   Read only. `state` must be `ready` and `problems` must be empty.
3. Set the two values that preflight printed, then publish:
   `CONFIRM_TEXAS_PACKAGE=<packageSha256> CONFIRM_TEXAS_TARGET=<targetSha256> node scripts/texas-expansion-release.mjs --mode=publish`
   One transaction. If anything fails, nothing is saved.
4. `node scripts/texas-expansion-release.mjs --mode=verify`
   `state` must be `already-published`.
5. Open a Texas course on echelonpass.com and confirm it shows 500 questions and that a practice question opens. Do not make a purchase.

## If preflight is blocked
Stop and send the full `problems` list to the owner. Do not edit the script, the files or the database to get past it.

## Do not
- Do not import anything from `content/us-banks-v2/tx-*`. Those are older drafts.
- Do not change question text, prices, access or any other bank.

## Report back
The output of steps 1, 2, 3 and 4, and the result of step 5.
