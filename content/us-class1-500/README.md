# U.S. Class I water practice · 500 questions per course

Prepared 26 December 2026. The two banks supply 44 listings in the December U.S. catalog. Each bank is shared across states. These are independent study questions. No official exam items or state approval are claimed.

| Course | Original | [First import](../us-practice-250/README.md) | This import | Complete pool | Concepts | Calculations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Water Treatment | 200 | 50 | 250 | 500 | 448 | 52 |
| Water Distribution | 198 | 52 | 250 | 500 | 455 | 45 |

The public course inventory still reported 200 and 198 at 03:27 UTC on 26 December. The [selection](selection.json) adds only positions 251–500. Do not count the first 102 additions twice. Neither the free labs nor their quizzes contribute to these totals. Deploying the software alone leaves the database unchanged.

## Review and coverage

Each entry identifies the source draft bank, item number, destination module and optional editorial changes. The [assembler](../../scripts/us-class1-500.mjs) keeps the source key position, checks four distinct answers and checks calculation steps against that answer at the displayed precision. It uses only the reviewed fields and keeps the source ID in the question reference and receipt. The 250 additions in each course cover every module at easy, medium and hard levels. The new correct positions are balanced to within one per letter.

| Course | Topic | Full pool | Scored per mock | New calculations |
| --- | --- | ---: | ---: | ---: |
| Treatment | Treatment processes | 155 | 31 | 18 |
| Treatment | Laboratory | 80 | 16 | 0 |
| Treatment | Equipment | 130 | 26 | 4 |
| Treatment | Source water | 75 | 15 | 2 |
| Treatment | Safety, security and administration | 60 | 12 | 0 |
| Distribution | Distribution components | 175 | 35 | 15 |
| Distribution | Equipment and field work | 150 | 30 | 6 |
| Distribution | Water quality and laboratory | 75 | 15 | 0 |
| Distribution | Safety, security, administration and public interactions | 100 | 20 | 0 |

The [existing profiles](../../server/usMockBlueprint.ts) follow the public [WPI 2025 criteria](https://gowpi.org/services/2025-need-to-know-criteria/). Treatment draws 40 recall and 60 application items including 10 calculations. Distribution draws 45 recall and 55 application items including 9 calculations. The default form has 100 scored questions. Where the app uses a 110-question form, 10 additional questions carry no score. Treatment 221, a laboratory calculation in the earlier package, remains eligible for practice and unscored selection. The scored laboratory quota excludes calculations. The combined pools support four disjoint scored treatment forms and five distribution forms. Separate learner sessions may overlap.

Review included numerical variants, similar scenarios, competing answers, worked arithmetic and safety wording. Treatment 367 specifies a plan requiring separate distribution and source samples under [40 CFR 141.402](https://www.ecfr.gov/current/title-40/section-141.402). Distribution 395 distinguishes a dedicated anchorage from a guardrail under [29 CFR 1926.502](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.502). Draft reference links identify the subject area. Local procedures and current regulations govern field work.

## Local verification

Use a full checkout with Node 22 and development dependencies including tsx. CI already fetches the November export object for exam review. In a shallow checkout, fetch it if missing. The tests read the two original banks in memory. The default commands below never connect to the destination database.

```sh
git cat-file -e d118897a0b63abe0ca4e3a0bf1539c233323787c^{commit} || git fetch --no-tags --depth=1 origin d118897a0b63abe0ca4e3a0bf1539c233323787c
node scripts/us-practice-250.mjs
node scripts/us-class1-500.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --test scripts/us-practice-250.test.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx --test scripts/us-launch/check.test.mjs
```

Use the [guarded CI database](../../docs/test-safety.md) for the transactional test. It creates temporary tables, rehearses both imports, forces a late failure in each, checks rollback, preserves every earlier question and verifies repeat runs add zero. The mixed public inventory check uses simulated responses. Only a fresh destination check can establish live status.

## Manus handoff

1. Integrate [PR #478](https://github.com/aybello/echelon-ai-tutor/pull/478) first. Complete and verify the [four-bank release](../us-practice-250/README.md) at 250, including public inventory and receipts. Its package digest is `440a02579e88225ddd619ea6f6f8ef554daebd93c396744f326c38b3c637e900`. If the two Class I banks already have 500 items, go directly to the 500 verification. Never replay the intermediate release over larger banks.
2. Run the read-only preflight from the configured checkout using the command below. Check the target fingerprint, package and state. `ready` requires the exact original educational fields and all 102 prior Class I items and receipts. The script checks module weights, classifications and scored capacity. Resolve any divergence or partial release before proceeding. Do not edit receipts or substitute a different baseline. A preflight of `already-published` exits nonzero and requires verification only.

```sh
node scripts/us-class1-500.mjs --mode=preflight
```

3. Only after separate publication approval, set `CONFIRM_US_CLASS1_500_PACKAGE` and `CONFIRM_US_CLASS1_500_TARGET` in the release session to the approved preflight values. The reviewed package digest is `c4d3f14dee0ccd935cd3b0150f5cd4451abad1ba3547f196d2afa5dda17ce75b`. Run `node scripts/us-class1-500.mjs --mode=publish` once. One transaction inserts 500 questions and 500 receipts, advances both content versions and activates blueprint 2025 for these two courses. The previous version 1 does not resolve the Hawaii outline. The transaction leaves access, prices, prior question IDs and other banks unchanged.
4. Verify the receipt chain and the public app separately. Once both banks have 500, the intermediate 250-only verifier is no longer the correct check.

```sh
node scripts/us-class1-500.mjs --mode=verify
node scripts/verify-us-class1-500.mjs
```

5. Check an authorized learner session for module and difficulty filters, calculation review, saved progress, the default and Hawaii mocks, and the 15-question public preview. Refresh the [U.S. release evidence](../../docs/us-launch/RELEASE-CHECK.md) against the serving build. Report counts and discrepancies without credentials or question exports.
