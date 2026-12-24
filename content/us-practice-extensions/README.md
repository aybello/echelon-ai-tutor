# US practice bank extensions

These are **candidate additions** for 27 states and four shared ABC banks. See the [50-state coverage review](../../docs/us-launch/STATE-COURSE-COVERAGE.md) for the distinction between practice and grade coverage. California, Florida and Texas use separate release work. This package does not change prices, mock lengths, grade mappings or learner access.

The plan keeps 22,872 established rows in their current positions and proposes 23,128 placements from 16,859 distinct source records. Of the proposed placements, 15,602 come from the destination's own draft and 7,526 reuse technical questions from another bank in the same subject. A source record can serve several states. Do not advertise these totals as unique questions. Each of the 92 assembled banks contains 350 conceptual questions and 150 calculations.

## Inspect a proposal offline

From the repository root, run the following commands. Review output includes private course material. Keep it inside the project.

```sh
node scripts/us-practice-extensions.mjs
node scripts/us-practice-extensions.mjs PA review
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --test scripts/us-course-quality.test.mjs scripts/us-practice-extensions.test.mjs
```

The first command produces one summary line per group. Substitute a state code or US for PA to inspect one group. The review shows each proposed row and its source reference at the same position in the provenance array. Each group file maps a destination bank to ordered triples of source bank, optional destination module and question numbers from us-banks-v2. Index hashes bind the source data, selection and resulting insert package. Keep existing learner IDs and order intact when revising a group. Review any changed hashes against the actual differences.

- Check the entire question, keyed answer, distractors, source and explanation in the destination course. Confirm difficulty and the scope of each module, especially where the module name changed. Confirm state rules against the current authority. The technical source filter cannot establish equivalence.
- The assembler checks for repeated stems, extra introductions, recycled answers, answer cues, unit conflicts and incorrect arithmetic. Two half-way keys were corrected in the proposal, Delaware water treatment 444 and Louisiana distribution 444. A repeated Kentucky groundwater calculation was excluded. The source files remain unchanged.
- Inspect warnings on the original material. They include number variants, repeated sets of choices or explanations, and 85 square exponents in five collection banks. The learner display corrects those exponents without rewriting the stored records. A shared choice set by itself does not prove a duplicated question.
- The code cannot verify the governing exam outline, the formula chosen for a situation or whether the explanation is sound. Resolve content issues before approval. The candidate count is not evidence of a production import.

## Authorized release by group

After content review, use the project's verified database connection in the authorized release environment. Check the exact reviewed revision and intended destination before each release. Never import the complete draft banks over existing rows.

1. Run `node scripts/us-practice-import.mjs PA preflight` for the approved group. It opens a read-only snapshot. Reconcile missing December corrections for New York, New Mexico and US reference questions through their own workflows. Stop on a hold, unexpected row, content discrepancy, module mismatch or partial release. For an existing complete release, use verify.
2. Compare the package and database hashes against the approved output and intended target. Only with release authorization, set `US_REVIEWER_ID` to the actual reviewer identifier, `CONFIRM_REVIEWED_US_PACKAGE` to the approved package hash and `CONFIRM_US_TARGET` to the confirmed target hash. These inputs record the decision. They cannot replace review.
3. Run `node scripts/us-practice-import.mjs PA publish` only for that group. The existing append-only release engine checks the rows under lock, records receipts and checks existing IDs and the inserted content before committing. A failed transaction rolls back. If the outcome is uncertain, verify before retrying.
4. Run `node scripts/us-practice-import.mjs PA verify` and require an already-published result for every bank. Test the actual course, module filters, old attempts, worked solutions and a new mock as outlined in the [release checklist](../../docs/us-launch/RELEASE-CHECK.md). If anything differs, pause further groups and investigate using the receipts. Preserve prior learner records.

No production release or external database verification is included in this repository review.

## Emergency response content

The [safety changes](../../scripts/lib/usPracticeSafety.mjs) clarify 22 proposed placements in 16 states. Eight questions now distinguish an awareness-level worker from a designated responder. Eight cover respirator selection for an unknown hazard. Six cover atmospheric testing or unexpected pump starts in a permit space. The updated items cite the corresponding OSHA standard. Five existing questions about detecting leaks in water treatment also show a safety qualification in quiz and Quick 10 feedback. Their stored text and scoring stay intact.
