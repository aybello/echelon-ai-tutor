# New York drinking water practice bank review

The December 20, 2026 review began with repository revision `fac9aef5f`. The review compares local release inputs with the grade requirements and technical evidence in the [treatment](NY-WATER-TREATMENT-PREP.md) and [distribution](NY-DISTRIBUTION-PREP.md) guides. It includes no production record lookup or live edits.

**The local grade candidate corrects the C and D assignments. The served banks still need verification.** The [grade assembler](../../server/nyGrade/assemble.ts) builds from corrected copies of the two original banks and their study notes. The underlying activation files, review labels, ordinary course reads and live records remain unchanged by this projection. A public count of 250 questions cannot establish which wording or notes learners see.

## Findings and correction scope

[10 NYCRR § 5-4.1(s)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.1) defines a purchasing system. It buys some or all of its water, lies at least partly outside the other system’s normal service area or political jurisdiction, adds no treatment and sells no water to another system. [Table 5-4.2 and § 5-4.2(a)(5)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2) assign D to qualifying purchasing systems with distribution-only responsibility and to distribution systems serving more than 1,000 people. Other qualifying distribution systems serving up to 1,000 fall under C. The C row also covers qualifying basic treatment. Neither C nor D carries numbered subgrades.

The [32 original changes](../../content/ny-operator-review-2026-12/corrections.json) and [two clarifications](../../content/ny-operator-review-2026-12/clarifications.json) preserve bank keys, question numbers and correct option positions. T004 now distinguishes two independent grounds for Grade D. T014 checks a purchasing system serving fewer than 1,000 people. The [reviewed plan builder](REVIEWED-CORRECTIONS.md) combines the changes before a first release and can also prepare an upgrade for the exact previous revision. Seventeen correct answer texts change. All 32 edits address certification content. Several clarify scope or replace ambiguous distractors. Nine rows warrant particular attention for incorrect C/D assignments or invented levels.

| Issue | Treatment question numbers | Distribution question numbers | What to verify |
| --- | --- | --- | --- |
| C/D inversion or invented subgrades | 004, 005, 014, 017 | 005, 006, 015, 021, 022 | Apply § 5-4.1(s) and § 5-4.2(a)(5) before using the population threshold. Distinguish a supplier’s treatment assignment from the receiving system’s distribution role. |
| Source, process and size | 002, 003, 015, 016, 020, 151 | 003, 004, 007, 014 | Use the approved process and design flow. Filtered groundwater under direct surface influence can be A. A qualifying filtration-avoidance plant without clarification can be B. |
| Training, examination and agency | 008, 009, 013 | 008, 009, 016, 018 | [§ 5-4.3](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.3) sets ordinary requirements. Review [§ 5-4.4](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.4) for substitutions. [§ 5-4.5](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.5) allows written, oral or practical skills assessments in combination or alone. No universal written-only requirement was established. |
| Staffing and role | 010, 019 | 011, 012, 019, 172 | Use the applicable responsible-charge and assistant columns. Read the equal-or-higher requirement together with the restricted distribution assignments. |

The [11 note changes](../../content/ny-operator-review-2026-12/notes.json) address the certification module in each bank, the treatment monitoring module and the distribution sampling module. Each replacement must match exactly once. The [previous note review](../../content/notes-review-2026-12/REVIEW.md) deferred US state-certification wording. Its [rejection log](../../content/notes-review-2026-12/rejected-by-final-check.json) already identified a purchased-water concern. Neither the executable [earlier notes plan](../../content/notes-review-2026-12/corrections.json) nor the [earlier question plan](../../content/question-review-2026-12/corrections.json) contains fixes for these two keys.

## What the inventory can support

| Bank | Concepts | Calculations | Hard items | State certification module | Edits in projected copy |
| --- | ---: | ---: | ---: | ---: | ---: |
| [ny-water-treatment](../../content/us-banks/ny-water-treatment/questions/bank-250.json) | 190 | 60 | 34 | 20 | 15 questions, 5 notes |
| [ny-water-distribution](../../content/us-banks/ny-water-distribution/questions/bank-250.json) | 202 | 48 | 33 | 22 | 17 questions, 6 notes |

