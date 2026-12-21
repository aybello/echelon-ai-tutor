# Massachusetts and Maryland wastewater treatment mocks

Open the existing wastewater treatment course, choose **Mock Exam**, then select a grade. The direct route is `/us/wastewater/treatment?state=MA&tab=mock&grade=1`. Substitute the exact state and grade from this table. Omitting the grade retains the general 100-question practice form. The purchase is for the stream. Select a grade after checkout.

| State | Grade | Scored questions | Passing percentage | Minimum correct |
| --- | --- | ---: | ---: | ---: |
| MA | 1 | 50 | 66% | 33 |
| MA | 2 | 50 | 66% | 33 |
| MA | 3 | 100 | 65% | 65 |
| MA | 4 | 100 | 65% | 65 |
| MA | 5C | 100 | 65% | 65 |
| MA | 6C | 100 | 70% | 70 |
| MD | 5A | 125 | 69.5% | 87 |

The three-hour clocks are Echelon practice settings. All answers count, including blanks as incorrect. There are no separate pretest items on these practice forms.

- [NEIWPCC Massachusetts exam process](https://neiwpcc.org/wp-content/uploads/2026/11/Becoming-a-Certified-Wastewater-Operator-in-Massachusetts-2026.pdf) gives the question totals and thresholds. Massachusetts topic weights are practice choices. Grades 1–4 cover municipal treatment. Combined grades 5C and 6C also draw industrial questions. Standalone industrial exams are outside this course.
- The [Maryland MDE Class 5A study guide](https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/BWW-5A-Cert-Exam-Study-Giude.pdf) supplies 24 topic counts including 15 calculations. [COMAR 26.06.01.10C](https://dsd.maryland.gov/regulations/Pages/26.06.01.10.aspx#C) specifies the passing score. Compare the actual fraction before rounding. 86/125 falls short and 87/125 passes.

## Release checks

1. Use an entitled test account. Check all seven links through sign-in. Switch grades mid-exam and return to the first attempt. Confirm answers and original deadline are intact. Check that an invalid grade cannot issue another grade's form.
2. Verify each count and both sides of the passing boundary. Check the Maryland distribution against all 24 rows. Open review and tutor only after submission. Check a previous general practice attempt and a New York attempt.
3. Run `server/treatmentGradeMock.test.ts`, `server/wastewaterCalculations.test.ts`, `shared/treatmentGradeNavigation.test.ts` and `client/src/pages/WastewaterCourse.browser.test.ts` with the repository safety preload. Review changed questions before updating the pinned bank identities. Keep original exam practice content and keys on the server.
