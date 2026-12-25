# US operator mock exams by state and grade

Reviewed December 24, 2026. The [catalogue audit](../../scripts/audit-us-mock-grades.ts) inventories what a learner can select and the server settings behind each choice. It covers all 50 states and four subjects per state. **Several courses still combine grades.** Each mock uses independent Echelon questions. A source may establish timing, topics or a score without establishing the other details.

## What is included

| Measure | Count | Interpretation |
| --- | ---: | --- |
| State and subject combinations | 200 | Includes training for job duties and voluntary certification where the state offers no separate credential |
| Distinct default links | 310 | 314 placements, since four combined water courses appear under two subjects |
| Named scored grade selections | 100 | Includes 40 additions in this change. Courses dedicated to a single grade can also open directly from a default link. |
| Optional extended links | 73 | Includes 19 additions. Each uses 100 scored items and ten hidden trials for pacing. |
| Optional Texas mixed links | 17 | 18 placements. Water D appears twice. |
| Other selections | 12 | Two South Dakota general options, four Michigan written parts, one California oral rehearsal and five Pennsylvania sections |
| Practice entries | 517 | 505 distinct URLs. Different sections can use the same page. |

The [earlier review](US-FORMAT-REVIEW.md) examined a subset of 179 default links. Its recorded numeric totals, scored counts and times agree with the defaults where supplied. A blank is an unresolved field in that review. Never infer the value from a practice setting. The [30-program provider review](US-30-MOCK-AUDIT.md) considers a different question. A shared provider alone cannot establish a particular class match.

## State page mock finder

Open **Find a mock exam** on a US state page. Select a stream, course and format. Inspect the duration, question count, scoring and any credential limitations before opening setup. Only the existing course route checks access and starts an attempt. A practice target describes how Echelon scores the exercise. It cannot establish eligibility or an official passing score.

The finder reads the public profiles. `server/usGradeCatalogue.test.ts` compares the displayed parts, routes, clocks and targets with the grade audit for every state and stream before and after Missouri’s effective date. `client/src/pages/USAlignment.browser.test.ts` checks selections and credential warnings on the rendered page.

Include these cases when checking a release.

- Start from a saved South Dakota 100-question draft. Choosing full practice explicitly selects `grade=all`. General practice selects `grade=general`. Confirm the saved draft remains available.
- Confirm Michigan’s written parts are grouped and Pennsylvania’s sections have a shared four-hour sitting. Pennsylvania’s standalone practice opens from the same session builder.
- Check Texas Class D multiple responses and California T5 oral rehearsal. New York wastewater grades have individual links. New York drinking water practice combines grades.
- Verify the state credential notices for Michigan, Delaware, Hawaii, Montana and Virginia collection and for Virginia distribution.

## How to check a state

The first number in each cell counts distinct default links in that state and subject. The second counts practice entries including the default, other grades, lengths, response modes and sections. For example, a single course with a default and four grade choices reads **1 / 5**. A pair of identical numbers can mean four dedicated courses or a single general course. Use the grade sources and local caveats below to interpret these counts.

- [Dedicated drinking water courses](DEDICATED-WATER-ALIGNMENT.md) list state classes, question allocations and general banks.
- [State wastewater courses](STATE-WASTEWATER-ALIGNMENT.md) distinguish treatment exams, collection credentials and operations practice.
- [Shared WPI courses and New York](WPI-NY-ALIGNMENT.md) give the local grade crosswalk, prior editions, clock exceptions and trial counts.
- [State program records](../../shared/usExamResearch.ts) retain the authorities, eligibility limits and evidence for each stream.

