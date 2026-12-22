# Reviewed US question changes

The launch comparison covers 79 water questions, eleven New York note replacements in two documents, and nine WPI wastewater questions. These are offline proposals. A successful build cannot establish which revision learners receive.

| Family | Original | Staged upgrade | Change |
| --- | ---: | ---: | --- |
| `ny-operator` | 32 | 2 | T004 and T014 distinguish qualifying purchased-water distribution from the population rule under [10 NYCRR § 5-4.1(s)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.1) and [§ 5-4.2(a)(5)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2). |
| `us-reference` | 46 | 1 | Distribution 243 now specifies zero starting residual and final total chlorine residual. |
| `nm-water` | 1 | 0 | WS3 covers WS2 and DS2 under [20.7.4.14(E) NMAC](https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.14). The separate [unpublished draft](NM-WS3.md#nm-wt-018-correction-and-release-check) corrects items 18 and 29 under subsections C and E. All 500 items remain unreviewed and outside this plan. |
| `wpi-wastewater` | 9 | 9 | Clarify floc shear, upset response limits, mixed liquor flow, active dose, pressure investigation and air valve function. All five calculations include guarded solutions. The volume answer in 2291 uses cubic metres throughout. |

The original NY and ABC plans remain pinned. Each clarification must match its prior corrected record. The separate WPI plan guards all nine source records including worked solutions. The earlier 70-row plan contains 61 unrelated changes and must stay out of this release.

## December rollout on the authoritative target

Use the deployed, reviewed checkout with production settings in the protected environment. Keep receipts outside the checkout in an existing owner-only directory (`PRIVATE`). Use absolute, unused file names without symlinks. Confirm a recoverable database backup, the target, a quiet edit window and reviewer sign-off. Retain private evidence independently. Do not pass question content, receipts, database credentials or approval values through chat.

```sh
node --import tsx scripts/us-launch/private-audit.mjs --active
node --import tsx scripts/us-launch/reviewed-run.mjs --active
node --import tsx scripts/us-launch/reviewed-run.mjs --active --kind questions --evidence "$PRIVATE/questions-dry.json"
node --import tsx scripts/us-launch/reviewed-run.mjs --active --kind notes --evidence "$PRIVATE/notes-dry.json"
```

The first audit can report a hold for pending changes. Investigate any unexpected result. The second reads all 88 records and both NY documents from one snapshot. For this release, pending means original NY, ABC and NM plus **staged** WPI. A duplicate, missing, changed, withheld or mixed group stops planning. Dry runs bind the target and exact raw before and after values for one transaction, including IDs, worked steps and review status. The same receipt supplies the inverse. The two Collection edits are 2463 and 2654. All 500 separate NM draft questions remain excluded.

Submit both private plans for separate production authorization. Perform only the approved transaction. Set `KIND` to `questions` or `notes`, and `PLAN` to that transaction's independently reviewed digest. The environment variable acknowledges existing approval.

```sh
ECHELON_CONTENT_APPROVAL="approved-$KIND-forward-$PLAN" \
  node --import tsx scripts/us-launch/reviewed-run.mjs --active --kind "$KIND" \
  --apply "$PLAN" --evidence "$PRIVATE/$KIND-apply.json"
node --import tsx scripts/us-launch/reviewed-run.mjs --active \
  --verify "$PRIVATE/$KIND-apply.json" --original "$PLAN"
```

Apply locks and rechecks both groups. It updates only the selected group, compares both before committing and writes a separate committed receipt. A prepared receipt alone does not establish success. On interruption stop and verify from a new connection. Never replay a possibly committed write. A completed question group with pending notes (or the reverse) is an incomplete release. Verify the completed side first. Only the pending transaction still needs its own approval. After both, verify each receipt again, run the independent private audit and a fresh joint Class IV check. Keep NY grade-specific practice disabled pending its separate review.

For a reversal, run `--active --kind "$KIND" --restore "$PRIVATE/$KIND-apply.json" --original "$PLAN" --evidence "$PRIVATE/$KIND-undo-dry.json"` on the same script. Obtain separate approval for the returned reversal digest. Repeat with another fresh evidence path, `--apply "$REVERSE"` and `ECHELON_CONTENT_APPROVAL="approved-$KIND-rollback-$REVERSE"`. Verify the reversal receipt against `$REVERSE`, repeat the private audit and hold the affected content. If Class IV is active, coordinate its separate rollback first because activation binds exact content.

For offline editorial review, `prepare-corrections.mjs` can still export separate family pairs. Use `--baseline original` for NY, ABC and NM and `--baseline staged` for WPI. Never substitute the older cross-bank proposal. The guarded rehearsal in `reviewed-run.test.mjs` runs under the test-safety preload with `ECHELON_REHEARSE_PINNED=1` and the repository's isolated MySQL CI fixture. It shadows both tables with connection-local synthetic data.
