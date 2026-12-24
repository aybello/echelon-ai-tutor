# Colorado, Iowa and Missouri course review

This AI-assisted review on December 24, 2026 covers the twelve original 250-question independent practice banks. It includes 3,000 question placements, 726 worked calculations and 141 chapter overviews. Original questions recur across subjects and states. Grouping by prompt, choices independent of order, keyed answer text, explanation and steps yields 1,102 distinct items. The 497 revised placements represent 194 distinct original items. Revisions include clarifications, more credible distractors, worked notation and safety corrections. They are not a count of wrong keys.

| Subject | Questions revised | Chapter notes revised | Calculations checked | Plans | Worked lessons |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Water treatment](../../docs/us-launch/CENTRAL-WATER.md) | 101 | 21 | 174 | 14 | 42 |
| [Distribution](../../docs/us-launch/CENTRAL-DISTRIBUTION.md) | 144 | 21 | 180 | 13 | 39 |
| [Wastewater treatment](../../docs/us-launch/CENTRAL-WASTEWATER.md) | 128 | 27 | 183 | 15 | 45 |
| [Collection](../../docs/us-launch/CENTRAL-COLLECTION.md) | 124 | 30 | 189 | 13 | 39 |
| Total | 497 | 99 | 726 | 55 | 165 |

## How corrections reach learners

The [server helper](../../server/centralCourseReview.ts) checks each source version before displaying a change from [edits.json](edits.json). Questions match on bank, number and a SHA-256 fingerprint of the prompt, ordered options, answer index, explanation and parsed steps. Chapters match by bank, title and their complete previous object. Object keys are sorted before fingerprinting. Array order matters. Any changed source retains its own version. This file contains display edits and is not a database import.

Fresh practice, flashcards, Quick 10, diagnostics, regular tutor context and newly issued mock exams use the same reviewed questions. Question numbers, answer positions and signed exam copies stay intact. The official rules and the state-specific limits are in the four subject reviews. The plans provide practice within each course. The underlying banks still share many technical questions.

## Checks for Manus

1. Confirm the integrated revision. Run [the content checks](../../server/centralCourseReview.test.ts) and [study path checks](../../client/src/lib/usStudyPaths.test.ts) using the [test safety setup](../../docs/test-safety.md). Check the earlier PRs with the integrated code, especially [#447](https://github.com/aybello/echelon-ai-tutor/pull/447) and its collection math display repair.
2. Compare the original private destination bank and chapter versions against the reviewed source in read-only mode. Identify any missing, newer or already-corrected rows. Investigate differences before relying on the expected counts. Never replace later edits with old source to make a fingerprint match.
3. Check the Colorado Class S boundary, Iowa Grade A conditions and Missouri effective date. Start new attempts and reopen an old one. Check for a single squared diameter in collection calculations, revised vault alarm choices and matching tutor context. Verify chapter navigation, access and saved progress using the [release guide](../../docs/us-launch/RELEASE-CHECK.md).

This scope excludes the separate 500-item expansion candidates, shared standardized products, private database contents, checkout, production deployment and historical learner impact. Review those separately before changing sales claims.
