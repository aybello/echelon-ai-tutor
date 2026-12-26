# Illinois and Kansas water supply

This package adds 250 original practice questions per state, numbered 251–500. Each state has one water supply bank shared by its treatment and distribution paths. The two courses together have 1,000 questions after import. Grade and stream links share their state's bank. They do not each receive an independent set of 500 questions.

| Per state | Concepts | Calculations | Total |
| --- | ---: | ---: | ---: |
| Original | 192 | 58 | 250 |
| Addition | 158 | 92 | 250 |
| Combined | 350 | 150 | 500 |

Each course covers 12 modules. The independent practice setting stays at 100 questions. Five disjoint draws demonstrate pool capacity. A learner can encounter the same item in later random sessions. The state agencies have not endorsed these questions or confirmed this as their exact test specification.

## Content review

- The [Illinois EPA operator FAQs](https://epa.illinois.gov/topics/drinking-water/operator-certification/faqs.html) cover classes, training, documentation, renewal and certification. The hands-on experience scenarios use the existing [Illinois review of Part 681.500](../../docs/us-launch/state-dossiers/il-water-treatment.md). The state code page was unavailable during the new review. Nine exact-version display corrections replace unrelated wastewater or unsupported classification material at 8 and 11–18. The existing clarifications at 3 and 4 remain in force.
- The [Kansas operator certification regulations](https://www.kdhe.ks.gov/DocumentCenter/View/5199/Operator-Certification-Amended-Regulations---Effective-8-31-01-PDF) covering K.A.R. 28-16-30 through 34 and 36 support the certification questions. The 80 existing display corrections stay in place. See the [Kansas format review](../../docs/us-launch/MN-KS-ABC-WATER.md).
- Review covered state fit, distractors, answer keys, steps, units and rounding. The two independent passes rechecked all 184 added calculations. The assembler screens for repeated and number-substituted prompts against both original and displayed rows. Each answer position occurs 62 or 63 times per addition. These are original study questions, separate from past draft extensions. Do not import either older state draft alongside this package.
- Fresh learner reads apply exact-version corrections after code deployment. Stored originals, issued mock snapshots, scoring and attempts stay intact. Database checks require the same educational content, including displayed corrections, and the existing version 1 profile without module targets.

## Controlled import

Release key `us-il-ks-500-20261226`. The assembled SHA-256 is `785f6679008c282e58bf4e3f6987239d2a5ac7a05df6f2680a9a8c871b7e4300`. These two banks already have their own original 250 rows and do not need any four-bank addendum receipts.

1. From the full reviewed checkout with Node 22 and development dependencies, run `node scripts/us-il-ks-500.mjs` offline. Confirm the exact digest, keys and totals. The guarded local MySQL test in `scripts/us-practice-250.test.mjs` rehearses rollback, repeat execution, previous rows, receipt tampering, learner parsing and five mock draws per bank.
2. Before a separately authorized release, confirm the deployed revision, production target, verified TLS, backup and rollback plan. Run `node scripts/us-il-ks-500.mjs --mode=preflight`. Reconcile all differences, including unapproved rows and changes to displayed questions. If the import has already run, proceed directly to verification.
3. Only after approval and a ready preflight, supply the verified `CONFIRM_US_IL_KS_500_PACKAGE` and `CONFIRM_US_IL_KS_500_TARGET` digests in the release environment. Run `node scripts/us-il-ks-500.mjs --mode=publish` once. The additions and corresponding receipts commit together. Verify transaction state before retrying an interrupted run.
4. Run `node scripts/us-il-ks-500.mjs --mode=verify`. Confirm 500 receipts, intact originals and updated metadata. Refresh caches, then run `node scripts/verify-us-il-ks-500.mjs`. Check both public totals, 150 calculations per course, 12 module overviews, practice and mock behavior. Never repeat an import to fix stale reporting.
