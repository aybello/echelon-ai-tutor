# Dedicated US drinking water mocks

Checked December 24, 2026 against the course registry, routed forms, local banks, [program sources](../../shared/usExamResearch.ts) and [earlier evidence](us-format-review-2026-12.json). The 26 states below account for 71 distinct course keys. Illinois, Kansas, Minnesota and Texas each list one key under both streams. The count excludes New York, multi-state ABC study references and shared standardized routes. It includes local practice that remains available alongside standardized alternatives. The review concerns practice configuration. It cannot establish deployment, a paid learner's inventory, official equivalence or permission to use live exam questions.

## New grade-specific draws

[California treatment, page 1](https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/opcert/2016/treat_range_of_know.pdf) and [distribution, page 1](https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/opcert/2016/dist_range_of_know.pdf) give the following numbers of questions per category. All nine columns add to 100. Neither table establishes working time, passing score or a separate pilot count. Keep the three-hour timer, 70% target and equal weighting as practice settings. The chosen course determines the grade without a query parameter.

| Treatment area | T1 | T2 | T3 | T4 |
| --- | ---: | ---: | ---: | ---: |
| Source water | 25 | 25 | 20 | 15 |
| Treatment processes | 25 | 25 | 35 | 20 |
| Operation and maintenance | 20 | 20 | 15 | 15 |
| Laboratory procedures | 15 | 15 | 15 | 15 |
| Regulations and administrative duties, including safety | 15 | 15 | 15 | 35 |

| Distribution area | D1 | D2 | D3 | D4 | D5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Disinfection | 15 | 20 | 20 | 15 | 10 |
| Design and hydraulics | 20 | 20 | 15 | 10 | 10 |
| Equipment operations, maintenance and inspections | 20 | 20 | 25 | 20 | 15 |
| Regulations, management and safety | 15 | 10 | 15 | 35 | 45 |
| Water mains and piping | 20 | 20 | 15 | 5 | 5 |
| Water quality and source | 10 | 10 | 10 | 15 | 15 |

