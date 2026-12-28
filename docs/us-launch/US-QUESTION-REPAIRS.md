# U.S. question review and release checks

The December 26 review covered 155 products. The offline screen used 84,796 practice positions, including the distinct practice inventory of two file-backed wastewater products across 35 editions. The New York grade packages have a separate inventory. A matching count alone cannot establish which question versions are live.

## What changes for learners

- Fresh reads apply the existing course edits first, then [the reviewed changes](../../content/us-question-review-2026-12/edits.json). The 1,582 entries cover 120 database banks. Changes include 1,281 choice sets and 155 items reclassified from calculations to concepts or lookups. The check covers the exact stem, ordered choices, keyed position, explanation and structured working. The answer position and question number stay fixed even when the correct text changes. Source drift skips that edit. Existing signed mock snapshots keep their original content.
- A [follow-up review](../../content/us-choice-review-2026-12/edits.json) revises 9,445 sets of choices in 47 banks. It clarifies 2,030 prompts, updates 1,446 explanations and clears 66 stale walkthroughs on conceptual items that still have answer explanations. The second review checks the text after the first review. There are 320 positions in both sets, for 10,707 distinct database positions across the two reviews.
- The same version checks protect shared courses in both markets. California treatment accepts 155 exact revised versions. The Class IV collection mock keeps 97 existing task classifications on their exact revised versions, including lift station readiness. The U.S. duplicate filter recognizes the original and revised versions of 355 repeated collection prompts. Other replacements at those numbers remain eligible for normal screening.
- The [safety references](../../content/us-question-review-2026-12/safety-sources.json) link the standards review to affected items. Examples include distinguishing an operator's initial chlorine response from emergency response, the NIOSH 100 ppm hydrogen sulfide IDLH, rescue readiness, safe entry, and the EPA enhanced coagulation table. The 100 ppm value is an emergency threshold. It does not establish safe entry or an allowable routine exposure.
- U.S. practice checks the 14 shared WPI banks for Canadian regulatory context. The same selection applies to quizzes, flashcards, Quick 10, diagnostics and new mocks. The rule checks wording, including feedback, and is a screen. A qualified review is still needed for state-specific claims. The collection overlap list keeps one copy of repeated prompts across Classes II–IV and checks the prompt hash before excluding another. On the reviewed candidate 12,673 of 14,107 WPI rows remain, with 701 to 1,072 per bank. Full inventory counts include all shared material. The free sample is fixed before filtering, so the U.S. sample may be shorter. Canadian selection remains unfiltered. Shared factual and classification corrections apply in both markets.
- The two file-backed wastewater products have 16 worked examples across 58 placements. The [New York release](NY-OPERATOR-PREP.md) revises 10 sources in 14 placements across its 19 grade sets. Keep grade files private.

## Release checks for Manus

1. Run the full quality gate, including TypeScript and the isolated MySQL paging suite. Run the private wastewater snapshot suite with its authorized offline fixture. Check fresh and resumed mocks, locked previews, diagnostics and math-only practice in both markets. Measure shared WPI paging latency because the U.S. filter evaluates the bank before paging. Confirm ordinary, technical and calculation counts on the release build.
2. Reconcile the actual release and question versions read-only. No import, database rewrite, permissions change or access grant is needed by this patch. Preserve the installed releases documented in the [Illinois and Kansas](../../content/us-il-ks-500/README.md) and [Minnesota and multi-state distribution](../../content/us-mn-abc-dist-500/README.md) notes.
3. Inside the private environment, pipe one JSON object per current learner-visible database row to the offline checker. Use storage bank keys and only bankKey, questionNum, question, options, correctIndex, explanation, steps, topic, tip and isCalc. Use the stored values before display projection. Exclude all customer, subscription and attempt records. The checker has no database connection and reports counts and item references. Keep question text and answer keys private.

   ```sh
   node --require ./scripts/test-safety.cjs --import tsx scripts/audit-practice-revisions.mjs < questions.ndjson
   ```

   Compare matched plus alreadyReviewed against 1,582 and choiceRevisions against 9,445. Check the two totals separately because some positions have both revisions. Review any malformed, missing or changedSource results before release. A changed source may already contain a correction. Never force an overlay on the basis of its number. The six known replacements in Illinois water supply 11–15 and ABC distribution 11 have separate reviewed fingerprints. The rowsOutsideReview count includes banks without edits. Reconcile the full catalog and both file-backed products separately.
4. Build the matching private New York package with the server. Follow [the deployment instructions](NY-OPERATOR-PREP.md) to coordinate the release flag `NY_GRADE_PRACTICE_RELEASE=ny-a2d9b9d991aaad7c` with its verified private inventory. Preserve the existing wastewater release. Roll the server, private package and flag back together if verification fails.
5. After deployment check both hosts and the private release inventory. Report deployed revision, time, coverage, mismatches and outstanding checks without raw content. A branch or merged PR alone does not verify the live application.

## December 28 review scope

The first follow-up changes 617 U.S.-eligible positions across 22 banks. The 374 new revisions and 243 updates include controlled edits to displayed choices and feedback. The version checks use the earlier clarifications and practice review. New attempts keep the original scoring index. Recovery must preserve the choices issued with an existing signed attempt. Shared WPI banks need validation in both markets. Check the actual private source versions before release.

An additional feedback review covers five shared WPI items. It removes editorial notes, fixes encoded arithmetic symbols in a worked solution and keeps a benchmarking explanation jurisdiction-neutral. It leaves choices, scoring and selection unchanged.

