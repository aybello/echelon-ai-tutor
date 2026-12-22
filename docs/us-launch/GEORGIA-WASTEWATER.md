# Georgia wastewater exam preparation

Reviewed December 19, 2026. The [Georgia Board FAQ](https://sos.ga.gov/page/georgia-board-examiners-certification-water-wastewater-treatment-plant-operators-and) links each Georgia exam to a specific study guide. The [catalogue](../../shared/usExamRouting.ts) offers three biological treatment paths and one collection path. Each uses a shared course with [US dollar pricing](RELEASE-CHECK.md) on the US site.

## Board study guides

The table follows the PDFs linked directly by the Board. Each guide describes a standardized ABC exam with 100 scored questions and up to ten unscored items. Calculations count toward the 100. The four PDFs carry a 2017 copyright and an April 2023 reprint date. The Board links establish the subject and level to study. They do not establish that Georgia uses the [2025 outlines](https://gowpi.org/services/2025-need-to-know-criteria/) or these exact topic weights on a particular test date. Confirm the edition with the Board.

| Georgia credential | Board PDF | Course key | Topics per 100, page 3 | Calculations |
| --- | --- | --- | --- | ---: |
| Biological Class III | [Treatment I](https://www.gowpi.org/download/1147/?tmstv=1683650086) | `wpi-class1-wastewater` | 25, 25, 30, 10, 10 | 10 |
| Biological Class II | [Treatment III](https://www.gowpi.org/download/1153/?tmstv=1683650140) | `wpi-class3-wastewater` | 20, 25, 30, 15, 10 | 15 |
| Biological Class I | [Treatment IV](https://www.gowpi.org/download/1156/?tmstv=1683650160) | `wpi-class4-wastewater` | 15, 20, 35, 20, 10 | 18 |
| Wastewater Collection System Operator | [Collection I](https://www.gowpi.org/download/1188/?tmstv=1683666942) | `wpi-class1-water-coll` | 28, 20, 18, 18, 16 | 8 |

Treatment columns follow equipment evaluation and maintenance, equipment operation, treatment process, laboratory analysis, and safety, security and administration. Collection columns follow equipment, collection system operation and restoration, lift stations, monitoring and adjustment, and safety, security and administration.

Georgia Biological Class IV links to [Small Wastewater System Operator](https://www.gowpi.org/download/6293/?tmstv=1711393628&v=6294). The industrial credential links to [Physical/Chemical Industrial Waste Treatment Operator](https://www.gowpi.org/download/6287/?tmstv=1711393492&v=6288). Keep these separate from the four offers. Georgia has one mandatory municipal collection certificate. The WPI class numeral belongs to the study guide.

## Application and operating decisions

- [Board Rules 750-3-.01 through .04](https://rules.sos.ga.gov/gac/750-3) cover certification, responsibility, classes and education. For the standard biological route, Class III requires a 40-hour basic course, Class II requires Class III and 48 advanced hours, and Class I requires Class II with no additional course. The collection route lists 27 hours. Echelon supplies independent practice without approval credit.
- Class III and collection each list three months of experience for certification. Rule 750-3-.04(f) allows early testing in these categories. [Rule 750-4-.02](https://rules.sos.ga.gov/gac/750-4) and the [treatment](https://sos.ga.gov/how-to-guide/apply-be-wastewater-operator) and [collection](https://sos.ga.gov/how-to-guide/apply-be-wastewater-system-collection-operator) application checklists also describe documentation before exam eligibility. Ask the Board to resolve timing for an individual applicant. Class II and I require experience before the exam, with duration dependent on education.
- [Rule 391-3-6-.12](https://rules.sos.ga.gov/gac/391-3-6#391-3-6-.12) sets minimum plant classifications. For domestic activated sludge and trickling filter examples use permitted flow in million gallons per day. The table prints “1.0” for Class III, so the corresponding example uses exactly 1.0 MGD. The Division can require a higher class. For daily mass loading, use measured flow.
- [Rule 391-3-6-.05](https://rules.sos.ga.gov/gac/391-3-6#391-3-6-.05) distinguishes major spill criteria, immediate spill reporting, receiving water monitoring and general permit noncompliance reporting. The examples apply to the facts in each question. Consult the permit and full response plan for actual operations.

## Release checks

The [local study material](../../client/src/lib/georgiaWastewater.ts) adds eight field notes and twelve original ungraded scenarios outside paid question counts. [Focused tests](../../client/src/lib/georgiaWastewater.test.ts) verify course keys, class labels, linked guides, answer structure and calculation examples. Use the [shared bank audit](WPI-WASTEWATER-CHECKS.md#read-only-release-check-for-nine-states) to verify the underlying inventory. Its 2025 checks cannot establish a Georgia exam edition. Recheck shared Canadian examples, mock availability and state-specific checkout and account returns before promotion.
