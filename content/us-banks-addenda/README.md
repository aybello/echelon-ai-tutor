# US bank addenda (staged, not imported)

Questions to **add** to a bank that is already live, without changing any question already imported.
The live folders in `content/us-banks/<id>` stay untouched, because the December 12 release record pins their files.

Each folder holds:
- `source/addendum-conceptual.txt` and `source/addendum-calculations.txt`: the new rows, numbered after every live question.
- `addendum.json`: the bank ID and any source references the live bank does not already have.
- `questions/addendum-<first>-<last>.json`: the new questions only. This is what an additive import inserts.
- `manifest.json` and `REVIEW.md`: counts, checksums and a readable copy.

Build or check: `node scripts/us-bank-addenda.mjs <build|check> <bank-id|--all>`.
The script fails if the live questions would change, a number is reused, an answer gives itself away, or two levels of one Texas licence family share a question.

## Texas, 2026-12-23

These replace the Texas half of `content/us-banks-v2` for loading purposes. Do not import the v2 Texas banks.
The v2 questions were checked (all math recalculated, wording read) and then corrected:
- padding phrases on wrong answers removed, and unrelated wrong answers replaced;
- questions that repeat a live question removed;
- general Water A, B and C, and Collection I, II and III, no longer share questions with each other;
- new questions written so that each of the 16 courses reaches 500 (about 1,300 written, checked for repeats against the live and staged questions);
- off-topic, incorrect or unclear items fixed or dropped.

The general Water B and C folders also keep the TCEQ need-to-know questions from the 2026-12-17 audit.

Rule and limit questions were compared with the official Texas and federal rule text on 2026-12-23. Questions keep the `unreviewed` status that the importer expects. Nothing here has been imported.

Import: `scripts/texas-expansion-release.mjs`. Instructions: `docs/handoff/MANUS-IMPORT-TEXAS-500.md`.

## California, 2026-12-23

The 18 staged California banks in `content/us-banks-v2/ca-*` were repaired first: repeated questions replaced, unrelated or padded wrong answers rewritten, and rule questions compared with the official text (California Title 22 and 23, 40 CFR 122, 133 and 503, and sewer order 2022-0103-DWQ).
The four folders here take questions from those repaired banks for the four California courses that are already live (T1, D1, Wastewater Grade II-III and Collection Grade 1). A question was left out if it repeats or closely follows a live one.

Import: `scripts/california-expansion-release.mjs`. Instructions: `docs/handoff/MANUS-IMPORT-CALIFORNIA-500.md`.

## Florida, 2026-12-24

350 questions each for the two live Florida courses with 150 (Water Class C and Distribution Level 3). They come from the reviewed California and Texas questions that name no state rule, plus 65 new operating questions and new questions written from the Florida Administrative Code. A question was left out if it closely follows a live one. The drafts in `content/us-banks-v2/fl-*` were not used.

Import: `scripts/florida-expansion-release.mjs`. Instructions: `docs/handoff/MANUS-IMPORT-FLORIDA.md`.
