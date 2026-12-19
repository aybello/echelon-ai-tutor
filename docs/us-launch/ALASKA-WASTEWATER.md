# Alaska wastewater exam preparation

Reviewed 19 December 2026 UTC. Alaska has eight shared WPI preparation options across two wastewater streams. A separate Alaska Wastewater Stabilization Pond (WWSP) route offers free study only at `/us/courses?state=AK&stream=wastewater-treatment&lesson=wwsp`.

## Which course fits

| Alaska DEC target | WPI preparation | Course keys |
| --- | --- | --- |
| Wastewater Treatment (WWT), Provisional or Level 1, then Levels 2–4 | Treatment I, II, III, IV | `wpi-class1-wastewater` through `wpi-class4-wastewater` |
| Wastewater Collection (WWC), Provisional or Level 1, then Levels 2–4 | Collection I, II, III, IV | `wpi-class1-water-coll` through `wpi-class4-water-coll` |
| WWSP | DEC’s separate in-house exam | Free Alaska pond guide only |

- Provisional and Level 1 share the Class I exam in each stream. A Provisional operator seeking an upgrade should check the experience requirements and submit the upgrade application to DEC. Passing the shared exam does not automatically confer Level 1.
- To sit for Levels 2–4, candidates need a valid passing score one level lower in the same system type. The score is valid for three years from January 1 of the exam year or while certification in that system type stays active. A treatment score cannot qualify a candidate for a collection exam.
- For purchase and access checks use the registry course keys above. The collection question banks use the longer `wpi-classN-wastewater-coll` spelling. Both wastewater streams use the shared WPI course family.

## Pond classification and credit

Under [18 AAC 74.006(1)](https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.006&secEnd=18.74.006), a public or private wastewater system falls within the operator rules if it has at least 100 service connections **or** is used or intended for use by at least 500 people per day. For covered facilities [18 AAC 74.120(b)(1)](https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.120&secEnd=18.74.120) requires **both** a 1–30 point score and unaerated ponds as the only secondary treatment to classify as WWSP. An aerated lagoon or a polishing pond after a secondary treatment process fails that test. Confirm the facility classification with DEC.

[18 AAC 74.020–.050](https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.020&secEnd=18.74.050) separates exam admission from certification. For WWSP, an applicant normally needs the written exam, a diploma, GED or 12 years of education, and three months of operating experience at a classified WWSP system. Section .050(i)–(k) covers alternatives, including approved training for the experience requirement. Experience used to substitute for education cannot count twice. Applicants also need the state application and fee. DEC’s prior guidance recognizes WWT certificates from Provisional through Level 4 for pond coverage. Existing certificate holders should check with DEC before seeking another credential.

The free guide offers five notes and eight original questions. It gives no training credit or experience substitution. Keep WWSP out of shared Class I checkout. Before offering a paid WWSP course, verify DEC’s exam description, study guide and formula sheet, then review a dedicated bank against that scope.

## Sources and release limits

- Checked the [Alaska Legislature’s operator regulations](https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.006&secEnd=18.74.120) directly, including exam progression, WWSP experience and facility classification. [Cornell LII’s copy of section .050](https://www.law.cornell.edu/regulations/alaska/18-AAC-74.050) also displays Table A for conventional certificates.
- The [DEC exam notice](https://dec.alaska.gov/water/operator-certification/info-for-written-and-proctored-online-exams/) and [DEC pond page](https://dec.alaska.gov/water/operator-certification/wastewater-stabilization-ponds/) returned HTTP 403 during this review. Alaska’s choice of the 2025 standardized exams, joint Provisional/1 naming and in-house pond exam rely on October’s DEC evidence in [usExamResearch.ts](../../shared/usExamResearch.ts). Recheck these notices before advertising a specific exam edition or current registration arrangements.
- Checked all eight English [WPI 2025 outlines](https://gowpi.org/services/2025-need-to-know-criteria/), page 4. Each has 100 scored items and may add up to 10 unscored items. The calculation counts within the 100 are 10, 12, 14 and 16 for treatment I–IV and 10, 10, 12 and 16 for collection I–IV. These describe WPI’s exams. They do not establish mock-exam weighting or WWSP coverage.
- Pond cases draw on the [EPA lagoon troubleshooting manual](https://www.epa.gov/system/files/documents/2024-02/lagoon-troubleshooting-manual.pdf), sections 3A–3C, 3E, 4A and page 42. For nominal detention use volume divided by flow, consistent with [the wastewater formula table](https://gowpi.org/download/6392/?tmstv=1711655312). The sentence on page 14 of the EPA manual reverses this ratio. Gallons divided by gallons per day gives days.
- [Focused tests](../../client/src/lib/alaskaPondGuide.test.ts) verify the eight course matches, local labels, source links, answer structure and calculations. These checks do not certify production checkout, enrollment or deployment.
