# US full mock release checks

[Missouri’s 11 standardized mocks](MISSOURI-MOCKS.md) start on January 1, 2027 at midnight Central. The existing independent Missouri courses keep their own practice formats.

The first 13 changes in the exam backlog cover **eight dedicated courses and five regional selections**. The [Arizona review](#arizona-full-length-practice) adds 15 changes and checks one existing 110-question mock. The [course registry](../../shared/courseRegistry.ts) defines the paths. Use the [format rules](../../shared/usMockFormat.ts) and [signed sessions](../../server/mockExamSession.ts) to check new full attempts. Counts and targets below describe Echelon practice. The issuer notes identify the confirmed exam rules.

## Dedicated courses

These settings follow the course even when opened without a state query. Texas Class D water has one mock shared by two catalogue entries.

| State | Course and mock path | Total | Scored | Minutes | Practice target |
| --- | --- | ---: | ---: | ---: | ---: |
| WI | Wastewater General · `/us/mock/wi-wastewater-general` | 50 | 50 | 180 | 70% |
| WI | Sanitary Sewer Collection System · `/us/mock/wi-wastewater-ss-basic` | 50 | 50 | 180 | 70% |
| WI | Surface Water S · `/us/mock/wi-water-treatment` | 80 | 80 | 180 | 75% |
| WI | Distribution D · `/us/mock/wi-water-distribution` | 40 | 40 | 180 | 75% |
| FL | Distribution Level 3 · `/us/mock/fl-water-distribution-l3` | 50 | 50 | 120 | 70% |
| TX | Water A, advanced general practice · `/us/mock/tx-water-a` | 100 | 100 | 360 | 70% |
| TX | Wastewater treatment A · `/us/mock/tx-wastewater-a` | 100 | 100 | 360 | 70% |
| TX | Water D · `/us-texas-class-d-water-mock` | 60 | 60 | 180 | 70% |

- **Wisconsin.** [DNR](https://dnr.wisconsin.gov/topic/opcert/exams.html) lists separate subjects and counts. Groundwater and the other wastewater modules remain separate. The three-hour paper session may cover several exams. Keep 180 minutes as a practice setting pending computer-based timing evidence. [Waterworks study tips, item 4](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyTipsWaterworks.pdf) give 60/80 for S and 30/40 for D. The 75% rule here applies only to these two waterworks subjects.
- **Florida.** [DEP’s distribution outline](https://floridadep.gov/sites/default/files/ds-operator-exam-content-area_0.pdf) specifies 50 multiple-choice questions in two hours. The existing course covers Level 3.
- **Texas.** [TCEQ’s computer testing table](https://www.tceq.texas.gov/licensing/exams/cbt_occ_lic.html) gives six hours for both Class A exams and the standard three hours for Class D water. Only timers change. The table does not verify question counts, including the 60 used in water D.

## Regional selections

Use the full query shown. These exceptions depend on both the course and the selected state.

| Selection and mock URL | Total | Scored | Minutes | Practice target |
| --- | ---: | ---: | ---: | ---: |
| SD Water treatment I · `/us-class1-water-mock?country=US&state=SD` | 110 | 100 | 180 | 70% |
| SD Water distribution I · `/us-class1-water-dist-mock?country=US&state=SD` | 110 | 100 | 180 | 70% |
| SC Water treatment A · `/wpi-class4-water-mock?country=US&state=SC` | 100 | 100 | 240 | 70% |
| SC Water distribution A · `/wpi-class4-water-dist-mock?country=US&state=SC` | 100 | 100 | 240 | 70% |
| SC Biological wastewater A · `/wpi-class4-wastewater-mock?country=US&state=SC` | 110 | 100 | 240 | 70% |

- **South Dakota.** [DANR, sections 6 and 19](https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf) describes 100 scored questions, ten unidentified experimental questions and a 70% pass mark. The three-hour session may cover several exams. Small Water Treatment System and Stabilization Pond have 50 questions each. This change covers standard Class I drinking water only.
- **South Carolina.** The [Board](https://llr.sc.gov/env/examinfo.aspx) and its [exam guide](https://llr.sc.gov/env/PDF_Files/2018_AllAboutExams.pdf) agree on four hours for these Class A exams. Only the timer changes. Treatment IV retains ten unscored questions. Voluntary WEASC collection remains separate. Confirm Class B timing and grade mapping before extending the rule.

## Arizona full-length practice

[GateWay Community College](https://sites.google.com/gatewaycc.edu/adeq-water-operator-cert/home/about-the-exam), an ADEQ exam proctor, lists **up to 110 questions** in three hours for all four streams and grades. Only 100 count toward the exam score. Echelon uses the maximum length for pacing practice. Each full mock has 110 questions in 180 minutes, with ten unscored questions mixed in and identified only in review. The 70% practice target uses the 100 scored questions.

Append `?country=US&state=AZ` to every path below. The eight drinking water selections and seven [wastewater selections](ARIZONA-WASTEWATER.md) gain ten questions each. Wastewater treatment IV already uses 110.

| Stream | Grade I | Grade II | Grade III | Grade IV |
| --- | --- | --- | --- | --- |
| Water treatment | `/us-class1-water-mock` | `/wpi-class2-water-mock` | `/wpi-class3-water-mock` | `/wpi-class4-water-mock` |
| Water distribution | `/us-class1-water-dist-mock` | `/wpi-class2-water-dist-mock` | `/wpi-class3-water-dist-mock` | `/wpi-class4-water-dist-mock` |
| Wastewater treatment | `/wpi-class1-wastewater-mock` | `/wpi-class2-wastewater-mock` | `/wpi-class3-wastewater-mock` | `/wpi-class4-wastewater-mock` |
| Wastewater collection | `/wpi-class1-water-coll-mock` | `/wpi-class2-water-coll-mock` | `/wpi-class3-water-coll-mock` | `/wpi-class4-water-coll-mock` |

## Verify the release candidate

1. Open each route with an entitled test learner. Check the start screen, distinct questions, timer, resume and final score against the tables. Confirm the state survives sign-in. Open the same shared courses without the regional selection to check the original format.
2. Compare the shared Class IV mocks in Arizona and South Carolina. Confirm 180 minutes for Arizona and 240 for South Carolina’s three state Class A selections. Check that switching states keeps each attempt separate.
3. On each 110-question form, confirm the ten unscored questions are mixed in, identified only in review and excluded from the denominator. A score of 70/100 meets the target even if all ten unscored answers are wrong.
4. For Wisconsin waterworks, verify 59/80 and 29/40 fall short while 60/80 and 30/40 meet the target. Previously issued 100-question waterworks attempts retain 70%. Verify a resumed attempt keeps its original deadline and scoring even after the URL changes.

## Municipal wastewater treatment forms

Select a class in Mock Exam, or open the short form directly. The same links without the grade select the existing 100-question, three-hour practice exam. All questions on these four forms count toward the score.

| State | Full-length classes | Short form | Questions | Time | Practice target |
| --- | --- | --- | ---: | ---: | ---: |
| Florida | A, B and C | [D](/us/mock/fl-wastewater-treatment?country=US&state=FL&grade=D) | 50 | 2 hours | 35/50 |
| Indiana | I through IV | [I-SP](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=I-SP) | 50 | 3 hours | 35/50 |

- The [Florida DEP outline](https://floridadep.gov/sites/default/files/operator-exam-content-area_1.pdf) gives the lengths, times and subject areas. The 70% target and topic counts are practice settings. Package plant skills are covered through aeration, clarification, controls and disinfection.
- [Indiana IDEM](https://www.in.gov/idem/cleanwater/wastewater-compliance/wastewater-operator-certification-and-continuing-education/wastewater-certification-information) specifies the lengths, time and 70% threshold. The [I-SP study guide](https://www.in.gov/dA/3b4ed79861/wastewater_cert_study_guide_isp.pdf?language_id=1) informs the stabilization pond mix. The industrial A-SO credential is outside this municipal course.
- Before release, check the approved bank against the versioned question selections in `server/municipalGradePool.ts`. A full match gives 65 Florida and 63 Indiana candidates. Confirm that both short forms can draw from every topic in the deployment database. A shortage blocks the form. Review changed questions before updating their fingerprints.

## Before adding another jurisdiction

1. List each credential, grade, stream and effective date from the issuing authority. Map each one to its actual course link and question bank. Record unsupported grades and future transitions explicitly.
2. Record total questions, unscored questions, time, exact passing rule and any subject quotas with a source. Identify practice assumptions in the same entry. A shared course can require several different formats.
3. Test the expected numbers independently of the implementation. Exercise the last failing score, first passing score, insufficient inventory and wrong-grade requests. Check that the server binds the form and deadline to the attempt.
4. Test the learner path through sign-in, mobile selection, resume, grade changes and review. Preserve old attempts and verify what learners see when there is no grade in the link. Confirm the deployed bank and routes again before announcing availability.
