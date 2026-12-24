# New Mexico, Oklahoma and Utah course review

This AI-assisted review covers the 12 original state practice banks in the repository on December 24, 2026. Each bank contains 250 items. We checked prompts, keys, alternative choices, explanations, available worked solutions and chapter notes. Each of the 3,000 prompts is distinct. Each original numerical answer agreed with a separate calculation using the stated quantities and precision. Ambiguous assumptions still needed clarification.

| State | Questions | Calculations | Revised items | Notes revised / read | Plans | Cases |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| New Mexico | 1,000 | 233 | 319 | 33 / 51 | 9 | 39 |
| Oklahoma | 1,000 | 214 | 262 | 27 / 44 | 10 | 33 |
| Utah | 1,000 | 260 | 313 | 31 / 41 | 13 | 43 |
| Total | 3,000 | 707 | 894 | 91 / 136 | 32 | 115 |

## Reading the numbers

The 894 changes include corrections, rewritten exercises and teaching improvements. Counting each change once, 346 altered the text in the keyed slot, 25 changed other choices with the keyed text intact, 212 revised the prompt with all choices intact, and 311 changed only the explanation or working. Of those 311, 93 removed a repeated period and simplified a rounding note. An edit count cannot establish a wrong-answer rate.

The subject reports describe the content work. The total above also includes the 93 formatting changes and one version-specific New Mexico fallback. Answer position, course key, access, grade selection and score rules stay intact. Fresh learner reads apply a change only when the pinned original matches. A newer local version or prior database correction takes precedence.

- [Water treatment](../../docs/us-launch/NM-OK-UT-WATER.md) and [wastewater treatment](../../docs/us-launch/NM-OK-UT-WASTEWATER.md)
- [New Mexico DS1](../../docs/us-launch/NM-DISTRIBUTION.md), [Oklahoma Class T distribution](../../docs/us-launch/OK-DISTRIBUTION.md) and [Utah D1](../../docs/us-launch/UT-DISTRIBUTION.md)
- [Wastewater collection](../../docs/us-launch/NM-OK-UT-COLLECTION.md)

## What to verify before release

1. Compare every reviewed version with the destination records and inspect skipped changes. An existing correction to New Mexico Water Supply item 18 keys the answer at C. On the uncorrected original only, the learner view moves the correct text to the original keyed slot. Verify that both versions show WS3 covering WS2 and DS2, including tutor feedback. Prior signed attempts keep their recorded snapshots.
2. The WS3 mock uses 108 ordinary questions plus 12 from 24 supplementary questions. We checked these 24 and their six calculations separately. Fourteen eligible base items have new display fingerprints. Verify mock availability and scoring on the integrated build. No new grade-specific forms are implied by the study paths.
3. Oklahoma offers one combined Class T technician credential. The two subject passes remain distinct. Check the subject disclosure, cart and post-purchase access for each. The 50-item lengths are Echelon practice settings. Class C has different duties and eligibility.
4. Confirm New Mexico guidebook details with NMED before advertising exact exam coverage. Some direct PDFs were unavailable. WW3 and WW4 cases supplement a shared bank with limited coverage of advanced treatment. Recheck Utah’s current rules for facility-specific classification. The separate Small Lagoon exam is outside these courses.
5. Confirm state selection, study plans, practice, chapter notes, signed mock recovery and USD checkout after integration. No data migration or sale activation is part of this review.

## Repeatable checks

Run the standard test safety preload in an isolated test environment. The [post-review tests](../../scripts/reviewed-us-courses.test.mjs) recalculate every stored arithmetic expression in this batch, verify the last worked step and units, check answer-length and qualifier cues, and check displayed powers across all original US banks. The [server tests](../../server/centralCourseReview.test.ts) check specific credential boundaries, original item and chapter matches, drift handling and unchanged keys. The [study plan tests](../../client/src/lib/usStudyPaths.test.ts) check every module and route. The browser tests exercise the narrow-screen lesson, mock and purchase paths.

Content judgment still matters. A mathematically consistent expression may describe the wrong operating condition. Check the problem statement independently, compare authority claims with the governing rule and examine distractors for other defensible answers.
