# Pennsylvania, Kentucky and Louisiana practice review

Reviewed December 24, 2026. This covers the 13 original state banks and their chapter notes. The [separate practice supplement](../us-practice-250/README.md) includes another 128 Pennsylvania Part I questions. Its items are excluded from the table.

| State | Banks | Original questions | Revised | Calculations checked | Chapter notes revised | Study plans | Worked examples |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pennsylvania | 4 | 1,122 | 252 | 296 | 19 of 31 | 8 | 28 |
| Kentucky | 5 | 1,250 | 300 | 335 | 34 of 72 | 17 | 51 |
| Louisiana | 4 | 1,000 | 312 | 241 | 25 of 43 | 16 | 48 |
| Total | 13 | 3,372 | 864 | 872 | 78 of 146 | 41 | 127 |

The review covered prompts, distractors, correct choices, explanations, calculation steps and chapter notes. The 864 revisions include 47 additional calculation wording cleanups. The original numbered source rows and answer indices stay in place. Some corrected choices change which answer text appears at that index, including Kentucky distribution question 1 at exactly 1,500 people. No historical attempts were regraded.

## Evidence and limitations

- [Drinking water](../../docs/us-launch/PA-KY-LA-WATER.md) covers Pennsylvania flow classifications, Kentucky filtration and Louisiana treatment exceptions.
- [Pennsylvania distribution](../../docs/us-launch/PA-DISTRIBUTION.md) covers the 500-question Class E bank. [Kentucky and Louisiana distribution](../../docs/us-launch/KY-LA-DISTRIBUTION.md) covers thresholds, operator duties and the available state references. Direct verification of some study manuals and technical outlines remains outstanding.
- [Wastewater treatment](../../docs/us-launch/PA-KY-LA-WASTEWATER.md) covers application criteria, plant classifications, operating conditions and the separate Part I supplement.
- [Wastewater collection](../../docs/us-launch/PA-KY-LA-COLLECTION.md) covers Pennsylvania E4, Kentucky facility ownership and Louisiana collection requirements. The examples avoid asserting a Louisiana classification at an unresolved threshold of exactly 1,000 people.

## Verification

1. Check the [review projections](../../server/centralCourseReview.ts) against the intended database version. The code checks the complete question prompt, options in order, keyed index, explanation and parsed steps. It checks an entire source chapter before replacing fields. A later edit prevents a match. Reconcile differences explicitly. Do not import edits.json as question rows.
2. Run the [source comparisons](../../server/centralCourseReview.test.ts), [course routing checks](../../client/src/lib/usStudyPaths.test.ts) and [mobile study checks](../../client/src/components/USStudyPath.browser.test.ts). The plans use existing quiz pages. They neither set official exam weights nor add new exam grades.
3. Verify fresh practice, flashcards, tutor, activation, Quick 10, module filtering and signed mock review on the integrated build. Check Pennsylvania session navigation alongside the other open US work. Verify access and checkout separately under the [release checklist](../../docs/us-launch/RELEASE-CHECK.md).
