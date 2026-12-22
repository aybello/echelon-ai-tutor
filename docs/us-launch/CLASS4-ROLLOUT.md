# WPI Class IV wastewater rollout

This is a separate, owner-authorized database operation after deployment. A merge does not activate either selector. Run from the reviewed application checkout in the protected Manus environment. Keep terminal output, approvals and backups private. This operation uses the app’s selected target and verified TLS. It reads questions and updates two rows of `question_bank_meta` in one transaction. It cannot amend content, change approvals, edit purchases, or approve a launch.

| Course | Database bank | Scored area totals | Recall | Application | Calculations |
| --- | --- | --- | ---: | ---: | ---: |
| Treatment IV | `wpi-class4-wastewater` | 28 / 42 / 15 / 15 | 25 | 75 | 16 |
| Collection IV | `wpi-class4-wastewater-coll` | 23 / 23 / 16 / 20 / 18 | 20 | 80 | 16 |

The Collection course key is `wpi-class4-water-coll`. Calculations count within the 100 scored items. [Runtime selectors and WPI source links](../../server/mockBlueprint.ts) define the exact areas and joint quotas. The selectors apply across Canada and the US. They take precedence over historical local mixes. Confirm the edition and applicability with the responsible reviewer and owner first. Confirm that the treatment and collection changes are both intended, including Georgia and Nevada.

## Collection review and projection

The reported strict areas contain 503 items with no usable cognitive tags. The two published expansion packages contain another 497 under different practice labels. For example, a program cost can sit under monitoring and a staffing scenario under equipment. The existing strict selector requires an exact module **and** a compatible cognitive and calculation classification. A module alias would misclassify operational decisions.

The historical 503-item rewrite package is a different candidate. Its area counts are 65, 104, 60, 94 and 180. The reported counts are 45, 207, 45, 87 and 119. Never copy its tags by question number. The aggregate report alone cannot identify which historical import left classifications absent.

The [review manifest](../../server/collectionMockReview.json) identifies 152 items individually from the [200-item expansion](../../content/exam-bank-expansion/wpi-class4-water-coll/additions.json) and [297-item gap package](../../content/exam-bank-gap-1000/wpi-class4-water-coll/additions.json). Each entry names an editorial [task family](../../content/wpi-class4-collection/review/task-map.json), the package cognitive level and an exact content fingerprint. The fingerprint covers question number, stored module, stem, options, correct index, explanation, steps, topic and calculation flag. The [projection](../../server/collectionMockPool.ts) rejects mismatches and contradictory cognitive tags. An absent level can only come from the exact reviewed package item. No difficulty inference, database retagging or change to practice filters is involved.

| Reviewed area | Recall | Application | Calculations included | Scored calculation target |
| --- | ---: | ---: | ---: | ---: |
| Equipment | 7 | 26 | 7 | 3 |
| System operation, maintenance and restoration | 6 | 23 | 7 | 5 |
| Lift stations | 4 | 20 | 4 | 1 |
| Monitoring and adjustment | 8 | 22 | 0 | 0 |
| Safety and administration | 5 | 31 | 13 | 7 |

The equipment calculations cover inspection and cleaning productivity, availability and pump failure intervals. The administration calculations cover contract estimates, operating budgets, grants and contingency costs. They do not assert any safety threshold. The [tests](../../scripts/us-launch/class4.test.mjs) independently recompute all 31 keys, check final solution steps and reproduce the reported shortage with synthetic historical data. These are repository projections pending a fresh comparison. The number of available selections is limited, particularly in Lift Stations. Some technical items use metric units. Do not describe the mocks as official replicas.

The projection applies to new strict 2025 Collection forms only. Scored and extra questions use eligible modules, leaving additional categories available for practice. Existing signed exams retain their issued wording and classifications. The joint digest binds the review manifest. Compare `storedAreas` with `areas` and require all 152 source matches, no drift and both Collection corrections before authorizing this rollout. The Missouri Treatment check projects January 1, 2027 at 06:00 UTC when run before that switch. Missouri excludes Collection. The date projection never opens that route early.

## Inspect privately

Run the following with the deployed app’s production configuration. No environment values, question text, credentials or learner information belong in a PR.

```sh
node --import tsx scripts/us-launch/class4.mjs --active
```

