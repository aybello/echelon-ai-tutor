# North Carolina study paths

Checked December 24, 2026. The [North Carolina plans](../../client/src/lib/usStudyPaths/nc.ts) organize 57 original teaching cases into 19 paths across four existing question banks. Each step opens one chapter of its course. The grade identifies a suggested sequence of topics. Practice draws from the shared bank for that course and may include material outside the selected grade.

| Course | Study choices | Boundary |
| --- | --- | --- |
| `nc-water-treatment` | C, B and A Surface. D, C, B and A Well. | Only these seven choices link to existing grade-specific mocks. D-Surface is absent from DEQ’s outline. |
| `nc-water-distribution` | D through A Distribution | D is foundational practice. The posted A/B/C manual does not establish a D blueprint. Cross-Connection and Backflow has a separate outline. |
| `nc-wastewater-treatment` | Biological WW1 through WW4 | Excludes Physical/Chemical PC1 and PC2, land application, surface irrigation, subsurface systems and animal waste credentials. |
| `nc-wastewater-collection` | Collection CS1 through CS4 | Sewer collection is separate from biological treatment and drinking water distribution. |

## Evidence for drinking water

- The [DEQ exam page](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-exams) lists the distribution grades and allows three hours for drinking water exams. The [DEQ FAQ](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-faqs) confirms multiple choice and a passing score of at least 70 percent.
- The [Well and Surface outline](https://www.deq.nc.gov/water-quality/operator-certification-files/dw-files/needs-knows-2021-well-and-surfacepdf/download?attachment) covers A/B/C Surface on PDF pages 1–3 and A/B/C/D Well on pages 4–7. The two A tracks each list 70 questions including 15 calculations. The remaining five each list 45 including 10 calculations. The existing [mock settings](../../shared/municipalMock.ts) remain in force.
- The [Distribution manual](https://files.nc.gov/ncdeq/Water%20Quality/Operator_Certification_Files/DW_Files/DW_Downloads/Distribution-NTK-52119.pdf) marks topics by A, B and C. Its topic marks do not specify grade-level item counts. D appears in DEQ exam results. Confirm the current outline and eligibility with DEQ.

## Evidence for wastewater

- [DEQ exam information](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/wastewater-operator/ww-and-aw-operator-exam-information) separates biological, physical/chemical, collections and specialty credentials and identifies 70 as passing. The [Grade III and IV manual](https://www.deq.nc.gov/needs-know-biological-grade-iii-iv-2019pdf/download?attachment) reproduces 15A NCAC 08G .0504(a), which specifies 70 percent of available points. The exam page and [application](https://www.deq.nc.gov/water-resources/pws/ww-operator-certification/20261109-ww-exam-applicationpdf/download?attachment) do not establish the number of questions or a fixed test duration. Separate morning and afternoon start times do not determine exam length.
- [DEQ training materials](https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/wastewater-operator/downloads-ww#NeedsToKnowNTKDocumentsManuals-9232) include the [WW1](https://www.deq.nc.gov/water-resources/pws/ww-operator-certification/ntk-ww1-2019pdf/download?attachment) and [WW2](https://www.deq.nc.gov/water-resources/pws/ww-operator-certification/ntk-ww2-2019pdf/download?attachment) manuals. The combined WW3 and WW4 manual starts those respective outlines on PDF pages 11 and 41. Required teaching hours are course standards and cannot be converted to exam weights.
- The [Collection manual](https://www.deq.nc.gov/needs-know-collection-systems-2004pdf/download?attachment) marks individual objectives I–IV. Use its markings for topic selection. The 2004 edition is a historical training outline. Current safety requirements, permits and facility procedures govern work in the field.

## Release checks

1. Open `/us/practice/nc-water-treatment?country=US&state=NC&studyPath=c-surface&step=2`. Verify that the jar test opens the coagulation chapter and that returning restores step 2. The existing mock should select C-Surface.
2. Use `studyPath=d-distribution` in the distribution course, `ww4` in biological treatment and `cs3` in collection. Check the scope, source and chapter links. Those plans should offer no grade-specific mock.
3. Compare each step with its bank’s module names and verify existing preview and course pass restrictions with and without access. No new product, exam, certification credit or entitlement follows from opening a plan.
