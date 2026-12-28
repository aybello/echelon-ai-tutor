# Review of 28 US operator exam systems

Reviewed December 25, 2026. The [previous audit](US-30-MOCK-AUDIT.md) identified 28 state and subject pairs after resolving the two Virginia records. Those 28 pairs cover 14 states and 52 practice options on 39 default links. The two Virginia options account for the difference from the earlier 54.

The [program records](../../shared/usExamResearch.ts) now include a dated finding, a supporting source and the limits of the evidence for each pair. On a state page, open a subject and then **Sources and exam scope**. The full source inventory loads on demand.

## Findings

| Finding | Programs | Basis |
| --- | ---: | --- |
| State-specific examination requirements | 19 | California, Florida and Missouri treatment. Maryland, New Jersey, North Carolina, North Dakota, Oklahoma and Texas treatment and collection. All four West Virginia subjects. Except in West Virginia, these subjects are wastewater. |
| Association certification | 4 | Arkansas AWEA, Florida FW&PCOA, Missouri MWEA and Washington WWCPA collection programs. Check the credential required by the employer. |
| Mixed evidence by grade | 1 | Arkansas municipal wastewater. Committee records identify a state bank for I–III and ABC forms for IV. A proposed change to IV lacks a confirmed effective date. |
| Current form unverified | 4 | New York water treatment and distribution, Vermont wastewater treatment and Washington wastewater treatment. |

A state-specific finding requires affirmative evidence of local exam content, a named state exam or control over exam preparation and form. It does not identify the current writer of every item. The association classifications identify the credential program. Neither a testing center, a study guide, a scheduling code nor an individual reciprocity decision establishes a WPI form. **No new shared level or course match was granted.**

Keep the 125-question Maryland count limited to the combined 5A guide. Earlier contracts do not identify the current supplier. The Oklahoma guide’s 50-item technician description uses an earlier grade name. Missouri’s separate treatment change applies at midnight Central on January 1, 2027. The resolver retires the old review then. Collection stays independent.

## Evidence still needed

| Program | Verified | Obtain before claiming a specific exam form |
| --- | --- | --- |
| [New York water treatment](https://www.ny.gov/services/water-treatment-plant-or-distribution-system-operator-certificate) | New York requires a validated examination by grade. Written, oral and practical components are permitted. | Ask DOH which forms and components apply to C, IIB, IB, IIA and IA, who supplies them and when each version took effect. |
| [New York distribution](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.3) | The relevant exam is C or D. Population and purchasing-system duties matter. | Obtain the active form and delivery requirements for each grade, including whether the C assessment is common to treatment. |
| [Vermont wastewater treatment](https://test-takers.psiexams.com/api/content/bulletin/5403) | PSI lists separate Domestic Municipal Grades 1–5. Each has a three-hour timer and single-answer A–D questions. | Confirm scored and trial counts, passing rule, current form and publisher by grade. Industrial tests have separate listings. |
| [Washington wastewater treatment](https://ecology.wa.gov/regulations-permits/permits-certifications/wastewater-operator-certification/certification-information) | PSI lists Groups I–IV with timed A–D computer exams. Ecology sets a 70% minimum. | Confirm group and OIT assignments, current form, duration, counts and retest eligibility. |

For each program, request a public bulletin, current outline or written program confirmation showing the publisher, version, scored and unscored totals, time allowed, question types and pass rule by grade. Never request actual exam items. Record any adoption date separately from the review date.

## December 25 follow-up on the four open programs

- **New York drinking water.** [Table 5-4.3](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.3) has one Grade C requirement. It does not say that the two duties use the same form. [Dutchess County’s Grade C manual](https://www.dutchessny.gov/Departments/DBCH/Docs/Water-System-Operator-Certification.pdf) weights homework, quiz and final. Its 70% is a course grade. [Section 5-4.2(a)(5)](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.2) places distribution serving exactly 1,000 in Grade C unless the purchasing rule applies. Work at that population can still count toward Grade D experience.
- **Vermont wastewater.** [3 V.S.A. § 122(47)](https://legislature.vermont.gov/statutes/section/03/005/00122) places the profession under OPR. [§ 123(c)](https://legislature.vermont.gov/statutes/section/03/005/00123) permits OPR to purchase exam materials and contract for administration. Neither section names the current supplier. The public rules outline alone cannot substantiate the grade table. Recheck OPR’s actual rules or obtain a current bulletin before revising that table.
- **Washington wastewater.** [WAC 173-230-260(1)](https://app.leg.wa.gov/WAC/default.aspx?cite=173-230-260) restricts the in-training route to Group I without full certification or one group above the full credential held. Ecology’s [2019 regulatory analysis](https://apps.ecology.wa.gov/publications/documents/1910023.pdf) cites an older ABC-WA form on p. 25. It cannot confirm the series in use today.
- **Both wastewater programs.** The [ABC equivalency chart](https://gowpi.org/wp-content/uploads/2022/04/WastewaterTestingServiceExamEquivalencyChart0709.pdf) concerns reciprocity effective July 2009. [WPI allows customized exams](https://gowpi.org/services/abc-testing/information-for-examinees/). No shared grade match follows from that chart.

## December 28 candidate instructions

- **New York treatment and distribution.** The [state civil service guide](https://www.cs.ny.gov/testing/test_guides/Water_Wastewater_TestGuide.pdf) covers hiring. Its three-hour test does not establish timing for [NYSDOH operator certification](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.5). The PSI DEC listings cover wastewater. Neither those listings nor WPI membership establish the drinking water test format. The two practice sets identify the grades they combine.
- **Vermont.** The [June 1 PSI bulletin](https://test-takers.psiexams.com/api/content/bulletin/5403) lists the duration on page 2 and describes the tutorial and A–D response controls on page 6. All five domestic listings link to identical instructions. Echelon’s 180-minute setting matches the published duration. The question total and score target remain practice settings.
- **Washington.** PSI lists four exams in its [Washington directory](https://test-takers.psiexams.com/abc-waww/test). All four list US$108 for an exam and US$108 for a retake as of this review. Their [candidate instructions](https://test-takers.psiexams.com/api/content/bulletin/5088) conflict on retests. Page 6 gives 30 days and three attempts per year. Page 10 gives 14 days with no attempt limit in the year. Check the authorization and confirm with Ecology before rebooking. The unscored tutorial is separate from the exam. It cannot establish a count of embedded trial questions.
- **Release scope.** These findings update learner instructions and sources. Keep the four practice routes, timers and scores intact. No comparison to an official scored form or new WPI mapping is justified.

## Recheck

Run these read-only audits in a development checkout with dependencies installed. They use the program effective at runtime.

```sh
node --import tsx scripts/audit-us-catalogue.ts
node --import tsx scripts/audit-us-mock-grades.ts
```

Use the catalogue’s `system` and the grade audit’s historical `provider` field as program classifications. Inspect `systemReview.basis`, `systemReview.source` and `systemReview.unresolved` for the limits. The [routing tests](../../shared/usExamRouting.test.ts) pin the 28 decisions and the dated Missouri transition. The [grade audit tests](../../server/usGradeCatalogue.test.ts) compare the learner’s choices with the server settings. Question publication is a [separate operation](../../content/us-practice-250/README.md).
