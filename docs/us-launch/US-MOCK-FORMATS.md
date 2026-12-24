# US full mock release checks

[Missouri’s 11 standardized mocks](MISSOURI-MOCKS.md) start on January 1, 2027 at midnight Central. The existing independent Missouri courses keep their own practice formats.

The first 13 changes in the exam backlog cover **eight dedicated courses and five regional selections**. The [Arizona review](#arizona-full-length-practice) adds 15 changes and checks one existing 110-question mock. The [course registry](../../shared/courseRegistry.ts) defines the paths. Use the [format rules](../../shared/usMockFormat.ts) and [signed sessions](../../server/mockExamSession.ts) to check new full attempts. Counts and targets below describe Echelon practice. The issuer notes identify the confirmed exam rules.

## Dedicated courses

These settings follow the course even when opened without a state query. Texas Class D water has one mock shared by two catalogue entries.

| State | Course and mock path | Total | Scored | Minutes | Practice target |
| --- | --- | ---: | ---: | ---: | ---: |
| WI | Wastewater General · `/us/mock/wi-wastewater-general` | 50 | 50 | 180 | 75% |
| WI | Sanitary Sewer Collection System · `/us/mock/wi-wastewater-ss-basic` | 50 | 50 | 180 | 75% |
| WI | Surface Water S · `/us/mock/wi-water-treatment` | 80 | 80 | 180 | 75% |
| WI | Distribution D · `/us/mock/wi-water-distribution` | 40 | 40 | 180 | 75% |
| FL | Distribution Level 3 · `/us/mock/fl-water-distribution-l3` | 50 | 50 | 120 | 70% |
| TX | Water A, advanced general practice · `/us/mock/tx-water-a` | 100 | 100 | 360 | 70% |
| TX | Wastewater treatment A · `/us/mock/tx-wastewater-a` | 100 | 100 | 360 | 70% |
| TX | Water D · `/us-texas-class-d-water-mock` | 60 | 60 | 180 | 70% |

- **Wisconsin.** [NR 114.54(1)](https://docs.legis.wisconsin.gov/code/admin_code/nr/100/114/iv/54) specifies 75% for each wastewater exam. With equal weighting, 38 of 50 meets the target. Existing 50-question drafts keep their original 70% threshold. [DNR](https://dnr.wisconsin.gov/topic/opcert/exams.html) lists separate subjects and counts. Groundwater and the other wastewater modules remain separate. The three-hour paper session may cover several exams. Keep 180 minutes as a practice setting pending computer-based timing evidence. [Waterworks study tips, item 4](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyTipsWaterworks.pdf) give 60/80 for S and 30/40 for D.
- **Florida.** [DEP’s distribution outline](https://floridadep.gov/sites/default/files/ds-operator-exam-content-area_0.pdf) specifies 50 multiple-choice questions in two hours. The existing course covers Level 3.
- **Texas.** [TCEQ’s computer testing table](https://www.tceq.texas.gov/licensing/exams/cbt_occ_lic.html) gives six hours for both Class A exams and the standard three hours for Class D water. Only timers change. The table does not verify question counts, including the 60 used in water D.

## Regional selections

Use the full query shown. These exceptions depend on both the course and the selected state.

| Selection and mock URL | Total | Scored | Minutes | Practice target |
| --- | ---: | ---: | ---: | ---: |
| SD Water treatment I · `/us-class1-water-mock?country=US&state=SD` | 110 | 100 | 180 | 70% |
| SD Water distribution I · `/us-class1-water-dist-mock?country=US&state=SD` | 110 | 100 | 180 | 70% |
| HI Water treatment 1 · `/us-class1-water-mock?country=US&state=HI` | 110 | 100 | 180 | 70% |
| HI Water distribution 1 · `/us-class1-water-dist-mock?country=US&state=HI` | 110 | 100 | 180 | 70% |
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

Select a class in Mock Exam, or open the short form directly. The same links without the grade select the existing 100-question, three-hour practice exam. All questions on these forms count toward the score.

| State | Full-length classes | Short form | Questions | Time | Practice target |
| --- | --- | --- | ---: | ---: | ---: |
| Florida | A, B and C | [D](/us/mock/fl-wastewater-treatment?country=US&state=FL&grade=D) | 50 | 2 hours | 35/50 |
| Indiana | I through IV | [I-SP](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=I-SP) | 50 | 3 hours | 35/50 |

- The [Florida DEP outline](https://floridadep.gov/sites/default/files/operator-exam-content-area_1.pdf) gives the lengths, times and subject areas. The 70% target and topic counts are practice settings. Package plant skills are covered through aeration, clarification, controls and disinfection.
- [Indiana IDEM](https://www.in.gov/idem/cleanwater/wastewater-compliance/wastewater-operator-certification-and-continuing-education/wastewater-certification-information) specifies the lengths, time and 70% threshold. The [I-SP study guide](https://www.in.gov/dA/3b4ed79861/wastewater_cert_study_guide_isp.pdf?language_id=1) informs the stabilization pond mix. The industrial A-SO credential is outside this municipal course. [The four Indiana class selections](IN-STUDY-PATHS.md#how-the-practice-exams-use-the-guides) each use 100 questions in three hours with a 70/100 target. Their topics follow IDEM’s approximate percentages.
- Before release, check the approved bank against the versioned question selections in `server/municipalGradePool.ts`. A full match gives 65 Florida and 63 Indiana candidates. Confirm that both short forms can draw from every topic in the deployment database. A shortage blocks the form. Review changed questions before updating their fingerprints.

## Michigan, North Carolina, Hawaii and Pennsylvania

Checked December 21, 2026. Select a grade inside Mock Exam. The Michigan and North Carolina links without a grade still open the existing 100-question practice option. The grade changes neither the course pass nor its price.

| Course and grade | Total | Time | Target |
| --- | ---: | --- | --- |
| Michigan municipal wastewater [A](/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=A) or [B](/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=B) | 14 + 18 written | 150 + 300 min | 70 of 100 points |
| Michigan municipal wastewater [C](/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=C) or [D](/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=D) | 75 | 300 min | 70 of 100 points |
| North Carolina [A-Surface](/us/mock/nc-water-treatment?country=US&state=NC&grade=A-Surface) or [A-Well](/us/mock/nc-water-treatment?country=US&state=NC&grade=A-Well) | 70 including 15 calculations | 180 min | 49 correct |
| North Carolina B-Surface, C-Surface, B-Well, C-Well or [D-Well](/us/mock/nc-water-treatment?country=US&state=NC&grade=D-Well) | 45 including 10 calculations | 180 min | 32 correct |

### Michigan

The [EGLE Class A](https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-A-study-guide.pdf) and [Class B](https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-B-study-guide.pdf) guides give the times and point weights. Each grade has one fixed original practice set across two separately timed parts worth 40 and 60 points. The prompt counts and marking criteria are Echelon's. Model answers and self-marking checklists unlock after submission. Drafts and self-assessed marks stay in the learner's tab and do not enter scored exam history. A late review is marked as overtime.

The [C and D guide](https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-C-and-D-study-guide.pdf) gives 50 one-point and 25 two-point items. The signed position fixes the value. The [Michigan rules, R 299.2923(1)](https://ars.apps.lara.state.mi.us/AdminCode/DownloadAdminCodeFile?FileName=R%20299.2901%20to%20R%20299.2974.pdf) give the passing mark. A score of 70 points can be achieved with fewer than 70 correct responses.

### North Carolina

The [DEQ exam page](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-exams) links the [well and surface outlines](https://www.deq.nc.gov/water-quality/operator-certification-files/dw-files/needs-knows-2021-well-and-surfacepdf/download?attachment). Use the grade's topic and calculation counts. The 70% target is a practice setting. There is no D-Surface choice.

### Hawaii

The [DOH exam FAQ, questions 4–5](https://health.hawaii.gov/sdwb/files/2026/08/Exam-FAQs.pdf) gives 110 questions and three hours. [HAR §11-25-7(a)](https://health.hawaii.gov/opppd/files/2018/08/11-25-003.pdf) requires 70%. Echelon applies the [WPI practice model](https://gowpi.org/services/2025-need-to-know-criteria/) with 100 scored and ten hidden trial questions. The FAQ does not specify that split. Use the two Grade 1 links in Regional selections. Other states sharing those banks keep their own settings.

### Pennsylvania

See [Pennsylvania timed practice](PENNSYLVANIA-SESSIONS.md) for the four course links and five supported tests, each with a separate raw cutoff under one shared four-hour clock. The lengths and cutoffs are based on the handbook that DEP links. Confirm the current exam notice before claiming a match.

### Release checks

1. Verify deployed bank versions and grade quotas with test accounts. The local eligible counts for Michigan C and D are 165 and 178. North Carolina Surface A through C have 216, 202 and 163. Well A through D have 185, 179, 134 and 92. Review changed items before updating the identities in `server/stateGradePlans.ts`. Keep question numbers 50001–59999 in NC and 60001–60999 in MI reserved for supplemental content.
2. Recheck the two classified Hawaii inventories, including calculation and cognitive-level quotas. Run an exam through review and retry with the same signed attempt. Check that the ten trial answers never change the result.
3. Have an operator review the original prompts and worked solutions. Check grade-specific sign-in, resume and scoring on a phone, including a two-point question, the written rubrics and a multi-course Pennsylvania sitting. Test the previous 100-question drafts.

## Before adding another jurisdiction

1. List each credential, grade, stream and effective date from the issuing authority. Map each one to its actual course link and question bank. Record unsupported grades and future transitions explicitly.
2. Record total questions, unscored questions, time, exact passing rule and any subject quotas with a source. Identify practice assumptions in the same entry. A shared course can require several different formats.
3. Test the expected numbers independently of the implementation. Exercise the last failing score, first passing score, insufficient inventory and wrong-grade requests. Check that the server binds the form and deadline to the attempt.
4. Test the learner path through sign-in, mobile selection, resume, grade changes and review. Preserve old attempts and verify what learners see when there is no grade in the link. Confirm the deployed bank and routes again before announcing availability.
