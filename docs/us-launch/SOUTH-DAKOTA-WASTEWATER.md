# South Dakota wastewater practice exams

Open **Mock Exam** inside the [treatment](../../client/src/pages/WastewaterCourse.tsx) or collection course. The same individual pass still covers all grades in its stream. Choose a grade after checkout or practice across all classes.

| Route on the US site | Grade query | Questions | Scored | Minimum correct |
| --- | --- | ---: | ---: | ---: |
| `/us/wastewater/treatment?state=SD&tab=mock` | `&grade=I`, `II`, `III`, `IV` or `all` | 110 | 100 | 70 |
| `/us/wastewater/collection?state=SD&tab=mock` | `&grade=I`, `II`, `III`, `IV` or `all` | 110 | 100 | 70 |
| `/us/wastewater/treatment?state=SD&tab=mock` | `&grade=SP` only | 50 | 50 | 35 |
| Either stream | `&grade=general` | 100 | 100 | 70 |

Each attempt has a three-hour practice clock. The official three hours cover the whole exam session, even for candidates taking multiple exams. The 110-item forms mix in ten unscored questions. The exam reveals which questions were unscored only after submission. The separate Class I Small Wastewater System / Stabilization Pond practice exam uses only pond questions.

Without a grade, the two routes offer the full mixed-class form. A saved original 100-question attempt or receipt in the same tab retains the general form on return. Choose **All classes** to start full practice separately. Changing a class never pauses an existing timer. The sign-in return path keeps a valid grade. A link cannot confer access to the other stream.

## Evidence checked December 21, 2026

- The [South Dakota DANR certification page](https://danr.sd.gov/OfficeOfWater/OperatorCert/default.aspx) distinguishes basic treatment preparation from the separate pond class. Its [application](https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCertExamApp.pdf) lists treatment, collection and Small WW System / Stabilization Pond separately.
- The linked [certification summary](https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf), revised June 2, 2022, lists Classes I–IV in question 5. Question 6 gives the 70% passing mark, 110 with ten hidden experimental items, and a 50-question stabilization pond exception. Question 7 gives the three-hour session.
- Question 18 describes the general Class I treatment exam as 100 questions in a comparison with ponds. It does not explain whether that number includes trial items. The Class I treatment form follows the explicit scoring rule in question 6. Check the exam notice with DANR before claiming an exact match. The all-scored 100-question practice option remains available.
- The [Minnesota Pollution Control Agency pond manual](https://www.pca.state.mn.us/sites/default/files/wq-wwtp8-22.pdf) supports general operating principles. Follow South Dakota requirements and the site's own permit for compliance decisions.

## Practice scope and release checks

The [grade profiles](../../shared/sdWastewaterMock.ts) give Echelon practice topic counts. ABC provision alone does not establish an exact WPI class or edition. Standard practice uses 100 existing technical reserve items and 40 supplemental items in each stream before grade filtering. The upper classes emphasize more complex decisions. All trial items come from the same eligible pool. The pond reserve has 65 separate questions across five topics. Keep these questions private. No new database import, product or price is required.

1. Run the signed service, calculations, content, navigation and wastewater browser tests with the repository safety preload. Review the new item content with an operator. Recheck reserve order and version before changing items used in signed attempts.
2. On the release candidate, use separate synthetic treatment and collection learners. Test sign-in, mobile grade selection, resume, switching, submission, review, tutor and loss of access. Reopen a pre-release general attempt. Verify a pond link cannot issue an exam under collection.
3. Verify that 69 scored answers plus ten correct trial answers fall short, while 70 scored answers with all ten trial items blank pass. For the pond exam, confirm that 34 falls short and 35 passes. The signed receipt must reproduce the same breakdown and trial labels.
