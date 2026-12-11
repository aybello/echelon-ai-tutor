# Louisiana Wastewater Collection Operator (Class 1-4): review result (2026-12-10)

**Basis.** Louisiana LDH five-category framework (Classes 1-4) + general practice + federal CWA; no published per-topic weights.

## Counts

- 250 questions: 206 conceptual, 44 calculations.
- Difficulty: easy 67, medium 155, hard 28.
- Modules: Louisiana operator certification rules 18, Collection system components and pipe materials 26, Gravity sewers, slope and flow 28, Manholes and appurtenances 16, Lift stations and pumps 34, Force mains 18, Cleaning and maintenance 22, Inspection, CCTV and condition assessment 18, Infiltration and inflow 18, Odor, corrosion and hydrogen sulfide control 18, Safety and confined space 21, Administration, records and regulations 13.
- Answer positions: A 63, B 62, C 63, D 62.

## Build and review

- Written by GPT-6.2-sol from the bank spec. Every row passed the repo source checks; `lint`, `build` and `check` pass. The builder recomputes every calculation from its expression.
- Review: GPT-6.2-sol, all 250 items in chunks of 12, one planted wrong key per chunk in the review copy only. Planted errors caught: 21 of 21.
- Unplanted flags: 25 (cue 18, distractor 3, ambiguous 2, factual 1, key 1).
- Substantive flags (key, factual, ambiguous, distractor, math) rewritten at source: 7 items (47, 49, 86, 151, 165, 168, 188).
- Re-review of the rewritten items: 1 flags (items 165).
- Cue flags left as recorded: items 27, 29, 35, 36, 38, 75, 77, 78, 83, 97, 109, 112, 160, 161, 162, 169, 180, 205.

## Limits

- Covers Louisiana wastewater collection operators (Class 1-4) under the LDH Operator Certification Program plus general practice (read 2026-12-10).
- LDH publishes categories/classes but not per-topic weights, so module sizes are chosen for coverage. No numeric passing score is stated in items.
- Single author model and single reviewer model. No human subject-matter review.
- Not imported, activated or published. Registered in the app as an inactive course only.
