# U.S. question review and release checks

The December 26 review covered 155 products. The offline screen used 84,796 practice positions, including the distinct practice inventory of two file-backed wastewater products across 35 editions. The New York grade packages have a separate inventory. A matching count alone cannot establish which question versions are live.

## What changes for learners

- Fresh reads apply the existing course edits first, then [the reviewed changes](../../content/us-question-review-2026-12/edits.json). The 1,578 entries cover 120 database banks. Changes include 1,281 choice sets and 155 items reclassified from calculations to concepts or lookups. The check covers the exact stem, ordered choices, keyed position, explanation and structured working. The answer position and question number stay fixed even when the correct text changes. Source drift skips that edit. Existing signed mock snapshots keep their original content.
- A [follow-up review](../../content/us-choice-review-2026-12/edits.json) revises 6,320 sets of choices in 40 banks. It clarifies 1,513 prompts, updates 782 explanations and clears 54 stale walkthroughs on conceptual items that still have answer explanations. The second review checks the text after the first review. There are 193 positions in both sets, for 7,705 distinct database positions across the two reviews.
- The same version checks protect shared courses in both markets. California treatment accepts 128 exact revised versions. The Class IV collection mock keeps 21 existing task classifications on their exact revised versions, including lift station readiness. The U.S. duplicate filter recognizes the original and revised versions of 355 repeated collection prompts. Other replacements at those numbers remain eligible for normal screening.
- The [safety references](../../content/us-question-review-2026-12/safety-sources.json) link the standards review to affected items. Examples include distinguishing an operator's initial chlorine response from emergency response, the NIOSH 100 ppm hydrogen sulfide IDLH, rescue readiness, safe entry, and the EPA enhanced coagulation table. The 100 ppm value is an emergency threshold. It does not establish safe entry or an allowable routine exposure.
- U.S. practice checks the 14 shared WPI banks for Canadian regulatory context. The same selection applies to quizzes, flashcards, Quick 10, diagnostics and new mocks. The rule checks wording, including feedback, and is a screen. A qualified review is still needed for state-specific claims. The collection overlap list keeps one copy of repeated prompts across Classes II–IV and checks the prompt hash before excluding another. On the reviewed candidate 12,674 of 14,107 WPI rows remain, with 701 to 1,072 per bank. Full inventory counts include all shared material. The free sample is fixed before filtering, so the U.S. sample may be shorter. Canadian selection remains unfiltered. Shared factual and classification corrections apply in both markets.
- The two file-backed wastewater products have 16 worked examples across 58 placements. The [New York release](NY-OPERATOR-PREP.md) revises 10 sources in 14 placements across its 19 grade sets. Keep grade files private.

## Release checks for Manus

1. Run the full quality gate, including TypeScript and the isolated MySQL paging suite. Run the private wastewater snapshot suite with its authorized offline fixture. Check fresh and resumed mocks, locked previews, diagnostics and math-only practice in both markets. Measure shared WPI paging latency because the U.S. filter evaluates the bank before paging. Confirm ordinary, technical and calculation counts on the release build.
2. Reconcile the actual release and question versions read-only. No import, database rewrite, permissions change or access grant is needed by this patch. Preserve the installed releases documented in the [Illinois and Kansas](../../content/us-il-ks-500/README.md) and [Minnesota and multi-state distribution](../../content/us-mn-abc-dist-500/README.md) notes.
3. Inside the private environment, pipe one JSON object per current learner-visible database row to the offline checker. Use storage bank keys and only bankKey, questionNum, question, options, correctIndex, explanation, steps, topic, tip and isCalc. Use the stored values before display projection. Exclude all customer, subscription and attempt records. The checker has no database connection and reports counts and item references. Keep question text and answer keys private.

   ```sh
   node --require ./scripts/test-safety.cjs --import tsx scripts/audit-practice-revisions.mjs < questions.ndjson
   ```

   Compare matched plus alreadyReviewed against 1,578 and choiceRevisions against 6,320. Check the two totals separately because some positions have both revisions. Review any malformed, missing or changedSource results before release. A changed source may already contain a correction. Never force an overlay on the basis of its number. The six known replacements in Illinois water supply 11–15 and ABC distribution 11 have separate reviewed fingerprints. The rowsOutsideReview count includes banks without edits. Reconcile the full catalog and both file-backed products separately.
