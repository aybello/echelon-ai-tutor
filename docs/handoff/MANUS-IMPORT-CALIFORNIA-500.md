# Manus: load the new California questions (925)

Owner instruction (2026-12-23): "Get Texas loaded first the fix California", then "Continue California". This covers the import below. It does not cover any other content, price or access change. Do Texas first.

## What it does
Adds questions to the 4 California banks that are already live, so each has 500. Existing questions keep their numbers and text. No app deploy is needed for the import, because the site reads questions and counts from the database.

| Bank | Live now | Added | After |
|---|---|---|---|
| ca-water-treatment-t1 | 280 | 220 | 500 |
| ca-water-distribution-d1 | 250 | 250 | 500 |
| ca-wastewater-treatment | 250 | 250 | 500 |
| ca-wastewater-collection-csm1 | 295 | 205 | 500 |

## Steps
Run from an up-to-date `main`, with the same environment as the live app (external database settings).

1. `node scripts/california-expansion-release.mjs`
   Must print 925 questions. No database connection.
2. `node scripts/california-expansion-release.mjs --mode=preflight`
   Read only. `state` must be `ready` and `problems` must be empty.
3. Set the two values that preflight printed, then publish:
   `CONFIRM_CALIFORNIA_PACKAGE=<packageSha256> CONFIRM_CALIFORNIA_TARGET=<targetSha256> node scripts/california-expansion-release.mjs --mode=publish`
   One transaction. If anything fails, nothing is saved.
4. `node scripts/california-expansion-release.mjs --mode=verify`
   `state` must be `already-published`.
5. Open a California course on echelonpass.com and confirm it shows 500 questions and that a practice question opens. Do not make a purchase.

## If preflight is blocked
Stop and send the full `problems` list to the owner. Do not edit the script, the files or the database to get past it.

## Do not
- Do not import anything from `content/us-banks-v2/ca-*`. The other 14 California courses have their own instructions in `MANUS-IMPORT-CALIFORNIA-GRADES.md`.
- Do not change question text, prices, access or any other bank.

## Report back
The output of steps 1, 2, 3 and 4, and the result of step 5.
