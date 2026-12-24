# Shared WPI and New York grade review

Reviewed December 24, 2026. The [catalogue evidence](../../shared/usExamResearch.ts) identifies **136 current shared WPI course placements** in 24 states. Missouri adds 11 on January 1, 2027 at 06:00 UTC. These are placements of the same 16 shared courses. The two New York drinking water courses and the two New York wastewater editions remain independent. No grade selection grants access or changes the purchase.

## Scored practice

All shared WPI mocks score 100 questions. The practice target is 70 correct, with a 180-minute clock unless the table specifies four hours. The [original route register](us-format-review-2026-12.json) distinguishes published thresholds and timing from practice settings. A state that permits extra questions may use fewer on a given sitting. In the table, **optional** means either 100 questions or 110 with ten hidden, unscored items. **Long** means the mock uses 110. Both choices keep the scored denominator at 100. The longer practice choice is available on 73 links, including the 19 additional pairings below. Treatment IV already uses a long form globally.

The [water selector](../../shared/wpiWaterMock.ts) resolves all 39 currently mapped drinking water placements above Class I. The [wastewater selector](../../shared/usWastewaterMock.ts) covers all 53 currently mapped treatment and collection placements. The remaining 44 are drinking water Class I placements with separate US banks. The server keeps the governed selectors for the two Class I water banks and two Class IV wastewater banks when their required metadata version is enabled. Insufficient classified coverage on those strict paths blocks the draw. A historical Class IV guide may therefore differ from the governed 2025 form. The introduction and start message explain that difference.

On ordinary shared forms, [the selector](../../server/wpiOutlineDraw.ts) first checks the subject counts, then uses existing calculation and recall classifications. If a subject lacks enough calculations, it keeps the total number of calculations by using available capacity in other subjects. If the total cannot be drawn, it retains subject counts alone. The introduction flags this limitation. A shortage of an entire subject or too few in-scope trial candidates produces a disclosed general draw. Missouri retains its hard subject coverage check. Verify classified capacity in the deployed banks before claiming an exact distribution. No chapter name supplies a cognitive level.

### Additional optional forms

