# New York wastewater treatment review

**18 December 2026 · Staged only.** The bank contains 350 conceptual questions and 150 calculations. All 500 items retain `reviewStatus: unreviewed` pending qualified subject-matter signoff. The bank has no import, entitlement, paid offer or production activation. See the [state brief](../_ny-ladder-sources/NY-LADDER-BRIEF.md) and [US wastewater catalogue](../../../docs/us-launch/WASTEWATER-ROUTES.md).

## Scope

This is one independent practice bank across eight treatment grades. The 84 New York regulatory questions cover Part 650, certification, plant scores, experience, training, exams and renewal. The other 416 questions cover general operator practice. The [manifest](manifest.json) records module totals and the question file hash. The [review copy](REVIEW.md) includes keys and explanations.

[NYWEA](https://nywea.org/operator-certification/certification/) directs Grades 1–4 to 2022 WPI treatment outlines and Grades 1A–4A to different outlines effective September 1, 2025. ABC exam branding and links to study resources do not establish a shared course match or a complete blueprint for an individual grade. The [voluntary collection program](https://nywea.org/operator-certification/voluntary-collections/) has four grades of its own. The free [grade guide](../../../client/src/lib/nyWastewaterGuide.ts) uses original examples separate from this bank.

## Editorial review

All 500 source rows were checked in this pass. Compared with the draft at `f496b0e29`, 197 conceptual rows and 83 calculation rows changed. The review included targeted source checks and an independent recalculation of every math answer. It did not include licensed operator signoff, field testing or psychometric validation.

| Items | Review findings |
| --- | --- |
| 1–84 | Clarified minimum chief operator grades, the A designation, eligibility for experience credit, lab proficiency, exam scheduling, out-of-state results, training proof and renewal. The exam manual is dated explicitly in item 18. |
| 85–215 | Distinguished ideal settling from partial removal in 102, removed a competing answer on alkalinity in 130 and corrected where sloughed solids are observed in 173. Revised questions on lag time, solids measurement and disinfection. |
| 216–350 | Corrected disinfection, solids and laboratory assumptions. Repaired an ambiguous key in 314. Clarified energy isolation, verification, entry responsibilities and damaged electrical equipment. |
| 351–500 | Specified units, flows and reporting bases. Conserved fixed solids in digester balances. Varied repeated numerical cases, changing 24 results. Removed four near-equal distractor sets and nine impossible percentage choices. |

Every generated key, option set, unit, rounded result and worked answer matched an independent calculation using the inputs in the questions. There are no duplicate sets of four numeric options. Each answer position occurs 125 times. Among conceptual items the correct choice is uniquely longest about 19% of the time and shortest about 12%.

## Licensing evidence

- [DEC certification and qualification rules](https://dec.ny.gov/environmental-protection/water/water-quality/wastewater-treatment-resources/plant-operation/operator-certification) and the [December 2024 manual](../_ny-ladder-sources/nysdec-wastewater-cert-manual-2024.txt) distinguish a plant's chief operator requirements from other roles. The usual chief operator bands are up to 30, 31–55, 56–75 and 76 or more points. Activated sludge requires the A designation for responsible charge. Grades 1 and 1A are exempt from lab proficiency.
- DEC reports 100–110 multiple-choice questions. The eight linked WPI outlines each list 100 with up to ten additional unscored items. The [March 2026 scheduling instructions](https://nywea.org/wp-content/uploads/2026/08/NYS-Wastewater-Computerized-Exam-Information-3.10.2026.pdf) permit scheduling during the 90-day interval between exam dates. Check current timing before release. The older manual states three hours.
- [DEC's adopted Part 650 amendments](https://dec.ny.gov/sites/default/files/2026-03/6nycrr_part650_et.pdf) and [NYWEA renewals](https://nywea.org/operator-certification/renewal/) specify five-year totals of 20, 40, 60 and 80 hours by grade band. For certificates expiring on or after January 1, 2027, these totals include at least two hours of approved cybersecurity training for Grades 1/1A and 2/2A, or four for Grades 3/3A and 4/4A.
- Confirm current filing channels, eligibility for out-of-state exam credit and any newer rules before approval. NYWEA now lists electronic applications. A credential from another state does not transfer automatically.

## Technical references and verification

Targeted checks used EPA guidance on [nutrient control](https://www.epa.gov/sites/default/files/2019-02/documents/nutrient-control-design-manual.pdf), [trickling filters](https://www.epa.gov/system/files/documents/2022-10/trickling-filters-factsheet.pdf) and [UV disinfection](https://www.epa.gov/sites/default/files/2015-06/documents/uv.pdf), federal [analytical methods](https://www.ecfr.gov/current/title-40/chapter-I/subchapter-D/part-136/section-136.3) and OSHA guidance on [confined spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146) and [hazardous energy](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147).

Run `node scripts/us-bank.mjs check ny-wastewater-treatment --staged` at the repository root. This verifies sources, generated questions, the manifest and review copy. See the [staging workflow](../README.md) for rebuild instructions. Before offering a course, resolve its intended grade scope, obtain content approval, confirm learner-visible inventory and exercise checkout, access and study return in a test environment.
