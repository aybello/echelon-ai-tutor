# Pennsylvania timed practice

Checked December 21, 2026. DEP's [exam schedule](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/certification-exam-schedule) allows up to eight exams in one four-hour sitting. Individual time estimates are pacing suggestions. [Exam information](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/certification-exam-schedule/exam-information) distinguishes Part I from technology exams and describes the standalone Class E and E4 pathways.

DEP's [preparation page](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/initial-certification/preparing-for-the-exams) links to the [Operator Certification Program Handbook](https://www.pa.gov/content/dam/copapwp-pagov/en/dep/documents/business/water/bureausafedrinkingwater/operatorcertification/operators/documents/391-2300-001.pdf) (391-2300-001, 2013). These practice lengths and minimum numbers correct follow Appendix A. Confirm current requirements and permitted combinations with the exam provider.

| Existing course | Practice test | Questions | Minimum correct | Printed page |
| --- | --- | ---: | ---: | ---: |
| pa-water-treatment | Drinking water Part I general | 34 | 20 | 52 |
| pa-water-treatment | Conventional filtration, Subclass 1 | 53 | 31 | 59 |
| pa-class-e-water-distribution | Class E distribution | 49 | 30 | 54 |
| pa-wastewater-treatment-part1-general | Wastewater Part I general | 82 | 54 | 86 |
| pa-wastewater-collection-e4 | Wastewater collection E4 | 78 | 50 | 88 |

## Scope

- The four existing passes cover these five tests. Users can select either or both drinking water treatment tests, then combine tests covered by their other passes. At least one test must belong to the course they opened. Wastewater Part I alone does not cover the treatment technology exams.
- Each test receives its own raw score. Skipped items count as incorrect. No combined pass or assumed pilot items. Topic counts in `server/pennsylvaniaSessionPool.ts` are Echelon practice allocations. Insufficient eligible inventory in any required topic blocks the affected form.
- Thirty original safety and certification questions supplement the course banks. A full five-test sitting draws 20 of them and 276 reviewed bank questions. Results and review include all 296. Only bank questions enter question-attempt history. Multi-test results omit individual elapsed time because the tests share a clock.
- A signed receipt binds the original deadline, learner, course, ordered forms and content revisions. Resume and submission recheck access and current question visibility. The tab stores the receipt, answers, flags, position and submission state. Refreshing cannot reset the clock. Repeating a successful submission with identical answers returns the saved outcome. The standard submission grace period is for transit.
- The existing 100-question independent practice option remains available from setup for earlier attempts. No new checkout products or course grants.

## Wastewater technology study

Checked December 24, 2026. [25 Pa. Code § 302.702](https://www.pacodeandbulletin.gov/display/pacode?file=/secure/pacode/data/025/chapter302/s302.702.html&d=reduce) distinguishes the general and technology examinations. [§ 302.902](https://www.pacodeandbulletin.gov/display/pacode?file=/secure/pacode/data/025/chapter302/s302.902.html&d=reduce) and [DEP definitions](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/initial-certification/definitions-of-classes-and-subclasses) identify the three treatment technologies. The [DEP study recommendations](https://files.dep.state.pa.us/Water/BSDW/OperatorCertification/Training%20Advice%20for%20WW%20Part%202_2024.pdf) and [workbook index](https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/operator-certification-training/department-training-modules) provide topic references.

Open the free reading pages through the Part I quiz options or the wastewater mock setup. The practice route `/us/practice/pa-wastewater-treatment-part1-general?country=US&state=PA` accepts these additional parameters.

| Query parameter | Treatment subclass | Worked calculation |
| --- | --- | --- |
| `&technology=activated-sludge` | 1 · Activated sludge | Sludge volume index |
| `&technology=fixed-film` | 2 · Fixed film | Trickling filter hydraulic loading |
| `&technology=ponds` | 3 · Treatment ponds and lagoons | Nominal detention time |

Each page includes four original, ungraded cases. These guides do not issue exams, supply paid bank items, change pass boundaries or predict readiness for a technology exam. The timed treatment form still covers Part I only. Collection E4 remains separate.

## Release checks

1. Run `server/pennsylvaniaSession.test.ts`, `client/src/components/PennsylvaniaTechnologyStudy.test.ts`, `client/src/components/PennsylvaniaSession.browser.test.ts` and `client/src/pages/UsBankStudyRoute.activation.test.ts` using the repository's safe test setup. These use local course files and synthetic identities.
2. In staging, open `/us/mock/<course>?country=US&state=PA` for each key in the table. Confirm the current reviewed banks meet each topic quota. Verify an unrelated pass cannot see or start the tests and a water treatment pass offers exactly the two water treatment tests.
3. With an authorized multi-course test account, select all five, flag items, switch tests, refresh the same tab and confirm the shared deadline. Submit and verify five separate results, review feedback and no duplicate writes after a retry. Check the independent practice option and return to course study.