- The treatment bank has 30 coagulation, flocculation and sedimentation items, 31 filtration items and 33 disinfection and CT items. These modules overlap the A curriculum. The original shared inventory does not distinguish the C operating role from IIB well work or an IB or IA supervisor’s decisions.
- The distribution bank includes 32 mains, 32 pumping and pressure, 28 storage and 20 backflow questions. C and D have different eligibility and system conditions. Both share the same source bank in the original release.
- The 42 state-module items cite one NYSDOH landing page. The other 458 use an EPA Safe Drinking Water Act overview, including several questions on New York credentials. Add section-level sources when the next governed package is prepared. Existing difficulty labels and module totals cannot establish an official grade blueprint.
- Six additional [grade-specific drafts](../../content/us-banks-v2/) contain 500 rows each for IA, IIA, IB, IIB, distribution C and distribution D. Every row in these local drafts is marked unreviewed. No dedicated treatment C bank was found in that directory. The [distribution C draft](../../content/us-banks-v2/ny-water-distribution-c/questions/bank-500.json) still assigns purchasing systems to C in examples 005 and 017. The two broader 500-row drafts repeat C/D problems too. Keep those drafts outside the release until separately reviewed and reconciled.

## Offline verification

Use [the server projection](../../server/nyGrade/waterCorrections.ts) on an entire source file before selecting questions for a grade. Each input must match the original or the complete corrected snapshot in release order. The projection returns a fresh copy, preserves all question numbers and answer positions and checks the resulting snapshot. It rejects missing rows, reordered fields, mixed revisions and edits outside the reviewed set. A changed input requires fresh review. Never regenerate verification hashes just to clear a failure.

Run from the checkout root with dependencies installed. These commands need no database credentials.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx scripts/ny-grade/verify-water-corrections.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --test scripts/ny-operator-corrections.test.mjs
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run server/nyGrade/waterCorrections.test.ts
```

- The [offline check](../../scripts/ny-grade/verify-water-corrections.mjs) verifies twelve file hashes in the [activation manifest](../../content/us-state-activation-20261210.json). The [treatment](../../content/us-banks/ny-water-treatment/overviews.json) and [distribution](../../content/us-banks/ny-water-distribution/overviews.json) notes have separate snapshot checks. It validates both banks, compares every mapped question and all 21 note modules with the existing planners, then verifies the inverse plans. Seven treatment and ten distribution answer texts change.
- The [projection tests](../../server/nyGrade/waterCorrections.test.ts) check reprocessing, isolated copies, stale and duplicate inputs, and answer aliases. The [planner tests](../../scripts/ny-operator-corrections.test.mjs) check the two current correction files against original release fields. The database planners deliberately reject replays. The source projection can read an already corrected copy.
- The initial bank review checked 500 distinct stems and independently recalculated all 108 arithmetic expressions with rational arithmetic and final rounding. All agreed with their keyed values. Subject-matter confirmation of assumptions and wording remains due.
- During the original December 20 review, a disposable MySQL 8.4.13 instance loaded the repository schema, 500 mapped local rows and compact JSON for both notes. In each direction the two existing tools passed a dry run, refused an incorrect plan digest without changing records, committed the reviewed batch with private receipts and refused a replay. A second connection verified the changes and restoration of all mapped fields and both compact notes. This exercise used no production connection or production export.

## Check the built grade package

The [inventory](../../content/ny-grade-practice/inventory.json) revision `ny-93ea1a67630a4f07` includes the drinking water clarifications where selected and the [wastewater changes](NY-OPERATOR-PREP.md#grade-practice-candidate). It retains the earlier revision’s corrected explanations and worked steps for 13 shared [ABC reference questions](../../content/us-reference-review-2026-12/corrections.json) in 21 New York water placements. All 19,000 answer positions, keyed texts and module assignments are unchanged from `ny-940dcdf3042abed1`. These projections do not update the ordinary database courses.

Run the [offline verifier](../../scripts/ny-grade/verify-release.py) against the private output of the same build. It requires Python 3 and GNU grep.

```sh
env -i PATH="$PATH" HOME=/tmp PYTHONDONTWRITEBYTECODE=1 python3 scripts/ny-grade/verify-release.py --dist dist
```

Expect 19 grade files, 19,000 placements, 13,878 distinct normalized prompts, 2,570 independently recalculated worked answers and zero private prompt matches. The check compares the server revision and per-grade hashes, then searches uncompressed public text assets for literal prompts. Inspect the deployment routes and access controls separately. **Keep `NY_GRADE_PRACTICE_RELEASE` unset** pending qualified review and the [release checks](NY-OPERATOR-PREP.md#review-and-deployment). An older revision cannot enable this build.

## Compare the existing records offline

Before planning writes, use a read-only export from the verified target. Keep two JSON arrays outside the checkout in a private directory. Include only these course columns, without learner or account data.

- `questions.json` contains `bankKey`, `questionNum`, `question`, `options`, `correctIndex`, `explanation`, `steps` and `reviewStatus` for each of the 32 NY targets and, optionally, the 46 shared ABC targets.
- `notes.json` contains `bankKey` and the complete `overviewsJson` from `module_overviews` for `ny-water-treatment` and `ny-water-distribution`. JSON columns can be strings or decoded values.

Set `PRIVATE` to that directory. This [comparison](../../scripts/ny-grade/review-state.mjs) runs without credentials. Omit the last argument pair for an NY-only export.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs scripts/ny-grade/review-state.mjs \
  --questions "${PRIVATE:?}/questions.json" --notes "${PRIVATE:?}/notes.json" \
  --additional-plan content/us-reference-review-2026-12/corrections.json
```

