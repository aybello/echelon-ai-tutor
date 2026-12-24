# Mississippi, Vermont and North Dakota course review

On December 24, 2026 the AI-assisted review covered the original 250-question local practice banks for each of four subjects per state. The reviewers checked questions, answer choices, keyed text, explanations, worked steps and all 142 chapter overviews. The study plans add 142 worked cases to the existing quiz layout. They do not create new credentials, entitlement bundles or simulated grade-specific exam forms.

| State | Placements | Worked calculations | Revised questions | Revised chapters | Study plans | New examples |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mississippi | 1,000 | 242 | 176 | 36 of 47 | 11 | 33 |
| Vermont | 1,000 | 242 | 173 | 36 of 47 | 15 | 45 |
| North Dakota | 1,000 | 241 | 172 | 20 of 48 | 18 | 64 |
| Total | 3,000 | 725 | 521 | 92 of 142 | 44 | 142 |

## Counting and evidence

Identical prompts, keyed text, choices independent of order, explanations and steps count once when comparing content. This gives 2,042 distinct items across subjects and states. The 521 revised placements represent 366 distinct originals. Where identical content had already been reviewed for Colorado, Iowa or Missouri, the review reused that work after checking all those fields and mapping choices to the actual order in each state. State rules and unmatched items were examined separately. All 725 calculation placements matched the numerical keys at the displayed precision under the stated or clarified assumptions.

Revisions include 500 changes to questions, explanations, worked solutions or choices, and 21 additional punctuation-only fixes. The punctuation issue also affected one already revised question. The original North Dakota activation packages are pinned. Their summary counts are stale. The question files and catalog show 206 conceptual and 44 calculation items for collection, 188 and 62 for wastewater treatment, and 190 and 60 for water treatment. Question files and answer indices are unchanged.

| Subject and evidence | Revised placements | Revised chapters | Calculations | Plans | New cases |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Water treatment](../../docs/us-launch/MS-VT-ND-WATER.md) | 128 | 17 | 176 | 14 | 42 |
| [Water distribution](../../docs/us-launch/MS-VT-ND-DISTRIBUTION.md) | 128 | 26 | 195 | 5 | 15 |
| [Wastewater treatment](../../docs/us-launch/MS-VT-ND-WASTEWATER.md) | 117 + 21 punctuation | 22 | 184 | 14 | 42 |
| [Wastewater collection](../../docs/us-launch/MS-VT-ND-COLLECTION.md) | 127 | 27 | 170 | 11 | 43 |

## Before publication

1. Recheck Vermont’s current DEC rule, Class D transition and OPR treatment grade tables. The official endpoints blocked retrieval in this review. See the subject notes for the earlier evidence and what remains uncertain. North Dakota distribution covers IA through II. Collection now includes more chemistry, indicator, electrical and design examples, but the practice sets do not establish comprehensive grade coverage. The Mississippi WPI treatment products remain separate.
2. Confirm that the [version checks](../../server/centralCourseReview.ts) match the destination using read-only comparisons. A question must match bank, number and the fingerprint of prompt, ordered options, answer index, explanation and parsed steps. A chapter must match bank, title and the entire previous chapter. Newer rows are left alone. Reconcile any differences with the operator responsible for content. Do not import [the display revisions](edits.json) as question records.
3. Run the [content checks](../../server/centralCourseReview.test.ts), [study plan checks](../../client/src/lib/usStudyPaths.test.ts) and the [release checklist](../../docs/us-launch/RELEASE-CHECK.md) in the integrated revision. Verify fresh practice, tutor context, Quick 10, flashcards, diagnostics and mock review, including North Dakota distribution 175. Confirm that an older signed attempt still uses its issued wording. Check any overlapping collection calculation display changes from [PR 447](https://github.com/aybello/echelon-ai-tutor/pull/447).
4. Check learner access, saved progress and course visibility on the target build. Separate 500-question candidates, shared standardized products, live checkout, production content and historical learner impact were outside this local review. No sales status was changed.
