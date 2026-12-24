# Indiana operator study paths

Checked December 24, 2026. The [Indiana plans](../../client/src/lib/usStudyPaths/in.ts) group 39 original worked cases into 13 study paths. Each step opens a chapter in one of three existing 250-question banks. Chapter practice can cover more than the grade shown. The cases illustrate decisions under the stated conditions. Facility procedures, permit conditions and IDEM requirements govern actual operations.

| Course | Study choices | What the cases cover |
| --- | --- | --- |
| `in-water-treatment` | WT1, WT2, WT3, WT4, WT5 | Small-system softening and filtration, groundwater chemical feed and iron removal, surface plant capacity, contact time, parallel trains and monitoring. |
| `in-water-distribution` | DSS, DSM, DSL | Gravity storage and water quality, boosting to storage and diagnosing pressure zones beyond storage. |
| `in-wastewater-treatment` | I-SP, I, II, III, IV | Municipal stabilization ponds, routine plant operations, solids balances, nutrient removal and responding to an industrial upset at a municipal plant. |

## Drinking water evidence and limits

- [IDEM operator certification](https://www.in.gov/idem/cleanwater/drinking-water/drinking-water-operator-certification/) lists five treatment exams and three distribution exams. Its [Transmission and Distribution Manual](https://www.in.gov/idem/cleanwater/files/dw_ops_idwot_dist_manual.pdf), Tables 1.4 and 1.5, distinguishes treatment plant and distribution classifications. WT6 is a special plant classification for emerging technology designated by IDEM. There is no separate WT6 exam in the posted list. Facility-specific approvals also fall outside these plans.
- The [WT1](https://www.in.gov/idem/cleanwater/files/dw_ops_wt1_study_guide.pdf), [WT2](https://www.in.gov/idem/cleanwater/files/dw_ops_wt2_study_guide.pdf) and [WT3](https://www.in.gov/idem/cleanwater/files/dw_ops_wt3_study_guide.pdf) guides cover groundwater topics. These classes can also include purchased supplies. The [WT4 and WT5 guide](https://www.in.gov/idem/cleanwater/files/dw_ops_wt4-5_study_guide.pdf) covers surface water. Both classes also include groundwater under the direct influence of surface water. The manual places systems serving up to 10,000 in WT4 and those serving 10,001 or more in WT5.
- DSS, DSM and DSL consider the system configuration as well as population. The examples illustrate particular arrangements. Ask IDEM to confirm the applicable classification. The sources checked do not establish grade-specific drinking water exam counts and times, so the study paths claim no such format.

## Municipal wastewater evidence and limits

- [IDEM’s certification page](https://www.in.gov/idem/cleanwater/wastewater-compliance/wastewater-operator-certification-and-continuing-education/wastewater-certification-information) specifies multiple-choice testing, three hours and a 70% passing score. The [I-SP guide](https://www.in.gov/dA/3b4ed79861/wastewater_cert_study_guide_isp.pdf?language_id=1) covers the 50-question stabilization pond exam. The [I](https://www.in.gov/dA/58c60360d2/wastewater_cert_study_guide_1.pdf?language_id=1), [II](https://www.in.gov/dA/8baa3d7f2e/wastewater_cert_study_guide_2.pdf?language_id=1) and [III and IV](https://www.in.gov/dA/873682cd2f/wastewater_cert_study_guide_3.pdf?language_id=1) guides cover the 100-question municipal exams. The agency uses Arabic numerals in guide titles. An apprentice takes the same examination.
- The [IDEM guide directory](https://www.in.gov/idem/cleanwater/wastewater-compliance/wastewater-operator-certification-and-continuing-education/wastewater-certification-information/study-guides-for-the-wastewater-operator-certification-examinations) separates municipal and industrial exams. Class I shares a guide with industrial A. The municipal plans exclude industrial A-SO and A through D, and provide no separate wastewater collection credential. A municipal plant responding to an industrial spill still has municipal responsibilities.
- IDEM describes topic percentages as approximate. III and IV share one outline. The bank groups several subjects differently, including mathematics spread across chapters. A grade path offers a suggested study sequence. It cannot establish an exact state question mix, eligibility, approved training hours or certification.

### How the practice exams use the guides

[Class I](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=IN-I), [Class II](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=IN-II), [Class III](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=IN-III) and [Class IV](/us/mock/in-wastewater-treatment?country=US&state=IN&grade=IN-IV) each save their own progress. A course link without a grade still opens general practice. The separate I-SP exam keeps its original selection and scoring.

The [question plans](../../server/indianaGradePlans.ts) use one question per percentage point on page 1 of the April 2025 guides. Each grade has ten calculation questions. The [tests](../../server/indianaGradePlans.test.ts) check the distribution against a separate transcription of the guides across 24 draws per class. Class IV uses a narrower activated sludge pool. Topics can overlap across classes.

The eligible course rows must match the reviewed versions. The [36 additional mock items](../../server/indianaMockSupplement.ts) cover rules and reporting (20), maintenance (8) and pretreatment (8). Examples draw on [IDEM Book 10](https://www.in.gov/idem/cleanwater/files/wastewater_cert_booklist_10_manual.pdf) and the [EPA pretreatment manual](https://www3.epa.gov/npdes/pubs/pretreatment_program_intro_2011.pdf). These original items stay on the server until selected and do not increase the advertised practice bank count. Numbers 61001–61999 are reserved for this course’s supplemental items. A topic shortage blocks that form.

The [five wording corrections](../../content/indiana-exam-review-2026-12/corrections.json) distinguish six treatment plant classifications from five exams, avoid unsupported drinking water counts and distinguish the Class II exam from I-SP. They cover water treatment 7 and 17, distribution 7 and 14 and municipal wastewater 13. The [read helper](../../server/examFormatClarifications.ts) requires an exact match on the existing item. It preserves the answer key, database and signed attempts.

## Collection

The separate Indiana collection course includes two worked cases on camera coverage and verifying reopened services. The [IWEA collection exam portal](https://indianawea.org/collections-exams-portal-2/) explains the voluntary certification process. These examples do not describe a separate IDEM municipal treatment exam.

## Release checks

1. Open `/us/practice/in-water-treatment?country=US&state=IN&studyPath=wt3&step=2`. Check the loading calculation, open Filtration practice and return to the same step.
2. Use `studyPath=dsm` in the distribution course. Check the booster scenario, storage and valve links. Verify that neither drinking water course offers a grade-specific exam based solely on the study path.
3. In municipal wastewater, check `studyPath=i-sp` against its 50-question choice. Check `i`, `ii`, `iii` and `iv` against the 100-question municipal format. Verify the original preview and subscription rules continue to apply to each linked practice chapter and exam.
4. Against the deployed question versions, start every municipal form with authorized learner access. Check separate drafts, deadlines and review, including a supplemental question. Confirm that 69 and 70 correct fall on opposite sides of the full-length target. Check 34 and 35 for I-SP. Verify each wording correction against its stored version.