**[California T5 oral rehearsal](https://echelonpass.com/us/mock/ca-water-treatment-t5?country=US&state=CA&grade=T5)** follows the [Board's January 2026 description](https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/2026/t5-exam-description.pdf). A single 30-minute clock covers two regulatory questions, two on utility management and emergencies, and two operational questions. Speak aloud as the chief operator. One fixed set of original prompts is available. No voice capture, transcript, examiner, grading or readiness estimate is involved. A checklist opens on completion. The server signs the deadline and checks the pass and owner on return. The tab can keep the signed receipt and position. The unqualified route retains its separate 100-question multiple-choice study option.

**Utah** publishes [six categories for each grade](https://deq.utah.gov/ddw/study-help) and [100 multiple-choice questions in three hours with 70% to pass](https://deq.utah.gov/ddw/become-certified). Practice scores every answer. A separate trial allocation was not verified. Treatment choices share a pass, study material and some questions. The grade determines the requested topic counts. The source does not prescribe a difficulty mix.

| Utah choice | Math | Operation and maintenance | Rules | Pumps | Chemical feed | Safety and security |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [D1](https://echelonpass.com/us/mock/ut-water-distribution-d1?country=US&state=UT) | 15 | 22 | 19 | 13 | 15 | 16 |
| [T1](https://echelonpass.com/us/mock/ut-water-treatment?country=US&state=UT&grade=UT-T1) | 15 | 25 | 15 | 10 | 15 | 20 |
| [T2](https://echelonpass.com/us/mock/ut-water-treatment?country=US&state=UT&grade=UT-T2) | 15 | 23 | 20 | 14 | 14 | 14 |
| [T3](https://echelonpass.com/us/mock/ut-water-treatment?country=US&state=UT&grade=UT-T3) | 15 | 26 | 20 | 14 | 15 | 10 |
| [T4](https://echelonpass.com/us/mock/ut-water-treatment?country=US&state=UT&grade=UT-T4) | 17 | 25 | 23 | 10 | 15 | 10 |

[California and Utah D1 draws](../../server/dedicatedWaterMock.ts) use the matching chapter labels. D1’s Math category is distinct from the number of calculations across all chapters. If a chapter falls short, the existing general draw remains available with a notification. [Utah treatment](../../server/dedicatedWaterUtah.ts) uses reviewed concept identities after [bank corrections](../../content/nm-ok-ut-review-2026-12/edits.json). Its Math slots come from calculation items. Pump and chemical feed concepts also occur in groundwater and coagulation chapters. Each item contributes to only one area. The selector adds 12 original pump questions and 10 safety and security questions from the server reserve (81001–81022). A changed concept loses its mapping and a missing quota blocks that grade. General practice remains separate.

## Other local courses and open evidence

The default below is **100 equally scored practice questions in 180 minutes with a 70% target**. Any aspect absent from the authority column remains a practice setting. A row listing several grades can represent one general mock. A study path alone does not issue a grade-specific form. Current counts of unscored questions remain open unless stated. Confirm the individual candidate notice before assigning any unverified total or timer.

| State | Grades and local forms | Authority evidence and limits |
| --- | --- | --- |
| CO | Treatment D, C, B, A and distribution 1, 2, 3, 4 share a mock within each course. S Water and T have limited study paths. | [5 CCR 1003-2 §100.14.5](https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2) requires 70%. No grade-specific count or clock verified. |
| DE | Water supply base and treatment endorsements, distribution license and endorsement. Both courses use 75%. | [4463 §7.1.1](https://www.law.cornell.edu/regulations/delaware/16-Del-Admin-Code-SS-4463-7.0) sets 75% for each written exam. [Earlier verification](DE-NE-WV-WATER.md) includes the archive. |
| FL | Treatment D and distribution 3, 2, 1 each use 50 in 120 minutes. Treatment C, B, A use 100 in 180. Each has its own bank. | [DEP handbook, Examination Subject Area Overview](https://floridadep.gov/sites/default/files/ocp_handbook%20July%202026.pdf) confirms multiple choice, counts and times. No fixed topic weights or pilot quotas. |
| IL | One water supply mock for D, C, B, A. D covers distribution. | [Illinois EPA program report](https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/drinking-water/operator-certification/documents/Illinois-EPA-OpCert-Report-for-CY25.pdf) confirms multiple choice and 70%. Higher licenses include distribution. |
| IN | Treatment WT1, WT2, WT3, WT4, WT5 and distribution DSS, DSM, DSL share one mock per stream. | [IDEM guides](https://www.in.gov/idem/cleanwater/drinking-water/drinking-water-operator-certification/) specify subject matter. [327 IAC 8-12-4](https://www.law.cornell.edu/regulations/indiana/327-IAC-8-12-4) specifies 70%. Wastewater lengths do not apply. |
| IA | Treatment I, II, III, IV and distribution A, I, II, III, IV use one general form per stream. | [DNR](https://www.iowadnr.gov/environmental-protection/water-quality/certification-licensing-programs/drinking-water-wastewater-operator-certification) specifies booking and proctoring. The availability of remote appointments does not determine working time. |
| KS | One supply course for Small System, I, II, III and IV. Voluntary distribution certification is separate. | [KDHE K.A.R. 28-16-32](https://www.kdhe.ks.gov/DocumentCenter/View/5199/Operator-Certification-Amended-Regulations---Effective-8-31-01-PDF) specifies 70% for the written test. |
| KY | Surface IA-D, IIA, IIIA, groundwater IB-D, IIB-D, IIIB and distribution ID, IID, IIID use three separate courses. | [401 KAR 11:050](https://apps.legislature.ky.gov/law/kar/titles/401/011/050/) requires 70%. No Grade IV form in these courses. |
| LA | Treatment 1, 2, 3, 4 and distribution 1, 2, 3, 4 use one mock per stream. | [LAC 48:I §§7321 and 7323](https://www.doa.la.gov/media/nddmoi1p/48v2.docx) specifies 70%. Water production is separate. |
| MI | Complete treatment F1–F4 and limited treatment D1–D4 share one course. Distribution S1–S4 has another. | [EGLE pp. 4–5](https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/DWEHD/Operator-Certification/operator-certification-requirements-for-certification.pdf?rev=005c4845172841dca028b965df454052) confirms multiple choice and 70%. The sitting can cover several exams. Check laboratory and Level 5 requirements separately. |
| MN | Combined supply Classes E, D, C, B and A share a mock. | The [prior audit](us-format-review-2026-12.json) recorded MDH’s 100 multiple-choice questions, three hours and 70 correct. The FAQ was unavailable on recheck. |
| MS | Treatment study D, C, B, A and distribution E. Independent mixed treatment and E practice. | [MSDH classifications](https://msdh.ms.gov/resources/media/20537.pdf) identify written exams. The backflow tester rule and MDEQ wastewater clock do not establish these settings. |
| MO | Local treatment D, C, B, A and distribution 1, 2, 3 remain general practice. | [DNR](https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams) and PUB2184/2185 confirm the class ladder and 70%. [Separate standardized routes](MISSOURI-MOCKS.md) begin January 1, 2027. |
| NE | Combined credential. Treatment paths III, II and I and a separate Grade IV course. | [Title 179, chapter 10](https://dwee.nebraska.gov/sites/default/files/titles/Title%20179%20Effective%2003-18-2025.pdf) identifies validated examinations. No standalone national distribution mapping or Grade V form. |
| NM | Supply WS1 and WS2 study and [WS3](NM-WS3.md) with 120 questions and 84 correct. DS1 uses 100. | [NMED](https://www.env.nm.gov/drinking_water/certification-renewal-requirements/) lists separate guides. March 2026 PDF redirects failed on recheck. No WS4 or DS2–3 timed forms inferred. |
| NC | A-Surface and A-Well each use 70 including 15 calculations. B/C-Surface and B/C/D-Well use 45 including 10. D/C/B/A distribution remains mixed. | [DEQ exam page](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-exams) and [FAQ](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-faqs) confirm three hours, multiple choice and at least 70%. [Treatment outlines](NC-STUDY-PATHS.md) do not establish distribution counts. |
| ND | Treatment IA, I, II, III, IV and distribution IA, I, II have study paths. One general mock per course. | [DEQ review](MS-VT-ND-DISTRIBUTION.md) identifies an open-book 1A distribution alternative with a 70% pass mark. Do not apply this option to other levels or present a timed mock as the booklet. |
| OH | Supply A uses 50 in 120 minutes. Supply I, II, III and distribution I, II each use 110 in 180 minutes, including ten hidden trials. | [Direct EPA route and PSI evidence](OH-STUDY-PATHS.md). Supply IV is a separate assessment. Keep independent course practice and shared WPI selections distinct. |
| OK | Waterworks D, C, B, A share general practice. Class T combines distribution and collection, with 50 questions worth two points each. | [DEQ guide](OK-DISTRIBUTION.md) supports 70 points for Class T. Its separate Class C operator form has 100 one-point questions. No separate C form in this technician course. |
| PA | Water A–D can select General Part I (20/34) and conventional filtration (31/53). Distribution E uses 30/49. | [DEP handbook and sitting rules](PENNSYLVANIA-SESSIONS.md) support separate raw thresholds under a shared four-hour clock. Confirm current notice and remaining technology exams. |
| TX | Combined D uses 60. Separate C and B banks include groundwater, surface and distribution. General C and B are mixed study. An [optional session](GRADE-ALIGNMENT.md) includes three multiple-response items per form. A uses 100 in 360 minutes. | [TCEQ computer testing](https://www.tceq.texas.gov/licensing/exams/cbt_occ_lic.html) confirms six hours for A and three for other listed water licenses. No fixed item total in the table. |
| VT | Treatment 2, 3, 4A, 4B, 4C and distribution D use one mock per stream. | [Water Supply Rule §12.3.1](https://www.law.cornell.edu/regulations/vermont/12-003-Code-Vt-R-12-030-003-X) distinguishes classes 1A/1B requiring registration only. No exam for those two classes. |
| WV | Treatment I, II, III, IV and WDS distribution use two local mocks. | [Earlier rule and manual review](US-35-FOLLOWUP.md) supports 70%. Historical time limits remain unverified for current tests. R and 1D are separate. |
| WI | Surface water S uses 60/80 and distribution D uses 30/40. | [DNR counts](https://dnr.wisconsin.gov/topic/opcert/exams.html) and [study tips](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyTipsWaterworks.pdf) support 75%. The three-hour paper sitting may cover several subjects. |

## Verification and release

The [draw tests](../../server/dedicatedWaterMock.test.ts) compare the published columns with the local banks, including expanded versions where available, and sign Utah treatment attempts. The [oral router tests](../../server/dedicatedWaterOralRouter.test.ts) cover owner, pass, clock and checklist isolation. The [browser fixture](../../client/src/components/MichiganWrittenMock.browser.test.ts) checks the T5 route, re-entry, expiry and review at phone and desktop widths with isolated transport. Recheck installed inventory, content versions, paid access, reserve ID collisions and subject-matter review before release. No database edits, question imports, price changes or release approvals are implied.
