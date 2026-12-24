# Drinking water treatment in Colorado, Iowa and Missouri

Review date 24 December 2026. This AI-assisted review covers the three original treatment banks in the repository and their chapter overviews. It excludes proposed bank expansions, other exam products and the production database. The [14 study plans](../../client/src/lib/usStudyPaths/waterCentral.ts) add 42 original worked cases inside the existing practice course. Plant examples use the conditions stated in each case. State decisions, approved procedures and the current exam notice govern actual practice.

| Bank | Items checked | Item edits | Chapters checked | Chapters revised | Study choices |
| --- | ---: | ---: | ---: | ---: | --- |
| [Colorado](../../content/us-banks/co-water-treatment/) | 250 | 31 | 12 | 7 | D, C, B, A, S Water, T |
| [Iowa](../../content/us-banks/ia-water-treatment/) | 250 | 36 | 12 | 7 | I, II, III, IV |
| [Missouri](../../content/us-banks/mo-water-treatment/) | 250 | 34 | 12 | 7 | D, C, B, A |
| Total | 750 | 101 | 36 | 21 | 14 |

## How the material was reviewed

The review compared each prompt, answer choices, keyed answer text, explanation and worked steps. Matching items were grouped after sorting choices, then each original answer position was checked separately. The 750 placements contain 280 distinct original items under this comparison. Of those, 228 occur in all three states, 14 occur in two states and 38 occur once. Most of this is shared technical practice. The bank count cannot establish grade-specific coverage.

The arithmetic check recalculated the 58 distinct numerical problems in positions 193–250 from the case data, compared each result at the stated precision with all three keyed answers and checked the final worked steps. The 174 numeric answer positions agree with the calculations under the stated or clarified assumptions. The revisions distinguish active chlorine by weight from product concentration, specify tank and pipe geometry, and address the motor energy question. In question 231, 50 hp × 0.746 kW/hp × 20 hours gives 746 kWh of mechanical output. Electrical consumption requires efficiency. The corrections retain IDs and answer positions. Twenty-one item placements have revised choices.

The chapter changes address credential boundaries, gas alarm response, permit entry, energy isolation, the use of blanks and duplicates, sample deadlines, chemical strength, disinfectant compliance, coliform follow-up and corrosion control. Check the [reviewed wording](../../content/central-review-2026-12/edits.json) against [the fresh-read implementation](../../server/centralCourseReview.ts). A mismatch with a stored item or chapter leaves its current version untouched. Verify the displayed version after deployment.

## State evidence

- **Colorado.** [Regulation 100, 5 CCR 1003-2](https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2) §§100.4.2–4 use design flow, treatment technology and the highest applicable process class. The Division can adjust a classification. Section 100.10.5(d) includes exactly 3,300 people for Class S Water when the facility is D treatment, 1 distribution or both. Item 9 and the chapter now include the boundary. Section 100.10.5(c) sets distinct conditions for T, including fewer than 100 people per day. Section 100.14.5(b)–(c) addresses regulatory training and the minimum exam score. The [CCWP study page](https://cdphe.colorado.gov/ccwp-need-to-know-criteria-and-study-resources) returned HTTP 403 during this review. Details about custom exam preparation rely on [the earlier CCWP source notes](../../shared/usExamResearch.ts). Confirm current CCWP criteria before claiming an exam match.
- **Iowa.** [567 IAC Chapter 81](https://www.legis.iowa.gov/docs/iac/chapter/09-30-2026.567.81.pdf) rule 81.4 uses treatment process and average daily pumpage. Grade A is a distribution classification under 81.5(3). System type, population and treatment restrictions all matter. Check 81.6 for training. The [DNR portal](https://programs.iowadnr.gov/opcertweb/) links WPI study material. Use the [DNR eligibility instructions](https://www.iowadnr.gov/environmental-protection/water-quality/certification-licensing-programs/drinking-water-wastewater-operator-certification) for applications.
- **Missouri.** [DNR PUB2185](https://dnr.mo.gov/document-search/drinking-water-treatment-operator-certification-pub2185/pub2185) identifies the D through A ladder. The [DNR exam table](https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams) maps those letters to WPI Water Treatment I through IV beginning January 1, 2027. The study plans retain their local course links across the transition. Verify the [separate timed routes](MISSOURI-MOCKS.md) independently.

## Technical checks worth repeating

| Issue | Expected learner guidance | Reference |
| --- | --- | --- |
| Coliform holding time | Start test medium incubation within 30 hours of collection. Allow for processing after receipt. Duplicates check precision. | [40 CFR 141.852(a)(3)](https://www.law.cornell.edu/cfr/text/40/141.852) |
| Positive samples | Follow repeat-sampling rules promptly and check the criteria that trigger an assessment. | [40 CFR 141.858](https://www.law.cornell.edu/cfr/text/40/141.858) and [141.859](https://www.law.cornell.edu/cfr/text/40/141.859) |
| Entry residual | A filtered surface water system must avoid remaining below 0.2 mg/L at entry for more than four hours. Respond promptly to a low reading. Check the chlorine MRDL using its separate averaging rule. | [40 CFR 141.72(b)(2)](https://www.law.cornell.edu/cfr/text/40/141.72), [141.65](https://www.law.cornell.edu/cfr/text/40/141.65) and [141.133(c)(1)](https://www.law.cornell.edu/cfr/text/40/141.133) |
| Chlorine and confined spaces | Leave an affected area and alert designated personnel. Entry requires authorization and all applicable controls. | OSHA [emergency response](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.120), [respiratory protection](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.134) and [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146) |
| Trench protection | Exactly five feet is outside the shallow-excavation exception. Even a shallower excavation must satisfy the competent person criterion unless entirely in stable rock. | OSHA [1926.652(a)](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.652) |

Check the site’s applicable requirements separately. Open each course’s certification, laboratory and safety chapters, then verify the revised questions in practice and new reviews. Prior signed attempts may contain earlier wording. The review establishes no professional approval, exam equivalence, production import or learner access.
