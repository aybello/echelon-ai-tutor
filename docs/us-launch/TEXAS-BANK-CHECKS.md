# Texas wastewater practice banks

The [December 28, 2026 inventory snapshot](../../shared/operatorQuestionCounts.json) reports **500 questions per course** across seven Texas wastewater courses. Each [USD offer](../../shared/usCommercialRelease.ts) grants a single course. The original packages contain 2,156 questions. The [December 23 expansion](../../content/texas-expansion-20261223.json) adds 1,344 questions to these seven banks, bringing their combined total to **3,500**. Matching counts alone cannot establish the identity of the live questions or confirm access after payment.

## Original packages before expansion

The question counts and review evidence below describe the original packages. The offline check verifies each original count, validates the append-only expansion and compares the sum for each course with the current inventory snapshot.

| Practice level | Bank key | Concepts | Worked calculations | Total | Modules | USD |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Treatment D | `tx-wastewater-d` | 309 | 91 | 400 | 20 | $79 |
| Treatment C | `tx-wastewater-treatment-c` | 284 | 118 | 402 | 20 | $129 |
| Treatment B | `tx-wastewater-b` | 227 | 75 | 302 | 20 | $179 |
| Treatment A | `tx-wastewater-a` | 227 | 75 | 302 | 20 | $229 |
| Collection I | `tx-wastewater-collection-i` | 190 | 60 | 250 | 15 | $79 |
| Collection II | `tx-wastewater-collection-ii` | 190 | 60 | 250 | 15 | $129 |
| Collection III | `tx-wastewater-collection-iii` | 190 | 60 | 250 | 15 | $179 |
| **Total** | | **1,617** | **539** | **2,156** | **125** | |

### Review evidence for the original packages

- [Treatment](../../content/all-banks-activation-20261212.json) has four independent final AI review decisions with no open blockers in those records. The December 12 package binds the final files. Earlier Class C review notes and the [December 6 handoff](../handoff/TEXAS-OPEN-ITEMS.md) describe prior work. Class D has five reviewed answer-length advisories in the [validator](../../scripts/lib/allBanksActivation.mjs).
- [Collection](../../content/us-state-activation-20261210.json) has three pinned AI review records from December 10. The reviews cover the 15 topic categories, including awareness of design criteria. They do not establish detailed Chapter 217 coverage.
- The banks use US customary calculations and concentrations such as mg/L. Module counts reflect Echelon's organization. Treat all grades as independent practice. These records establish neither human expert sign-off nor complete TCEQ exam coverage or weighting.
- Every item has four distinct options and a distinct explanation. Rebuilding from source reproduced the keys, and all 539 calculated answers agree with their worked steps and explanation. Normalizing case, punctuation and spacing gives **2,155 distinct prompts**. D item 148 and C item 119 share a pump definition with different choices and compatible explanations. No complete question repeats.
- Keep the seven [V2 drafts](../../content/us-banks-v2) separate. Each draft passes its own build checks. Across grades, the 3,500 rows contain 2,999 distinct prompts. Comparing normalized prompts and unordered choices gives 495 repeated rows beyond the first occurrence. Resolve reuse across grades before proposing a replacement package.

## Reproduce and verify release status

Use a checkout containing the historical source commit required by the treatment validator. From the repository root, run the [offline check](../../scripts/check-texas-wastewater.mjs) and the [guarded tests](../test-safety.md).

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx scripts/check-texas-wastewater.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run server/usModuleOverviews.test.ts server/usPaidSales.test.ts server/usStateActivation.test.ts shared/operatorInventory.test.ts --maxWorkers 1 --minWorkers 1
```

Source rows retain the builder's `unreviewed` marker. Both activation tools assign `approved` during the governed import. Neither marker proves current status. Compare the serving payloads and counts by review status with the approved packages on the deployed revision. Keep `in_review` and `rejected` rows [hidden](../../shared/questionVisibility.mjs) and investigate discrepancies before relying on these totals. The [100-question checkout threshold](../../server/commercialAvailability.ts) alone cannot verify the full package.
