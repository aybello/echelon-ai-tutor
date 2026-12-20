# New York operator exam preparation

Reviewed December 20, 2026. New York is the first state in the grade-by-grade review of independent practice. The free lessons run in the US course finder. A grade selects content within a stream. It never changes the product purchased, grants access, awards a credential or establishes equivalence to a state exam.

## What an operator can study

| Selection | Free study plan | Practice after access verification | Reference |
| --- | --- | --- | --- |
| Wastewater treatment 1–4 | 5 topics per grade | 140 technical prompts, including 42 calculations. Each timed form draws 100 from 180 eligible reserved items. | [Non-activated sludge](NY-NONACTIVATED-PREP.md) |
| Wastewater treatment 1A–4A | 4 topics per grade | 150 technical prompts, including 46 calculations. Each timed form draws 100 from 188 eligible reserved items. | [Activated sludge](NY-ACTIVATED-PREP.md) |
| Voluntary wastewater collection 1–4 | 5 topics per grade | 150 technical prompts, including 47 calculations. Each timed form draws 100 from 157 eligible reserved items. | [NYWEA collection](NY-COLLECTION-PREP.md) |
| Drinking water treatment C, IIB, IB, IIA, IA | 4 topics per grade | Existing stream-wide practice bank, 250 questions in the local release input | [Treatment](NY-WATER-TREATMENT-PREP.md) |
| Drinking water distribution C, D | 4 topics per grade | Existing stream-wide practice bank, 250 questions in the local release input | [Distribution](NY-DISTRIBUTION-PREP.md) |

Each of the 19 paths includes a worked case, an interactive diagram or water calculation, and 12 original questions. Grade C has two study paths for the same credential. On completion, learners see their topic scores, a suggested review topic if they missed questions and a retry covering just their mistakes. The suggestion uses the missed fraction and, for wastewater, the linked outline weights. The suggestion helps learners choose their next topic. It cannot predict whether they will pass.

## Using the drinking water plans

Open the quiz from a grade plan and expand **Practice options**. A verified pass can select the [suggested technical chapters](../../client/src/components/NYWaterFocus.tsx) for that grade. These shortcuts use the ordinary course filter. They appear only for chapters the course actually returns. The free preview keeps its existing fixed sample. The suggestions exclude every chapter containing a pending question correction in the local release inputs. The full course still needs the correction and review steps below.

## Why the wastewater forms differ

For example, select Grade 3A at `/us/courses?state=NY&stream=wastewater-treatment&grade=3A#free-study`. Its reference assigns 30 questions to equipment, 40 to process control, 15 to lab work and 15 to safety and administration. Fourteen of the 100 involve calculation. Grade 3 separates maintenance and operation, assigns 30 to process control and includes 15 calculations. NYWEA links different study resources for the A and non-A grades. Check the entire grade on the approval.

The shared practice and mock engines retain the normal interface, explanations, grading, tutor access and review. Within a verified pass, select a grade to focus practice by topic or calculations. Browse chapters to include the local credential material. An attempt in one grade keeps its own clock, selections and receipt when a learner switches grades. After submission, the review links the topic with the most missed questions to the separate practice pool. The submitted review remains available. Ordinary study progress remains shared across the edition. The general mock remains available.

The [bank review](NY-BANK-COVERAGE.md) gives the source mapping and shortages by topic. The grade pools share items across levels. Count 374 distinct reserved prompts across the 12 forms, including 174 new questions. Never add overlapping pools or present these as 1,200 unique questions. The selector checks topic and calculation counts separately, with a small difficulty preference by level. The 2022 treatment references provide math totals only. Echelon chooses their within-topic split. Timers, practice scores and difficulty choices are Echelon settings. Current evidence does not establish the state's exact delivered form, unscored items or cognitive weights.

## Verification and release

1. Open each stream at `/us/courses?state=NY&stream=...` on desktop and mobile. Try the worked case, equipment, quiz, topic review and retry. Verify that the two C links switch streams. Confirm that the 3A suffix cannot select a collection plan. Public lessons work with wastewater sales disabled.
2. With a test treatment pass open `/us/wastewater/treatment?state=NY&tab=practice&grade=3A`. Try calculations, confirm an answer and check tutor feedback. Open the mock, start a form and switch to Grade 3. Switch back, resume and submit. Confirm 100 questions and the four topic totals above. Verify that a collection pass alone cannot open treatment. Check the corresponding collection flow at `/us/wastewater/collection?state=NY&tab=mock&grade=3`.
3. Before any change to reserved prompt order, keys, content or the grade rules, review [the mapping](../../server/wastewaterCourses/nyDomains.ts), [selection](../../server/wastewaterCourses/nyMock.ts) and [signed-form regression](../../server/nyExamPrep.test.ts). Bump the grade version to retire incompatible attempts. Keep the public application bundle free of paid question content.
4. Obtain qualified technical review and use the [existing wastewater release checks](WASTEWATER-COURSES.md#release-and-rollback-for-manus) for inventory, test checkout, receipt and verified access. Confirm the deployed commit before promotion. The separate unreviewed 500-question treatment draft stays outside these courses.
5. Resolve the [drinking water bank findings](NY-WATER-BANK-REVIEW.md) before promoting those banks. The proposed 32 question and 11 note edits are isolated, version-checked candidates. They have not changed any learner record or live course. Review the corrected content and compare with live rows using the existing read-only dry runs before any separately authorized application. Grade-specific drinking water mock weights remain unverified.
