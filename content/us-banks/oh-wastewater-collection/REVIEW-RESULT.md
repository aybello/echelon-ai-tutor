# Wastewater Collection Operator (Class I-II): review result (2026-12-10)

**Basis.** Ohio OAC 3745-7 + WPI/ABC Need-to-Know Criteria (wastewater collection) + general operator practice.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 153, hard 30.
- Modules: Ohio operator certification rules 18, Collection system components and pipe materials 26, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 21, Administration, records and regulations 13.
- Answer positions: A 62, B 63, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 28 (cue 19, distractor 5, ambiguous 3, factual 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 9 items (13, 14, 27, 51, 67, 86, 93, 119, 245).
- Re-review of the rewritten items: 2 flags (items 13, 14).
- Cue flags left as recorded: items 1, 15, 16, 26, 30, 34, 63, 77, 78, 88, 89, 90, 92, 97, 98, 108, 120, 161, 169.

## Limits

- Covers Ohio wastewater collection (Class I-II) operators, aligned to the WPI/ABC Need-to-Know task domains and Ohio Admin. Code Chapter 3745-7 (read 2026-12-10). Ohio administers the standardized WPI/ABC exam (100 scored multiple-choice questions, 180 minutes).
- Module sizes follow the WPI/ABC task domains and general practice; no numeric passing score is stated in items. Not affiliated with WPI/ABC or Ohio EPA.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
