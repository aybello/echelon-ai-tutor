# US operator practice formats · December 2026

For the current inventory including graded forms, see the [grade alignment register](GRADE-ALIGNMENT.md). The table below records the original review.

The [route register](us-format-review-2026-12.json) covers all 179 mock links that had an outstanding format check in the December review. These links span 45 states. The full catalogue covers 50 states and four subjects. Multiple links can open the same purchased course.

The `practice` fields describe the default Echelon session. The separate `observed` fields record what the cited source supports. A null value means the specific number was not established for the entire route. Do not replace it with the practice setting. Check the source edition and candidate notice before claiming a particular exam match. The `action` field records the review recommendation, including any open questions. Each practice score measures performance on that attempt. It cannot confer licensing eligibility, continuing education hours or regulator approval.

| Finding | Links | Release decision |
| --- | ---: | --- |
| Confirmed | 3 | Keep the supported settings for the stated scope. |
| Change | 7 | Apply the California, Delaware, Mississippi and Oklahoma rules below. |
| Variable | 63 | Give learners the choice of extended practice on 54 WPI routes. Three Class IV treatment routes already use 110. Two mixed New Mexico routes, two Ohio routes and two Wyoming independent passes require distinct treatment. |
| Partial | 68 | Retain verified rules. Identify the remaining settings as practice assumptions. |
| Practice | 38 | Limit claims to the topics and study tools provided. These may span multiple credentials, have no direct examination or lack adequate published evidence. |

### Changes in the shared quiz

* **California treatment** keeps mixed practice and offers separate [Grade II](https://www.waterboards.ca.gov/water_issues/programs/operator_certification/docs/grade_ii.pdf) and [Grade III](https://www.waterboards.ca.gov/water_issues/programs/operator_certification/docs/grade_iii.pdf) forms. Grade II has 50 statements, 30 multiple-choice questions and 10 math problems in 150 minutes. These carry 1, 2 and 4 points respectively. The two minimums are 105/150 overall and 20/40 in math. Grade III has 25 statements, 20 multiple-choice questions, six case-based multiple-choice items and 10 math problems in 210 minutes. Statements carry one point and other answers carry two. Both 68/97 overall and 10/20 math are required. The case scenarios and topic mix are Echelon practice material.
* **Delaware** uses 75% on all three affected routes. The signed session preserves 70% for existing attempts. [DNREC](https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/) includes true/false on the wastewater exam. General, Level I and Level II forms each use 90 multiple-choice questions and ten true/false statements. Echelon sets this ratio. The [drinking-water rule](https://www.law.cornell.edu/regulations/delaware/16-Del-Admin-Code-SS-4463-7.0) applies to each classification and category. A combined practice score cannot stand in for a separate endorsement exam.
* **Mississippi** follows [PSI bulletin 7764](https://test-takers.psiexams.com/api/content/bulletin/7764) for the four-hour wastewater timer on collection I-C/II-C and treatment I–IV. The shared treatment course uses the Mississippi clock only with a matching state. Previously issued deadlines remain binding.
* **Oklahoma** uses 50 questions for [distribution and collection technicians](https://oklahoma.gov/content/dam/ok/en/deq/documents/water-division/distribution-collection_study_guide.pdf). Each practice form covers both systems. Thirty-five correct earns the equivalent of 70 out of 100 points. The oral alternative and the broader operator classifications remain separate.
* **New Mexico** adds a dedicated [WS3 session](NM-WS3.md) with 120 scored questions and 84 required. The three hours and topic quotas are Echelon practice settings. Keep the existing mixed practice available. Resolve the separate correction to question 18 before promoting the general supply bank.
* **Maryland** requires 69.5% on the specified forms. With 100 equally weighted scored items the first whole score that qualifies is 70. Revisit the calculation if the item count or weighting changes.

### Variable trial counts

Where a reviewed WPI outline allows up to ten trial items, the optional 110-question practice form uses the maximum. The standard 100-question form remains available. Keep both in the same quiz layout. The longer attempt has its own timer and answers. The server chooses and conceals the ten unscored items until submission. Those items do not enter scored attempts, module totals or pass calculations. Use the canonical URL in the register and append `&mode=extended` only when the current [extended practice map](../../shared/extendedMock.ts) includes that pairing. The [later review](WPI-NY-ALIGNMENT.md) adds 19 options to the 54 in the earlier register. Do not apply this option by state alone. The grade, certification body and course must agree.

The three already extended Class IV links are Alaska, Georgia and Virginia. Ohio permits a variable trial proportion. The [Wyoming and Tennessee wastewater grade selectors](STATE-WASTEWATER-ALIGNMENT.md) now offer practice at the maximum of ten trials for each documented numbered grade. General practice stays at 100 scored questions. The actual trial count may differ.

### California content boundaries

The California grade selector uses 237 pinned source identities and 136 server-only additions. The latter contain 106 true/false statements, 18 case items and 12 worked calculations. Grade III draws one problem each on nitrogenous BOD, polymer use and pumping efficiency alongside seven other calculations. Four alternatives for each new calculation area allow rotation. General practice items 6 and 14 are excluded from the grade forms pending review of the distinction between qualifying operating experience and credit for comparable duties under the [state regulations](https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/current-regulations.pdf), particularly section 3684. Check this distinction before relying on the general bank for individual eligibility advice.

### Release checks

Run the repository’s [isolated tests](../test-safety.md) for `server/usFormatReview.test.ts`, `server/regionalWastewaterMocks.test.ts`, `server/californiaGradePool.test.ts`, `server/ws3Pool.test.ts`, `server/mississippiMockTiming.test.ts`, `server/delawareMockScoring.test.ts` and `client/src/components/MockExamShell.usWastewater.browser.test.ts`. Check the combined retail catalogue with `scripts/audit-us-catalogue.ts` against the current public inventory. Confirm all 179 paths in the combined release, especially the four ABC routes supplied by the separate course-page changes.

Use an authorized test checkout to verify the purchased product, US currency and applicable tax, receipt, access restoration, a scored attempt and tutor review. Repeat after a payment retry and revocation. Keep private content and payment identifiers out of reports. Verify live inventory, course metadata and the deployed build independently. A clean local run cannot attest to those systems.
