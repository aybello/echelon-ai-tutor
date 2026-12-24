# US practice minimum of 250 questions

Prepared December 24, 2026. The revised package has passed a disposable MySQL rehearsal. Live verification is separate. The goal applies to what a learner can practice in one course or state edition. Shared items count once per destination. Reserved mocks, public guides and grade-topic filters do not increase that number. Preserve larger banks. Future targets of 500 and 750 are separate projects.

## Four database banks

The public commercial inventory and course metadata agreed on the starting counts. All 26 target module names were present. No addition repeated one of the 15 public flashcard previews checked per course. Original Texas and Pennsylvania sources are also available in the repository. Both original Class I banks require comparison on the destination.

| Bank | Starting questions | Additions | New calculations | After import |
| --- | ---: | ---: | ---: | ---: |
| Texas Class D water | 120 | 130 | 18 | 250 |
| US Class I water treatment | 200 | 50 | 8 | 250 |
| US Class I distribution | 198 | 52 | 6 | 250 |
| Pennsylvania wastewater Part I General | 122 | 128 | 32 | 250 |

The [selection](selection.json) records the source bank, question number, destination module and any editorial revisions. The [assembler](../../scripts/us-practice-250.mjs) reads the local v2 draft, retains ordered choices and the answer index, and verifies the digest of the entire insertion package. The earlier draft may use the same question elsewhere. Do not advertise 360 globally unique questions.

Texas draws from general skills in the Class C draft, within the existing [Class D topics](https://www.tceq.texas.gov/licensing/licenses/waterworksntk). It excludes other license application requirements. [Five existing math problems](texas-math.json) receive new worked scenarios for differences in area, useful storage, changes in daily mass and intermittent pumping. Those edits are shown only on exact matches by the [versioned display code](../../server/centralCourseReview.ts). Class I additions come from the corresponding ABC subject drafts. Pennsylvania selects general treatment items and transferable math. See the [Part I review](../../docs/us-launch/PA-KY-LA-WASTEWATER.md). These are independent practice materials. No exam length, state endorsement, price or access change is implied.

## Release verification

Use the latest selection from the follow-up to PR #456. The reviewed package digest is `b32a04eaebae269480f179abb3b9cf3c4b47ba85ccb0ad851298dbe5d6aa9766`. A previous selection has the same release key and different wording. If earlier rows have been published, stop for reconciliation. Never run a second insert on those positions.

The second review covered all 360 additions, including the 64 calculations. Texas 126 explains CT, 165 separates mixing from oxygen use, 196 specifies filter-to-waste and 225 explains early tracer arrival. US water treatment 209 keeps chemical feed under safe control during verification. Pennsylvania 238 labels both mass rates as dry solids. The answer indices and mock specifications are unchanged.

The guarded MySQL test uses temporary tables on the disposable CI connection. It loads the original Texas and Pennsylvania files and synthetic Class I baselines. It checks that a failure during the fourth update rolls back the entire operation. On a clean run it checks 360 inserts, 360 receipts, all 640 earlier positions, 250 questions accepted by the quiz parser in each bank, unchanged mock lengths and a second run with zero inserts. This cannot certify the private Class I originals.

## Safe handoff

1. Run the two offline checks below. Compare all new content with the actual current banks, including equivalent reworded questions, using the authorized content-review process. Each original question number stays in place. New positions start at 121, 201, 199 and 123 respectively.
2. Coordinate with Manus. In particular, **do not run the original Pennsylvania 500-question extension after this import**. Both begin at 123. If the larger bank is already present, stop and reconcile. To expand later, retain the new 250 and rebuild only the remaining portion using fresh comparisons and hashes.
3. With read-only destination access, run the release script with `--mode=preflight`. Resolve every conflict before a separate approval to publish. The existing [insert-only release process](../../scripts/lib/addendaRelease.mjs) requires explicit package and destination confirmations and a transaction. A missing, hidden, repeated or renumbered row blocks this package. No direct edits to prior questions, commercial settings or learner records are included.
4. After an approved release, run the same script with `--mode=verify` and confirm the public inventory and full learner banks each show 250. Verify module filters, formulas, practice, saved attempts, flashcards and a new mock. Refresh the dated fallback inventory only after live confirmation. An import failure rolls back the transaction. Preserve receipts for any subsequent investigation.
5. The [35 wastewater editions](../../docs/us-launch/WASTEWATER-COURSES.md) are file-backed and require their own versioned rollout. Verify 250 per state edition. The totals on passes combine multiple editions and cannot establish that by themselves.

```sh
node scripts/us-practice-250.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --test scripts/us-practice-250.test.mjs
```


### Destination checks for Manus

Merging updates the software and the package. The four banks require a separate content release against the authoritative database. Run the following in the existing configured environment. Do not copy credentials into review notes.

```sh
node scripts/us-practice-250.mjs --mode=preflight
```

On a ready preflight, verify all four starting inventories, compare the originals for equivalent wording and confirm the intended destination and package digest. For an approved publication set `CONFIRM_US_PRACTICE_250_PACKAGE` and `CONFIRM_US_PRACTICE_250_TARGET` to the checked preflight values. If the release is already present, move directly to verification.

```sh
node scripts/us-practice-250.mjs --mode=publish
```

Verify the committed rows and receipts in the destination. Once the updated app is serving traffic, run the public verification separately. This read-only check needs no account or database access. It exits nonzero on missing identities, incomplete totals, stale default mock lengths, missing modules or missing chapter titles. The live site must show 250 for each course in the catalog, bank metadata and inventory. The mock lengths must be 60 for Texas Class D and 100 for the other three.

```sh
node scripts/us-practice-250.mjs --mode=verify
node scripts/verify-us-practice-250.mjs
```