- [Connecticut DPH](https://portal.ct.gov/dph/drinking-water/dws/operator-certification-examination-dates-applications-and-reference--materials) links eight standardized guides. WTP I–IV use treatment I–IV. Distribution I–III use distribution II–IV. Small Water System Operator uses distribution I. The [2025 WPI tables](https://gowpi.org/services/2025-need-to-know-criteria/) give 100 scored plus up to ten extra questions on page 4.
- [Montana DEQ](https://deq.mt.gov/water/Programs/operator) maps six drinking water grades. The [distribution I](https://www.gowpi.org/wp-content/uploads/2022/09/22-WPI-017_NTK_WaterDISTRIBUTIONOperatorClassI_9.15.22_JC.pdf) and [treatment I](https://www.gowpi.org/wp-content/uploads/2022/09/22-WPI-017_NeedToKnowCriteria_WaterTREATMENTOperatorClassI_9.15.22_JC.pdf) reprints allow up to ten additional questions. DEQ links the 2025 guides at Classes II and III. Its separate [municipal 1C treatment guide](https://www.gowpi.org/wp-content/uploads/2022/09/22-WPI-017_NTK_WastewaterTREATMENTOperatorClassII_9.15.22_JC.pdf) gives 12 calculations and groups of 15 lab, 20 equipment evaluation, 25 equipment operation, 30 process and 10 safety questions. The shared bank combines the two equipment groups.
- [Georgia Board](https://sos.ga.gov/page/georgia-board-examiners-certification-water-wastewater-treatment-plant-operators-and) pairings use the previously verified links. The Board page was unavailable on recheck. The [treatment I](https://www.gowpi.org/download/1161/), [III](https://www.gowpi.org/download/1167/), [IV](https://www.gowpi.org/download/1170/), [distribution I](https://www.gowpi.org/download/6382/) and [collection I](https://www.gowpi.org/download/1188/) guides were accessible. Their pretest sections and page 3 tables support the five optional lengths. The older treatment III and IV tables give 12 and 15 calculations, with the subject allocations below.

### Class targets

Values in each cell are the 100 scored subject counts in the stated order, followed by the included calculation count. The source is [WPI's 2025 criteria](https://gowpi.org/services/2025-need-to-know-criteria/) in the April 2026 files, page 4. Per-area classifications are checked in the [grade tests](../../server/wpiGradeAlignment.test.ts). The corrected treatment IV safety line gives three recall and eleven application items for fourteen total. For distribution III, the individual subject rows give 33 recall and 67 application items. The printed total line is inconsistent with those rows.

| WPI class | Drinking water treatment | Distribution | Wastewater treatment | Collection |
| --- | --- | --- | --- | --- |
| I | 31/16/26/15/12 · 10 | 35/30/15/20 · 9 | 39/38/10/13 · 10 | 27/27/18/14/14 · 10 |
| II | 32/16/24/15/13 · 10 | 32/28/20/20 · 11 | 37/40/10/13 · 12 | 25/25/18/16/16 · 10 |
| III | 33/16/23/15/13 · 12 | 23/25/25/27 · 12 | 30/40/15/15 · 14 | 23/24/18/18/17 · 12 |
| IV | 35/17/20/14/14 · 15 | 23/21/30/26 · 16 | 28/42/15/15 · 16 | 23/23/16/20/18 · 16 |

- Drinking water treatment follows process, laboratory, equipment, source water and safety/administration. Georgia's earlier treatment III and IV guides use 30/13/23/10/24 and 33/13/21/9/24.
- Distribution follows components, equipment, quality/lab and safety/public interactions.
- Wastewater treatment follows equipment, process, laboratory and safety/administration.
- Collection follows equipment, sewer operation and repair, lift stations, monitoring and safety/administration. [Earlier wastewater guides](WPI-REGIONAL-OUTLINES.md) give different targets. They specify a math total only. Within-topic allocations are practice choices.

## State and local grade crosswalk

Each column gives the local grade followed by the mapped WPI class. A dash means no shared WPI route in that stream. Independent courses and state-specific tests may still exist. A code without a new link uses the sources in the [program records](../../shared/usExamResearch.ts) and [December format review](US-FORMAT-REVIEW.md). The review checked the WPI tables and individual sources listed above. It did not independently retrieve every older state reference.

| State | Water treatment | Distribution | Wastewater treatment | Collection | Form and evidence limits |
| --- | --- | --- | --- | --- | --- |
| [AL](https://adem.alabama.gov/water/opcert/exam-resources) | II, III → I, II | I → I | I → I | I(C) → I | All optional. ADEM gives 70%. Rechecked [treatment](https://adem.alabama.gov/sites/default/files/2025-08/NTK%20WWT1.pdf), [collection](https://adem.alabama.gov/sites/default/files/2025-08/NTK%20WWIC.pdf) and [Water III](https://adem.alabama.gov/sites/default/files/2025-08/NTK%20WT3.pdf). |
| [AK](ALASKA-WASTEWATER.md) | 1–4 → I–IV | 1–4 → I–IV | 1–4 → I–IV | 1–4 → I–IV | Provisional shares Level 1. Optional except long treatment IV. DEC page was inaccessible on recheck. |
| [AZ](ARIZONA-WASTEWATER.md) | 1–4 → I–IV | 1–4 → I–IV | 1–4 → I–IV | 1–4 → I–IV | All long. The [proctor](https://sites.google.com/gatewaycc.edu/adeq-water-operator-cert/home/about-the-exam) gives a maximum. |
| AR | I → I | I → I | — | — | 100. A minimum of 100 leaves exact length open. |
| CT | WTP I–IV → I–IV | Small → I, DS I–III → II–IV | — | — | All optional. No DS IV grade. |
| [GA](GEORGIA-WASTEWATER.md) | III, II, I → I, III, IV | System operator → I | Biological III, II, I → I, III, IV | System operator → I | Optional except long treatment IV. Class I water banks use 2025 practice despite older Board references. |
| [HI](US-MOCK-FORMATS.md#hawaii) | WTPO 1 → I | DSO 1 → I | — | — | Both long. The 100/10 split is practice. |
| ID | I → I | I → I | — | — | 100. Current edition and exact length open. |
| [MA](https://www.mass.gov/info-details/frequently-asked-questions-about-board-of-certification-of-operators-of-drinking-water-operator-exam-information) | T1 → I | D1 → I | — | — | Both optional. Board directs exams after 2025 to the 2025 guides. |
| [MD](MD-WATER-STUDY.md) | — | D1 → I | — | — | 100. A 69.5% threshold takes 70 whole correct answers. Current edition open. |
| ME | I → I | I → I | — | — | 100. Current edition and pilot count open. |
| [MO](MISSOURI-MOCKS.md) | D, C, B, A → I–IV | System 1–3 → II–IV | D, C, B, A → I–IV | — | All long from January 1, 2027 only. [DNR](https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams) specifies ten trials. |
| [MS](MISSISSIPPI-WASTEWATER.md) | — | — | I–IV → I–IV | — | I–III use 100, IV long. Four-hour clock. |
| MT | 3B, 2B, 1B → I–III | 3A, 2A, 1A → I–III | Municipal 1C → II | — | All optional. 4AB and 3C are separate. Class I water banks use 2025 practice despite older DEQ references. |
| NJ | T-1 → I | W-1 → I | — | — | 100. Verify delivery and exam edition. |
| [NV](NEVADA-WASTEWATER.md) | 1 → I | 1 → I | II–IV → II–IV | 1–4 → I–IV | Water 100. Wastewater long, historical guides unless governed IV applies. |
| [OH](IL-OH-EXAM-CLARIFICATIONS.md) | Supply I–III → I–III | I–II → I–II | — | — | All long. Grade A and direct state tests remain separate. |
| [OR](OREGON-WASTEWATER.md) | 1 → I | 1 → I | I–IV → I–IV | I–IV → I–IV | Water optional with older linked guides. Wastewater long. |
| RI | 1T → I | 1D → I | — | — | 100. Earlier guidance names the 2017 series. |
| [SC](https://llr.sc.gov/env/examinfo.aspx) | D, A → I, IV | D, A → I, IV | Biological D, A → I, IV | Voluntary D, C, B, A → I–IV | D and voluntary collection optional. State A exams have four hours, with long wastewater A. Confirm WEASC edition. |
| [SD](US-MOCK-FORMATS.md#regional-selections) | I → I | I → I | — | — | Both long. The three-hour session can cover multiple tests. |
| [TN](https://www.tn.gov/environment/program-areas/wr-water-resources/fleming-training-center/references.html) | I → I | I → I | — | II → II | All optional. Earlier [collection guide](https://www.tn.gov/content/dam/tn/environment/water/ftc/references/ntk/tdec_ftc_wpi-ntk-cs2.pdf) pairing retained. Direct retrieval failed this time. Treatment stays independent. |
| [VA](VIRGINIA-WASTEWATER.md) | 4, 3, 2, 1 → I–IV | — | 4, 3, 2, 1 → I–IV | — | Optional except long treatment IV. The 2025 edition is a practice assumption. |
| [WA](https://doh.wa.gov/community-and-environment/drinking-water/regulation-and-compliance/waterworks-operator-certification) | WTPO 1–4 → I–IV | WDM 1–4 → I–IV | — | — | All optional. WDS is a separate credential. |
| WY | 1 → I | 1 → I | — | — | Both optional. Wastewater passes remain independent. |

## New York

The [12 wastewater profiles](../../shared/nyExamPrep.ts) already have separate clocked draws and calculation tests. The [NYWEA treatment manual](https://nywea.org/wp-content/uploads/2025/03/CertificationManual_Update_12.17.2024-revised-forms-and-website-links-3.12.2025.pdf#page=9) predates updated criteria. Its direct link was unavailable on recheck. Keep the documented state totals pending newer candidate instructions. The [voluntary collection FAQ](https://nywea.org/operator-certification/voluntary-collections/) was checked against the earlier retrieved text. It confirms 110 multiple-choice questions, ten unscored and three hours. A current passing score still needs confirmation.

| Stream and grade | Total / scored | Included calculations by grade | Clock and cutoff |
| --- | --- | --- | --- |
| [Treatment 1, 2, 3, 4](NY-NONACTIVATED-PREP.md) | 100 / 100 | 10, 12, 15, 18 | 180 minutes, 70% |
| [Treatment 1A, 2A, 3A](NY-ACTIVATED-PREP.md) | 110 / 100 | 10, 12, 14 | 180 minutes, 70% |
| Treatment 4A | 100 / 100 | 16 | 180 minutes, 70% |
| [Voluntary collection 1, 2, 3, 4](NY-COLLECTION-PREP.md) | 110 / 100 | 10, 10, 12, 16 | 180 minutes, practice target 70% |
| [Drinking water treatment C, IIB, IB, IIA, IA](NY-WATER-TREATMENT-PREP.md) | General practice 100 / 100 | Unverified | Practice 180 minutes, 70% |
| [Distribution C, D](NY-DISTRIBUTION-PREP.md) | General practice 100 / 100 | Unverified | Practice 180 minutes, 70% |

[10 NYCRR §5-4.5](https://www.law.cornell.edu/regulations/new-york/10-NYCRR-5-4.5) permits written, oral and practical assessment. The [health department](https://www.health.ny.gov/environmental/water/drinking/operate/operate.htm) page was inaccessible. Obtain the grade-specific assessment instructions before assigning a written length, trial count, clock or cutoff. C is one credential across two paths. The [private grade banks](NY-OPERATOR-PREP.md) remain subject to their existing separate release conditions.

## Verification

The [route matrix](../../server/wpiGradeAlignment.test.ts) checks the catalogue before and after the Missouri transition, overlapping quotas, historical grade totals and shortages. The [router tests](../../server/regionalWastewaterMocks.test.ts) use synthetic inventories and check hidden trials, scoring and state-specific transfer. The [browser fixtures](../../client/src/components/MockExamShell.usWastewater.browser.test.ts) cover length changes and older drafts. The [New York tests](../../server/nyExamPrep.test.ts) use the reserved local question banks. Run the [release checks](RELEASE-CHECK.md) in an authorized environment before publishing. Local checks do not verify actual bank capacity, deployed code, payment or entitlement.
