# Arizona and Alaska wastewater bank checks

[Arizona](ARIZONA-WASTEWATER.md) and [Alaska](ALASKA-WASTEWATER.md) share eight Western WPI courses. Buying the same stream and class for each state would repeat the bank. Alaska’s separate Stabilization Pond exam falls outside this check. The [catalogue](../../shared/usExamRouting.ts) maps each grade to one course. Collection course keys end in `-water-coll` and their [database keys](../../shared/courseRegistry.ts) end in `-wastewater-coll`.

## What the repository establishes

The [December 18, 2026 inventory](../../shared/operatorQuestionCounts.json) records 8,107 questions. The next four columns cover only the two November addition packages after exclusions. “Metric” counts calculations containing selected metric terms. “Regional” counts all additions containing selected Canadian or provincial terms. Both are text screens.

| Shared class | Inventory | Additions | Calculations | Metric | Regional |
| --- | ---: | ---: | ---: | ---: | ---: |
| Treatment I | 1,000 | 406 | 80 | 68 | 6 |
| Treatment II | 1,000 | 403 | 80 | 71 | 5 |
| Treatment III | 1,000 | 394 | 80 | 76 | 6 |
| Treatment IV | 1,107 | 200 | 40 | 34 | 5 |
| Collection I | 1,000 | 501 | 103 | 102 | 13 |
| Collection II | 1,000 | 498 | 100 | 94 | 6 |
| Collection III | 1,000 | 497 | 100 | 90 | 17 |
| Collection IV | 1,000 | 497 | 100 | 82 | 21 |
| **Total** | **8,107** | **3,396** | **683** | **617** | **79** |

All 3,396 candidates parsed. The [expansion](../../content/exam-bank-expansion/tools/verify_calcs.py) and [gap](../../content/exam-bank-gap-1000/tools/verify_calcs_gap.py) calculation checks found zero arithmetic discrepancies across 320 and 363 records respectively. None of those 683 matched the selected US customary terms in the prompt, choices or explanation. Some older [Collection IV examples](../../content/wpi-class4-collection/review/technical-corrections.psv) give both systems. The [48 public US exercises](../../shared/usWastewaterCalculations.ts) supply six worked examples per class and stream outside the paid inventory and mocks.

## Practice, mocks and outstanding review

