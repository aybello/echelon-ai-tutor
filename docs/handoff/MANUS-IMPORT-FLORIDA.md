# Manus: add the Florida courses (5,200 questions)

Owner instruction (2026-12-24): "Start Florida". This covers the two imports and the deploy below. It does not cover any other content, price or access change.

## What it does
- **Nine new courses**, 500 questions each. The import also adds each course's mock exam topic mix and its study notes, so there is no separate notes step.
- **350 more questions** for each of the two live courses that had 150: Water Treatment Class C and Distribution Level 3.

| Stream | New courses | Price (US$) |
|---|---|---|
| Water treatment | Classes D, B, A | 79, 179, 229 |
| Water distribution | Levels 2, 1 (Level 1 is the highest) | 179, 229 |
| Wastewater treatment | Classes D, C, B, A | 79, 129, 179, 229 |

Both imports only insert questions. No existing question, course or customer record is changed. Checkout sells a course only when its live questions exist. No database migration and no new secret.

## Steps
Run from an up-to-date `main`, with the same environment as the live app (external database settings). Do both imports first, then deploy.

**A. More questions for the two live courses**
1. `node scripts/florida-expansion-release.mjs` must print 700 questions.
2. `node scripts/florida-expansion-release.mjs --mode=preflight` is read only. `state` must be `ready`.
3. `CONFIRM_FLORIDA_EXPANSION_PACKAGE=<packageSha256> CONFIRM_FLORIDA_EXPANSION_TARGET=<targetSha256> node scripts/florida-expansion-release.mjs --mode=publish`, with the two values that preflight printed.
4. `node scripts/florida-expansion-release.mjs --mode=verify` must show `already-published`.

**B. The nine new courses**
1. `node scripts/florida-classes-release.mjs` must print 4,500 questions.
2. `node scripts/florida-classes-release.mjs --mode=preflight` is read only. `state` must be `ready`.
3. `CONFIRM_FLORIDA_CLASSES_PACKAGE=<packageSha256> CONFIRM_FLORIDA_CLASSES_TARGET=<targetSha256> node scripts/florida-classes-release.mjs --mode=publish`, with the two values that preflight printed.
4. `node scripts/florida-classes-release.mjs --mode=verify` must show `already-published`.

**C. Deploy and look**
1. Deploy `main`.
2. Open https://echelonpass.com/us/states/florida and confirm that the 12 Florida courses are listed with prices. Open one practice question in Water Class A and in Wastewater Class D. Do not make a purchase.

Each publish is one transaction. If anything fails, nothing is saved.

## If a preflight is blocked
Stop and send the full `problems` list to the owner. Do not edit the script, the files or the database to get past it.

## Do not
- Do not import anything from `content/us-banks-v2/fl-*`.
- Do not change question text, prices, access or any other bank.

## Report back
The output of every step, the live release from `/api/health`, and the result of part C.
