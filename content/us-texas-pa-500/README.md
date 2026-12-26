# Texas Class D water and Pennsylvania wastewater Part I

This package adds questions 251–500 in two independent practice courses. It requires the [four-course 250 release](../us-practice-250/README.md) first. It can run before or after the separate [Class I water expansion](../us-class1-500/README.md). The import updates no Class I rows, subscriptions, permissions or existing attempts.

| Course | Original | First additions | This import | Total | Calculations | Concepts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Texas Class D Water | 120 | 130 | 250 | 500 | 67 | 433 |
| Pennsylvania Wastewater Part I General | 122 | 128 | 250 | 500 | 121 | 379 |

The selection file identifies each source bank, source number, destination module and any editorial changes. Both the source and the selected edits contribute to the final package digest. An independent review checked the learner-facing prompts, alternatives, keys, worked solutions and subject scope. These are Echelon practice questions. State agencies provide subject references only.

## Texas

The [TCEQ Class D subjects](https://www.tceq.texas.gov/licensing/licenses/waterworksntk) guided the selection from the Texas water drafts. Revisions removed higher-grade applications and clarified contact time, safety responsibilities and the assumptions in math exercises. Destination labels and references use Class D. The new questions include 76 easy, 138 medium and 36 hard items. The answer positions have counts of 63, 62, 62 and 63.

| Area | New recall | New application including math | Combined count |
|---|---:|---:|---:|
| Rules, licensing and records | 12 | 22 | 65 |
| Safety and operator responsibilities | 4 | 26 | 61 |
| Source water and general water quality | 12 | 22 | 65 |
| Groundwater systems | 8 | 20 | 59 |
| Surface water treatment | 16 | 18 | 65 |
| Storage and distribution | 8 | 20 | 59 |
| Disinfection | 8 | 20 | 59 |
| Water utility math | 0 | 34 | 67 |
| Total | 68 | 182 | 500 |

The standard three-hour mock draws 60 items including 16 recall questions, 36 conceptual applications and 8 calculations. The mixed form swaps three same-module application questions for multiple-response items. Its six reserve items remain outside this practice count. The combined bank supports eight disjoint standard draws.

## Pennsylvania

The supporting source is the [Pennsylvania DEP training module index](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/operator-certification-training/department-training-modules). Modules 1, 4, 5, 6, 7, 9, 12, 13, 25, 28 and 29 provide topic context. Module titles do not imply item-level agency endorsement. The scope excludes technology-specific Part II tests, master, collection and laboratory supervisor credentials. Examples state assumptions explicitly. No new local reporting deadlines or plant operating setpoints are imposed.

The new exercises include 50 easy, 152 medium and 48 hard items. The answer positions have counts of 62, 63, 63 and 62. The topic weights below come from the practice session selector.

| Module | Earlier 250 | New 250 | Combined | Primary draw per form |
| --- | ---: | ---: | ---: | ---: |
| Treatment fundamentals | 43 | 47 | 90 | 14 |
| Disinfection and chlorination | 35 | 34 | 69 | 11 |
| Solids handling and disposal | 33 | 27 | 60 | 9 |
| Chemical feed systems | 16 | 14 | 30 | 4 |
| Pumps, hydraulics and maintenance | 21 | 24 | 45 | 7 |
| Flow measurement | 13 | 13 | 26 | 4 |
| Laboratory and administration | 19 | 19 | 38 | 6 |
| General chemistry for wastewater | 9 | 12 | 21 | 3 |
| Basic math | 61 | 60 | 121 | 16 |

The primary 82-question test uses 74 bank items and eight separate safety and certification questions. Its threshold is 54 correct. The four-hour limit covers the entire sitting. The public inventory reports the separate 100-question general practice mock. The combined bank supports six disjoint draws of 74 bank items. Supplemental items may repeat. Random draws in either course can overlap between attempts.

## Verification and control

The release key is `us-texas-pa-500-20261226`. The SHA-256 digest of the assembled package is `f3489cda13a5e184926ad83ed3123fbf2ae9112b4be5f58fa6676b9fec91185c`.

1. Use Node 22 and the project's development dependencies. Run `node scripts/us-texas-pa-500.mjs` offline. Confirm the exact digest and two additions of 250. The guarded MySQL rehearsal in `scripts/us-practice-250.test.mjs` covers the full sequence, simulated rollback, duplicate prevention, actual learner parsing and mock draws.
2. Confirm the serving revision, approved production database, verified TLS, backup and recovery plan. Run `node scripts/us-texas-pa-500.mjs --mode=preflight`. Check both original and displayed content fingerprints, approved rows, all 258 predecessor receipts for these two banks and unchanged version 1 mock profiles. A 250 count by itself is insufficient. On any discrepancy, stop and reconcile the evidence. If already imported, go directly to verification.
3. Only with separate authorization and a ready preflight, set `CONFIRM_US_TEXAS_PA_500_PACKAGE` and `CONFIRM_US_TEXAS_PA_500_TARGET` to the corresponding verified digests in the release environment. Run `node scripts/us-texas-pa-500.mjs --mode=publish` once. Both banks, their content versions and 500 receipts are written in one transaction. On interruption check transaction state before any retry. Preserve all prior rows, results and receipts.
4. Run `node scripts/us-texas-pa-500.mjs --mode=verify`. Confirm all new rows, original positions, exact receipts, calculation counts and metadata. The earlier four-bank verifier expects an intermediate state and should run only before either pair is expanded.
5. After the normal cache refresh run `node scripts/verify-us-texas-pa-500.mjs`. Reconcile catalogue, bank and learner counts, default mocks and topic notes. Verify the state-specific forms separately with existing authorized test access. Check paid draft recovery, refunds, completion, retry and score history. Never repeat an import to fix stale reporting.
