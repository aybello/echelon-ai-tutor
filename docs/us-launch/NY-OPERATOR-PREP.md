# New York operator exam preparation

Reviewed December 20, 2026. New York is the first state in the grade-by-grade review of independent practice. The free lessons run in the US course finder. A grade selects content within a stream. It never changes the product purchased, grants access, awards a credential or establishes equivalence to a state exam.

## Grade practice candidate

The [grade inventory](../../content/ny-grade-practice/inventory.json) has **19 sets of 1,000 questions**. There are 19,000 placements, 13,878 distinct prompts after normalizing numbers and punctuation, and 2,570 worked calculation placements. Students will encounter some of the same fundamentals at different levels. Every set has 1,000 unique normalized prompts. Grade C has two study paths for a single credential. The existing technical chapters and protected exam forms remain available separately.

| Practice | Paths | Selection and review |
| --- | ---: | --- |
| Wastewater treatment 1–4 | 4 | [Non-activated sludge](NY-1000-NONACTIVATED.md) |
| Wastewater treatment 1A–4A | 4 | [Activated sludge](NY-1000-ACTIVATED.md) |
| Voluntary wastewater collection 1–4 | 4 | [Collection](NY-1000-COLLECTION.md) |
| Drinking water treatment C, IIB, IB, IIA, IA | 5 | [Treatment](NY-1000-TREATMENT.md) |
| Drinking water distribution C, D | 2 | [Distribution](NY-1000-DISTRIBUTION.md) |

The December 26 candidate `ny-a2d9b9d991aaad7c` revises ten source questions in 14 placements. Three revisions distinguish air stripping performance from gas transfer, measure digester gas yield relative to feed and clarify lockout release. Seven revisions cover permit-space safety in ten placements. They distinguish the oxygen thresholds from permission to enter, specify which monitoring technology can understate a combustible hazard, and tie ventilation to the applicable entry plan. See [OSHA 29 CFR 1910.146](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146) and [Appendix B](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146AppB). The [NY concept revisions](../../server/nyGrade/conceptRevisions.ts) apply after spelling and distractor checks. Answer positions and topic assignments stay the same. The previous release setting will not open this new package. Coordinate the matching private build and approved setting before cutover.

The December 22 candidate `ny-93ea1a67630a4f07` supersedes `ny-940dcdf3042abed1`. It includes the New York drinking water clarifications where selected. The [wastewater edits](../../content/ny-grade-practice/wastewater-distractors.json) revise one distractor each for 299 source questions across 391 placements. Eight source prompts also clarify operating conditions, wording or jurisdiction. New York discharge reporting now refers to SPDES. All 19,000 answer texts at the keyed position, key positions and module assignments are unchanged from the previous candidate.

These edits apply only to the private grade package. The assembler checks each source digest before editing. Compilation and offline release verification flag any conceptual wastewater question whose longest choice exceeds the next longest by 20 characters or more, regardless of which choice is correct. This check catches a visible clue. It cannot establish whether every distractor is credible. To roll back, disable grade practice and restore the previous server with its matching private package. Only enable an independently reviewed revision.

These sets draw from existing Echelon material. The automated checks cover the answer fields, arithmetic, selection rules, duplicate prompts and separation from reserved wastewater forms. Independent technical review is still outstanding. The wastewater practice topics follow the reference study proportions. Drinking water practice uses editorial study categories. Neither establishes the actual state exam distribution.

The course finder opens the standard quiz at `/us/courses?state=NY&stream=wastewater-treatment&grade=3A&practice=sample`. Replace `sample` with `plan`, `case` or `equipment` for study pages. Use `course` for the protected practice set. Verified reviewers can inspect the candidate before release. The data service rechecks the existing stream pass and identity on each learner request. A page has up to 20 prompts. Feedback and the tutor require a valid signed reference. Practice marks and bookmarks stay in the learner’s browser, scoped by identity, grade and content version. They do not count toward dashboard performance or credentials.

### Review and deployment

1. Keep `NY_GRADE_PRACTICE_RELEASE` unset during review. Compare the [indexed sources](../../scripts/ny-grade/) and projected corrections with the release being reviewed. After intentional source changes, regenerate the affected indexes with their Python scripts and run `pnpm exec tsx scripts/ny-grade/compile.ts --refresh`. Review changes to the inventory and run the grade integrity, access, browser and correction tests with [test safety](../test-safety.md).
2. Build and deploy the matching server and its private `dist/ny-grade-practice` directory together. Only `dist/public` belongs on the public asset host. Check the production build against the [inventory](../../content/ny-grade-practice/inventory.json). A missing file or checksum mismatch blocks that bank.
3. After content sign-off and the checks below, verify each stream, a wrong pass, revocation, an expired pass and account switching in a test deployment. Enabling the reviewed revision requires setting `NY_GRADE_PRACTICE_RELEASE` to the exact inventory revision in the target environment. Clearing it disables the grade banks for learners. It neither publishes a product nor changes any orders, prices or existing database rows.

## Existing chapter practice and timed exams