This opens a read-only snapshot and rolls it back. The report separates the current version, strict enablement, joint feasibility, area counts, forms and projected checks. A plan requires both banks at version 2, two valid metadata rows, matching usable inventories, complete draws and matching reviewed Class IV corrections. Complete any pending [reviewed corrections](../../content/wpi-wastewater-review-2026-12/corrections.json) through the authorized content process first. Run a fresh plan after content changes. The rollout preserves all visible practice filters, including additional collection modules outside the strict outline. Stored question rows and review statuses remain unchanged.

Exit 0 for an eligible dry run gives a plan SHA-256. Keep this independently with the source revision and review record. Exit 1 withholds a write plan. This includes already-upgraded or mixed versions. Check `strictMetadataMatches`, enabled and feasible independently. Investigate short areas against the reviewed bank. Exit 2 means the operation did not finish cleanly. If a write was attempted, check current metadata and the independent audit before any retry, including after a lost commit response.

## Apply only after approval

1. Record the reviewer’s decision, owner authorization for both banks and the reviewed plan digest. Verify that the database backup can be restored, and set `BACKUP_REFERENCE` to its private evidence identifier. A read-only metadata report cannot serve as a recovery point. Schedule a quiet window and pause other bank edits through verification. The write transaction locks the two banks’ metadata and visible question rows.
2. Set `PLAN` to the separately reviewed digest. Set `PRIVATE` to a durable, existing, owner-only directory outside the checkout, with an absolute path and no symlink components. Use a fresh path for every backup. The direction-specific environment value below acknowledges an approval already recorded. It does not confer authorization.
3. Run once from the same deployment and database configuration.

```sh
ECHELON_CLASS4_BACKUP_REFERENCE="$BACKUP_REFERENCE" \
ECHELON_CLASS4_APPROVAL="approved-upgrade-$PLAN" \
  node --import tsx scripts/us-launch/class4.mjs --active \
  --apply "$PLAN" --backup "$PRIVATE/before-class4.json"
```

The script validates the target, rebuilds the plan under lock and requires an exact match. It exclusively creates and syncs a mode 0600 file with metadata before and after, fingerprints of the target, outlines and questions, and no question rows. It updates modules, targets, version, calculation and recall fields, then increments each content version. It checks both records and the question fingerprint before commit. The acknowledged write creates a separate private `.committed.json` receipt alongside the backup. If the receipt is missing or the connection fails, verify the current metadata before any retry.

## Verify before release

Repeat the read-only command. Both versions must show 2025 with `strictMetadataMatches`, `strict2025Enabled`, `strict2025Feasible`, `forms` and `projectedBankChecks` true. A second upgrade is intentionally ineligible. Run `node --import tsx scripts/us-launch/private-audit.mjs --active` and investigate every remaining hold. This broader [wastewater audit](WPI-WASTEWATER-CHECKS.md) includes independent release checks.

With authorized isolated learners, refresh metadata and verify Canadian and US practice filters and signed full mocks. Confirm 100 scored, ten extra where the route requires them, the Missouri filtered pool, the historical-state explanation and post-submit scoring. The browser intro uses the configured version and targets. The issued session controls the active exam. Existing signed attempts should remain intact. These checks cannot establish official adoption, payment readiness or independent technical sign-off.

## Roll back

Keep the original independent `PLAN` and the upgrade backup. Preview the reversal without writes.

```sh
node --import tsx scripts/us-launch/class4.mjs --active \
  --restore "$PRIVATE/before-class4.json" --original "$PLAN"
```

Stop on drift, a changed target, a replaced file or a held result. Never edit a backup or substitute a new digest for the original. After rollback approval, set `REVERSE` to the separately reviewed reversal plan.

```sh
ECHELON_CLASS4_BACKUP_REFERENCE="$BACKUP_REFERENCE" \
ECHELON_CLASS4_APPROVAL="approved-rollback-$REVERSE" \
  node --import tsx scripts/us-launch/class4.mjs --active \
  --restore "$PRIVATE/before-class4.json" --original "$PLAN" \
  --apply "$REVERSE" --backup "$PRIVATE/before-rollback.json"
```

Rollback restores the original fields and increments both content versions again to invalidate caches. Verify version 2 and the original practice behavior. The strict launch check should be on hold again.

## Guarded offline tests

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx --test scripts/us-launch/class4.test.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run client/src/components/MockExamShell.usWastewater.browser.test.ts -t 'Class IV intro' --maxWorkers=1 --minWorkers=1
```
