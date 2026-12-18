# Operator Academy pilot review

The catalogue has 28 courses, 118 modules and 1,625 slides. The courses still issue non-credit pilot records. This review covers course software, assessment design, worked examples and illustrations. It does not establish regulatory recognition or site operating authority.

## Course guide

The locations below use the module and slide numbers shown to a learner. The 20 interactive examples are optional. Switching examples does not save an answer or affect progress. The other 18 illustrations replace existing artwork in place.

| Course | Where to look | Learning point |
| --- | --- | --- |
| Basic Safety | 1.4, 1.5, 2.4, 2.7 | Compare air sampling coverage and read the control hierarchy, PPE zones and vault labels. |
| Basic Hydraulics | 3.7 | Check a pump against an application-specific suction margin. |
| Basic Math | 3.6 | Compare tank areas when diameter is mistaken for radius. |
| Chlorination Principles | 2.6 | Change flow at constant concentration and follow the mass per day. |
| Basic Instrumentation | 2.7 | Compare wetted and dry electrodes without inferring accuracy from fill alone. |
| Distribution Overview | 2.6 | Compare qualitative pressure transients. |
| Supervisor Essentials | 2.6 | Trace a handover when supporting evidence is missing or verified. |
| Drinking Water Compliance | 3.4 | Distinguish triggered reporting from routine laboratory review. |
| Water Treatment Process Control | 4.4 | Redistribute flow across two filters at constant combined loading. |
| Wastewater Process Control | 1.5, 4.4 | Trace effluent, return and waste separately, then balance stored solids. |
| Sampling and Data Quality | 3.7 | Compare duplicate pairs with the same absolute difference. |
| Disinfection and CT | 2.6 | Compare prescribed next-column selection and permitted adjacent interpolation. |
| Coagulation and Filtration | 1.5 | Compare the six bench means with their pH flags. |
| Instrumentation and SCADA | 1.4, 2.4 | Check a live zero and follow feedback to the controller. |
| Distribution Water Quality | 1.6 | Compare drawdown and nominal exchange. |
| Collection Systems | 2.4 | Compare delivered pumping with inflow to estimate time to fill. |
| Activated Sludge Troubleshooting | 2.3 | Compare 30-minute settling volumes at fixed MLSS. |
| Water Treatment Concepts | 2.3, 3.3 | Follow floc formation and compare filtration with backwash. |
| Wastewater Treatment Concepts | 2.3, 3.3 | Follow primary and secondary clarification paths. |
| Sludge Thickening | 1.8 | Change volume at constant dry mass. |
| Sludge Digestion | 1.10 | Account for volatile solids entering and leaving. |
| Sludge Dewatering | 1.6 | Relate cake moisture to hauling cost. |
| Lift Stations | 1.3, 1.4, 2.10, 3.3 | Read the force main, station layouts, wet well and level sensor labels. |
| Effluent Filtration | 2.5 | Compare loading as beds come offline. |
| Reverse Osmosis | 2.3 | Divide feed between permeate and concentrate. |
| Lime Softening | 1.3 | Compare calcium and magnesium on a common hardness basis. |
| Fluoride | 3.8 | Separate natural background from calculated addition. |
| Chloramines | 2.5 | Change the mass basis between N and NH₃. |

## Verification and maintenance