| Selection | Free study plan | Practice after access verification | Reference |
| --- | --- | --- | --- |
| Wastewater treatment 1–4 | 5 topics per grade | 434 technical prompts, including 114 calculations. Each timed form draws 100 from 180 eligible reserved items. | [Non-activated sludge](NY-NONACTIVATED-PREP.md) |
| Wastewater treatment 1A–4A | 4 topics per grade | 494 technical prompts, including 130 calculations. Grades 1A–3A draw 110 questions and Grade 4A draws 100 from a reserve of 188. | [Activated sludge](NY-ACTIVATED-PREP.md) |
| Voluntary wastewater collection 1–4 | 5 topics per grade | 494 technical prompts, including 105 calculations. Each timed form draws 110 from 157 eligible reserved items. | [NYWEA collection](NY-COLLECTION-PREP.md) |
| Drinking water treatment C, IIB, IB, IIA, IA | 4 topics per grade | Existing stream-wide practice bank, 500 questions in the current local projection | [Treatment](NY-WATER-TREATMENT-PREP.md) |
| Drinking water distribution C, D | 4 topics per grade | Existing stream-wide practice bank, 500 questions in the current local projection | [Distribution](NY-DISTRIBUTION-PREP.md) |

Each of the 19 paths includes a worked case, an interactive diagram or water calculation, and 12 original questions. Grade C has two study paths for the same credential. On completion, learners see their topic scores, a suggested review topic if they missed questions and a retry covering just their mistakes. The suggestion uses the missed fraction and, for wastewater, the linked outline weights. The suggestion helps learners choose their next topic. It cannot predict whether they will pass.

## Using the drinking water plans

Open the quiz from a grade plan and expand **Practice options**. A verified pass can select the [suggested technical chapters](../../client/src/components/NYWaterFocus.tsx) for that grade. These shortcuts use the ordinary course filter. They appear only for chapters the course actually returns. The free preview keeps its existing fixed sample. The suggestions exclude every chapter containing a pending question correction in the local release inputs. The full course still needs the correction and review steps below.

## Why the wastewater forms differ

Each grade mock gives learners three hours. The practice target is 70 correct answers out of 100 scored questions. Treatment Grades 1A, 2A and 3A and all four collection grades have 110 questions. Ten additional questions appear in random positions and are identified as unscored only in the submitted review. All 100 questions count in treatment Grades 1, 2, 3, 4 and 4A. See the [format and sources](NY-BANK-COVERAGE.md#timed-mock-format).

For example, select Grade 3A at `/us/courses?state=NY&stream=wastewater-treatment&grade=3A#free-study`. Its scored portion assigns 30 questions to equipment, 40 to process control, 15 to lab work and 15 to safety and administration. Fourteen of the 100 scored questions involve calculation. Grade 3 separates maintenance and operation, assigns 30 to process control and includes 15 calculations. NYWEA links different study resources for the A and non-A grades. Check the entire grade on the approval.

The shared practice and mock engines retain the normal interface, explanations, grading, tutor access and review. Within a verified pass, select a grade to focus practice by topic or calculations. Browse chapters to include the local credential material. An attempt in one grade keeps its own clock, selections and receipt when a learner switches grades. After submission, the review links the topic with the most missed questions to the separate practice pool. The submitted review remains available. Ordinary study progress remains shared across the edition. The general mock remains available.

The [bank review](NY-BANK-COVERAGE.md) gives the source mapping and shortages by topic. The grade pools share items across levels. Count 374 distinct reserved prompts across the 12 forms, including 174 new questions. Do not add overlapping pools when reporting unique prompts. The selector checks topic and calculation counts separately, with a small difficulty preference by level. The 2022 treatment references provide math totals only. Echelon chooses their within-topic split. Echelon’s practice results cannot predict an official score. The current exam notice governs the actual sitting.

## Verification and release

1. Open each stream at `/us/courses?state=NY&stream=...` on desktop and mobile. Try the worked case, equipment, quiz, topic review and retry. Verify that the two C links switch streams. Confirm that the 3A suffix cannot select a collection plan. Public lessons work with wastewater sales disabled.
2. With a test treatment pass open `/us/wastewater/treatment?state=NY&tab=practice&grade=3A`. Try calculations, confirm an answer and check tutor feedback. Open the mock, start a form and switch to Grade 3. Switch back, resume and submit. Confirm that 3A presents 110 questions and reveals the ten unscored items only in review. Check that the 100 scored items match the four topic totals above. Confirm that Grades 3 and 4A each present and score 100 questions. Verify that a collection pass alone cannot open treatment. Check 110 questions, ten unscored and a denominator of 100 at `/us/wastewater/collection?state=NY&tab=mock&grade=3`.
3. Before any change to reserved prompt order, keys, content or the grade rules, review [the mapping](../../server/wastewaterCourses/nyDomains.ts), [selection](../../server/wastewaterCourses/nyMock.ts) and [signed-form regression](../../server/nyExamPrep.test.ts). Bump the grade version to retire incompatible attempts. Keep the public application bundle free of paid question content.
4. Obtain qualified technical review and use the [existing wastewater release checks](WASTEWATER-COURSES.md#release-and-rollback-for-manus) for inventory, test checkout, receipt and verified access. Confirm the deployed commit before promotion. The separate unreviewed 500-question treatment draft stays outside these courses.
5. Resolve the [drinking water bank findings](NY-WATER-BANK-REVIEW.md) before promoting those banks. The proposed 32 question and 11 note edits are isolated, version-checked candidates. They have not changed any learner record or live course. Review the corrected content and compare with live rows using the existing read-only dry runs before any separately authorized application. Grade-specific drinking water mock weights remain unverified.
