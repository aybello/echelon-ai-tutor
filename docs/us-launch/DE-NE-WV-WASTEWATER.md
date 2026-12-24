# Wastewater treatment review for Delaware, Nebraska and West Virginia

Reviewed December 24, 2026. The [15 study paths](../../client/src/lib/usStudyPaths/wastewaterDeNeWv.ts) contribute 45 original worked cases across three shared state banks. Each path links three different existing chapters. All operating limits used as examples are illustrative. Check the facility’s current permit, assigned classification and procedures before taking action.

| Source bank | Questions reviewed | Content revisions | Calculations checked | Chapter notes revised | Worked cases |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Delaware](../../content/us-banks/de-wastewater-treatment/questions/bank-250.json) | 250 | 51 | 75 | 8 of 15 | 12 |
| [Nebraska](../../content/us-banks/ne-wastewater-treatment/questions/bank-250.json) | 250 | 60 | 63 | 8 of 11 | 15 |
| [West Virginia](../../content/us-banks/wv-wastewater-treatment/questions/bank-250.json) | 250 | 68 | 62 | 8 of 11 | 18 |

The review covered all 750 prompts, answers, distractors, explanations, supplied solution steps and 37 chapter overviews. Independent calculations from the scenario quantities agreed with all 200 numerical keys at the displayed precision. Changes clarify flow boundaries, residual types, filter residue checks, oxygen depletion, inventory and loading calculations. All 179 content revisions retain the correct answer position. The counts exclude punctuation-only cleanup.

The revised items produced no long-answer, short-answer or qualifier flags in the [answer cue check](../../scripts/lib/oitAnswerCues.mjs). All stems were at most 400 characters. Those checks supplement the individual correctness review.

## Delaware

[DNREC’s program page](https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/) lists separate written exams, multiple-choice and true/false formats and a 75% pass mark. The local course is **Levels I–II**. The Level III and IV stretch paths apply the same foundation to selected supervisory decisions. They do not establish exam coverage for those levels. The four-choice practice format also differs from the state’s mix of item formats.

The [Delaware regulations archive, 7 DE Admin. Code 7204](https://archive.regulations.delaware.gov/AdminCode/title7/7000/7200/7204.shtml) provides the detailed text used here. Sections 4–6 govern staffing, exemptions, points, license levels and experience. Section 7.5 requires an approved review course after two consecutive failures at a level. Section 8 distinguishes the OIT, temporary and emergency provisions. The reissuance clauses in §8.1.5 use less than and greater than two years. Question 25 avoids assigning the exact boundary. Check the [current rule](https://regulations.delaware.gov/AdminCode/title7/7204) and DNREC for that case. Calendar-dependent items were replaced with examination format and retake decisions.

## Nebraska

The [current operator program](https://dwee.nebraska.gov/surface-water/wastewater/wastewater-treatment-facility-operator-certification-program) identifies the Department of Water, Energy, and Environment (DWEE). The [exam page](https://dwee.nebraska.gov/surface-water/wastewater/wastewater-treatment-facility-operator-certification-program/schedule-exams) describes customized ABC exams. Question 1 and the chapter now use the current department name.

[Title 197](https://dwee.nebraska.gov/sites/default/files/titles/Title%20197%20Effective%2004-06-2020.pdf) governs this review. Chapter 1 addresses exemptions, including the director’s four-year lagoon provision. Chapter 2 distinguishes municipal lagoon Class L through 15 points from the other municipal classes and sets normal staffing, change notices and remote station conditions. Sections 009–010 prohibit substituting municipal and non-compatible industrial credentials for each other. Classes L and I–IV are the five study paths. The course excludes separate Industrial I–IV preparation. Chapters 3–5 cover provisional authority, temporary certificates, examination, renewal and allowed education substitutions.

## West Virginia

The [Secretary of State’s 64CSR5 filing](https://apps.sos.wv.gov/adlaw/csr/readfile.aspx?DocId=57052&Format=PDF), effective March 27, 2024, was read from the scanned official rule using optical character recognition. Sections 2 and 5 identify the Bureau for Public Health Commissioner as the domestic certification authority. The DEP Secretary is an alternative for Class H. Questions 1 and 20 correct the previous drinking water diversion and incorrect direction to WVDEP for municipal applicants. The rule excludes DEP-regulated industrial systems.

- Sections 3–4 define restricted HR and the treatment classes. The Class H path covers HR only within the eligible homeowner’s own system. The Class S route is separate. The Class H and S descriptions use below and above 600 gpd respectively, while the home aeration unit definition includes 600. Confirm the exact boundary with the Commissioner. Assignments use permitted flow and process, including the lower Class I threshold for extended aeration.
- Sections 5–9 and Table 64-5B govern coverage, OIT experience, sequential Classes I–IV, education and testing. The Advanced designation requires separate approved training. Class C is collection. Neither is presented as a further numbered treatment exam. The official rule specifies a 70% passing score, five-year validity of results and a 60-calendar-day minimum before reapplying after failure.
- Sections 10–12 address renewal, expiry and reciprocity. [W. Va. Code §16-1-9G](https://code.wvlegislature.gov/16-1-9G/) requires the Commissioner to evaluate substantial equivalence. A testing organization’s name cannot resolve reciprocity. The state’s separate live testing page was unavailable during review. Verify current registration instructions with the program.

## Technical checks and limits

[40 CFR 136.3 Table II](https://www.law.cornell.edu/cfr/text/40/136.3) supports holding times. [40 CFR 122.41](https://www.law.cornell.edu/cfr/text/40/122.41) covers monitoring records and extra qualifying measurements. [40 CFR 133.102](https://www.law.cornell.edu/cfr/text/40/133.102) sets standard secondary treatment requirements. Safety decisions draw on OSHA guidance for [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), [hazardous energy](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147), [powered trucks](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178) and [heat illness](https://www.osha.gov/heat-exposure/illness-first-aid).

This AI-assisted review covers the identified local courses. Separate mocks, additional practice extensions, official exam equivalence, independent operator approval, live entitlements and release verification fall outside its scope.