- The original course JSON remains the historical edition. The server applies the corrections in `server/ceu/revisions` at catalogue load. Generate review materials from `publicCeuCourse` and `ceuModuleSlides` to see the current lessons. Never distribute the raw course or assessment files to learners.
- Keep the original module IDs, slide order, version and exam manifests for learners in progress. Changes to a question, options or key get a new ID. A previous check answer is historical information only. An existing exam reopens with its issued questions and ordering. The feedback fixes describe the misconception independently of displayed position.
- The revised Concepts banks contain 80 questions. In 10,000 simulated attempts per course, selecting the second-shortest uniquely ranked answer and scoring ties as misses never reached 80%. This tests a specific cue. Review actual item performance and distractor choices after sufficient use.
- The reference for the CT illustration is [Health Canada, Appendix A, Table A.4](https://www.canada.ca/en/health-canada/services/publications/healthy-living/guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium/page-11-guidelines-canadian-drinking-water-quality-guideline-technical-document-enteric-protozoa-giardia-cryptosporidium.html). The example uses 15 °C, 0.8 mg/L free chlorine and 3-log Giardia inactivation. Confirm the applicable facility method before any use in credit calculations.
- The measurement terms follow the [JCGM vocabulary](https://jcgm.bipm.org/vim/en/2.39.html). Pump margin guidance comes from the [Hydraulic Institute](https://www.pumps.org/2026/10/14/what-is-npsh-margin-and-how-is-it-determined/). See also the [Wisconsin DNR suspended growth guide](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyGuideSuspendedGrowth.pdf).
- The CEU tests cover prior and current grading, every slide sequence, objectives, worked calculations, public projections and visual placement. The MySQL integration suite exercises failed and passing attempts for all 28 courses. Browser tests exercise guest access, keyboard controls, mobile layout, save recovery and a pilot certificate.
- The aeration scene passed repeated flow, selection, exploded, diagram, reopen and close checks using Chromium software WebGL. Include a physical phone and a hardware-accelerated desktop in device acceptance testing.

## Source review still required

The six existing Ontario source URLs returned HTTP 403 from the review environment. Preserve their original access dates. Confirm the in-force version and the version applicable to any dated event. These are starting points for review. Record the clause, effective date, system category, applicability, exemptions, reviewer and review date for each determination.

| Priority and scope | Sources to check | Outstanding determination |
| --- | --- | --- |
| 1. Drinking water compliance and sampling | [Safe Drinking Water Act, s. 18](https://www.ontario.ca/laws/statute/02s32), [O. Reg. 170/03, Schedule 16](https://www.ontario.ca/laws/regulation/030170), [technical bulletin](https://www.ontario.ca/page/technical-bulletin-adverse-drinking-water-test-results-reporting-requirements-and-exemptions) | For each case identify the result, reporter, trigger, recipients, verbal and written clocks, required responses and any exemption. Check the source of the 24-hour clock. |
| 2. Treatment, coagulation and disinfection | [Ontario disinfection procedure](https://www.ontario.ca/page/procedure-disinfection-drinking-water-ontario) and the applicable licence and permit | Verify target credit, table selection, approved hydraulics, monitoring and permitted interpolation. |
| 3. Distribution and repair | [Watermain disinfection procedure](https://www.ontario.ca/page/water-main-disinfection-procedure) | Check break category, isolation, sampling, documentation and authority to restore service. |
| 4. Drinking water roles and instrumentation | [O. Reg. 128/04](https://www.ontario.ca/laws/regulation/040128) | Check sections 23 and 25–27, designation, shift authority, records and exceptions. |
| 5. Wastewater process control, collection and activated sludge | [Licensing guide](https://www.ontario.ca/page/licensing-guide-wastewater-operators), [O. Reg. 129/04](https://www.ontario.ca/laws/regulation/040129) and site approval | Check operator duties, overflow and bypass triggers, escalation, required contacts and reporting times. |

For the nine specialist courses, 88 source placements across 36 modules now display print references without a link. Check the cited sections against licensed editions and record page numbers where available. The working Sacramento State math course index replaces the empty general training page. It identifies training options and does not verify a licensed manual.

## Before any credit-bearing release

[OWWCO provider guidance](https://owwco.ca/training-providers/) distinguishes Director approval for drinking water from assessment of wastewater CEU value. Review each course and delivery method separately. Keep written decisions, approved course IDs, applicable dates and the covered edition on file.

Document identity checks, participation and attendance evidence, validated instructional time, mastery criteria, trainer qualifications, learner contact and evaluation. Confirm certificate requirements with the provider, including provider and learner names, course title, start and completion dates, approved hours or CEUs, applicable wording, course ID and authorized signature. Assign an authorized person to upload and reconcile eligible completions in WWOCS.

The current completion path never assigns an approval ID. The export formatter requires a matching ID recorded at award time and a numeric operator ID. Supplying a later ID cannot convert an existing pilot record into credit. No application, credit award or upload is part of this change.
