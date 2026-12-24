# Five state programs and four shared practice banks

This December 24, 2026 AI-assisted review covered 12 independent banks. Each holds 250 questions. The review covered all 3,000 prompts, options, keyed answers, explanations and supplied working, plus all 130 chapter overviews. Recalculation from the stated data agreed with 682 numerical keys at the displayed precision. Some scenarios still required clearer assumptions.

| Practice group | Courses | Questions | Calculations | Revised questions | Revised chapters | Study plans | Worked cases |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Arkansas | 1 | 250 | 62 | 47 | 7 | 6 | 18 |
| Kansas | 2 | 500 | 120 | 147 | 20 | 10 | 30 |
| Minnesota | 3 | 750 | 164 | 199 | 32 | 13 | 43 |
| New Hampshire · voluntary NEWEA | 1 | 250 | 58 | 70 | 6 | 1 | 6 |
| Rhode Island | 1 | 250 | 62 | 69 | 8 | 4 | 12 |
| Shared WPI/ABC | 4 | 1,000 | 216 | 334 | 44 | 12 | 42 |
| Total | 12 | 3,000 | 682 | 866 | 117 | 46 | 151 |

The 866 revisions include 282 changes to keyed wording, 34 changes to other choices, 156 prompts retaining the options and 394 explanation or step updates. These totals include 110 formatting fixes and 46 existing reference corrections applied to pinned originals. A revised question can address wording, uncertainty or an unhelpful exercise. The revision count does not measure wrong answers.

## Evidence and scope

- [Minnesota and Kansas water supply and shared treatment](../../docs/us-launch/MN-KS-ABC-WATER.md)
- [Arkansas, Kansas, Minnesota and Rhode Island wastewater treatment](../../docs/us-launch/AR-KS-MN-RI-WASTEWATER.md)
- [Minnesota, NEWEA and shared collection](../../docs/us-launch/MN-NEWEA-ABC-COLLECTION.md)
- [Shared distribution and wastewater treatment](../../docs/us-launch/ABC-OPERATIONS.md)

The plans organize existing courses. Grades within a course share the same 250 questions. Scope includes selected Arkansas industrial topics and the voluntary NEWEA Grade I program. Confirm the Kansas secondary facility boundary at exactly 1,000 people with KDHE and Rhode Island Grade 1 alternatives with the Board. The review did not confirm Minnesota scheduling or equivalent exam coverage for all state programs.

## Release checks for Manus

- [Fresh reads](../../server/centralCourseReview.ts) compare the complete original prompt, ordered options, index, explanation and parsed steps. Chapters match their entire original value. Three distribution items also accept a specific earlier reviewed shape. Other edits take precedence. Signed attempts, original files, answer positions, ownership and prices stay unchanged.
- [Server checks](../../server/centralCourseReview.test.ts) verify matching, drift, catalog counts and keyed decisions. [Final display checks](../../scripts/reviewed-us-courses.test.mjs) validate calculations and choice cues. [Study checks](../../client/src/lib/usStudyPaths.test.ts) cover each chapter link and permitted state contexts. [Browser tests](../../client/src/components/USStudyPath.browser.test.ts) cover free lessons, paid chapter access and navigation.
- Compare the destination inventory and original versions before publication. Investigate exceptions separately. Check the integrated build for USD checkout, entitlements, lesson notes, tutor responses and existing saved attempts. This patch does not import questions, alter production data, change the scored mock formats or certify live readiness.

### Separate inventory check for the 250-question minimum

The earlier inventory had six short banks with additions prepared elsewhere. Verify actual counts before considering any release. A newer import may already cover the shortfall.

| Course | Earlier inventory | Prepared total | Existing package |
| --- | ---: | ---: | --- |
| Texas Class D water | 120 | 250 | [Minimum package](../us-practice-250/README.md) |
| US Class I water treatment | 200 | 250 | [Minimum package](../us-practice-250/README.md) |
| US Class I water distribution | 198 | 250 | [Minimum package](../us-practice-250/README.md) |
| Pennsylvania wastewater Part I General | 122 | 250 | [Minimum package](../us-practice-250/README.md) |
| Florida water treatment Class C | 150 | 500 | [Florida expansion](../florida-expansion-20261224.json) |
| Florida water distribution Level 3 | 150 | 500 | [Florida expansion](../florida-expansion-20261224.json) |

Compare the two Class I originals at the destination. Both proposed Pennsylvania extensions begin at question 123 and cannot be applied together. Check the separate [35 wastewater editions](../../docs/us-launch/WASTEWATER-COURSES.md) by edition. The live question count and the match between an official exam and an independent practice course are separate checks.