| State | Water treatment | Distribution | Wastewater treatment | Collection |
| --- | ---: | ---: | ---: | ---: |
| AK | 4 / 8 | 4 / 8 | 4 / 7 | 4 / 8 |
| AL | 2 / 4 | 1 / 2 | 1 / 2 | 1 / 2 |
| AR | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| AZ | 4 / 4 | 4 / 4 | 4 / 4 | 4 / 4 |
| CA | 5 / 6 | 5 / 5 | 4 / 9 | 4 / 4 |
| CO | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| CT | 4 / 8 | 4 / 8 | 1 / 1 | 1 / 5 |
| DE | 1 / 1 | 1 / 1 | 1 / 3 | 1 / 1 |
| FL | 4 / 4 | 3 / 3 | 4 / 4 | 1 / 1 |
| GA | 3 / 6 | 1 / 2 | 3 / 5 | 1 / 2 |
| HI | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| IA | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| ID | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| IL | 1 / 1 | 1 / 1 | 1 / 5 | 1 / 1 |
| IN | 1 / 1 | 1 / 1 | 1 / 6 | 1 / 1 |
| KS | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| KY | 2 / 2 | 1 / 1 | 1 / 1 | 1 / 1 |
| LA | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| MA | 1 / 2 | 1 / 2 | 1 / 7 | 1 / 5 |
| MD | 1 / 1 | 1 / 1 | 1 / 2 | 1 / 1 |
| ME | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 5 |
| MI | 1 / 1 | 1 / 1 | 1 / 7 | 1 / 1 |
| MN | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| MO | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| MS | 1 / 1 | 1 / 1 | 5 / 5 | 1 / 1 |
| MT | 3 / 6 | 3 / 6 | 1 / 2 | 1 / 1 |
| NC | 1 / 8 | 1 / 1 | 1 / 1 | 1 / 1 |
| ND | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| NE | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| NH | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| NJ | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| NM | 1 / 2 | 1 / 1 | 1 / 1 | 1 / 1 |
| NV | 1 / 1 | 1 / 1 | 3 / 3 | 4 / 4 |
| NY | 1 / 1 | 1 / 1 | 1 / 9 | 1 / 5 |
| OH | 4 / 8 | 3 / 5 | 1 / 5 | 1 / 3 |
| OK | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| OR | 1 / 2 | 1 / 2 | 4 / 4 | 4 / 4 |
| PA | 1 / 3 | 1 / 2 | 1 / 2 | 1 / 2 |
| RI | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 5 |
| SC | 2 / 3 | 2 / 3 | 2 / 3 | 4 / 8 |
| SD | 1 / 1 | 1 / 1 | 1 / 7 | 1 / 6 |
| TN | 1 / 2 | 1 / 2 | 1 / 5 | 1 / 2 |
| TX | 8 / 16 | 3 / 6 | 4 / 8 | 3 / 6 |
| UT | 1 / 5 | 1 / 1 | 1 / 1 | 1 / 1 |
| VA | 4 / 8 | 1 / 1 | 4 / 7 | 1 / 1 |
| VT | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 5 |
| WA | 4 / 8 | 4 / 8 | 1 / 1 | 1 / 1 |
| WI | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| WV | 1 / 1 | 1 / 1 | 1 / 1 | 1 / 1 |
| WY | 1 / 2 | 1 / 2 | 1 / 5 | 1 / 3 |

## How the new forms work

