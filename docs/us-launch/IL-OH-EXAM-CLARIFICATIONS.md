# Illinois and Ohio exam guidance

The [review manifest](../../content/il-oh-exam-review-2026-12/corrections.json) narrows 15 existing practice items in seven banks. It uses the repository’s expected-value correction format. The [server helper](../../server/examFormatClarifications.ts) projects the reviewed wording in memory. Practice, flashcards, Quick 10 and newly started mocks use the helper. Stored questions and issued attempts remain unchanged.

## Evidence checked December 24, 2026

| Practice bank | Questions | What the learner should see |
| --- | --- | --- |
| Illinois public water supply | 3, 4 | A trainee chooses four sets of 25 and a crew reserves three hours for its own practice. These are hypothetical study choices. The [Illinois EPA drinking water schedule](https://epa.illinois.gov/topics/drinking-water/operator-certification/publications.html) lists 9 a.m. to 2 p.m. unless otherwise noted. It supplies no class-specific question count. |
| Illinois municipal wastewater | 5, 6 | Illinois Classes 4 through 1 each have 100 multiple-choice items and a three-hour maximum. |
| Illinois collection | 2, 3 | The separate collection examination has the same count and time limit. See the [Illinois EPA wastewater guide](https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/water-quality/wastewater-operator-certification/documents/wastewater-operator-certification-guide-11012024.pdf#page=6), pages 6 and 15–17, for both wastewater programs. |
| Ohio water supply and wastewater treatment | Supply 4, 5 and treatment 5, 6 | State the numbered class in each prompt. Classes I–III have 100 scored and 10 unscored items in 180 minutes. Each of the two Class A exams has 50 scored items, zero unscored items and 120 minutes. |
| Ohio distribution and collection | Distribution 10, 11 and collection 4, 5, 17 | In both fields, Classes I and II have 100 scored and 10 unscored items in 180 minutes. Collection item 17 distinguishes a sample guide’s incomplete statement from the full official specification. |

The [Ohio EPA examination handbook](https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/WPI-OH-Handbook%20Jan%202024%20new.pdf), page 1, lists all 12 direct exams above. That table does not cover Ohio Class IV or the separate voluntary certification route.

## Read-time integration

[Practice and flashcards](../../server/routers/quizRouter.ts) call `reviewedExamRow` while parsing the learner’s visible questions. Quick 10 selection and new mock snapshots share this parser. [Quick 10](../../server/routers/quick10Router.ts) checks the verified attempt before retrieving the same fields privately for the explanation. The client receives the usual response. An item with changed text, options, key or steps keeps its current wording.

## Verification

Run [the clarification tests](../../server/examFormatClarifications.test.ts), [practice tests](../../server/workingSetEligibility.test.ts) and [Quick 10 tests](../../server/quick10Router.test.ts) using the [test safety preload](../test-safety.md). They check all 1,750 source rows, exact matches, drift, access, practice presentation and Quick 10 answer protection. Before publication, spot-check the destination inventory. A local match cannot establish that the stored version still matches the source.