This change leaves all three Missouri banks untouched. It preserves two Canadian-only items in WPI Class III treatment, 2363 and 2575. The earlier screening table below describes the December 26 baseline.

## December 28 operator corrections

- Colorado water treatment 43, Iowa 39, Mississippi 38 and Vermont 38 distinguish surface overflow rate (flow divided by basin area) from weir loading (flow divided by total outlet weir length). The earlier alternative, depth divided by nominal detention time, can equal surface overflow rate. See the [EPA turbidity manual](https://www.epa.gov/sites/default/files/2020-06/documents/swtr_turbidity_gm_final_508.pdf), glossary entry for overflow rate.
- Shared WPI Class II wastewater collection 2602 now specifies permit-required manhole entry. Its explanation covers the hazards, entry controls, atmospheric testing, monitoring and rescue arrangements. Apply the relevant jurisdiction and site procedures. See [OSHA 1910.146(d)](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146) and [CCOHS](https://www.ccohs.ca/oshanswers/hsprograms/confinedspace/confinedspace_program.html).
- Match all five stored versions in the offline audit. Verify the shared item in both countries. Keep existing answer positions and signed attempts. No question import is required. Compare fresh and resumed attempts separately.

The following table and CSV describe the December 26 review. On the five affected banks, the subsequent corrections preserved or reduced both the standard choice-only rate and its ten-run mean. Some individual reshuffles still exceeded 70% on unfamiliar choices before and after these corrections. Keep those banks in the wording review.

## December 26 answer choice review

[The per-course report](us-option-cues.csv) uses the same 61,727 original concept IDs in the same order across 155 products. The audit keeps original membership before regional filtering and math reclassification. It fits a separate five-fold classifier on each bank using the four answer texts. The classifier cannot read the prompt, answer positions or feedback.

| Measure | Before the choice review | After |
| --- | ---: | ---: |
| Banks at or above the 70% screening threshold | 40 | 0 |
| Choice-only prediction on the 20,829 concepts in those banks | 80.83% | 61.93% |
| Picking the longest option in those banks, sharing credit on ties | 58.75% | 37.02% |
| Choice-only prediction across all 155 banks | 62.84% | 56.46% |

Rates are weighted by question count. Random guessing averages 25%. The highest full-bank rate was 69.67% after this review. These rates indicate residual predictability. Crossing the threshold does not certify factual accuracy, difficulty or readiness for sale.

The last pass revised 3,572 choice sets in 15 courses. On the same 8,786 previously unfamiliar questions, prediction fell from 77.41% to 67.14%. To identify unfamiliar questions, the audit excludes a question when any of its four normalized choices appeared in that fold’s training data. Keeping the original IDs for this comparison prevents a change in vocabulary from shrinking the test.

Across the original 40 courses the rate on each version’s own unfamiliar subset fell from 79.83% to 66.99%. All 155 banks now fall below 70% on both measures, including a separate pass over the 60,454 U.S. concepts after regional and calculation filters. Recheck the installed inventory before release.

In the CSV, `beforeRate` precedes both reviews, `preChoiceRate` precedes the follow-up and `afterRate` reflects both. The `revisions` column counts distinct database positions across both reviews. The `choiceRevisions` column counts the second review. The two file-backed products are tracked separately. The fresh columns give the subset sizes and rates. Candidate IDs are leads for editorial review.

### Checking different groups of questions

For the same 40 courses, ten additional five-fold runs kept whole questions together and used identical assignments before and after the edits. The weighted mean fell from 80.68% to 62.19%. All 40 course means improved and stayed below 70%. Of the 400 paired comparisons, 398 improved. Individual runs reached 70% in 8 courses. Treat courses near the cutoff as candidates for further review.

The original six resplit columns in the report cover these 40 courses. They give the mean before and after, the lowest and highest revised rates, how often the revised rate reached 70%, and the count of improvements out of ten. The additional columns show the latest edit counts, the preceding rates and sizes, the rate on the fixed original subset, the mean and highest unfamiliar rate on the extra runs, and the U.S. selection. Blank fields indicate checks outside that course’s review scope.

The 15 course averages also pass on unfamiliar choices. Individual splits still reached 70% in 3 of these courses, with a maximum of 71.05%. Treat those results as leads for continuing editorial review.

### Repeat the screen

Use [the offline check](../../scripts/audit-option-cues.py) with authorized content in canonical order. Keep the original classification for each comparison and apply both review layers to the candidate choices. Supply only the fields documented in the script. Exclude learner records. Identify shared wastewater questions by their unique content ID. Set a fresh baseline when membership changes.

```sh
python3 scripts/audit-option-cues.py --self-test
python3 scripts/audit-option-cues.py --resplit < before.ndjson > baseline.json
python3 scripts/audit-option-cues.py --resplit --baseline baseline.json --max-rise 0 --fail-at 0.70 < after.ndjson > candidate.json
```

For the catalog comparison, omit `--resplit` from both commands. Include it for the 40 revised banks to check both the original split and the mean of the ten additional runs. The last command fails if either measure rises, reaches 70%, or has insufficient data. It rejects changed bank membership, concept IDs, order or analysis versions. Use `--fail-fresh-at 0.70` to require the unfamiliar-choice rate and, with `--resplit`, its ten-run mean to stay below the threshold too. Missing rates fail that check. The longest-choice diagnostic remains separate.