- Preserve the [withheld items](../../content/exam-bank-expansion/release-exclusions.json) for Treatment I (2268, 2303, 2308) and Collection I (2266) as exclusions. The [nine WPI proposals](../../content/wpi-wastewater-review-2026-12/corrections.json) guard the original packaged values and worked solutions across Treatment I–III and Collection I and IV. All preserve the stored answer position. Follow the [reviewed corrections procedure](REVIEWED-CORRECTIONS.md) to identify the current revision and verify the volume units in every part of Collection I question 2291.
- The [mock runtime](../../server/mockExamSession.ts) uses 100 scored questions and a 70% practice benchmark. The usual three-hour timer extends to four hours for [South Carolina Biological A](US-MOCK-FORMATS.md#regional-selections). Treatment IV always adds ten unscored questions. The other verified [Arizona](ARIZONA-WASTEWATER.md#full-practice-exams), [Oregon](OREGON-WASTEWATER.md#full-practice-exams) and [Nevada](NEVADA-WASTEWATER.md#full-practice-exams) WPI selections do the same. Arizona uses the maximum published length. Verify that the selected state survives sign-in and that only post-exam review identifies the ten items. The package check issued and verified a signed sample for each bank with no module quotas. This establishes session integrity only.
- [Class IV selectors](../../server/mockBlueprint.ts) enforce joint quotas only with metadata version 2025. The 200 Treatment IV additions match the four area names after normalization, but only 12 cover the 15 laboratory slots. The [907 historical questions](../wpi-class4-treatment-clean-db-release.md) require separate evidence. None of the 497 Collection IV additions matches a strict area name. The [503 historical rewrites](../../server/collectionMockBlueprint.test.ts) can fill that blueprint locally. Confirm the deployed metadata and historical rows before claiming full coverage. The [strict Collection projection](CLASS4-ROLLOUT.md#collection-review-and-projection) now checks 152 specific expansion items against reviewed tasks and exact content. Stored practice labels remain unchanged.
- [Issue #359](https://github.com/aybello/echelon-ai-tutor/issues/359) requests the remaining bank evidence. Check learner-visible rows, corrections and local legal context against a current authorized export. For example, Treatment I question 2598 addresses interprovincial certification. Keep provincial duties distinct from state requirements. Confirm actual practice, module filters, signed mocks and purchase access with isolated learners before release.

## US practice and public observations

On December 19, 2026 all eight public WPI target sets differed from the [2025 topic counts](../../shared/usWastewaterOutline.ts). For example, Treatment I allocated 35 questions to process, 28 to equipment, 20 to lab and 17 to safety and administration. The corresponding 2025 targets are 38, 39, 10 and 13.

The [regional draw](../../server/usWastewaterPracticeDraw.ts) applies to paid Arizona, Alaska and [six additional states’](WPI-REGIONAL-OUTLINES.md) WPI practice when a governed selector has not already taken precedence. It uses [explicit module matches](../../shared/usWastewaterMock.ts) to select 100 scored questions. A topic shortage triggers a general practice draw and a learner notice. A governed draw that fails stays unavailable. Canadian sessions, previews and Texas keep their existing selection rules.

The audit checks `usTopicDraw` and lists `shortTopics` independently of the deployed targets. These checks measure topic counts only. Confirm the exam edition with the issuing authority before describing alignment. A topic match does not guarantee the underlying question uses the correct local rules.

On December 19, 2026 at 06:09 UTC, the public `getBankMeta` responses showed **blueprint version 2** for both Class IV banks, with 1,107 visible treatment questions and 1,000 collection questions. Both reported targets totaling 100. In the current selector, version 2 uses the general sampler. It can complete a draw by filling a module shortage from another area. Public metadata and the 15-item previews cannot establish full mock availability or the joint recall, application and calculation mix.

For each Class IV bank the read-only audit reports `blueprintVersion`, whether the configured sampler fills the form (`mockDraw`), and whether the draw meets its declared targets (`moduleTargetsMet`). It checks `strict2025Enabled` separately and simulates `strict2025Feasible` against the same pool in memory, including the ten additional treatment items. A feasible simulation leaves version 2 on hold. The audit neither enables a selector nor approves a release.

## Reproduce offline

Run the [package and session check](../../scripts/check-wpi-wastewater.mjs) from the repository root. The missing service configuration warning is expected. Neither command needs a database.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx scripts/check-wpi-wastewater.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run shared/usWastewaterCalculations.test.ts shared/usWastewaterOutline.test.ts server/mockExamSession.test.ts server/mockBlueprint.test.ts server/collectionMockBlueprint.test.ts --maxWorkers 1 --minWorkers 1
```

## Read-only release check for nine states

The [active database audit](../../scripts/audit-us-wastewater.ts) also covers the [seven Texas banks](TEXAS-BANK-CHECKS.md) and the two independent [Mississippi](MISSISSIPPI-WASTEWATER.md) practice banks. In the authorized Echelon environment with the same database configuration as the deployed app, run `node --import tsx scripts/audit-us-wastewater.ts --active`. It reads only question content and metadata for the 17 fixed keys inside a read-only snapshot and rolls back. Keep only the aggregate JSON and the deployed commit as evidence.

Exit 0 means the course and product are eligible, learner-visible and usable counts match the published snapshot, a full mock draw succeeds, configured quotas and the US WPI topic counts are available and all nine guarded edits match their proposed final values. Class IV requires the strict 2025 selectors. For the additional states, also check the 33 [regional draws](WPI-REGIONAL-OUTLINES.md#practice-and-release-checks). Legacy unreviewed rows remain visible and are counted separately. Exit 1 identifies banks for review. Exit 2 means no conclusion. This audit cannot certify regulatory accuracy or prove a purchase, payment or entitlement. It makes no corrections.

Run [synthetic tests](../../scripts/audit-us-wastewater.test.mjs) without a database.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx --test scripts/audit-us-wastewater.test.mjs
```
