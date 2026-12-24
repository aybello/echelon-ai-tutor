# Manus: add the 14 remaining California courses (7,000 questions)

Owner instruction (2026-12-24): "alright build the entire california". This covers the import and deploy below. It does not cover any other content, price or access change.

## What it does
Adds 14 new California courses with 500 questions each. The import also adds each course's mock exam topic mix and its study notes, so there is no separate notes step. It only inserts. No existing question, course or customer record is changed.

| Stream | New courses | Price (US$) |
|---|---|---|
| Water treatment | T2, T3, T4, T5 | 129, 179, 229, 129 |
| Water distribution | D2, D3, D4, D5 | 129, 179, 229, 229 |
| Wastewater treatment | Grades I, IV, V | 79, 229, 229 |
| Collection (CWEA) | Grades 2, 3, 4 | 129, 179, 229 |

Checkout sells a course only when its live questions exist. No database migration and no new secret.

## Steps
Run from an up-to-date `main`, with the same environment as the live app (external database settings). Do the import first, then deploy. Until the deploy, nobody can see the new courses.

1. `node scripts/california-grades-release.mjs`
   Must print 7,000 questions. No database connection.
2. `node scripts/california-grades-release.mjs --mode=preflight`
   Read only. `state` must be `ready`.
3. Set the two values that preflight printed, then publish:
   `CONFIRM_CALIFORNIA_GRADES_PACKAGE=<packageSha256> CONFIRM_CALIFORNIA_GRADES_TARGET=<targetSha256> node scripts/california-grades-release.mjs --mode=publish`
   One transaction. If anything fails, nothing is saved.
4. `node scripts/california-grades-release.mjs --mode=verify`
   `state` must be `already-published`.
5. Deploy `main`.
6. Open https://echelonpass.com/us/states/california and confirm that all 18 California courses are listed with prices. Open one practice question in T2 and in CSM 4. Do not make a purchase.

## If preflight is blocked
Stop and send the full `problems` list to the owner. Do not edit the script, the files or the database to get past it.

## Do not
- Do not change question text, prices, access or any other bank.
- Do not remove the note that says the state's T5 exam is oral.

## Report back
The output of steps 1 to 4, the live release from `/api/health`, and the result of step 6.
