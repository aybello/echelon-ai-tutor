# Delaware, Nebraska and West Virginia practice courses

This AI-assisted review covered the nine original state banks on December 24, 2026. We checked all 2,250 prompts, the four choices per item, keyed answers, explanations, available worked steps and 103 chapter overviews. The original prompts are distinct. All 596 calculation keys matched separate calculations from the scenario inputs at the stated precision. That check does not establish that the original wording was unambiguous.

| State | Questions | Calculations | Revised questions | Chapters revised / read | Study plans | Worked cases |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Delaware | 750 | 213 | 250 | 28 / 35 | 12 | 40 |
| Nebraska | 750 | 213 | 234 | 33 / 36 | 9 | 29 |
| West Virginia | 750 | 170 | 241 | 29 / 32 | 11 | 35 |
| Total | 2,250 | 596 | 725 | 90 / 103 | 32 | 104 |

## What changed

- Each course retains 250 questions. A study plan adds worked scenarios and guides a student into the existing chapter quiz. The plans do not create grade-specific banks or grade-specific mocks.
- Of the 725 revisions, 230 change the keyed text, including rewritten scenarios, 13 revise other options while preserving the keyed text, 123 change the prompt while retaining every option and 359 change explanations or steps only. The last group includes 138 edits to calculation punctuation and rounding boilerplate. The total is a count of edited records. It cannot be interpreted as the number of incorrect keys.
- Delaware students now see the roles of the Secretary, Advisory Council and Division, the difference between an endorsement and the separate distribution oversight credential, and the limited reach of advanced wastewater cases beyond Levels I and II. See [distribution](../../docs/us-launch/DE-DISTRIBUTION.md).
- The two Nebraska water courses share a public water operator licensing framework. The Grade IV bank emphasizes distribution. The wastewater bank covers municipal practice, including Class L. Industrial certification has separate requirements.
- West Virginia distinguishes WDS from treatment duties. The domestic wastewater questions now teach the role of the Bureau for Public Health and the separate Class H option. See [Nebraska and West Virginia distribution](../../docs/us-launch/NE-WV-DISTRIBUTION.md), [water treatment](../../docs/us-launch/DE-NE-WV-WATER.md) and [wastewater treatment](../../docs/us-launch/DE-NE-WV-WASTEWATER.md) for the source checks and remaining limits.

## Verification and release

The [reader](../../server/centralCourseReview.ts) compares each original question, ordered options, answer position, explanation and parsed steps before applying a revision. A later edit takes precedence. Chapter changes also require an exact original match. The changes preserve the keyed index, source files, signed mock snapshots, entitlements, prices and course identifiers. Historical introductions can contain outdated splits. The catalog tests compare counts with actual questions.

- [Server checks](../../server/centralCourseReview.test.ts) cover the original match, changed versions, catalog counts, assignments and answer slots. [Final view checks](../../scripts/reviewed-us-courses.test.mjs) validate the displayed rows including recalculated expressions, solutions, units and answer cues. The [study checks](../../client/src/lib/usStudyPaths.test.ts) exercise every linked chapter and the [browser checks](../../client/src/components/USStudyPath.browser.test.ts) exercise the lesson interface.
- Before deployment, compare with destination data and review skipped versions. Verify the paid route, practice, chapter notes, tutor feedback and recovery of an existing attempt on the integrated build. These files do not write to the production database.
- Confirm current Delaware filing instructions where forms and rule text differ. The active application PDFs were unavailable. Recheck West Virginia exam registration and the precise 600 gpd classification boundary with the agency. No official approval, exam equivalence or professional sign-off is implied.