- **California and Utah.** The [water outlines](DEDICATED-WATER-ALIGNMENT.md) supply the category counts for California T1–T4 and D1–D5, plus Utah D1 and four new Utah treatment grades. [California T5](https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/2026/t5-exam-description.pdf) is an oral examination. The six-question, 30-minute rehearsal uses self-review. It records no audio and awards no licensing score.
- **Delaware.** [DNREC](https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/) specifies multiple choice, true/false and a 75% passing mark. General practice and new Level I and II sessions use 90 multiple-choice questions and ten true/false statements in three hours. Echelon chooses the proportions, topics and timing. A signed earlier attempt keeps its original threshold. Levels III and IV have no dedicated form here.
- **Illinois.** [Illinois EPA, pages 15–17](https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/water-quality/wastewater-operator-certification/documents/wastewater-operator-certification-guide-11012024.pdf#page=16) specifies 100 questions, three hours, ten calculations and 70% for the four municipal classes. The approximate topic columns total 102, 101, 100 and 100 for Classes 4 through 1. Echelon reduces General Information from 12 to 10 in Class 4 and from six to five in Class 3. The other two columns are unchanged. Each form draws six calculations from the class focus and four from related skills. Industrial K and R remain separate.
- **Oklahoma.** The [DEQ technician guide, pages v–vi](https://oklahoma.gov/content/dam/ok/en/deq/documents/water-division/distribution-collection_study_guide.pdf#page=5) describes Class T as covering distribution and collection. The form uses 35 questions from the purchased course and 15 from a rotating cross-system set. Each correct answer earns two points. The passing boundary is 35 correct out of 50. The topic split and three-hour clock are practice decisions. The technician oral alternative and operator examinations require separate preparation.
- **New England.** The [June NEWEA collection brochure](https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf) informs voluntary Grades I–IV in Connecticut, Maine, Massachusetts, Rhode Island and Vermont. New Hampshire has a dedicated Grade I course. Grade III weights total 99%. Rotate the extra practice item across topics. Separate occupational credentials and state requirements still apply.
- **New Hampshire.** The [NHDES FAQ](https://www.des.nh.gov/wastewater-operator-faq) was unavailable on recheck. The [existing evidence](../../shared/usExamResearch.ts) specifies matching and math word problems at Grades I–IV and essays at III and IV. The [written practice](../../server/wastewaterCourses/newHampshireWritten.ts) is an untimed supplement within the treatment mock tab. Check matching and math locally and review essays against the checklist. The four grade exercises do not create additional timed links or affect recorded results. The state’s proportions and marking scheme remain unconfirmed.
- **Tennessee and Wyoming.** The [issuer outlines](STATE-WASTEWATER-ALIGNMENT.md) inform Tennessee treatment I–IV, Wyoming treatment 1–4 and Wyoming collection 1–2. Each numbered selection offers 100 scored and ten hidden trials. These issuers allow up to ten. The general sessions retain 100 questions. Actual trials can vary.
- **Texas.** [TCEQ testing instructions](https://www.tceq.texas.gov/downloads/licensing/occupational/exams/spanish-instructions-for-taking-a-cbt-exam.pdf) say the screen will identify prompts requiring multiple answers. The [water](https://www.tceq.texas.gov/licensing/licenses/waterworksntk.html) and [wastewater](https://www.tceq.texas.gov/licensing/licenses/wastewaterntk.html) criteria informed 90 original items. The optional session uses three in place of single-answer questions. Only a complete correct set earns a point. Frequency, grade applicability and scoring are practice choices. The standard session stays available with its original counts and timing. Water D retains eight calculations. [Class A timing](https://www.tceq.texas.gov/licensing/exams/cbt_occ_lic.html) stays at six hours for both treatment subjects.
- **Vermont.** [Water Supply Rule §12.3.1(c)](https://www.law.cornell.edu/regulations/vermont/12-003-Code-Vt-R-12-030-003-X) requires registration only for Class 1. Treatment Classes 2–4 and distribution D require an approved exam. The local courses provide general practice. Shared WPI equivalence remains unverified.

## Limits on exam claims

The catalogue contains credentials with no public grade-level item count, working time, trial split, question type or scoring rule. Examples include [New York drinking water](WPI-NY-ALIGNMENT.md), which permits written, oral or practical assessment, and [New Hampshire wastewater](STATE-WASTEWATER-ALIGNMENT.md), where matching and essay practice sits outside the timed score. [Pennsylvania](PENNSYLVANIA-SESSIONS.md) runs several sections on one clock. Its three technology lessons cover study material only. Some jurisdictions have separate specialties, voluntary schemes or no standalone collection exam. A study plan, the number of available questions and a course listing each describe different things. Confirm a current grade bulletin or candidate notice before advertising a replica or a particular official format.

## Integration and verification

1. Review after the preceding US course and mock changes through PR #460. Use the [isolated runner](../test-safety.md) to run the [catalogue check](../../server/usGradeCatalogue.test.ts) and the grade, receipt, scoring, handoff and browser suites. The test checks both sides of Missouri's January 1, 2027 transition. Run the following in a clean, credential-free checkout to print the current catalogue. It contains configuration and source links only.

   ```sh
   env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs --import tsx scripts/audit-us-mock-grades.ts
   ```

2. Compare the deployed content versions, classified item capacity and signed attempt compatibility against the [release checks](RELEASE-CHECK.md). A shipped client and every server must recognize the same grade selectors. Check older attempts, changed answer order, trial exclusions, the original deadline after recovery, wrong-state rejection and a paid learner's route through review. The [wastewater commercial gate](WASTEWATER-COURSES.md) stays at version 3. Version 4 identifies compatible practice additions only.
3. Keep an evidence record per field. If a source is silent or a bank lacks coverage, retain the practice disclosure or withhold the affected form. Recheck links, source editions and state approval before release. The local audit does not verify deployment, a production bank, a payment or a regulator's approval.
