# Reviewed US question changes

The launch comparison covers 79 water questions, eleven New York note replacements in two documents, and nine WPI wastewater questions. These are offline proposals. A successful build cannot establish which revision learners receive.

| Family | Original | Staged upgrade | Change |
| --- | ---: | ---: | --- |
| `ny-operator` | 32 | 2 | T004 and T014 distinguish qualifying purchased-water distribution from the population rule under [10 NYCRR § 5-4.1(s)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.1) and [§ 5-4.2(a)(5)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2). |
| `us-reference` | 46 | 1 | Distribution 243 now specifies zero starting residual and final total chlorine residual. |
| `nm-water` | 1 | 0 | WS3 covers WS2 and DS2 under [20.7.4.14(E) NMAC](https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.14). The separate [unpublished draft](NM-WS3.md#nm-wt-018-correction-and-release-check) corrects items 18 and 29 under subsections C and E. All 500 items remain unreviewed and outside this plan. |
| `wpi-wastewater` | 9 | 9 | Clarify floc shear, upset response limits, mixed liquor flow, active dose, pressure investigation and air valve function. All five calculations include guarded solutions. The volume answer in 2291 uses cubic metres throughout. |

The original NY and ABC plans remain pinned. Each clarification must match its prior corrected record. The separate WPI plan guards all nine source records including worked solutions. The earlier 70-row plan contains 61 unrelated changes and must stay out of this release.

## Prepare one family at a time

Run the read-only private audit described in [RELEASE-CHECK.md](RELEASE-CHECK.md). Choose `original` only for a fully pending family. Choose `staged` when the earlier proposal was applied in full. For WPI, total the nine corrections across the held banks and require a single baseline. Skip fully corrected families. Stop on any unknown, mixed, withheld, duplicate or changed record. Resolve missing or conflicting NY notes separately before proceeding.

The following example generates a forward and inverse pair for the previous NY revision. Use a fresh private directory outside the checkout, with an existing parent. Keep the files and receipts private.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs \
  scripts/us-launch/prepare-corrections.mjs --family ny-operator \
  --baseline staged --out /private/ny-upgrade
```

For a fresh NY release, include the eleven existing note edits in `content/ny-operator-review-2026-12/notes.json` through the separate notes workflow in [NY-WATER-BANK-REVIEW.md](NY-WATER-BANK-REVIEW.md). A staged upgrade leaves already corrected notes alone.

After content review and authorization, use the existing question writer in the intended environment. Supply the generated `forward.json` to `node scripts/apply-question-corrections.mjs --file FILE --evidence NEW_PRIVATE_RECEIPT` for a dry run. Check target, identities, count, status and receipt before any write. A separately authorized apply requires a fresh receipt path and `--apply --plan DIGEST_FROM_DRY_RUN`. Repeat the read-only audit afterward. If rollback is needed, use the matching `undo.json` with a new dry run and authorization. Stop on drift or uncertain transaction outcome. A rollback can restore an incorrect answer, so keep the affected content on hold.

Run the offline tests with Node 22 in a clean test environment.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs \
  --import tsx --test scripts/us-launch/corrections.test.mjs scripts/audit-us-wastewater.test.mjs
```