The report compares against the latest combined proposals. The additional plan argument identifies the ABC family, including the [D243 clarification](../../content/us-reference-review-2026-12/clarifications.json). The report separates NY questions and notes from the ABC package. `pending` means every target matches the original. `corrected` means the reviewed edits are present, so skip that package’s writes. **Stop** on `mixed`, `blocked` or any nonzero exit. Look for missing, duplicate or stale rows, partially applied changes, unrelated note edits or a missing or withheld question status. Only `approved` and `unreviewed` pass the status check. The comparison cannot establish technical approval or the origin of an export.

## Handoff for the existing course records

Use the [full private comparison](REVIEWED-CORRECTIONS.md) to identify the exact previous revision. The smaller NY-only comparison flags that revision as stale. If the full check reports `staged`, follow the staged upgrade procedure with its own inverse and keep the corrected notes in place. The sequence below is for the original fully pending package.

1. Obtain a qualified review of wording, grade scope and references. Confirm which database serves the deployed build and which notes source the learner, preview and tutor actually use. Inspect permissions and the revision before access. Keep all evidence in a private directory outside this checkout. Use a fresh directory and receipt names for each run.
2. Prepare a reverse batch offline before any authorized update. Set `PRIVATE` to the absolute path of an existing private directory. The first command verifies the NY projection and prepares both inverses. The second creates the combined 32-question plan and its matching inverse. Both commands work offline and require new output directories.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx scripts/ny-grade/verify-water-corrections.mjs --prepare-rollback "${PRIVATE:?}/undo"
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs scripts/us-launch/prepare-corrections.mjs --family ny-operator --baseline original --out "${PRIVATE:?}/ny-questions"
```

3. For a fully `pending` NY package, in the authorized release environment run the guarded [question](../../scripts/apply-question-corrections.mjs) and [note](../../scripts/apply-notes-corrections.mjs) tools without apply flags. Both select the application's active database. Each writes a private local receipt containing prior values and rolls back the transaction. Protect the receipts and inspect the target independently before proceeding.

```sh
REVIEW=content/ny-operator-review-2026-12
node scripts/apply-question-corrections.mjs --file "${PRIVATE:?}/ny-questions/forward.json" --evidence "${PRIVATE:?}/questions-dry.json"
node scripts/apply-notes-corrections.mjs --file "$REVIEW/notes.json" --evidence "${PRIVATE:?}/notes-dry.json"
```

4. Expect 32 questions across the two bank keys and 11 note replacements across two rows. If both batches already match the candidate, verify the served content and skip the writes. A rejected dry run alone cannot tell whether the changes are already present. On any missing, mixed or stale result, stop and compare the actual records with the original and corrected values. Reconcile the deployed revision before preparing a new plan.
5. A live change requires separate authorization. The tools use **two independent transactions**. Coordinate a maintenance window, retain both original receipts and check that the deployed version has not moved. Use each file with its own fresh evidence path and the matching `--apply --plan <digest>` from its reviewed dry run. Confirm each committed receipt and reread the affected rows before proceeding. If an outcome is uncertain or final evidence failed to persist, compare current hashes against the prepared receipt before any retry.
6. If rollback is authorized, reverse only confirmed commits, in reverse order. Check IDs, affected values and hashes against the forward receipts first. Dry-run the corresponding tool with `undo/notes.json` or `ny-questions/undo.json`, fresh evidence paths and no apply flags. Review each new digest before applying that inverse batch. Compare restored fields with the private originals. Formatting of JSON strings can differ after serialization. Use the retained raw preimages for a separately reviewed exact restoration if necessary. A rollback reinstates the original grading errors, so keep promotion on hold.
7. Check both streams through learner notes, previews, answer feedback, mock reviews and tutor context. Verify Grade D on qualifying purchased-water distribution and Grade C on nonpurchasing distribution at 1,000 people. Preserve existing access and held-out mock items. Confirm the applicable exam outline and grade coverage before making grade-specific sales claims.
