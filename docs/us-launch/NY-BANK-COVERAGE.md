# New York wastewater question coverage

Reviewed December 20, 2026 against the repository and NYWEA-linked reference outlines. The grade selector covers eight wastewater treatment routes and four voluntary collection routes. It draws 100 scored questions per mock from a server-side reserve. Seven of the twelve grades add ten unscored questions. The [ordinary wastewater edition](WASTEWATER-COURSES.md) still offers its general mock and state chapter. A grade selection grants no additional access.

**Status.** These are original independent study questions. The coverage review checks domain assignment, arithmetic and selection. It does not establish official exam equivalence, approved training hours, licensed operator signoff, psychometric validity or a production release. Verify the applicable exam notice before quoting an actual seat time, raw question count or score policy.

## Timed mock format

All twelve grade mocks allow three hours. A score of 70 out of 100 meets Echelon’s 70% practice target. Only the scored questions count toward the topic and calculation totals in this review.

| Grade selection | Questions presented | Scored | Unscored |
| --- | ---: | ---: | ---: |
| Treatment 1, 2, 3, 4 and 4A | 100 | 100 | 0 |
| Treatment 1A, 2A and 3A | 110 | 100 | 10 |
| Voluntary collection 1 through 4 | 110 | 100 | 10 |

The totals follow [NYWEA’s March 2025 certification manual, printed page 6](https://nywea.org/wp-content/uploads/2025/03/CertificationManual_Update_12.17.2024-revised-forms-and-website-links-3.12.2025.pdf#page=9) and [NYWEA’s voluntary collection FAQ](https://nywea.org/operator-certification/voluntary-collections/). On 110-question forms, the ten additional items appear in random positions. Learners see which items were unscored only in the submitted review. The treatment manual gives a 70% passing grade. The voluntary collection FAQ does not specify a passing score.

## How the profile is selected

- [NYWEA treatment](https://nywea.org/operator-certification/certification/) links Grades 1–4 and Grades 1A–4A to different WPI resources. [NYWEA collections](https://nywea.org/operator-certification/voluntary-collections/) describes a separate voluntary program. The [grade guide](../../client/src/lib/nyWastewaterGuide.ts) links the original outlines. The [numeric profiles](../../shared/nyExamPrep.ts) drive selection. See the [A-grade review](NY-ACTIVATED-PREP.md), [non-A review](NY-NONACTIVATED-PREP.md) and [collection review](NY-COLLECTION-PREP.md) for the source tables and discrepancies.
- The [Ontario precedent](../../shared/ontarioWastewaterMock.ts) assigns questions to specific content areas and the [Ontario sampler tests](../../server/ontarioWastewaterMock.test.ts) reject shortages. New York uses its own source links and grade tables. For example, the scored portion of 3A draws 30 equipment, 40 process, 15 laboratory and 15 safety or administrative questions. Its 14 calculation questions are part of those counts.
- Grades 1, 2, 3 and 4 use the 2022 five-area references. The resources specify 10, 12, 15 and 18 calculation questions respectively. Echelon assigns those totals within domains for balanced practice. For the A grades and collection, the linked 2025 resources also specify calculations within each domain. The selector uses Echelon’s own difficulty estimates.
- The [server crosswalk](../../server/wastewaterCourses/nyDomains.ts) assigns each shared item by full New York question ID and pool. A checksum covers all authored question tuples in each stream. Editing or reordering those items invalidates the affected mapping. Reassess the classifications and rerun the shortage checks before updating the checksum. The [selector](../../server/wastewaterCourses/nyMock.ts) rejects an underfilled domain instead of drawing from another one.

## Existing technical inventory

The [two cores](../../server/wastewaterCourses/banks.ts) contribute 494 practice and 100 reserved items each. Each state chapter's six practice questions and four reserved items stay outside the weighted pool. This keeps eligibility examples and regional administration separate from technical subject weights.

The practice totals reflect revision 5 with the December 26 worked feedback. The collection calculation filter now includes a time interval and a distance range. The reserved pools and scored quotas are unchanged. Each entry below follows the stated domain order. Numbers in parentheses are the calculations already included. The two treatment rows overlap.

| Route | Domain order | Technical practice | Technical reserve |
| --- | --- | --- | --- |
| Treatment 1–4 | Upkeep, operation, process, lab, safety and administration | 54, 108, 142, 71, 59 (4, 37, 43, 20, 10) | 18, 22, 25, 14, 12 (2, 9, 10, 4, 3) |
| Treatment 1A–4A | Equipment, process, lab, safety and administration | 165, 186, 84, 59 (42, 52, 26, 10) | 40, 33, 15, 12 (11, 12, 4, 3) |
| Collection 1–4 | Equipment, sewer operation and repair, lift stations, monitoring, safety and administration | 96, 114, 65, 114, 105 (12, 22, 19, 37, 15) | 17, 21, 15, 22, 25 (5, 6, 5, 6, 8) |

The mapping uses the task tested in each prompt. Evaluating a drifting flow instrument counts as equipment upkeep. Interpreting a combined-stream load belongs to process control. Sample handling belongs to laboratory analysis. A pump-curve question can assess equipment knowledge while a wet-well cycle tests station operation. Every item receives at most one domain per track.

Echelon excludes 60 practice and nine reserve items focused on suspended-growth inventory, return sludge or related measurements from the non-A sampler. Broadly applicable secondary clarification and aeration principles remain available. The A references include fixed-film equipment and processes, so their general questions remain useful. The chapter names alone cannot distinguish these cases.

## Reserved additions and resulting pools

The [shared treatment addition](../../server/wastewaterCourses/nyTreatmentExtra.ts) supplies 60 reserved items across the two treatment routes. Ten cover equipment evaluation and maintenance, twelve cover operation, twenty cover process decisions, eight cover laboratory work and ten cover safety or administration. The last set includes three calculation cases on hauling, crew time and spare stock. The [A-specific](../../server/wastewaterCourses/nyActivatedExtra.ts), [non-A](../../server/wastewaterCourses/nyNonactivatedExtra.ts) and [collection](../../server/wastewaterCourses/nyCollectionExtra.ts) additions contribute another 28, 29 and 57 items respectively.

| Route | Eligible reserve by domain | Included calculations | Distinct reserve size |
| --- | --- | --- | ---: |
| Treatment 1–4 | 35, 39, 55, 28, 23 | 5, 9, 10, 7, 6 | 180 |
| Treatment 1A–4A | 67, 65, 30, 26 | 11, 12, 7, 8 | 188 |
| Collection 1–4 | 35, 36, 26, 29, 31 | 8, 9, 7, 6, 10 | 157 |

**374 distinct reserved prompts** are available across these profiles. The two treatment tracks share 151 items. The collection reserve is separate. The 84 distinct calculations include those in the base reserves. Repeated exams can reuse items, particularly in small calculation pools. Prioritize additional collection station and administration calculations. Collection Grade 2 draws five of the seven available lift-station calculations. Collection Grade 4 draws seven of ten safety and administration calculations.

Before the ten additional questions were introduced, a development check generated 75 shuffled forms per grade, 900 in all, and checked 100 unique item IDs on each form, exact domain sizes and the corresponding calculation counts. A separate check evaluated all 84 arithmetic expressions using rational numbers before rounding to the displayed precision. The keys matched. Before publication, a qualified reviewer should independently check safety-sensitive wording, calculation assumptions, local terminology and the range of difficulty by grade. Preserve the [wastewater release process](WASTEWATER-COURSES.md#release-and-rollback-for-manus).

## Reference material for the shared additions

| Area | Basis |
| --- | --- |
| Equipment and pumping | [US Department of Energy pumping system sourcebook](https://www.energy.gov/sites/prod/files/2014/05/f16/pump.pdf), particularly wear, seals, pump curves and life-cycle costs. [Pennsylvania DEP pumps and hydraulics, Unit 4](https://files.dep.state.pa.us/water/bsdw/operatorcertification/TrainingModules/WW-9%20Pumps%20and%20Hydraulics_WB_Final.pdf). Follow site controls and equipment-specific instructions in the field. |
| Treatment | US EPA [municipal wastewater primer](https://www.epa.gov/sites/default/files/2015-09/documents/primer.pdf), [preliminary treatment](https://www.epa.gov/system/files/documents/2023-10/tawebinar_preliminarywastewatertreatment_230725.pdf), [trickling filters](https://www.epa.gov/system/files/documents/2022-10/trickling-filters-factsheet.pdf) and [UV disinfection](https://www.epa.gov/sites/default/files/2015-06/documents/uv.pdf). |
| Laboratory and records | US EPA [NPDES inspection manual, Chapters 5–7](https://www.epa.gov/sites/default/files/2017-01/documents/npdesinspect.pdf) and [monitoring and reporting, Chapter 8](https://www.epa.gov/sites/default/files/2015-09/documents/pwm_chapt_08.pdf). Each plant's permit and approved methods govern actual reporting. |
| Safety and administration | [New York PESH](https://dol.ny.gov/public-employee-safety-health), OSHA [hazardous energy](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147) and [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), and [EPA water-sector security resources](https://www.epa.gov/waterresilience/epa-cybersecurity-water-sector). Budget cases use the fictional terms stated in each problem. |

## Separate 500-question treatment draft

The [December 18 draft](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md) has 350 conceptual items and 150 calculations. Its [manifest](../../content/us-banks-v2/ny-wastewater-treatment/manifest.json) identifies a local candidate with proposed question numbers. The question file matched its recorded SHA-256. All 500 item IDs and stems are distinct, and every row has review status `unreviewed`. Its 84 Part 650 questions and 416 technical questions span multiple grades. The module labels include 72 activated sludge items, 40 fixed-film items and 35 lagoon items. They provide no separate equipment upkeep and operation quotas or item-by-grade approval.

The grade sampler draws zero questions from this draft. Before any future use, verify current rules with the issuers, obtain operator review at item level, map each eligible task and grade, resolve overlap with practice and reserved content, and follow the governed import and access process separately.
