# US bank v2 expansion — authoring brief (binding; read in full before writing)

Goal: bring each US state practice bank to **500 questions** and stage the result
under `content/us-banks-v2/<bankKey>/` **without modifying anything live**. Follow
this exactly; `de-wastewater-treatment/` is a complete worked example — open it.

## Non-negotiable guardrails

1. **Never leave a change in `content/us-banks/<bankKey>/`.** You edit the live
   source files only to run the builder, then you `git checkout` them back. The
   Dec-10 activation snapshot (`content/us-state-activation-20261210.json`) pins
   every live bank by content hash; a left-behind edit breaks the launch.
2. **Never touch** `content/us-state-activation-20261210.json`, `content/exam-bank-expansion/`,
   `shared/pennsylvaniaBanks.ts`, or any file outside `content/us-banks-v2/` in your
   final commit. Your commit contains ONLY new files under `content/us-banks-v2/`.
3. Every item is original practice material, `reviewStatus: unreviewed`. These are
   **regulated operator-exam** topics — correctness matters. Ground operations items
   in standard WEF/EPA/AWWA operator knowledge; keep state-specific licensing claims
   consistent with what the existing 250-item bank already states (read it first).

## Per-bank procedure

For each assigned `<bankKey>` (skip any already at 500):

1. **Read the existing bank** to learn its voice, sources, and module/difficulty mix:
   - `content/us-banks/<bankKey>/config.json` (note `sources` keys, `count`, `calcCount`, `itemPrefix`)
   - `content/us-banks/<bankKey>/manifest.json` → `modules`, `difficulty`, `topics`
   - `content/us-banks/<bankKey>/source/conceptual.txt` and `source/calculations.txt` (the section headers `@Module|SOURCE|Topic` you must reuse verbatim)
2. **Compute the top-up.** Target total 500. New conceptual = (350 − existing conceptual); new calc = (150 − existing calc), where existing conceptual = count − calcCount. Distribute the new rows across the SAME module headers in roughly the same proportion as existing (i.e. about double each module's rows). Keep the same `SOURCE` code per module as the existing section uses.
3. **Author new rows** appended to the two source files (see format + rules below).
4. **Bump** `content/us-banks/<bankKey>/config.json`: `count` → 500, `calcCount` → 150, and update `version` (e.g. append `-v2`) and `reviewIntro` counts.
5. `node scripts/us-bank.mjs lint <bankKey>` → fix every problem until `"valid": true`.
6. `node scripts/us-bank.mjs build <bankKey>` then `node scripts/us-bank.mjs check <bankKey>` → both must pass. Build writes `questions/bank-500.json`, `manifest.json`, `REVIEW.md`.
7. **Stage to v2:** `mkdir -p content/us-banks-v2/<bankKey>` and copy `config.json manifest.json REVIEW.md source/ questions/bank-500.json` into it. Remove the old `questions/bank-250.json` from the copy if present; do not copy `REVIEW-RESULT.md`/`overviews.json`.
8. **Revert live:** `git checkout -- content/us-banks/<bankKey>` and `rm` the stray `questions/bank-500.json` the build left in the live dir (so the live bank is byte-identical to HEAD; verify with `git status` that nothing under `content/us-banks/` is modified).
9. Commit the new `content/us-banks-v2/<bankKey>/` and move on.

## Source row format (parsed by scripts/lib/usBank.mjs)

Section header line: `@Module|SOURCE|Topic` (SOURCE must be a key in config.json `sources`).

Conceptual row (6 or 7 fields): `question|correctAnswer|wrong1|wrong2|wrong3|explanation|level`
- `level` is `e`, `m`, or `h` (easy/medium/hard). Keep a mix similar to the bank's existing difficulty split.

Calculation row (6 or 7 fields): `question|formula|expression|unit|decimalPlaces|wrong1,wrong2,wrong3|level`
- `expression` is arithmetic only: digits, spaces, `. ( ) + - * /`. No identifiers, no `//`, no `**`. The builder computes the answer from it.
- exactly 3 numeric wrong values, comma-separated; each must differ from the computed answer and from each other after rounding to `decimalPlaces` (0–3).
- `unit` is appended to every option; keep it identical across the four.

## Lint rules you MUST satisfy (these fail the build if violated)

- **No duplicate question stems** anywhere in the bank (existing + new). Vary scenarios.
- **Four distinct options** per item.
- **No giveaway words in any option:** always, never, automatically, guarantee(s/d), cannot, completely, entirely, solely, none, nothing; and no "all of the above", "none of the above", "both a and b", "a and b".
- **Qualifier trap:** do NOT make all three wrong options carry a qualifier word (without, solely, alone, only, every, all, cannot, independent, despite, unverified) that the correct answer lacks.
- **Answer-length balance (the easy one to trip):** the correct answer must not be the giveaway-long option. Write all four options as PARALLEL phrases of similar length. Across the whole bank the correct answer may be the single longest option in at most 35% of conceptual items, and the single shortest in at most 35%. Per item it is flagged if the correct answer is ≥12 chars longer than every wrong option, or ≥1.25× the longest wrong. The reliable fix: keep distractors as fleshed-out as the correct answer. If lint reports the aggregate is over 35%, lengthen a distractor on several of the flagged rows.
- explanation ≥ 25 characters; question ≤ 400 characters.

## Ordering note

The builder emits all conceptual items first, then all calculations, and numbers them
1..500 by position. This is a whole-bank rebuild (not a frozen 1–250 + appended 251–500);
that is expected and correct for the US whole-bank activation model.

## Reporting

When done with your batch, report per bank: `<bankKey>: 500 (lint/build/check pass)` or
the specific failure. Push your branch. Do not open a PR unless asked.
