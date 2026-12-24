# Ohio operator study paths

Reviewed December 24, 2026. The [Ohio study plans](../../client/src/lib/usStudyPaths/oh.ts) add 14 class selections and 42 original worked cases to four existing independent courses. Each path has three steps. An operator can read a case, check the solution, practice its topic and return to the same step.

## Choose the Ohio class

Use the certificate name on the Ohio application. In the direct Ohio EPA program, choose the **Ohio** class even when the underlying WPI number differs. For example, an Ohio Collection I candidate selects Ohio Collection I. The provider handles the corresponding WPI Collection II exam.

| Existing course | Ohio classes | Direct WPI exam names in Ohio’s chart | Practice focus |
| --- | --- | --- | --- |
| [Water Supply](../../content/us-banks/oh-water-treatment/config.json) | A, I, II, III, IV | A maps to Very Small Water System. I–III use the corresponding numbers. | Well checks, treatment barriers, process trials, capacity and management decisions |
| [Water Distribution](../../content/us-banks/oh-water-distribution/config.json) | I, II | Distribution I and II | Field checks, storage, pressure and cross-connections |
| [Water Reclamation](../../content/us-banks/oh-wastewater-treatment/config.json) | A, I, II, III, IV | A maps to Small Wastewater Treatment. I–III use the corresponding wastewater treatment numbers. | Small systems, solids, biological treatment, nutrients and permit decisions |
| [Wastewater Collection](../../content/us-banks/oh-wastewater-collection/config.json) | I, II | Ohio I maps to WPI II. Ohio II maps to WPI III. | Inspection, entry restrictions, flow and pumping diagnostics |

**Class IV** has separate Ohio requirements for supply and reclamation. The Class IV paths provide management cases only. Confirm current instructions with Ohio EPA before preparing for the assessment. Neither course directs candidates to WPI Class IV.

**Exam scope.** The names and class relationships come from the state sources below. Echelon chose the topics and examples as independent study. The chart does not establish whether Ohio uses standardized or customized wastewater content. No path promises an exam blueprint, eligibility, training credit or a particular score. Grade selection stays inside the existing bank and pass.

## Timed practice

Page 1 of the January 2024 handbook gives these formats for the direct Ohio EPA program. Check the current exam notice before relying on its time limits.

| Ohio certificate | Forms | Total questions | Scored | Unscored | Minutes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Water Supply A and Water Reclamation A | 2 | 50 | 50 | 0 | 120 |
| Water Supply I–III and Water Reclamation I–III | 6 | 110 | 100 | 10 | 180 |
| Water Distribution I–II and Wastewater Collection I–II | 4 | 110 | 100 | 10 | 180 |

The [server selector](../../server/ohioMockPool.ts) draws from visible questions in the chosen course. Echelon sets practice weights for the whole form. The signed exam session determines the unscored positions separately. Neither the sample weights nor the questions represent an official Ohio blueprint.

- **Class A** draws from 70 selected water supply items or 83 selected reclamation items. Supply focuses on wells, residuals, feed equipment, monitoring and safety. Reclamation includes pond operations, elementary biological treatment, disinfection and sampling. Each eligible item must match its pinned question number, chapter, wording, ordered choices, correct index and calculation flag. Extensions cannot silently enter these sets.
- **Numbered classes** use different mixes of the bank’s technical chapters. Examples include 14 source water questions for Supply I and 8 for Supply III, and 5 nutrient removal questions for Reclamation I and 12 for Reclamation III. An approved expansion can contribute visible questions in the same chapters. The selector excludes the general certification chapter, collection administration and distribution question 172 on credential progression.
- A missing quota blocks the form. The selector never shortens the draw or fills a technical gap with another chapter. Class IV remains study only.

The five shared water routes already matched by the Ohio catalogue also use the 110-question format in an unambiguous Ohio study context. These are water supply I–III and distribution I–II. Other states, the Canadian versions of the shared courses and existing general attempts keep their own formats. Grade choices on the independent Ohio courses do not change access to the shared courses. Results history still groups attempts by course.

## Sources checked

- [Ohio EPA professional operator exam equivalency chart, revised June 2025](https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/ABC-EEC.pdf) gives the direct program mappings and explains how to select the Ohio exam.
- [Ohio EPA operator certificate factsheet, March 2023, page 1](https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/How%20to%20become%20operator%20factsheet.pdf) identifies the classes for all four disciplines and calls out Class IV separately. The paths use this source only for class distinctions. Check current experience and application rules separately.
- [Ohio EPA examination handbook, January 2024, page 1](https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/WPI-OH-Handbook%20Jan%202024%20new.pdf) lists separate Class A exams for supply and treatment. Its exam table covers the 12 direct classes in the state chart. It omits Class IV.
- [WPI comparison of Ohio certification routes](https://gowpi.org/certification/ohio-epa-certification/) lists different class relationships for the voluntary C2EP route. For instance, C2EP Collection IV corresponds to Ohio Collection II. Keep that route separate from direct Ohio EPA exam registration.

## Verify before release

1. Open `/us/practice/oh-wastewater-collection?country=US&state=OH&studyPath=collection-i&step=2`. Confirm Class I opens the camera inspection case. Topic practice should select **Inspection, CCTV and condition assessment**. Return to the same case.
2. Use the [study path helpers](../../client/src/lib/usStudyPaths/index.ts) to check all 42 steps against the module names in each course’s `questions/bank-250.json`. Each path uses three different modules. Confirm that links for another state or a different bank cannot open the selected Ohio case.
3. Run the [selector tests](../../server/ohioMockPool.test.ts) with the [safe test setup](../test-safety.md). Check the Class A and IV boundaries in both treatment courses. Class A should issue exactly 50 questions. A request for a Class IV mock must fail.
4. With an authorized test pass, confirm a numbered form contains 110 questions and scores only 100. Verify that the 10 unscored positions stay hidden during the attempt and that resuming preserves them. Check that an unrelated pass cannot start an Ohio form.
