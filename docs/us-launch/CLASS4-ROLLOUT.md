# WPI Class IV wastewater rollout

This is a separate, owner-authorized database operation after deployment. A merge does not activate either selector. Run from the reviewed application checkout in the protected Manus environment. Keep terminal output, approvals and backups private. This operation uses the app’s selected target and verified TLS. It reads questions and updates two rows of `question_bank_meta` in one transaction. It cannot amend content, change approvals, edit purchases, or approve a launch.

| Course | Database bank | Scored area totals | Recall | Application | Calculations |
| --- | --- | --- | ---: | ---: | ---: |
| Treatment IV | `wpi-class4-wastewater` | 28 / 42 / 15 / 15 | 25 | 75 | 16 |
| Collection IV | `wpi-class4-wastewater-coll` | 23 / 23 / 16 / 20 / 18 | 20 | 80 | 16 |

The Collection course key is `wpi-class4-water-coll`. Calculations count within the 100 scored items. [Runtime selectors and WPI source links](../../server/mockBlueprint.ts) define the exact areas and joint quotas. The selectors apply across Canada and the US. They take precedence over historical local mixes. Confirm the edition and applicability with the responsible reviewer and owner first. Confirm that the treatment and collection changes are both intended, including Georgia and Nevada.

## Inspect privately

Run the following with the deployed app’s production configuration. No environment values, question text, credentials or learner information belong in a PR.

```sh
node --import tsx scripts/us-launch/class4.mjs --active
```

This opens a read-only snapshot and rolls it back. The report separates the current version, strict enablement, joint feasibility, area counts, forms and projected checks. A plan requires both banks at version 2, two valid metadata rows, matching usable inventories, complete draws and matching reviewed Class IV corrections. Complete any pending [reviewed corrections](../../content/wpi-wastewater-review-2026-12/corrections.json) through the authorized content process first. Run a fresh plan after content changes. The rollout preserves all visible practice filters, including additional collection modules outside the strict outline. It never reclassifies questions.

Exit 0 for an eligible dry run gives a plan SHA-256. Keep this independently with the source revision and review record. Exit 1 withholds a write plan. This includes already-upgraded or mixed versions. Check `strictMetadataMatches`, enabled and feasible independently. Investigate short areas against the reviewed bank. Exit 2 means the operation did not finish cleanly. If a write was attempted, check current metadata and the independent audit before any retry, including after a lost commit response.

## Apply only after approval

1. Record the reviewer’s decision, owner authorization for both banks and the reviewed plan digest. Confirm recoverable database backups. Schedule a quiet window and pause other bank edits through verification. The write transaction locks the two banks’ metadata and visible question rows.
2. Set `PLAN` to the separately reviewed digest. Set `PRIVATE` to a durable, existing, owner-only directory outside the checkout, with an absolute path and no symlink components. Use a fresh path for every backup. The direction-specific environment value below acknowledges an approval already recorded. It does not confer authorization.
3. Run once from the same deployment and database configuration.

```sh
ECHELON_CLASS4_APPROVAL="approved-upgrade-$PLAN" \
  node --import tsx scripts/us-launch/class4.mjs --active \
  --apply "$PLAN" --backup "$PRIVATE/before-class4.json"
```

The script validates the target, rebuilds the plan under lock and requires an exact match. It exclusively creates and syncs a mode 0600 file with metadata before and after, fingerprints of the target, outlines and questions, and no question rows. It updates modules, targets, version, calculation and recall fields, then increments each content version. It checks both records and the question fingerprint before commit. A saved file alone cannot confirm a commit.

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