4. Build the matching private New York package with the server. Follow [the deployment instructions](NY-OPERATOR-PREP.md) to coordinate the release flag `NY_GRADE_PRACTICE_RELEASE=ny-a2d9b9d991aaad7c` with its verified private inventory. Preserve the existing wastewater release. Roll the server, private package and flag back together if verification fails.
5. After deployment check both hosts and the private release inventory. Report deployed revision, time, coverage, mismatches and outstanding checks without raw content. A branch or merged PR alone does not verify the live application.

## Answer choice review

[The per-course report](us-option-cues.csv) uses the same 61,727 original concept IDs in the same order across 155 products. The audit keeps original membership before regional filtering and math reclassification. It fits a separate five-fold classifier on each bank using the four answer texts. The classifier cannot read the prompt, answer positions or feedback.

| Measure | Before the choice review | After |
| --- | ---: | ---: |
| Banks at or above the 70% screening threshold | 40 | 0 |
| Choice-only prediction on the 20,829 concepts in those banks | 80.83% | 66.52% |
| Picking the longest option in those banks, sharing credit on ties | 58.75% | 45.08% |
| Choice-only prediction across all 155 banks | 62.84% | 58.01% |

Rates are weighted by question count. Random guessing averages 25%. The highest full-bank rate was 69.83% after this review. These rates indicate residual predictability. Crossing the threshold does not certify factual accuracy, difficulty or readiness for sale.

An additional check excludes a question if any complete normalized choice was also present in that fold's training data. Among the 40 banks, this diagnostic fell from 79.83% to 72.18% overall, with 15 banks still at or above 70%. The subsets change with wording and may differ substantially in size. Review those banks first, starting with Class IV wastewater treatment. Repeated technical terminology and reuse of legitimate task descriptions as distractors can influence the results. For the next pass, use original scenarios and plausible alternatives, and check the answer key against the explanation and applicable rules.

In the CSV, `beforeRate` precedes both reviews, `preChoiceRate` precedes the follow-up and `afterRate` reflects both. The `revisions` column counts distinct database positions across both reviews. The `choiceRevisions` column counts the second review. The two file-backed products are tracked separately. The fresh columns give the subset sizes and rates. Candidate IDs are leads for editorial review.

### Checking different groups of questions

For the same 40 courses, ten additional five-fold runs kept whole questions together and used identical assignments before and after the edits. The weighted mean fell from 80.68% to 66.43%. All 40 course means improved and stayed below 70%. Of the 400 paired comparisons, 398 improved. Individual runs reached 70% in 8 courses. Treat courses near the cutoff as candidates for further review.

The six resplit columns in the report cover these 40 courses. They give the mean before and after, the lowest and highest revised rates, how often the revised rate reached 70%, and the count of improvements out of ten. Blank cells mean that the extra runs were outside the scope of this review.

### Repeat the screen

Use [the offline check](../../scripts/audit-option-cues.py) with authorized content in canonical order. Keep the original classification for each comparison and apply both review layers to the candidate choices. Supply only the fields documented in the script. Exclude learner records. Identify shared wastewater questions by their unique content ID. Set a fresh baseline when membership changes.

```sh
python3 scripts/audit-option-cues.py --self-test
python3 scripts/audit-option-cues.py --resplit < before.ndjson > baseline.json
python3 scripts/audit-option-cues.py --resplit --baseline baseline.json --max-rise 0 --fail-at 0.70 < after.ndjson > candidate.json
```

For the catalog comparison, omit `--resplit` from both commands. Include it for the 40 revised banks to check both the original split and the mean of the ten additional runs. The last command fails if either measure rises, reaches 70%, or has insufficient data. It rejects changed bank membership, concept IDs, order or analysis versions. Check the longest-choice and fresh-subset results separately.
